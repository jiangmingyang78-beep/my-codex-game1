using System.Text;
using ChineseDivination.Models;
using ChineseDivination.Services;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;
using StardewValley;
using StardewValley.Buildings;
using StardewValley.Menus;

namespace ChineseDivination.UI;

internal sealed class DivinationScrollMenu : IClickableMenu
{
    private readonly OmenSession session;
    private readonly ScrollContent content;
    private readonly Building building;
    private readonly Domain domain;
    private readonly SpriteFont chinese;
    private readonly HashSet<char> chineseGlyphs;
    private readonly HashSet<char> uiGlyphs;
    private readonly string title;
    private readonly List<ScrollRow[]> pages = new();
    private readonly List<(Rectangle Bounds, ScrollRow Row)> actions = new();
    private SyncPacket? shown;
    private string? bookStamp;
    private RitualLedger ledger;
    private bool journal, dirty = true, pending;
    private int page, focus = -1;
    private string message = "";
    private string[] statusLines = Array.Empty<string>();
    private Rectangle panel, todayTab, bookTab, previous, next, close;
    private float scale;
    private int lineHeight, bodyY, pad;

    public DivinationScrollMenu(OmenSession session, ScrollContent content, Building building, Domain domain, SyncPacket snapshot)
    {
        this.session = session;
        this.content = content;
        this.building = building;
        this.domain = domain;
        shown = snapshot;
        const string chineseFont = "Fonts/SmallFont.zh-CN";
        chinese = Game1.content.DoesAssetExist<SpriteFont>(chineseFont)
            ? Game1.content.Load<SpriteFont>(chineseFont, LocalizedContentManager.LanguageCode.en)
            : Game1.content.Load<SpriteFont>("Fonts/SmallFont", LocalizedContentManager.LanguageCode.zh);
        chineseGlyphs = chinese.Characters.ToHashSet();
        uiGlyphs = Game1.smallFont.Characters.ToHashSet();
        title = content.T("ui.title", new { domain = session.Effects.Label(domain) });
    }

    public void Refresh(string text) { message = text; dirty = true; }

    private void Layout()
    {
        int w = Math.Min(800, Game1.uiViewport.Width - 16), h = Math.Min(640, Game1.uiViewport.Height - 16);
        var area = new Rectangle((Game1.uiViewport.Width - w) / 2, (Game1.uiViewport.Height - h) / 2, w, h);
        if (panel == area) return;
        panel = area;
        xPositionOnScreen = area.X; yPositionOnScreen = area.Y; width = w; height = h;
        scale = w < 500 || h < 380 ? .72f : w < 620 || h < 450 ? .84f : 1f;
        pad = w < 620 ? 16 : 30;
        lineHeight = (int)Math.Ceiling(Math.Max(chinese.LineSpacing, Game1.smallFont.LineSpacing) * scale) + 6;
        int top = panel.Top + 10;
        todayTab = new(panel.X + pad, top + lineHeight, (w - pad * 2) / 2, lineHeight);
        bookTab = new(todayTab.Right, todayTab.Y, todayTab.Width, lineHeight);
        close = new(panel.Right - pad - 32, top, 32, lineHeight);
        bodyY = todayTab.Bottom + 6;
        int arrowWidth = Math.Min(95, (w - 2 * pad) / 4);
        previous = new(panel.Left + pad, panel.Bottom - lineHeight - 8, arrowWidth, lineHeight);
        next = new(panel.Right - pad - arrowWidth, previous.Y, arrowWidth, lineHeight);
        dirty = true;
    }

    private SpriteFont Font(string text) =>
        text.Any(c => c is >= '\u2e80' and <= '\uffef') ? chinese : Game1.smallFont;

    // A custom font can omit rare characters and have no default glyph. Keep that
    // single character from making the whole scroll impossible to measure or draw.
    private string Drawable(string text, SpriteFont font)
    {
        if (font.DefaultCharacter.HasValue) return text;
        var glyphs = ReferenceEquals(font, chinese) ? chineseGlyphs : uiGlyphs;
        if (text.All(c => c == '\n' || glyphs.Contains(c))) return text;
        char fallback = glyphs.Contains('?') ? '?' : font.Characters[0];
        return new string(text.Select(c => c == '\n' || glyphs.Contains(c) ? c : fallback).ToArray());
    }

    private float WidthOf(string text)
    {
        var font = Font(text);
        return font.MeasureString(Drawable(text, font)).X * scale;
    }

    private IEnumerable<string> Wrap(string text, int available)
    {
        var font = Font(text);
        text = Drawable(text, font);
        var line = new StringBuilder();
        foreach (char c in text)
        {
            if (c == '\n') { yield return line.ToString(); line.Clear(); continue; }
            line.Append(c);
            if (line.Length < 2 || font.MeasureString(line.ToString()).X * scale <= available) continue;
            int breakAt = line.ToString().LastIndexOf(' ', line.Length - 2);
            if (breakAt < 1) breakAt = line.Length - 1;
            yield return line.ToString(0, breakAt);
            string carry = line.ToString(breakAt, line.Length - breakAt).TrimStart();
            line.Clear().Append(carry);
        }
        if (line.Length > 0) yield return line.ToString();
    }

    private void Paginate()
    {
        pages.Clear();
        string status = pending ? content.T("ui.pending") : message;
        statusLines = Wrap(status, panel.Width - 2 * pad).ToArray();
        var rows = shown == null ? new List<ScrollRow> { new(content.T("ui.wait")) }
            : content.Build(shown, domain, building, journal);
        int room = Math.Max(1, (previous.Top - bodyY - 4) / lineHeight);
        // On a small split screen, a long reply belongs in the paged text.
        if (statusLines.Length >= room)
        {
            rows.Insert(0, new(status, Ink.Heading));
            statusLines = Array.Empty<string>();
        }
        var lines = rows.SelectMany(row => Wrap(row.Text, panel.Width - 2 * pad - 12)
            .Select(text => row with { Text = text }));
        pages.AddRange(lines.Chunk(Math.Max(1, room - statusLines.Length)));
        page = Math.Clamp(page, 0, Math.Max(0, pages.Count - 1));
        focus = -1;
    }

    public override void draw(SpriteBatch b)
    {
        Layout();
        var current = session.Sync.Current;
        Game1.player.modData.TryGetValue(AlmanacRecord.StorageKey, out string stamp);
        var usage = RitualLedger.Read(building, domain);
        if (dirty || shown != current || bookStamp != stamp || ledger != usage || pending != session.Sync.RitualPending)
        {
            shown = current; bookStamp = stamp; ledger = usage;
            pending = session.Sync.RitualPending; dirty = false;
            Paginate();
        }
        Fill(b, new(0, 0, Game1.uiViewport.Width, Game1.uiViewport.Height), Color.Black * .45f);
        Fill(b, panel, new(99, 61, 40));
        Fill(b, new(panel.X + 9, panel.Y + 6, panel.Width - 18, panel.Height - 12), new(243, 224, 179));
        for (int side = 0; side < 2; side++)
        {
            int x = side == 0 ? panel.X + 2 : panel.Right - 9;
            Fill(b, new(x, panel.Y, 7, panel.Height), new(179, 123, 66));
            Fill(b, new(x + 2, panel.Y + 1, 2, panel.Height - 2), new(229, 180, 113));
        }
        Text(b, title, panel.X + pad, panel.Y + 10, new(91, 47, 29));
        Button(b, close, "×", false);
        Button(b, todayTab, content.T("ui.today"), !journal);
        Button(b, bookTab, content.T("ui.journal"), journal);
        actions.Clear();
        int y = bodyY;
        if (pages.Count > 0) foreach (var row in pages[page])
        {
            var rect = new Rectangle(panel.X + pad, y, panel.Width - 2 * pad, lineHeight - 2);
            if (row.Action.HasValue && !pending)
            {
                bool selected = rect.Contains(Game1.getMouseX(), Game1.getMouseY()) || actions.Count == focus;
                Button(b, rect, row.Text, selected, center: false);
                actions.Add((rect, row));
            }
            else Text(b, row.Text, rect.X + 4, y + 1, row.Ink switch
            {
                Ink.Good => new(36, 101, 65), Ink.Bad => new(151, 49, 42), Ink.Heading => new(122, 72, 28),
                Ink.Muted => new(108, 99, 84), _ => new(58, 46, 37)
            });
            y += lineHeight;
        }
        for (int i = 0; i < statusLines.Length; i++)
            Text(b, statusLines[i], panel.X + pad, previous.Y - (statusLines.Length - i) * lineHeight, new(123, 54, 34));
        Button(b, previous, content.T("ui.previous"), false);
        Button(b, next, content.T("ui.next"), false);
        string counter = content.T("ui.page", new { page = page + 1, total = Math.Max(1, pages.Count) });
        Text(b, counter, panel.Center.X - (int)(WidthOf(counter) / 2),
            previous.Y + 1, new(85, 60, 39));
        drawMouse(b);
    }

    private static void Fill(SpriteBatch b, Rectangle r, Color color) => b.Draw(Game1.staminaRect, r, color);
    private void Text(SpriteBatch b, string text, int x, int y, Color color)
    {
        var font = Font(text);
        b.DrawString(font, Drawable(text, font), new Vector2(x, y), color, 0, Vector2.Zero, scale, SpriteEffects.None, 1);
    }

    private void Button(SpriteBatch b, Rectangle rect, string label, bool selected, bool center = true)
    {
        Fill(b, rect, selected ? new(143, 95, 55) : new(218, 192, 147));
        int inset = center ? Math.Max(3, (int)((rect.Width - WidthOf(label)) / 2)) : 5;
        Text(b, label, rect.X + inset, rect.Y + 1, selected ? Color.White : new(64, 43, 30));
    }

    private void Tab(bool book) { journal = book; page = 0; dirty = true; message = ""; actions.Clear(); }
    private void Turn(int step) { page = Math.Clamp(page + step, 0, Math.Max(0, pages.Count - 1)); focus = -1; actions.Clear(); }
    private void Move(int step)
    {
        if (actions.Count > 0) focus = focus < 0 ? (step > 0 ? 0 : actions.Count - 1)
            : (focus + actions.Count + step) % actions.Count;
    }
    private void Choose(ScrollRow row)
    {
        if (shown != null && row.Action is { } action && !session.Sync.RitualPending)
            session.Sync.Submit(shown, domain, action, row.Offering);
    }
    private void Activate() { if (focus >= 0 && focus < actions.Count) Choose(actions[focus].Row); }

    public override void receiveLeftClick(int x, int y, bool playSound = true)
    {
        if (close.Contains(x,y)) { exitThisMenu(); return; }
        if (todayTab.Contains(x,y)) { Tab(false); return; }
        if (bookTab.Contains(x,y)) { Tab(true); return; }
        if (previous.Contains(x,y)) { Turn(-1); return; }
        if (next.Contains(x,y)) { Turn(1); return; }
        foreach (var (bounds, row) in actions)
            if (bounds.Contains(x,y)) { Choose(row); return; }
    }

    public override void receiveScrollWheelAction(int direction) => Turn(-Math.Sign(direction));
    public override void receiveKeyPress(Keys key)
    {
        switch (key)
        {
            case Keys.Tab: Tab(!journal); break;
            case Keys.PageDown: case Keys.Right: Turn(1); break;
            case Keys.PageUp: case Keys.Left: Turn(-1); break;
            case Keys.Down: Move(1); break;
            case Keys.Up: Move(-1); break;
            case Keys.Enter: Activate(); break;
            case Keys.Escape: exitThisMenu(); break;
            default: base.receiveKeyPress(key); break;
        }
    }

    public override void receiveGamePadButton(Buttons button)
    {
        switch (button)
        {
            case Buttons.LeftShoulder: case Buttons.RightShoulder: Tab(!journal); break;
            case Buttons.DPadLeft: Turn(-1); break;
            case Buttons.DPadRight: Turn(1); break;
            case Buttons.DPadUp: Move(-1); break;
            case Buttons.DPadDown: Move(1); break;
            case Buttons.A: Activate(); break;
            case Buttons.B: exitThisMenu(); break;
        }
    }
}
