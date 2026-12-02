using StardewModdingAPI;

namespace ChineseDivination.Integrations;

public interface IContentPatcherAPI
{
    void RegisterToken(IManifest mod, string name, Func<IEnumerable<string>?> getValue);
    void RegisterToken(IManifest mod, string name, object token);
}
