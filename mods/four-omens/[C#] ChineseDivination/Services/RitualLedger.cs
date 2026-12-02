using ChineseDivination.Models;
using StardewValley;
using StardewValley.Buildings;

namespace ChineseDivination.Services;

internal readonly record struct RitualLedger(int LastDay, int Used)
{
    public static RitualLedger Read(Building b, Domain d)
    {
        string key = EffectEngine.Prefix + "Cast/" + d;
        var latest = new RitualLedger(-1000, 0);
        foreach (var store in new[] { b.modData, Game1.getFarm().modData })
        {
            if (!store.TryGetValue(key, out string? raw) || raw == null) continue;
            var parts = raw.Split('/');
            if (parts.Length == 2 && int.TryParse(parts[0], out int day) && int.TryParse(parts[1], out int used) &&
                (day > latest.LastDay || (day == latest.LastDay && used > latest.Used)))
                latest = new(day, used);
        }
        return latest;
    }
    public int Remaining(int day, int cooldown, int limit) =>
        LastDay == day ? Math.Max(0, limit - Used) : day - LastDay >= cooldown ? limit : 0;

    public void Record(Building b, Domain d, int day)
    {
        string key = EffectEngine.Prefix + "Cast/" + d;
        string value = $"{day}/{(LastDay == day ? Used + 1 : 1)}";
        b.modData[key] = value;
        Game1.getFarm().modData[key] = value;
    }
}
