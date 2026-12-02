namespace ChineseDivination.Models;

// Numeric domain values also identify the domain in saved games and random seeds.
public enum Domain { LeyLine = 0, CloudQi = 1, Celestial = 2, Starlight = 3 }
public enum Bias { None, Fire, WaterWood }
public enum OmenTag { Mining, Smelting, Combat, Watering, Farming, Foraging, Fishing, Exploration }
public enum Sign { Auspicious, Inauspicious }
public enum Stat { LuckLevel, FarmingLevel, FishingLevel, MiningLevel, ForagingLevel, CombatLevel, Defense, Attack, Speed }

public sealed class OmenDefinition
{
    public string Id { get; init; } = "";
    public Domain Domain { get; init; }
    public int MinLevel { get; init; }
    public bool Auspicious { get; init; }
    public string Name { get; init; } = "";
    public OmenTag[] Tags { get; init; } = Array.Empty<OmenTag>();
    public string Quote { get; init; } = "";
    public string Source { get; init; } = "";
    public string SourceUrl { get; init; } = "";
    public string Reading { get; init; } = "";
    public Dictionary<Stat, float> Buffs { get; init; } = new();
    public WorldEffects World { get; init; } = new();

    public bool Matches(Bias bias) => bias switch
    {
        Bias.Fire => Tags.Any(t => t is OmenTag.Mining or OmenTag.Smelting or OmenTag.Combat),
        Bias.WaterWood => Tags.Any(t => t is OmenTag.Watering or OmenTag.Farming or OmenTag.Foraging or OmenTag.Fishing),
        _ => false
    };
}

public sealed class WorldEffects
{
    public int Spots { get; init; }
    public int Hay { get; init; }
    public bool Water { get; init; }
    public double MatureFraction { get; init; }
    public int FurnaceMinutes { get; init; }
    public bool MineReport { get; init; }

    public bool HasMutation => Water || Spots > 0 || Hay > 0 || MatureFraction > 0 || FurnaceMinutes > 0;
}
