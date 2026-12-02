namespace ChineseDivination.Models;

public sealed class SynergyDefinition
{
    public string Id { get; init; } = "";
    public string Name { get; init; } = "";
    public string Description { get; init; } = "";
    public Dictionary<Domain, Sign> RequiredSigns { get; init; } = new();
    public bool FestivalOnly { get; init; }
    public int RequiredActiveCount { get; init; }
    public int MinAuspicious { get; init; }
    public int MinInauspicious { get; init; }
    public Dictionary<Stat, float> Buffs { get; init; } = new();
    public WorldEffects World { get; init; } = new();
    public SynergyMechanics Mechanics { get; init; } = new();
}

public sealed class SynergyMechanics
{
    public float ToolStaminaCostMultiplier { get; init; } = 1f;
    public double MineShadowDropChance { get; init; }
    public string? MineShadowDropItem { get; init; }
    public int MineShadowDropCount { get; init; }
}
