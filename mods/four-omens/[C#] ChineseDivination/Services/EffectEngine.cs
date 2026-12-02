using ChineseDivination.Models;
using StardewModdingAPI;
using StardewValley;
using StardewValley.Buffs;
using StardewValley.Locations;

namespace ChineseDivination.Services;

internal sealed class EffectEngine
{
    public const string ModId = "ChineseDivination.FourOmens";
    public const string Prefix = ModId + "/";
    private readonly DataRepository data;
    private readonly OmenScheduler scheduler;
    private readonly SynergyService synergies;
    private readonly Func<ModConfig> config;
    private readonly ITranslationHelper translations;
    private readonly IMonitor monitor;

    public EffectEngine(DataRepository data, OmenScheduler scheduler, SynergyService synergies,
        Func<ModConfig> config, ITranslationHelper translations, IMonitor monitor)
        => (this.data, this.scheduler, this.synergies, this.config, this.translations, this.monitor) =
            (data, scheduler, synergies, config, translations, monitor);

    public string Label(Domain domain) => translations.Get("domain." + domain);
    public string StatLabel(Stat stat) => translations.Get("stat." + stat);

    public float Amp(Domain d, FacilitySite site, AlmanacRecord book) =>
        site.Amplifier(d, config(), book.Complete(data.Pool(d)));

    public static void RemoveLocal(Domain d) => Game1.player.buffs.Remove(ModId + "." + d);

    public void ClearLocal()
    {
        foreach (Domain domain in Enum.GetValues<Domain>()) RemoveLocal(domain);
        foreach (var synergy in data.Synergies) Game1.player.buffs.Remove(Prefix + "Synergy/" + synergy.Id);
    }

    public void SettleWorld(ModConfig rules)
    {
        if (!Context.IsMainPlayer || scheduler.Read() is not { } initial) return;
        var mastery = AlmanacRecord.Load(Game1.MasterPlayer);
        foreach (var (d, state) in initial.Signs)
        {
            if (state.OmenId == null || state.WorldMutationApplied || !data[state.OmenId].World.HasMutation) continue;
            var latest = scheduler.Read()!;
            if (!scheduler.ClaimDomainWorld(d, latest.Day, latest.Revision)) continue;
            var world = data[state.OmenId].World;
            ApplyClaimed(state.OmenId, world, state.Site.Amplifier(d, rules, mastery.Complete(data.Pool(d))), world.Spots > 0 ? state.Site.ExtraSpots(d) : 0,
                Utility.CreateDaySaveRandom(472881, (int)d, state.Draws));
        }
        foreach (var combo in synergies.Evaluate(initial))
        {
            if (!combo.World.HasMutation || initial.AppliedSynergyWorld.Contains(combo.Id)) continue;
            var latest = scheduler.Read()!;
            if (scheduler.ClaimSynergyWorld(combo, latest.Day, latest.Revision, synergies))
                ApplyClaimed(combo.Id, combo.World, 1f, 0,
                    Utility.CreateDaySaveRandom(472882, Game1.hash.GetDeterministicHashCode(combo.Id)));
        }
    }

    private void ApplyClaimed(string id, WorldEffects effect, float amp, int extra, Random rng)
    {
        // Some game calls can already have changed net fields when another mod throws.
        // Retain the claim in that case and continue settling independent effects.
        try { WorldEffectsRunner.Apply(effect, amp, extra, rng); }
        catch (Exception ex)
        {
            monitor.Log($"World effect {id} on day {Game1.Date.TotalDays} stopped after its claim: {ex}", LogLevel.Error);
        }
    }

    public void SyncLocal(DailyReading day, AlmanacRecord book, IReadOnlyList<SynergyDefinition> active)
    {
        foreach (var (d, state) in day.Signs)
        {
            if (state.OmenId == null) { RemoveLocal(d); continue; }
            var omen = data[state.OmenId];
            float amp = Amp(d, state.Site, book);
            int luck = state.Site.Level == 0 ? 0 : state.Site.ExtraLuck(d, config().Tier(state.Site.Level));
            Apply(ModId + "." + d, $"{day.Day}/{state.Draws}/{amp:R}/{luck}/{state.Site.Level}",
                Label(d), omen.Name, omen.Reading, omen.Buffs, amp, luck, !omen.Auspicious, state.Site.Level > 0);
        }
        foreach (var combo in data.Synergies)
        {
            string id = Prefix + "Synergy/" + combo.Id;
            if (!active.Contains(combo)) { Game1.player.buffs.Remove(id); continue; }
            bool show = SynergyService.CanDisplay(combo, day);
            Apply(id, $"{day.Day}/{show}", translations.Get("buff.resonance"), combo.Name, combo.Description,
                combo.Buffs, 1f, 0, combo.Buffs.Values.Any(v => v < 0), show);
        }
    }

    private static void Apply(string id, string version, string source, string name, string description,
        Dictionary<Stat, float> stats, float multiplier, int luck, bool harmful, bool visible)
    {
        string stamp = Prefix + version;
        var player = Game1.player;
        if (player.buffs.AppliedBuffs.TryGetValue(id, out var old) && old.source == stamp) return;
        player.buffs.Remove(id);
        var effects = new BuffEffects();
        foreach (var (stat, value) in stats)
        {
            var field = stat switch
            {
                Stat.LuckLevel => effects.LuckLevel, Stat.FarmingLevel => effects.FarmingLevel,
                Stat.MiningLevel => effects.MiningLevel, Stat.FishingLevel => effects.FishingLevel,
                Stat.ForagingLevel => effects.ForagingLevel, Stat.CombatLevel => effects.CombatLevel,
                Stat.Defense => effects.Defense, Stat.Attack => effects.Attack, Stat.Speed => effects.Speed,
                _ => throw new InvalidDataException(stat.ToString())
            };
            field.Value = value * multiplier;
        }
        effects.LuckLevel.Value += luck;
        player.buffs.Apply(new Buff(id, stamp, source, Buff.ENDLESS, Game1.buffsIcons, 4, effects,
            harmful, name, description) { visible = visible });
    }

    public string MineReport() => Game1.currentLocation is MineShaft mine
        ? translations.Get("mine.here", new { floor = mine.mineLevel, deepest = Game1.player.deepestMineLevel })
        : translations.Get("mine.deepest", new { deepest = Game1.player.deepestMineLevel });
}
