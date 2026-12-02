namespace ChineseDivination.Models;

public static class OmenProtocol
{
    public const int Version = 1;
    public const string Snapshot = "FourOmens/Snapshot";
    public const string Request = "FourOmens/RitualRequest";
    public const string Result = "FourOmens/RitualResult";
}

// Snapshots are published only after the host finishes a whole transaction.
// Reading.Festival and Reading.Signs are the sole copies of those fields on the wire.
public sealed class SyncPacket
{
    public int ProtocolVersion { get; set; }
    public ulong SaveId { get; set; }
    public DailyReading Reading { get; set; } = new();
    public string[] ActiveSynergies { get; set; } = Array.Empty<string>();
    public ModConfig Rules { get; set; } = new();

    public bool IsFor(ulong saveId, int day) =>
        ProtocolVersion == OmenProtocol.Version && SaveId == saveId && Reading is not null &&
        Reading.Day == day && Reading.Revision > 0 && Rules is not null && ActiveSynergies is not null &&
        Reading.Signs is { Count: 4 } signs && Enum.GetValues<Domain>().All(domain =>
            signs.TryGetValue(domain, out var sign) && sign?.Site is { Level: >= 0 and <= 3 } &&
            (!Reading.Festival || sign.OmenId is not null));

    // Arrival order can differ from commit order after a reroll or reconnection.
    public bool CanReplace(SyncPacket? previous, ulong saveId, int day) =>
        IsFor(saveId, day) && (previous is null || previous.SaveId != saveId ||
            previous.Reading.Day != day || Reading.Revision > previous.Reading.Revision);
}

public enum RitualAction { Unknown, Read, Cast, Accept, Decree }

// The requester is identified by SMAPI's FromPlayerID, never by a player ID in this packet.
// An ID is assigned once per user action and reused if that action is retransmitted.
public sealed class RitualRequest
{
    public int ProtocolVersion { get; set; }
    public ulong SaveId { get; set; }
    public Guid RequestId { get; set; }
    public int Day { get; set; } = -1;
    public int Revision { get; set; }
    public Domain Domain { get; set; } = (Domain)(-1);
    public int X { get; set; }
    public int Y { get; set; }
    public RitualAction Action { get; set; }
    public string? Offering { get; set; }

    public bool Matches(SyncPacket current) =>
        ProtocolVersion == OmenProtocol.Version && RequestId != Guid.Empty &&
        SaveId == current.SaveId && Day == current.Reading.Day && Revision == current.Reading.Revision &&
        current.Reading.Signs.ContainsKey(Domain) &&
        (Action == RitualAction.Cast ? ModConfig.IsOptionalOffering(Offering)
            : Offering is null && Action is (RitualAction.Read or RitualAction.Accept or RitualAction.Decree));
}

// Send only to the originating farmer. The UI translates the key in that farmer's language.
public sealed class RitualResult
{
    public int ProtocolVersion { get; set; }
    public ulong SaveId { get; set; }
    public int Day { get; set; }
    public Guid RequestId { get; set; }
    public bool Succeeded { get; set; }
    public int Revision { get; set; }
    public string MessageKey { get; set; } = "";
    public Dictionary<string, string> Arguments { get; set; } = new();
}
