using ChineseDivination.Models;
using StardewModdingAPI;
using StardewModdingAPI.Events;
using StardewModdingAPI.Utilities;
using StardewValley;

namespace ChineseDivination.Services;

internal sealed class MultiplayerSyncService
{
    private const string Pull = OmenProtocol.Snapshot + "/Get";
    private static readonly string[] ModIds = { EffectEngine.ModId };

    private sealed class ScreenState
    {
        public SyncPacket? Snapshot;
        public Dictionary<Guid, RitualRequest> Pending { get; } = new();
        public int PollSeconds;
    }

    private readonly IMultiplayerHelper multiplayer;
    private readonly Func<Farmer, RitualRequest, RitualResult> executeHost;
    private readonly Action<SyncPacket> applyLocal;
    private readonly PerScreen<ScreenState> screens = new(() => new ScreenState());
    private readonly Dictionary<(long, Guid), RitualResult> receipts = new();
    private (ulong, int)? receiptDate;

    public event Action<RitualResult>? Completed;

    public MultiplayerSyncService(IMultiplayerHelper multiplayer,
        Func<Farmer, RitualRequest, RitualResult> executeHost, Action<SyncPacket> applyLocal)
        => (this.multiplayer, this.executeHost, this.applyLocal) = (multiplayer, executeHost, applyLocal);

    public SyncPacket? Current
    {
        get
        {
            var value = screens.Value.Snapshot;
            return Context.IsWorldReady && value != null && value.SaveId == Game1.uniqueIDForThisGame &&
                value.Reading.Day == Game1.Date.TotalDays ? value : null;
        }
    }

    public bool RitualPending => screens.Value.Pending.Values.Any(r => r.Action != RitualAction.Read);

    // Only the host can originate a snapshot. A broadcast carries the final revision,
    // including the world-mutation receipts, so intermediate states never reach a client.
    public void Publish(SyncPacket packet)
    {
        if (!Context.IsMainPlayer || !Context.IsWorldReady) return;
        if (!Accept(packet)) return;
        if (Context.IsMultiplayer) multiplayer.SendMessage(packet, OmenProtocol.Snapshot, ModIds);
    }

    private bool Accept(SyncPacket packet)
    {
        if (!packet.CanReplace(screens.Value.Snapshot, Game1.uniqueIDForThisGame, Game1.Date.TotalDays)) return false;
        screens.Value.Snapshot = packet;
        applyLocal(packet);
        return true;
    }

    public void OnPeerConnected(PeerConnectedEventArgs e)
    {
        if (Context.IsMainPlayer && e.Peer.GetMod(EffectEngine.ModId) != null && Current is { } packet)
            Send(packet, OmenProtocol.Snapshot, e.Peer.PlayerID);
    }

    public void Receive(ModMessageReceivedEventArgs e)
    {
        if (!Context.IsWorldReady || e.FromModID != EffectEngine.ModId) return;
        if (Context.IsMainPlayer)
        {
            if (e.Type == Pull && Current is { } snapshot)
                Send(snapshot, OmenProtocol.Snapshot, e.FromPlayerID);
            else if (e.Type == OmenProtocol.Request &&
                OnlineFarmer(e.FromPlayerID) is { } who)
            {
                var result = Handle(who, e.ReadAs<RitualRequest>());
                // Also repairs a stale UI when a competing request changed the revision.
                if (Current is { } latest) Send(latest, OmenProtocol.Snapshot, e.FromPlayerID);
                Send(result, OmenProtocol.Result, e.FromPlayerID);
            }
            return;
        }

        if (e.FromPlayerID != Game1.MasterPlayer.UniqueMultiplayerID) return;
        if (e.Type == OmenProtocol.Snapshot)
            Accept(e.ReadAs<SyncPacket>());
        else if (e.Type == OmenProtocol.Result)
            Finish(e.ReadAs<RitualResult>());
    }

    private static Farmer? OnlineFarmer(long playerId)
    {
        foreach (Farmer farmer in Game1.getOnlineFarmers())
            if (farmer.UniqueMultiplayerID == playerId) return farmer;
        return null;
    }

    private RitualResult Handle(Farmer who, RitualRequest request)
    {
        var today = (Game1.uniqueIDForThisGame, Game1.Date.TotalDays);
        if (receiptDate != today)
        {
            receiptDate = today;
            receipts.Clear();
        }
        if (request.ProtocolVersion != OmenProtocol.Version || request.RequestId == Guid.Empty ||
            request.Day != today.Item2 || request.SaveId != today.Item1)
            return Rejected(request, "error.day");

        var key = (who.UniqueMultiplayerID, request.RequestId);
        if (receipts.TryGetValue(key, out var prior)) return prior;
        var result = executeHost(who, request);
        receipts.Add(key, result);
        return result;
    }

    // Pass the snapshot actually drawn in the menu. A click on an old reading must
    // not silently upgrade its expected revision to one the farmer has never seen.
    public void Submit(SyncPacket shown, Domain domain, RitualAction action, string? offering = null)
    {
        if (!Context.IsWorldReady || (action != RitualAction.Read && RitualPending)) return;
        var site = shown.Reading.Signs[domain].Site;
        var request = new RitualRequest
        {
            ProtocolVersion = OmenProtocol.Version, RequestId = Guid.NewGuid(), SaveId = shown.SaveId,
            Day = shown.Reading.Day, Revision = shown.Reading.Revision, Domain = domain, X = site.TileX,
            Y = site.TileY, Action = action, Offering = offering
        };
        screens.Value.Pending.Add(request.RequestId, request);
        if (Context.IsMainPlayer)
            Finish(Handle(Game1.player, request));
        else
            Send(request, OmenProtocol.Request, Game1.MasterPlayer.UniqueMultiplayerID);
    }

    private void Finish(RitualResult result)
    {
        if (result.ProtocolVersion != OmenProtocol.Version || result.SaveId != Game1.uniqueIDForThisGame ||
            !screens.Value.Pending.TryGetValue(result.RequestId, out var request) || request.Day != result.Day)
            return;
        screens.Value.Pending.Remove(result.RequestId);
        if (result.Succeeded && request.Action is (RitualAction.Cast or RitualAction.Decree))
            VillageEvents.Cue(request.Domain == Domain.LeyLine ? "BronzeBead" : "DiviningChime", "coin");
        Completed?.Invoke(result);
    }

    public void Poll()
    {
        if (!Context.IsWorldReady || Context.IsMainPlayer) return;
        var s = screens.Value;
        if (s.PollSeconds++ % 3 != 0) return;
        long host = Game1.MasterPlayer.UniqueMultiplayerID;
        if (Current == null) Send(Game1.Date.TotalDays, Pull, host);
        foreach (var request in s.Pending.Values.ToArray())
        {
            if (request.Day != Game1.Date.TotalDays || request.SaveId != Game1.uniqueIDForThisGame)
            {
                s.Pending.Remove(request.RequestId);
                Completed?.Invoke(Rejected(request, "error.day"));
            }
            else Send(request, OmenProtocol.Request, host);
        }
    }

    internal static RitualResult Rejected(RitualRequest request, string key) => new()
    {
        ProtocolVersion = OmenProtocol.Version, SaveId = request.SaveId, Day = request.Day,
        RequestId = request.RequestId, Revision = request.Revision, MessageKey = key
    };

    private void Send<T>(T message, string type, long target) where T : notnull =>
        multiplayer.SendMessage(message, type, ModIds, new[] { target });

    public void ResetScreen()
    {
        screens.Value = new ScreenState();
        if (Context.ScreenId == 0) { receipts.Clear(); receiptDate = null; }
    }
}
