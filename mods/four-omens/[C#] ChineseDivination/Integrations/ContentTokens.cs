using System.Globalization;
using ChineseDivination.Models;
using StardewModdingAPI;
using StardewModdingAPI.Utilities;

namespace ChineseDivination.Integrations;

internal static class ContentTokens
{
    public static void Register(IModHelper helper, IManifest manifest, Func<SyncPacket?> current)
    {
        const string id = "Pathoschild.ContentPatcher";
        if (!helper.ModRegistry.IsLoaded(id)) return;
        var api = helper.ModRegistry.GetApi<IContentPatcherAPI>(id);
        if (api is null) return;

        // The basic API caches these results at CP context updates.
        api.RegisterToken(manifest, "ActiveDomains", () =>
            current()?.Reading.Signs.Where(p => p.Value.OmenId is not null)
                .OrderBy(p => p.Key).Select(p => p.Key.ToString()).ToArray());
        api.RegisterToken(manifest, "ActiveOmens", () =>
            current()?.Reading.Signs.Where(p => p.Value.OmenId is not null)
                .OrderBy(p => p.Key).Select(p => p.Value.OmenId!).ToArray());
        api.RegisterToken(manifest, "ActiveSynergies", () =>
            current()?.ActiveSynergies.OrderBy(name => name, StringComparer.Ordinal).ToArray());
        api.RegisterToken(manifest, "IsFourOmenFestival", () =>
            current() is { } packet ? new[] { packet.Reading.Festival ? "true" : "false" } : null);
        api.RegisterToken(manifest, "FacilityLevel", new FacilityLevelToken(current));
    }
}

// The CP advanced API discovers public methods by name and signature.
// With an input this returns the named domain's level. Without one it returns the highest level.
internal sealed class FacilityLevelToken
{
    private readonly Func<SyncPacket?> current;
    private readonly PerScreen<int[]?> cached = new(() => null);
    private static readonly Domain[] Domains = Enum.GetValues<Domain>();

    internal FacilityLevelToken(Func<SyncPacket?> current) => this.current = current;

    public bool AllowsInput() => true;
    public bool CanHaveMultipleValues(string? input = null) => false;
    public bool IsReady() => cached.Value is not null;

    public bool UpdateContext()
    {
        var reading = current()?.Reading;
        var next = reading is null ? null : Domains.Select(d => reading.Signs[d].Site.Level).ToArray();
        var previous = cached.Value;
        if (next is null && previous is null) return false;
        if (next is not null && previous is not null && previous.SequenceEqual(next)) return false;
        cached.Value = next;
        return true;
    }

    public IEnumerable<string> GetValues(string? input)
    {
        if (cached.Value is not { } levels) yield break;
        if (input is null)
            yield return levels.Max().ToString(CultureInfo.InvariantCulture);
        else if (GameQueries.DomainArg(input.Trim(), out var d))
            yield return levels[(int)d].ToString(CultureInfo.InvariantCulture);
    }
}
