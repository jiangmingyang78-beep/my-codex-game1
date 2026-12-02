using ChineseDivination.Models;
using ChineseDivination.Services;
using StardewModdingAPI;
using StardewValley;
using StardewValley.Buildings;

namespace ChineseDivination.UI;

internal interface IScrollPresenter
{
    void Open(Building building, Domain domain, SyncPacket snapshot);
    void ShowResult(RitualResult result);
}

internal sealed class ScrollPresenter : IScrollPresenter
{
    private readonly OmenSession session;
    private readonly ScrollContent content;

    public ScrollPresenter(OmenSession session, ITranslationHelper translations)
    {
        this.session = session;
        content = new ScrollContent(session, translations);
    }

    public void Open(Building building, Domain domain, SyncPacket snapshot) =>
        Game1.activeClickableMenu = new DivinationScrollMenu(session, content, building, domain, snapshot);

    public void ShowResult(RitualResult result)
    {
        if (string.IsNullOrEmpty(result.MessageKey)) return;
        string message = content.T(result.MessageKey, result.Arguments);
        if (Game1.activeClickableMenu is DivinationScrollMenu menu) menu.Refresh(message);
        else Game1.addHUDMessage(new HUDMessage(message));
    }
}
