using System.Text.Json;
using StardewValley;

namespace ChineseDivination.Models;

public sealed class AlmanacRecord
{
    internal const string StorageKey = "ChineseDivination.FourOmens/Almanac.v2";
    public Dictionary<string, int> Encounters { get; set; } = new(StringComparer.Ordinal);
    public int Resolve { get; set; }
    public int SeenDay { get; set; } = -1;
    public Dictionary<Domain, int> SeenDraws { get; set; } = new();

    public static AlmanacRecord Load(Farmer player) =>
        player.modData.TryGetValue(StorageKey, out string? json) && json != null
            ? JsonSerializer.Deserialize<AlmanacRecord>(json) ?? throw new InvalidDataException("空观象录")
            : new AlmanacRecord();

    public void Save(Farmer player) => player.modData[StorageKey] = JsonSerializer.Serialize(this);

    // A display refresh or a network replay of the same draw isn't a new encounter.
    public bool Observe(int day, Domain domain, ActiveDomainState state)
    {
        if (state.Site.Level == 0 || state.OmenId == null || day < SeenDay) return false;
        if (day != SeenDay)
        {
            SeenDay = day;
            SeenDraws.Clear();
        }
        if (SeenDraws.TryGetValue(domain, out int draw) && draw >= state.Draws) return false;
        SeenDraws[domain] = state.Draws;
        Encounters[state.OmenId] = Encounters.GetValueOrDefault(state.OmenId) + 1;
        return true;
    }

    public int Unlocked(IEnumerable<OmenDefinition> pool) => pool.Count(o => Encounters.GetValueOrDefault(o.Id) > 0);
    public int Discount(IEnumerable<OmenDefinition> catalog) => Unlocked(catalog) / 5 * 5;
    public bool Complete(IReadOnlyList<OmenDefinition> pool) => pool.Count > 0 && Unlocked(pool) == pool.Count;

    public bool TryAccept(ActiveDomainState state, OmenDefinition omen, long farmerId)
    {
        if (state.Site.Level == 0 || state.OmenId != omen.Id || omen.Auspicious ||
            state.Rerolled || state.AcceptedBy.HasValue) return false;
        state.AcceptedBy = farmerId;
        Resolve++;
        return true;
    }

    public bool SpendResolve()
    {
        if (Resolve < 3) return false;
        Resolve -= 3;
        return true;
    }

    public void UnlockAll(IEnumerable<OmenDefinition> catalog)
    {
        foreach (var omen in catalog)
            Encounters[omen.Id] = Math.Max(1, Encounters.GetValueOrDefault(omen.Id));
    }
}
