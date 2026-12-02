using System.Globalization;
using ChineseDivination.Models;

namespace ChineseDivination;

public sealed class ModConfig
{
    public bool AllowLv3AwakenDormant { get; set; }
    public bool GreenRainIsFestival { get; set; } = true;
    public string[] SpecialDates { get; set; } =
        { "spring 24", "summer 28", "fall 27", "winter 17", "winter 25" };
    public float OfferingWeight { get; set; } = 2.5f;
    public TierRules Level1 { get; set; } = new() { Amplifier = 1f, Stamina = 30, CooldownDays = 3, Casts = 1 };
    public TierRules Level2 { get; set; } = new() { Amplifier = 1.5f, Stamina = 40, CooldownDays = 1, Casts = 1 };
    public TierRules Level3 { get; set; } = new() { Amplifier = 2.2f, Stamina = 50, CooldownDays = 1, Casts = 2 };

    public TierRules Tier(int level) => level switch
    {
        1 => Level1, 2 => Level2, 3 => Level3,
        _ => throw new ArgumentOutOfRangeException(nameof(level))
    };

    public static string BaseOffering(int level) => level switch
    {
        1 => "(O)80", 2 => "(O)768", 3 => "(O)60",
        _ => throw new ArgumentOutOfRangeException(nameof(level))
    };

    public static bool IsOptionalOffering(string? itemId) =>
        itemId is null or "(O)82" or "(O)769" or "(O)62" or "(O)393";

    public static Bias OfferingBias(string? itemId) => itemId switch
    {
        null => Bias.None,
        "(O)82" or "(O)769" => Bias.Fire,
        "(O)62" or "(O)393" => Bias.WaterWood,
        _ => throw new ArgumentException("未知偏向祭品", nameof(itemId))
    };

    internal void Normalize()
    {
        SpecialDates = NormalizeDates(SpecialDates ?? Array.Empty<string>());
        OfferingWeight = float.IsFinite(OfferingWeight) ? Math.Clamp(OfferingWeight, 1f, 10f) : 2.5f;
        var defaults = new ModConfig();
        Level1 ??= defaults.Level1;
        Level2 ??= defaults.Level2;
        Level3 ??= defaults.Level3;
        for (int level = 1; level <= 3; level++)
            Tier(level).Normalize(defaults.Tier(level));
    }

    internal static string[] NormalizeDates(IEnumerable<string> dates)
    {
        var result = new List<string>();
        foreach (string? raw in dates)
        {
            if (string.IsNullOrWhiteSpace(raw)) continue;
            string[] parts = raw.ToLowerInvariant().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length != 2 || parts[0] is not ("spring" or "summer" or "fall" or "winter") ||
                !int.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out int day) || day is < 1 or > 28)
                continue;
            string date = FormattableString.Invariant($"{parts[0]} {day}");
            if (!result.Contains(date)) result.Add(date);
        }
        return result.ToArray();
    }
}

public sealed class TierRules
{
    public float Amplifier { get; set; }
    public int Stamina { get; set; }
    public int CooldownDays { get; set; }
    public int Casts { get; set; }

    internal void Normalize(TierRules fallback)
    {
        Amplifier = float.IsFinite(Amplifier) ? Math.Clamp(Amplifier, 0.1f, 10f) : fallback.Amplifier;
        Stamina = Math.Clamp(Stamina, 0, 270);
        CooldownDays = Math.Clamp(CooldownDays, 1, 28);
        Casts = Math.Clamp(Casts, 1, 10);
    }
}
