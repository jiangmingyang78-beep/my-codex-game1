using ChineseDivination.Models;
using ChineseDivination.Services;
using StardewModdingAPI;
using StardewValley;
using StardewValley.Buildings;

namespace ChineseDivination.UI;

internal enum Ink { Text, Heading, Good, Bad, Muted }
internal sealed record ScrollRow(string Text, Ink Ink = Ink.Text, RitualAction? Action = null, string? Offering = null);

internal sealed class ScrollContent
{
    private readonly OmenSession session;
    private readonly ITranslationHelper translations;
    public ScrollContent(OmenSession session, ITranslationHelper translations)
        => (this.session, this.translations) = (session, translations);

    public string T(string key, object? values = null) => translations.Get(key, values);
    private string Polarity(OmenDefinition omen) => T(omen.Auspicious ? "polarity.good" : "polarity.bad");
    private string Quote(OmenDefinition omen) => T("ui.quote", new { quote = omen.Quote, source = omen.Source });

    public List<ScrollRow> Build(SyncPacket packet, Domain domain, Building building, bool journal)
    {
        var book = AlmanacRecord.Load(Game1.player);
        if (journal) return Journal(book);
        var state = packet.Reading.Signs[domain];
        var site = state.Site;
        if (site.Level == 0 || site.TileX != building.tileX.Value || site.TileY != building.tileY.Value)
            return new() { new(T("ui.missing"), Ink.Muted) };

        var options = packet.Rules;
        var tier = options.Tier(site.Level);
        float multiplier = site.Amplifier(domain, options, book.Complete(session.Data.Pool(domain)));
        string place = domain == Domain.CloudQi
            ? (tier.CooldownDays == 1 ? "site.CloudQi.luck" : "site.CloudQi.cooldown")
            : "site." + domain;
        var rows = new List<ScrollRow>
        {
            new(T("ui.site", new { domain = session.Effects.Label(domain), level = site.Level,
                amp = multiplier.ToString("0.##"), resolve = book.Resolve }), Ink.Heading),
            new(T(site.Favored ? place : "site.none"), site.Favored ? Ink.Good : Ink.Muted)
        };
        var omen = state.OmenId == null ? null : session.Data[state.OmenId];
        if (omen == null) rows.Add(new(T("ui.dormant"), Ink.Muted));
        else
        {
            rows.Add(new(T("ui.omen", new { polarity = Polarity(omen), name = omen.Name }),
                omen.Auspicious ? Ink.Good : Ink.Bad));
            rows.Add(new(Quote(omen)));
            rows.Add(new(omen.Reading));
            if (omen.Buffs.Count > 0)
                rows.Add(new(string.Join("   ", omen.Buffs.Select(kv =>
                    $"{session.Effects.StatLabel(kv.Key)} {kv.Value * multiplier:+0.##;-0.##;0}"))));
            if (omen.World.MineReport) rows.Add(new(session.Effects.MineReport()));
        }
        foreach (var combo in session.Active(packet).Where(c => SynergyService.CanDisplay(c, packet.Reading)))
        {
            rows.Add(new(T("ui.resonance", new { name = combo.Name }), Ink.Heading));
            rows.Add(new(combo.Description));
        }
        if (state.AcceptedBy.HasValue) { rows.Add(new(T("ui.accepted"), Ink.Muted)); return rows; }
        if (omen == null && !(site.Level == 3 && options.AllowLv3AwakenDormant))
        { rows.Add(new(T("ui.inactive"), Ink.Muted)); return rows; }

        int count = omen == null ? 2 : 1;
        int days = site.Cooldown(domain, tier);
        int left = RitualLedger.Read(building, domain).Remaining(packet.Reading.Day, days, tier.Casts);
        int discount = book.Discount(session.Data.Omens);
        rows.Add(new(T("ui.cost", new { stamina = site.StaminaCost(domain, tier, discount),
            item = ItemRegistry.Create(ModConfig.BaseOffering(site.Level)).DisplayName, count })));
        rows.Add(new(T("ui.quota", new { left, total = tier.Casts, days, discount })));
        if (left > 0)
        {
            rows.Add(new(T(omen == null ? "ui.awaken" : "ui.cast"), Action: RitualAction.Cast));
            foreach (string id in new[] { "(O)82", "(O)769", "(O)62", "(O)393" })
            {
                var element = T(ModConfig.OfferingBias(id) == Bias.Fire ? "element.fire" : "element.waterwood");
                rows.Add(new(T("ui.offering", new { element, item = ItemRegistry.Create(id).DisplayName,
                    count, weight = options.OfferingWeight.ToString("0.##") }), Action: RitualAction.Cast, Offering: id));
            }
        }
        if (omen is { Auspicious: false } && !state.Rerolled)
            rows.Add(new(T("ui.accept"), Action: RitualAction.Accept));
        if (omen != null)
            rows.Add(book.Resolve >= 3 ? new(T("ui.decree"), Action: RitualAction.Decree)
                : new(T("ui.decree-progress", new { resolve = book.Resolve }), Ink.Muted));
        return rows;
    }

    private List<ScrollRow> Journal(AlmanacRecord book)
    {
        var catalog = session.Data.Omens;
        var rows = new List<ScrollRow> { new(T("journal.summary", new { known = book.Unlocked(catalog),
            total = catalog.Count, discount = book.Discount(catalog), resolve = book.Resolve }), Ink.Heading) };
        foreach (Domain domain in Enum.GetValues<Domain>())
        {
            var pool = session.Data.Pool(domain);
            rows.Add(new(T("journal.domain", new { domain = session.Effects.Label(domain),
                known = book.Unlocked(pool), total = pool.Count }), Ink.Heading));
            if (book.Complete(pool)) rows.Add(new(T("journal.complete"), Ink.Good));
            foreach (var omen in pool.OrderBy(o => o.MinLevel))
            {
                int count = book.Encounters.GetValueOrDefault(omen.Id);
                if (count > 0)
                {
                    rows.Add(new(T("journal.entry", new { name = omen.Name, polarity = Polarity(omen), count }),
                        omen.Auspicious ? Ink.Good : Ink.Bad));
                    rows.Add(new(Quote(omen)));
                }
                else rows.Add(new(T("journal.unknown", new { level = omen.MinLevel }), Ink.Muted));
            }
        }
        return rows;
    }
}
