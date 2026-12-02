using ChineseDivination.Integrations;
using ChineseDivination.Models;
using ChineseDivination.Services;
using ChineseDivination.UI;
using StardewModdingAPI;
using StardewValley;

namespace ChineseDivination;

public sealed class ModEntry : Mod
{
    private ModConfig config = null!;
    private OmenSession session = null!;

    public override void Entry(IModHelper helper)
    {
        config = helper.ReadConfig<ModConfig>();
        config.Normalize();
        session = new OmenSession(helper, Monitor, () => config);
        IScrollPresenter scroll = new ScrollPresenter(session, helper.Translation);
        session.ScrollRequested += scroll.Open;
        session.Sync.Completed += scroll.ShowResult;
        session.Bind();

        helper.Events.GameLoop.GameLaunched += (_, _) =>
        {
            GameQueries.Register(ModManifest.UniqueID, () => session.Sync.Current);
            ContentTokens.Register(helper, ModManifest, () => session.Sync.Current);
            ConfigMenu.Register(helper, ModManifest, () => config, v => config = v, session.RulesChanged);
        };
        helper.ConsoleCommands.Add("div_status", T("cmd.status"), (_, _) => Status());
        helper.ConsoleCommands.Add("div_reroll", T("cmd.reroll"), (_, args) =>
        {
            if (args.Length != 1 || !GameQueries.DomainArg(args[0], out var domain))
            { Log(T("cmd.reroll.usage")); return; }
            if (HostReady() && session.DebugCast(domain)) Status();
        });
        helper.ConsoleCommands.Add("div_festival", T("cmd.festival"), (_, _) =>
        {
            if (HostReady() && session.ForceFestival()) Status();
        });
        helper.ConsoleCommands.Add("div_unlock_almanac", T("cmd.unlock"), (_, _) =>
        {
            if (session.Sync.Current == null) { Log(T("ui.wait")); return; }
            var book = AlmanacRecord.Load(Game1.player);
            book.UnlockAll(session.Data.Omens);
            book.Save(Game1.player);
            Status();
        });
    }

    private string T(string key, object? values = null) => Helper.Translation.Get(key, values);
    private string Yes(bool value) => T(value ? "status.yes" : "status.no");
    private void Log(string text) => Monitor.Log(text, LogLevel.Info);

    private bool HostReady()
    {
        if (!Context.IsWorldReady || session.Sync.Current == null) { Log(T("ui.wait")); return false; }
        if (Context.IsMainPlayer) return true;
        Log(T("cmd.host"));
        return false;
    }

    private void Status()
    {
        if (session.Sync.Current is not { } packet) { Log(T("ui.wait")); return; }
        var day = packet.Reading;
        var book = AlmanacRecord.Load(Game1.player);
        var data = session.Data;
        Log(T("status.summary", new { day = day.Day, role = T(Context.IsMainPlayer ? "status.host" : "status.client"),
            festival = Yes(day.Festival), resolve = book.Resolve, known = book.Unlocked(data.Omens), total = data.Omens.Count })
            + $"  [rev {day.Revision}]");
        foreach (Domain d in Enum.GetValues<Domain>())
        {
            var s = day.Signs[d];
            var omen = s.OmenId == null ? null : data[s.OmenId];
            string title = omen == null ? T("status.none") : $"{omen.Id} · " +
                T("ui.omen", new { polarity = T(omen.Auspicious ? "polarity.good" : "polarity.bad"), name = omen.Name });
            Log(T("status.domain", new { domain = session.Effects.Label(d), level = s.Site.Level,
                state = T(omen == null ? "ui.dormant" : "status.active"), favored = Yes(s.Site.Favored),
                amp = session.Effects.Amp(d, s.Site, book).ToString("0.##"), omen = title,
                mutated = Yes(s.WorldMutationApplied) }));
        }
        var names = session.Active(packet).Select(s => s.Name).ToArray();
        Log(T("status.synergies", new { names = names.Length == 0 ? T("status.none") : string.Join(" · ", names) }));
    }
}
