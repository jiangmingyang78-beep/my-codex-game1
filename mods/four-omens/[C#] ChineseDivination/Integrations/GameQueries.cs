using System.Globalization;
using ChineseDivination.Models;
using StardewValley;

namespace ChineseDivination.Integrations;

internal static class GameQueries
{
    internal static bool DomainArg(string? text, out Domain domain) =>
        Enum.TryParse(text, true, out domain) && Enum.IsDefined(typeof(Domain), domain) &&
        string.Equals(domain.ToString(), text, StringComparison.OrdinalIgnoreCase);

    // The provider returns only a committed reading for this screen's current save and day.
    public static void Register(string modId, Func<SyncPacket?> current)
    {
        GameStateQuery.Register(modId + "_OMEN_ACTIVE", (args, _) =>
        {
            if (args.Length != 2 || current()?.Reading is not { } reading) return false;
            if (DomainArg(args[1], out var domain))
                return reading.Signs.TryGetValue(domain, out var sign) && sign.OmenId is not null;
            return reading.Signs.Values.Any(s => string.Equals(s.OmenId, args[1], StringComparison.Ordinal));
        });
        GameStateQuery.Register(modId + "_FESTIVAL_ALL_FOUR", (args, _) =>
            args.Length == 1 && current()?.Reading is { Festival: true } reading &&
            reading.Signs.Count == 4 && reading.Signs.Values.All(s => s.OmenId is not null));
        GameStateQuery.Register(modId + "_FACILITY_LEVEL", (args, _) =>
            args.Length == 3 && DomainArg(args[1], out var domain) &&
            int.TryParse(args[2], NumberStyles.None, CultureInfo.InvariantCulture, out int minimum) &&
            minimum is >= 0 and <= 3 && current()?.Reading is { } reading &&
            reading.Signs.TryGetValue(domain, out var sign) && sign.Site.Level >= minimum);
    }
}
