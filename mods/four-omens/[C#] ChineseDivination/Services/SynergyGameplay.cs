using ChineseDivination.Models;
using StardewModdingAPI;
using StardewModdingAPI.Events;
using StardewModdingAPI.Utilities;
using StardewValley;
using StardewValley.Locations;
using StardewValley.Monsters;

namespace ChineseDivination.Services;

internal sealed class SynergyGameplay
{
    private sealed class Sample
    {
        public float ToolMultiplier = 1f;
        public SynergyMechanics[] Drops = Array.Empty<SynergyMechanics>();
        public float Stamina;
        public bool UsingTool;
        public GameLocation? Location;
    }
    private readonly PerScreen<Sample> screens = new(() => new Sample());

    public void Configure(IReadOnlyList<SynergyDefinition> active)
    {
        var sample = screens.Value;
        sample.ToolMultiplier = active.Aggregate(1f, (n, s) => n * s.Mechanics.ToolStaminaCostMultiplier);
        sample.Drops = active.Where(s => s.Mechanics.MineShadowDropChance > 0).Select(s => s.Mechanics).ToArray();
    }

    public void BeforeTick()
    {
        var s = screens.Value;
        if (s.ToolMultiplier == 1f) return;
        s.Stamina = Game1.player.Stamina;
        s.UsingTool = Game1.player.UsingTool;
        s.Location = Game1.currentLocation;
    }

    public void AfterTick()
    {
        var s = screens.Value;
        bool sameLocation = s.Location != null && s.Location == Game1.currentLocation;
        s.Location = null;
        var player = Game1.player;
        if (!sameLocation || s.ToolMultiplier == 1f || !(s.UsingTool || player.UsingTool)) return;
        float spent = s.Stamina - player.Stamina;
        if (spent <= 0) return;
        float before = player.Stamina;
        player.Stamina = Math.Max(-16f, before - spent * (s.ToolMultiplier - 1f));
        if (player.Stamina < before && (before > 15f && player.Stamina <= 15f || before > 0 && player.Stamina <= 0))
            player.checkForExhaustion(before);
    }

    // Process the authoritative removal once, including kills made by a farmhand.
    public void OnNpcsChanged(NpcListChangedEventArgs e)
    {
        if (!Context.IsMainPlayer || e.Location is not MineShaft || screens.Value.Drops.Length == 0) return;
        foreach (var monster in e.Removed.OfType<Monster>())
        {
            if (monster.Health > 0 || monster.Name is not ("Shadow Brute" or "Shadow Shaman" or "Shadow Sniper"))
                continue;
            foreach (var m in screens.Value.Drops)
                if (Game1.random.NextDouble() < m.MineShadowDropChance)
                    Game1.createItemDebris(ItemRegistry.Create(m.MineShadowDropItem!, m.MineShadowDropCount),
                        monster.Position, -1, e.Location);
        }
    }

    public void Clear() => screens.Value = new Sample();
}
