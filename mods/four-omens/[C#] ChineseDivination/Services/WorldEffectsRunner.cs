using ChineseDivination.Models;
using Microsoft.Xna.Framework;
using StardewValley;
using StardewModdingAPI;
using StardewValley.TerrainFeatures;

namespace ChineseDivination.Services;

internal static class WorldEffectsRunner
{
    public const string SpotKey = EffectEngine.Prefix + "SpotDay";

    public static void Apply(WorldEffects effect, float amp, int extraSpots, Random random)
    {
        if (!Context.IsMainPlayer || !Context.IsWorldReady) return;
        var farm = Game1.getFarm();
        int Scale(double value) => (int)Math.Round(value * amp, MidpointRounding.AwayFromZero);
        if (effect.Hay > 0) farm.tryToAddHay(Scale(effect.Hay));
        if (effect.Water || effect.MatureFraction > 0)
        {
            var crops = new List<Crop>();
            foreach (var pair in farm.terrainFeatures.Pairs)
            {
                if (pair.Value is not HoeDirt soil) continue;
                if (effect.Water && soil.state.Value == HoeDirt.dry) soil.state.Value = HoeDirt.watered;
                if (effect.MatureFraction > 0 && soil.crop is { } crop && CanMature(crop) && crop.IsInSeason(farm) &&
                    (!crop.isWildSeedCrop() || !farm.objects.ContainsKey(pair.Key)))
                    crops.Add(crop);
            }
            foreach (var crop in Sample(crops, Scale(crops.Count * effect.MatureFraction), random))
            {
                crop.growCompletely();
                // Seasonal seeds become a forage object through the game's maturity branch.
                if (crop.isWildSeedCrop()) crop.newDay(HoeDirt.dry);
            }
        }
        if (effect.FurnaceMinutes > 0)
        {
            foreach (var machine in farm.objects.Values.ToArray())
                if (machine.QualifiedItemId is "(BC)13" or "(BC)HeavyFurnace" &&
                    machine.heldObject.Value != null && machine.MinutesUntilReady > 0 && !machine.readyForHarvest.Value)
                    machine.minutesElapsed(Scale(effect.FurnaceMinutes));
        }
        if (effect.Spots > 0)
            PlaceSpots(farm, Scale(effect.Spots) + extraSpots, random);
    }

    internal static bool CanMature(Crop c) => !c.dead.Value && !c.forageCrop.Value && c.phaseDays.Count > 0 &&
        (c.currentPhase.Value < c.phaseDays.Count - 1 || (c.fullyGrown.Value && c.dayOfCurrentPhase.Value > 0));

    private static void PlaceSpots(Farm farm, int count, Random rng)
    {
        var tiles = new List<Vector2>();
        var layer = farm.Map.Layers[0];
        for (int y = 0; y < layer.LayerHeight; y++)
        for (int x = 0; x < layer.LayerWidth; x++)
        {
            var pos = new Vector2(x, y);
            if (farm.doesTileHaveProperty(x, y, "Diggable", "Back") != null && farm.CanItemBePlacedHere(pos) &&
                !farm.IsTileOccupiedBy(pos) && !farm.terrainFeatures.ContainsKey(pos) && !farm.isWaterTile(x, y) &&
                !farm.isBehindBush(pos) && !farm.IsNoSpawnTile(pos)) tiles.Add(pos);
        }
        foreach (var tile in Sample(tiles, count, rng))
        {
            var spot = ItemRegistry.Create<StardewValley.Object>("(O)590");
            spot.TileLocation = tile;
            spot.modData[SpotKey] = Game1.Date.TotalDays.ToString();
            farm.objects.Add(tile, spot);
        }
    }

    private static IEnumerable<T> Sample<T>(List<T> pool, int count, Random rng)
    {
        for (int i = 0; i < Math.Min(pool.Count, count); i++)
        {
            int j = rng.Next(i, pool.Count);
            (pool[i], pool[j]) = (pool[j], pool[i]);
            yield return pool[i];
        }
    }
}
