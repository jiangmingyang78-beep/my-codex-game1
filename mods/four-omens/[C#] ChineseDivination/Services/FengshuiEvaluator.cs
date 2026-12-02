using ChineseDivination.Models;
using Microsoft.Xna.Framework;
using StardewValley;
using StardewValley.Buildings;
using StardewValley.TerrainFeatures;

namespace ChineseDivination.Services;

internal sealed class FengshuiEvaluator
{
    private static readonly Dictionary<string, (Domain Domain, int Level)> Types = MakeTypes();

    private static Dictionary<string, (Domain, int)> MakeTypes()
    {
        var result = new Dictionary<string, (Domain, int)>(StringComparer.Ordinal);
        var names = new[] { "Seismoscope", "WindCrow", "Sundial", "Armillary" };
        foreach (Domain d in Enum.GetValues<Domain>())
            for (int lv = 1; lv <= 3; lv++)
                result.Add($"Divination.{names[(int)d]}.Lv{lv}", (d, lv));
        return result;
    }

    public static bool Identify(Building building, out Domain domain, out int level)
    {
        domain = default;
        level = 0;
        if (building.daysOfConstructionLeft.Value > 0 || building.daysUntilUpgrade.Value > 0 ||
            !Types.TryGetValue(building.buildingType.Value, out var type)) return false;
        (domain, level) = type;
        return true;
    }

    public Dictionary<Domain, FacilitySite> Survey(Farm farm)
    {
        var result = Enum.GetValues<Domain>().ToDictionary(d => d, _ => new FacilitySite());
        foreach (var b in farm.buildings)
        {
            if (!Identify(b, out var d, out int level)) continue;
            // Old/modded saves may contain two instruments. Prefer the highest completed tier.
            var current = result[d];
            if (level < current.Level || (level == current.Level &&
                (b.tileY.Value, b.tileX.Value).CompareTo((current.TileY, current.TileX)) >= 0)) continue;
            result[d] = Evaluate(farm, b, d, level);
        }
        return result;
    }

    public FacilitySite Evaluate(Farm farm, Building b, Domain d, int level)
    {
        var bounds = new Rectangle(b.tileX.Value, b.tileY.Value, b.tilesWide.Value, b.tilesHigh.Value);
        var ring = Ring(bounds).Where(p => farm.isTileOnMap(p.ToVector2()));
        bool favored = d switch
        {
            Domain.CloudQi or Domain.Celestial => !ring.Any(p => HasCanopy(farm, p)),
            Domain.Starlight => ring.Any(p => farm.isWaterTile(p.X, p.Y)),
            Domain.LeyLine => ring.Any(p => HasRockOrCliff(farm, p)),
            _ => throw new ArgumentOutOfRangeException(nameof(d))
        };
        return new FacilitySite { Level = level, TileX = bounds.X, TileY = bounds.Y, Favored = favored };
    }

    internal static IEnumerable<Point> Ring(Rectangle footprint)
    {
        for (int y = footprint.Top - 3; y < footprint.Bottom + 3; y++)
            for (int x = footprint.Left - 3; x < footprint.Right + 3; x++)
                if (!footprint.Contains(x, y)) yield return new Point(x, y);
    }

    private static bool HasCanopy(Farm farm, Point tile)
    {
        if (!farm.terrainFeatures.TryGetValue(tile.ToVector2(), out var feature)) return false;
        return feature switch
        {
            Tree tree => !tree.stump.Value && tree.growthStage.Value >= 4,
            FruitTree fruit => !fruit.stump.Value && fruit.growthStage.Value >= 3,
            _ => false
        };
    }

    private static bool HasRockOrCliff(Farm farm, Point tile)
    {
        int x = tile.X, y = tile.Y;
        if (farm.objects.TryGetValue(tile.ToVector2(), out var obj) && obj.IsBreakableStone()) return true;
        foreach (var clump in farm.resourceClumps)
            if (clump.parentSheetIndex.Value is 622 or 672 or 752 or 754 or 756 or 758 &&
                clump.getBoundingBox().Contains(x * Game1.tileSize + 32, y * Game1.tileSize + 32)) return true;

        // A painted cliff has no terrain-feature instance. Honor map metadata, including
        // blocked stone faces, but never count a walkable stone path or the edge of the map.
        string? type = farm.doesTileHaveProperty(x, y, "Type", "Buildings");
        string? ground = farm.doesTileHaveProperty(x, y, "Type", "Back");
        if (type == "Cliff" || ground == "Cliff" || farm.doesTileHaveProperty(x, y, "Cliff", "Buildings") != null ||
            farm.doesTileHaveProperty(x, y, "Cliff", "Back") != null) return true;
        return (type == "Stone" || ground == "Stone") && farm.getTileIndexAt(x, y, "Buildings") >= 0 &&
            farm.doesTileHaveProperty(x, y, "Passable", "Buildings") == null;
    }
}
