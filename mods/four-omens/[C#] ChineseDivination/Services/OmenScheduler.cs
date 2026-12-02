using System.Text.Json;
using ChineseDivination.Models;
using StardewModdingAPI;
using StardewValley;

namespace ChineseDivination.Services;

internal sealed class OmenScheduler
{
    private const string SaveKey = "ChineseDivination.FourOmens/Daily";
    private readonly DataRepository data;
    private readonly Func<ModConfig> config;
    private readonly FengshuiEvaluator fengshui;
    private string? lastRaw;
    private DailyReading? cached;

    public OmenScheduler(DataRepository data, Func<ModConfig> config, FengshuiEvaluator fengshui)
        => (this.data, this.config, this.fengshui) = (data, config, fengshui);

    public void Reset() { lastRaw = null; cached = null; }

    public void RulesChanged()
    {
        if (Read() != null) Publish(CopyCurrent());
    }

    // Read-only snapshot for rendering, GSQs and menus. All host writes use a detached copy.
    public DailyReading? Read()
    {
        if (!Context.IsMainPlayer || !Context.IsWorldReady || !Game1.getFarm().modData.TryGetValue(SaveKey, out string? raw) || raw == null) return null;
        if (raw != lastRaw)
        {
            cached = JsonSerializer.Deserialize<DailyReading>(raw);
            lastRaw = raw;
        }
        return cached?.Day == Game1.Date.TotalDays ? cached : null;
    }

    private DailyReading CopyCurrent() => JsonSerializer.Deserialize<DailyReading>(lastRaw!)!;

    private void Publish(DailyReading day)
    {
        day.SchemaVersion = 2;
        day.Revision++;
        string raw = JsonSerializer.Serialize(day);
        Game1.getFarm().modData[SaveKey] = raw;
        cached = day;
        lastRaw = raw;
    }

    public bool Start(bool forceFestival = false)
    {
        if (!Context.IsMainPlayer || !Context.IsWorldReady) return false;
        var current = Read();
        if (current != null && !forceFestival)
            return RefreshSites(); // Also upgrades the site snapshots of same-day v1 saves.
        var day = current == null ? new DailyReading { Day = Game1.Date.TotalDays } : CopyCurrent();
        var sites = fengshui.Survey(Game1.getFarm());
        var options = config();
        string date = FormattableString.Invariant($"{Game1.currentSeason} {Game1.dayOfMonth}");
        day.Festival = forceFestival || (Game1.isGreenRain && options.GreenRainIsFestival) ||
            options.SpecialDates.Contains(date, StringComparer.OrdinalIgnoreCase);
        var active = ActiveDomains(Utility.CreateDaySaveRandom(761923), day.Festival);
        foreach (Domain d in Enum.GetValues<Domain>())
        {
            if (!day.Signs.TryGetValue(d, out var state))
                day.Signs[d] = state = new ActiveDomainState();
            if (current != null && current.SchemaVersion < 2 && state.Draws > 1) state.Rerolled = true;
            state.Site = sites[d];
            if (active.Contains(d) && !state.AcceptedBy.HasValue)
                Advance(d, state, Bias.None, false);
        }
        Publish(day);
        return true;
    }

    public static Domain[] ActiveDomains(Random random, bool festival)
    {
        var domains = Enum.GetValues<Domain>();
        for (int i = domains.Length - 1; i > 0; i--)
        {
            int j = random.Next(i + 1);
            (domains[i], domains[j]) = (domains[j], domains[i]);
        }
        return festival ? domains : domains[..2];
    }

    public bool RefreshSites()
    {
        if (!Context.IsMainPlayer || Read() is not { } current) return false;
        var sites = fengshui.Survey(Game1.getFarm());
        if (current.SchemaVersion >= 2 && sites.All(p => SameSite(p.Value, current.Signs[p.Key].Site))) return false;
        var day = CopyCurrent();
        bool changed = day.SchemaVersion < 2;
        foreach (var (domain, site) in sites)
        {
            var state = day.Signs[domain];
            if (day.SchemaVersion < 2 && state.Draws > 1) state.Rerolled = true;
            var old = state.Site;
            if (site.Level == old.Level && site.TileX == old.TileX && site.TileY == old.TileY &&
                site.Favored == old.Favored) continue;
            state.Site = site;
            changed = true;
        }
        if (changed) Publish(day);
        return changed;
    }

    private static bool SameSite(FacilitySite a, FacilitySite b) =>
        a.TileX == b.TileX && a.TileY == b.TileY && a.Level == b.Level && a.Favored == b.Favored;

    // Run synchronously on the host. A stale menu or repeated network request has no side effects.
    public bool TryChange(int expectedDay, int expectedRevision, Func<DailyReading, bool> change)
    {
        if (!Context.IsMainPlayer || Read() is not { } current ||
            current.Day != expectedDay || current.Revision != expectedRevision) return false;
        var next = CopyCurrent();
        if (!change(next)) return false;
        Publish(next);
        return true;
    }

    // FacilityService validates costs and cooldowns first. Each local screen replaces its prior buff when the new reading arrives.
    public bool Reroll(Domain d, ActiveDomainState state, Bias bias, bool goodOnly, bool debug)
    {
        if (!debug && (state.AcceptedBy.HasValue || state.Site.Level == 0 ||
            (state.OmenId == null && (goodOnly || state.Site.Level != 3 || !config().AllowLv3AwakenDormant))))
            return false;
        string next = Next(d, state, bias, goodOnly);
        state.OmenId = next;
        state.Draws++;
        state.Rerolled = true;
        if (debug) state.AcceptedBy = null;
        return true;
    }

    private void Advance(Domain d, ActiveDomainState state, Bias bias, bool goodOnly)
    {
        state.OmenId = Next(d, state, bias, goodOnly);
        state.Draws++;
    }

    private string Next(Domain d, ActiveDomainState state, Bias bias, bool goodOnly) =>
        Draw(d, state.Site.Level, state.OmenId, bias, goodOnly, config().OfferingWeight,
            Utility.CreateDaySaveRandom(853277, (int)d, state.Draws + 1)).Id;

    internal OmenDefinition Draw(Domain d, int level, string? exclude, Bias bias,
        bool goodOnly, double weight, Random random)
    {
        var pool = data.Pool(d).Where(o => o.Id != exclude && o.MinLevel <= Math.Max(level, 1) &&
            (!goodOnly || o.Auspicious)).ToArray();
        double ticket = random.NextDouble() * pool.Sum(o => o.Matches(bias) ? weight : 1d);
        foreach (var omen in pool)
        {
            ticket -= omen.Matches(bias) ? weight : 1d;
            if (ticket < 0) return omen;
        }
        return pool[^1]; // Rounding at the upper boundary.
    }

    // Reserve the once-per-day effect before invoking the game's world APIs.
    public bool ClaimDomainWorld(Domain domain, int day, int revision) => TryChange(day, revision, next =>
    {
        var state = next.Signs[domain];
        if (state.OmenId == null || state.WorldMutationApplied || !data[state.OmenId].World.HasMutation) return false;
        state.WorldMutationApplied = true;
        return true;
    });

    public bool ClaimSynergyWorld(SynergyDefinition synergy, int day, int revision, SynergyService synergies) =>
        synergy.World.HasMutation && TryChange(day, revision, next =>
            synergies.Evaluate(next).Any(s => s.Id == synergy.Id) && next.AppliedSynergyWorld.Add(synergy.Id));
}
