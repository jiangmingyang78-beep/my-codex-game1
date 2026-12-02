using System.Text.Json;
using ChineseDivination.Models;
using Microsoft.Xna.Framework;
using StardewModdingAPI;
using StardewModdingAPI.Utilities;
using StardewValley;
using StardewValley.Buildings;
using StardewValley.Locations;

namespace ChineseDivination.Services;

// One composition point for gameplay events. ModEntry supplies the configuration and
// opens its IClickableMenu through ScrollRequested, so the UI can be replaced independently.
internal sealed class OmenSession
{
    private readonly IModHelper helper;
    private readonly Func<ModConfig> options;
    private readonly OmenScheduler scheduler;
    private readonly SynergyService synergies;
    private readonly FacilityService facilities;
    private readonly SynergyGameplay gameplay = new();
    private readonly PerScreen<AmbientRenderer> renderer = new(() => new AmbientRenderer());
    private readonly PerScreen<string?> journalStamp = new(() => null);
    private bool cloudy;

    public DataRepository Data { get; }
    public EffectEngine Effects { get; }
    public MultiplayerSyncService Sync { get; }
    public event Action<Building, Domain, SyncPacket>? ScrollRequested;

    public OmenSession(IModHelper helper, IMonitor monitor, Func<ModConfig> options)
    {
        this.helper = helper;
        this.options = options;
        Data = new DataRepository(helper);
        scheduler = new OmenScheduler(Data, options, new FengshuiEvaluator());
        synergies = new SynergyService(Data);
        Effects = new EffectEngine(Data, scheduler, synergies, EffectiveRules, helper.Translation, monitor);
        facilities = new FacilityService(scheduler, Data);
        Sync = new MultiplayerSyncService(helper.Multiplayer, Execute, Apply);
    }

    public ModConfig EffectiveRules() => Sync.Current?.Rules ?? options();

    public void Bind()
    {
        var events = helper.Events;
        events.GameLoop.GameLaunched += (_, _) =>
        {
            cloudy = helper.ModRegistry.IsLoaded("leclair.cloudyskies");
            VillageEvents.Register();
            GameLocation.RegisterTileAction(FacilityService.ActionKey, Open);
        };
        events.GameLoop.DayStarted += (_, _) =>
        {
            if (Sync.Current == null) gameplay.Clear();
            if (Context.IsMainPlayer)
            {
                scheduler.Start();
                Publish();
            }
            else if (Sync.Current is { } packet) Apply(packet);
            else { Effects.ClearLocal(); Sync.Poll(); }
        };
        events.GameLoop.OneSecondUpdateTicked += (_, _) =>
        {
            if (!Context.IsWorldReady) return;
            Sync.Poll();
            // Net farmer data can arrive after the SMAPI snapshot. Recheck the personal
            // mastery bonus when that player's journal actually arrives.
            if (Sync.Current is { } packet && ReadJournalStamp() != journalStamp.Value)
                PersonalEffects(packet);
        };
        events.GameLoop.TimeChanged += (_, _) => RefreshSites();
        events.World.BuildingListChanged += (_, e) =>
        {
            if (Context.IsWorldReady && e.Location == Game1.getFarm()) RefreshSites();
        };
        events.Multiplayer.PeerConnected += (_, e) => Sync.OnPeerConnected(e);
        events.Multiplayer.ModMessageReceived += (_, e) => Sync.Receive(e);
        events.GameLoop.UpdateTicking += (_, _) => { if (Context.IsWorldReady) gameplay.BeforeTick(); };
        events.GameLoop.UpdateTicked += (_, _) => { if (Context.IsWorldReady) gameplay.AfterTick(); };
        events.World.NpcListChanged += (_, e) =>
        {
            if (Context.IsWorldReady && Sync.Current != null) gameplay.OnNpcsChanged(e);
        };
        events.Display.RenderedWorld += (_, e) => renderer.Value.Draw(e, Sync.Current?.Reading, cloudy);
        events.Player.Warped += (_, e) =>
        {
            if (e.IsLocalPlayer && e.NewLocation is MineShaft && Sync.Current is { } packet &&
                packet.Reading.Signs.Values.Any(s => s.Site.Level > 0 && s.OmenId != null && Data[s.OmenId].World.MineReport))
                Game1.addHUDMessage(new HUDMessage(Effects.MineReport()));
        };
        events.GameLoop.ReturnedToTitle += (_, _) =>
        {
            renderer.Value.Clear();
            gameplay.Clear();
            Sync.ResetScreen();
            journalStamp.Value = null;
            if (Context.ScreenId == 0) scheduler.Reset();
        };
    }

    private bool Open(GameLocation location, string[] args, Farmer who, Point tile)
    {
        if (location != Game1.getFarm() || who != Game1.player ||
            location.getBuildingAt(tile.ToVector2()) is not { } building ||
            !FengshuiEvaluator.Identify(building, out var domain, out _)) return false;
        RefreshSites();
        if (Sync.Current is not { } shown)
        {
            Game1.showRedMessage(helper.Translation.Get("ui.wait"));
            return true;
        }
        var site = shown.Reading.Signs[domain].Site;
        if (site.Level == 0 || site.TileX != building.tileX.Value || site.TileY != building.tileY.Value)
        {
            Game1.showRedMessage(helper.Translation.Get("error.primary"));
            return true;
        }
        ScrollRequested?.Invoke(building, domain, shown);
        Sync.Submit(shown, domain, RitualAction.Read);
        return true;
    }

    private RitualResult Execute(Farmer who, RitualRequest request)
    {
        RefreshSites();
        if (Sync.Current is not { } packet) return MultiplayerSyncService.Rejected(request, "ui.wait");
        var result = facilities.Execute(who, request, packet);
        if (result.Succeeded && request.Action != RitualAction.Read)
        {
            Publish();
            result.Revision = Sync.Current!.Reading.Revision;
        }
        return result;
    }

    public void RefreshSites()
    {
        if (Context.IsWorldReady && Context.IsMainPlayer && scheduler.RefreshSites()) Publish();
    }

    public void RulesChanged()
    {
        if (!Context.IsMainPlayer || scheduler.Read() == null) return;
        scheduler.RulesChanged();
        Publish();
    }

    private void Publish()
    {
        if (!Context.IsMainPlayer || scheduler.Read() == null) return;
        Effects.SettleWorld(options());
        var day = scheduler.Read()!;
        // The menu must retain the exact prices it displayed even if GMCM edits the
        // live config before another player confirms a ritual.
        var rules = JsonSerializer.Deserialize<ModConfig>(JsonSerializer.Serialize(options()))!;
        Sync.Publish(new SyncPacket
        {
            ProtocolVersion = OmenProtocol.Version, SaveId = Game1.uniqueIDForThisGame, Reading = day,
            ActiveSynergies = synergies.Evaluate(day).Select(s => s.Id).ToArray(), Rules = rules
        });
    }

    private string? ReadJournalStamp() =>
        Game1.player.modData.TryGetValue(AlmanacRecord.StorageKey, out var raw) ? raw : null;

    public IReadOnlyList<SynergyDefinition> Active(SyncPacket packet) =>
        Data.Synergies.Where(s => packet.ActiveSynergies.Contains(s.Id, StringComparer.Ordinal)).ToArray();

    private void PersonalEffects(SyncPacket packet)
    {
        journalStamp.Value = ReadJournalStamp();
        Effects.SyncLocal(packet.Reading, AlmanacRecord.Load(Game1.player), Active(packet));
    }

    private void Apply(SyncPacket packet)
    {
        PersonalEffects(packet);
        var active = Active(packet);
        gameplay.Configure(active);
        VillageEvents.Apply(packet, Data, active, helper.Translation.Get("hud.festival"));
    }

    public bool ForceFestival()
    {
        if (!scheduler.Start(true)) return false;
        Publish();
        return true;
    }

    public bool DebugCast(Domain domain)
    {
        if (scheduler.Read() is not { } day || !scheduler.TryChange(day.Day, day.Revision, next =>
            scheduler.Reroll(domain, next.Signs[domain], Bias.None, false, true))) return false;
        Publish();
        return true;
    }
}
