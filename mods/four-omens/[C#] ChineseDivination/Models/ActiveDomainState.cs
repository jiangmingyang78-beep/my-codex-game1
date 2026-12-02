namespace ChineseDivination.Models;

public sealed class ActiveDomainState
{
    public string? OmenId { get; set; }
    public int Draws { get; set; }
    public bool WorldMutationApplied { get; set; }
    public bool Rerolled { get; set; }
    public long? AcceptedBy { get; set; }
    public FacilitySite Site { get; set; } = new();
}

public sealed class DailyReading
{
    public int SchemaVersion { get; set; }
    public int Day { get; set; }
    public bool Festival { get; set; }
    public int Revision { get; set; }
    public Dictionary<Domain, ActiveDomainState> Signs { get; set; } = new();
    public HashSet<string> AppliedSynergyWorld { get; set; } = new(StringComparer.Ordinal);
}

public sealed class FacilitySite
{
    public int Level { get; init; }
    public bool Favored { get; init; }
    public int TileX { get; init; }
    public int TileY { get; init; }

    public float Amplifier(Domain domain, ModConfig config, bool collectionComplete)
    {
        if (Level == 0) return 1f;
        float water = domain == Domain.Starlight && Favored ? 0.2f : 0f;
        return config.Tier(Level).Amplifier + water + (collectionComplete ? 0.15f : 0f);
    }

    public int StaminaCost(Domain domain, TierRules tier, int almanacDiscount)
    {
        int cost = domain == Domain.Celestial && Favored ? (tier.Stamina + 1) / 2 : tier.Stamina;
        return Math.Max(0, cost - almanacDiscount);
    }

    public int Cooldown(Domain domain, TierRules tier) =>
        Math.Max(1, tier.CooldownDays - (Favored && domain == Domain.CloudQi ? 1 : 0));

    public int ExtraSpots(Domain domain) => Favored && domain == Domain.LeyLine ? 2 : 0;
    public int ExtraLuck(Domain domain, TierRules tier) =>
        Favored && domain == Domain.CloudQi && tier.CooldownDays == 1 ? 1 : 0;
}
