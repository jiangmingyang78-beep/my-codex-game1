using System.Globalization;
using ChineseDivination.Models;
using Microsoft.Xna.Framework;
using StardewModdingAPI;
using StardewValley;
using StardewValley.Buildings;

namespace ChineseDivination.Services;

internal sealed class FacilityService
{
    public const string ActionKey = EffectEngine.ModId + ".Read";
    private readonly OmenScheduler scheduler;
    private readonly DataRepository data;

    public FacilityService(OmenScheduler scheduler, DataRepository data) =>
        (this.scheduler, this.data) = (scheduler, data);

    // The caller supplies the farmer resolved from the connection. Calls are serialized
    // on the host game thread and the snapshot revision is compared again at commit.
    public RitualResult Execute(Farmer who, RitualRequest request, SyncPacket packet)
    {
        var result = new RitualResult
        {
            ProtocolVersion = OmenProtocol.Version, SaveId = packet.SaveId, Day = packet.Reading.Day,
            Revision = packet.Reading.Revision, RequestId = request.RequestId, MessageKey = "error.stale"
        };
        if (!Context.IsMainPlayer || !request.Matches(packet)) return result;
        var farm = Game1.getFarm();
        var building = farm.getBuildingAt(new Vector2(request.X, request.Y));
        if (who.currentLocation != farm || building == null ||
            !FengshuiEvaluator.Identify(building, out var domain, out var level) || domain != request.Domain ||
            building.tileX.Value != request.X || building.tileY.Value != request.Y ||
            !new Rectangle(request.X - 2, request.Y - 2, building.tilesWide.Value + 4, building.tilesHigh.Value + 4)
                .Contains(who.TilePoint))
        {
            result.MessageKey = "error.distance";
            return result;
        }
        var state = packet.Reading.Signs[domain];
        if (state.Site.TileX != request.X || state.Site.TileY != request.Y || state.Site.Level != level)
        {
            result.MessageKey = "error.primary";
            return result;
        }

        var book = AlmanacRecord.Load(who);
        if (request.Action == RitualAction.Read)
        {
            if (book.Observe(request.Day, domain, state)) book.Save(who);
            result.Succeeded = true;
            result.MessageKey = "";
            return result;
        }

        result.Succeeded = scheduler.TryChange(request.Day, request.Revision, next =>
        {
            var sign = next.Signs[domain];
            if (request.Action == RitualAction.Accept)
            {
                if (sign.OmenId == null || !book.TryAccept(sign, data[sign.OmenId], who.UniqueMultiplayerID))
                    return Reject("error.accept");
                result.MessageKey = "hud.accept";
                result.Arguments["resolve"] = book.Resolve.ToString(CultureInfo.InvariantCulture);
            }
            else
            {
                string? error = Cast(who, building, request, sign, book, packet.Rules);
                if (error != null) return Reject(error);
                result.MessageKey = "hud.rolled";
                result.Arguments["name"] = data[sign.OmenId!].Name;
            }
            book.Observe(request.Day, domain, sign);
            book.Save(who);
            return true;
        });
        result.Revision = scheduler.Read()?.Revision ?? result.Revision;
        return result;

        bool Reject(string key)
        {
            result.MessageKey = key;
            return false;
        }
    }

    private string? Cast(Farmer who, Building building, RitualRequest request, ActiveDomainState sign,
        AlmanacRecord book, ModConfig rules)
    {
        var d = request.Domain;
        var site = sign.Site;
        var tier = rules.Tier(site.Level);
        bool decree = request.Action == RitualAction.Decree;
        int count = sign.OmenId == null ? 2 : 1;
        int stamina = site.StaminaCost(d, tier, book.Discount(data.Omens));
        string basic = ModConfig.BaseOffering(site.Level);
        var ledger = RitualLedger.Read(building, d);
        if (decree)
        {
            if (book.Resolve < 3) return "error.resolve";
        }
        else
        {
            if (ledger.Remaining(request.Day, site.Cooldown(d, tier), tier.Casts) == 0)
                return "error.cooldown";
            if (who.Stamina < stamina || who.Items.CountId(basic) < count ||
                (request.Offering != null && who.Items.CountId(request.Offering) < count))
                return "error.payment";
        }
        if (!scheduler.Reroll(d, sign, ModConfig.OfferingBias(request.Offering), decree, false))
            return "error.locked";

        if (decree) book.SpendResolve();
        else
        {
            who.Items.ReduceId(basic, count);
            if (request.Offering != null) who.Items.ReduceId(request.Offering, count);
            float before = who.Stamina;
            who.stamina = before - stamina;
            if (stamina > 0) who.checkForExhaustion(before);
            ledger.Record(building, d, request.Day);
        }
        return null;
    }
}
