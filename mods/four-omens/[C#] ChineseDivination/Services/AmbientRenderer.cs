using ChineseDivination.Models;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using StardewModdingAPI.Events;
using StardewValley;

namespace ChineseDivination.Services;

internal sealed class AmbientRenderer
{
    private static readonly Color[] Colors = { new(247, 176, 68), new(192, 243, 234), new(255, 119, 63), new(133, 139, 255) };
    private Texture2D? halo;
    private (int Day, int Revision, int X, int Y)? waterKey;
    private Vector2? reflection;

    public void Clear() { halo?.Dispose(); halo = null; waterKey = null; reflection = null; }

    public void Draw(RenderedWorldEventArgs e, DailyReading? day, bool cloudySkies)
    {
        if (day == null || Game1.currentLocation != Game1.getFarm()) return;
        var farm = Game1.getFarm();
        halo ??= MakeHalo();
        float t = (float)Game1.currentGameTime.TotalGameTime.TotalSeconds;
        bool Visible(Domain d) => day.Signs[d].OmenId != null && day.Signs[d].Site.Level > 0;
        bool tint = !cloudySkies && (Visible(Domain.CloudQi) || Visible(Domain.Celestial));
        if (tint)
        {
            var color = Visible(Domain.CloudQi) ? Colors[1] : Colors[2];
            e.SpriteBatch.Draw(Game1.staminaRect, new Rectangle(0, 0, Game1.viewport.Width, Game1.viewport.Height),
                color * (.034f + .009f * MathF.Sin(t * .35f)));
        }
        foreach (var (d, state) in day.Signs)
        {
            var site = state.Site;
            if (site.Level == 0 || state.OmenId == null) continue;
            var pos = Game1.GlobalToLocal(new Vector2(site.TileX * 64 + 64, site.TileY * 64 - 46));
            Glow(pos, Colors[(int)d], 2.5f + .35f * MathF.Sin(t * 2 + site.TileX));
            for (int k = 0; k < 3; k++)
            {
                float angle = t + k * 2.0944f;
                Glow(pos + new Vector2(MathF.Cos(angle) * 23, MathF.Sin(angle) * 7), Colors[(int)d], .4f);
            }
            if (d != Domain.Starlight || !site.Favored || !Game1.isDarkOut(farm)) continue;
            var key = (day.Day, day.Revision, site.TileX, site.TileY);
            if (waterKey != key)
            {
                waterKey = key;
                var ring = FengshuiEvaluator.Ring(new(site.TileX, site.TileY, 2, 2));
                reflection = ring.Where(p => farm.isTileOnMap(p.ToVector2()) && farm.isWaterTile(p.X,p.Y))
                    .OrderBy(p => Vector2.DistanceSquared(p.ToVector2(), new(site.TileX + .5f, site.TileY + .5f)))
                    .Select(p => (Vector2?)(p.ToVector2() * 64 + new Vector2(32))).FirstOrDefault();
            }
            if (reflection is Vector2 water)
                for (int k = 0; k < 4; k++)
                    Glow(Game1.GlobalToLocal(water) + new Vector2(MathF.Sin(t + k * 2) * 16, k * 3 - 5), Colors[3], .45f);
        }
        if (day.Signs[Domain.LeyLine].OmenId == null || day.Signs[Domain.LeyLine].Site.Level == 0) return;
        var view = Game1.viewport;
        string stamp = day.Day.ToString();
        for (int y = Math.Max(0, view.Y / 64); y <= (view.Y + view.Height) / 64; y++)
        for (int x = Math.Max(0, view.X / 64); x <= (view.X + view.Width) / 64; x++)
        {
            var tile = new Vector2(x, y);
            if (farm.objects.TryGetValue(tile, out var obj) && obj.modData.TryGetValue(WorldEffectsRunner.SpotKey,
                    out var date) && date == stamp)
                Glow(Game1.GlobalToLocal(tile * 64 + new Vector2(32)), Colors[0], 1.1f);
        }
        void Glow(Vector2 pos, Color color, float scale) => e.SpriteBatch.Draw(halo, pos, null, color * .8f,
            0, new Vector2(16), scale, SpriteEffects.None, 1);
    }

    private static Texture2D MakeHalo()
    {
        var texture = new Texture2D(Game1.graphics.GraphicsDevice, 32, 32);
        var pixels = new Color[1024];
        for (int i = 0; i < pixels.Length; i++)
        {
            float distance = new Vector2(i % 32 - 15.5f, i / 32 - 15.5f).Length() / 16;
            pixels[i] = Color.White * MathF.Pow(Math.Max(0, 1 - distance), 2);
        }
        texture.SetData(pixels);
        return texture;
    }
}
