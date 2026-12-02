using ChineseDivination.Models;
using StardewModdingAPI;

namespace ChineseDivination.Services;

internal sealed class DataRepository
{
    private readonly Dictionary<string, OmenDefinition> byId;
    private readonly Dictionary<Domain, OmenDefinition[]> byDomain;
    public IReadOnlyList<OmenDefinition> Omens { get; }
    public IReadOnlyList<SynergyDefinition> Synergies { get; }
    public OmenDefinition this[string id] => byId[id];
    public IReadOnlyList<OmenDefinition> Pool(Domain domain) => byDomain[domain];

    public DataRepository(IModHelper helper) : this(
        helper.Data.ReadJsonFile<OmenDefinition[]>("assets/omens.json") ?? throw Error("缺少 omens.json"),
        helper.Data.ReadJsonFile<SynergyDefinition[]>("assets/synergies.json") ?? throw Error("缺少 synergies.json"))
    { }

    internal DataRepository(OmenDefinition[] omens, SynergyDefinition[] synergies)
    {
        ValidateIds(omens.Select(o => o.Id), "omens.json");
        ValidateIds(synergies.Select(s => s.Id), "synergies.json");
        foreach (var o in omens)
        {
            if (!Enum.IsDefined(typeof(Domain), o.Domain) || o.MinLevel is < 1 or > 3 ||
                new[] { o.Name, o.Quote, o.Source, o.Reading }.Any(string.IsNullOrWhiteSpace) ||
                !Uri.TryCreate(o.SourceUrl, UriKind.Absolute, out var url) || url.Scheme is not ("https" or "http") ||
                o.Tags.Length == 0 || o.Tags.Any(t => !Enum.IsDefined(typeof(OmenTag), t)))
                throw Error(o.Id + " 的占辞、等级、出处或标签无效");
            ValidateEffects(o.Id, o.Buffs, o.World);
            if (o.Auspicious ? !o.World.HasMutation && !o.Buffs.Values.Any(n => n > 0) : !o.Buffs.Values.Any(n => n < 0))
                throw Error(o.Id + " 缺少与吉凶相符的效果");
        }
        Omens = omens.OrderBy(o => o.Id, StringComparer.Ordinal).ToArray();
        byId = Omens.ToDictionary(o => o.Id, StringComparer.Ordinal);
        byDomain = Enum.GetValues<Domain>().ToDictionary(d => d, d => Omens.Where(o => o.Domain == d).ToArray());
        foreach (var (domain, pool) in byDomain)
        {
            if (pool.Length < 5 || pool.Count(o => o.MinLevel == 1 && o.Auspicious) < 2 ||
                !pool.Any(o => o.MinLevel == 1 && !o.Auspicious) || !pool.Any(o => o.MinLevel == 2) ||
                !pool.Any(o => o.MinLevel == 3 && o.Auspicious) || !pool.Any(o => o.MinLevel == 3 && !o.Auspicious))
                throw Error(domain + " 的基础、进阶或传说事件池不全");
        }
        foreach (var s in synergies)
        {
            if (string.IsNullOrWhiteSpace(s.Name) || string.IsNullOrWhiteSpace(s.Description) ||
                s.RequiredSigns.Any(p => !Enum.IsDefined(typeof(Domain), p.Key) || !Enum.IsDefined(typeof(Sign), p.Value)) ||
                s.RequiredActiveCount is < 0 or > 4 || s.MinAuspicious is < 0 or > 4 || s.MinInauspicious is < 0 or > 4 ||
                Math.Max(s.MinAuspicious, s.RequiredSigns.Values.Count(v => v == Sign.Auspicious)) +
                Math.Max(s.MinInauspicious, s.RequiredSigns.Values.Count(v => v == Sign.Inauspicious)) > 4 ||
                (s.RequiredActiveCount == 0 && s.RequiredSigns.Count == 0 && s.MinAuspicious + s.MinInauspicious == 0))
                throw Error(s.Id + " 的共鸣条件无效");
            ValidateEffects(s.Id, s.Buffs, s.World);
            var m = s.Mechanics;
            if (!float.IsFinite(m.ToolStaminaCostMultiplier) || m.ToolStaminaCostMultiplier <= 0 ||
                !double.IsFinite(m.MineShadowDropChance) || m.MineShadowDropChance is < 0 or > 1 ||
                m.MineShadowDropCount < 0 || (m.MineShadowDropChance > 0 &&
                (string.IsNullOrWhiteSpace(m.MineShadowDropItem) || m.MineShadowDropCount == 0)))
                throw Error(s.Id + " 的共鸣效果无效");
        }
        Synergies = synergies;
    }

    private static void ValidateIds(IEnumerable<string> ids, string file)
    {
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (string id in ids)
            if (string.IsNullOrWhiteSpace(id) || !seen.Add(id)) throw Error($"{file} 的 ID 为空或重复：{id}");
    }

    private static void ValidateEffects(string id, Dictionary<Stat, float> buffs, WorldEffects world)
    {
        if (buffs.Any(p => !Enum.IsDefined(typeof(Stat), p.Key) || !float.IsFinite(p.Value)) ||
            world.Spots < 0 || world.Hay < 0 || world.FurnaceMinutes < 0 ||
            !double.IsFinite(world.MatureFraction) || world.MatureFraction is < 0 or > 1)
            throw Error(id + " 的效果参数无效");
    }

    private static InvalidDataException Error(string reason) => new("四象数据错误：" + reason);
}
