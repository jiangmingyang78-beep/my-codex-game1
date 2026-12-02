using System.Text.Json;
using ChineseDivination.Models;
using StardewValley;
using StardewValley.Triggers;

namespace ChineseDivination.Services;

// Delivery is local to each farmer. CP's vanilla "Current" mail and topics therefore
// reach a joining farmhand even if that farmer wasn't online when a sign was cast.
internal static class VillageEvents
{
    private const string Key = EffectEngine.Prefix + "LocalTriggers.v1";
    private const string AllBuilt = EffectEngine.Prefix + "AllBuiltTrigger.v1";
    private const string Prefix = EffectEngine.ModId + "_On";
    private static readonly string[] Names =
        { "OmenRolled", "SynergyTriggered", "FestivalAllFour", "RareOmen", "AllFourBuilt" };

    public static void Register()
    {
        foreach (string name in Names) TriggerActionManager.RegisterTrigger(Prefix + name);
    }

    private sealed class Seen
    {
        public int Day { get; set; } = -1;
        public bool Festival { get; set; }
        public Dictionary<Domain, int> Draws { get; set; } = new();
        public HashSet<string> ActiveSynergies { get; set; } = new(StringComparer.Ordinal);
    }

    public static void Apply(SyncPacket packet, DataRepository data, IReadOnlyList<SynergyDefinition> active,
        string festivalMessage)
    {
        var farmer = Game1.player;
        var day = packet.Reading;
        var seen = farmer.modData.TryGetValue(Key, out string raw)
            ? JsonSerializer.Deserialize<Seen>(raw) ?? new Seen() : new Seen();
        if (seen.Day != day.Day) seen = new Seen { Day = day.Day };
        var events = new List<(string Name, object[] Args)>();
        bool festival = day.Festival && day.Signs.Values.Any(s => s.Site.Level > 0) && !seen.Festival;
        if (festival)
        {
            seen.Festival = true;
            events.Add(("FestivalAllFour", Array.Empty<object>()));
        }
        if (day.Signs.Values.All(s => s.Site.Level > 0) && !farmer.modData.ContainsKey(AllBuilt))
        {
            farmer.modData[AllBuilt] = "1";
            events.Add(("AllFourBuilt", Array.Empty<object>()));
        }
        foreach (var (domain, state) in day.Signs)
        {
            if (state.Site.Level == 0 || state.OmenId == null ||
                seen.Draws.GetValueOrDefault(domain, -1) >= state.Draws) continue;
            seen.Draws[domain] = state.Draws;
            object[] args = { domain.ToString(), state.OmenId, state.Draws };
            events.Add(("OmenRolled", args));
            if (data[state.OmenId].MinLevel == 3) events.Add(("RareOmen", args));
        }
        var visible = active.Where(s => SynergyService.CanDisplay(s, day)).Select(s => s.Id).ToHashSet();
        foreach (var id in visible.Except(seen.ActiveSynergies))
            events.Add(("SynergyTriggered", new object[] { id }));
        seen.ActiveSynergies = visible;
        string next = JsonSerializer.Serialize(seen);
        if (!string.Equals(raw, next, StringComparison.Ordinal)) farmer.modData[Key] = next;
        foreach (var (name, args) in events) TriggerActionManager.Raise(Prefix + name, args);
        if (festival)
        {
            Game1.addHUDMessage(new HUDMessage(festivalMessage));
            Cue("FourInAccord", "reward");
        }
    }

    public static void Cue(string cue, string fallback)
    {
        string id = EffectEngine.ModId + "_" + cue;
        Game1.playSound(Game1.soundBank.Exists(id) ? id : fallback);
    }
}
