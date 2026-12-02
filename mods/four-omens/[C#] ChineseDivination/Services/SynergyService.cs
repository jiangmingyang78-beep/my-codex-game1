using ChineseDivination.Models;

namespace ChineseDivination.Services;

internal sealed class SynergyService
{
    private readonly DataRepository data;
    public SynergyService(DataRepository data) => this.data = data;

    public IReadOnlyList<SynergyDefinition> Evaluate(DailyReading day)
    {
        var signs = new Dictionary<Domain, Sign>();
        foreach (var (domain, state) in day.Signs)
            if (state.OmenId is string id)
                signs[domain] = data[id].Auspicious ? Sign.Auspicious : Sign.Inauspicious;

        int good = signs.Values.Count(s => s == Sign.Auspicious);
        return data.Synergies.Where(s =>
            (!s.FestivalOnly || day.Festival) && signs.Count >= s.RequiredActiveCount &&
            good >= s.MinAuspicious && signs.Count - good >= s.MinInauspicious &&
            s.RequiredSigns.All(pair => signs.TryGetValue(pair.Key, out var sign) && sign == pair.Value)).ToArray();
    }

    // Don't disclose a hidden instrument's sign through the public-facing scroll.
    public static bool CanDisplay(SynergyDefinition synergy, DailyReading day)
    {
        var contributors = synergy.RequiredActiveCount > 0 || synergy.MinAuspicious + synergy.MinInauspicious > 0
            ? day.Signs.Where(p => p.Value.OmenId != null).Select(p => p.Key)
            : synergy.RequiredSigns.Keys.AsEnumerable();
        return contributors.All(d => day.Signs[d].Site.Level > 0);
    }
}
