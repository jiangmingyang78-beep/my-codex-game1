using StardewModdingAPI;

namespace ChineseDivination.Integrations;

internal static class ConfigMenu
{
    public static void Register(IModHelper helper, IManifest manifest, Func<ModConfig> get, Action<ModConfig> replace,
        Action? onSaved = null)
    {
        if (!helper.ModRegistry.IsLoaded("spacechase0.GenericModConfigMenu")) return;
        var api = helper.ModRegistry.GetApi<IGenericModConfigMenuApi>("spacechase0.GenericModConfigMenu");
        if (api == null) return;
        string T(string key) => helper.Translation.Get("config." + key);
        api.Register(manifest, () => replace(new ModConfig()), () =>
        {
            var config = get();
            config.Normalize();
            helper.WriteConfig(config);
            onSaved?.Invoke();
        });
        api.AddBoolOption(manifest, () => get().AllowLv3AwakenDormant, v => get().AllowLv3AwakenDormant = v,
            () => T("awaken"), () => T("awaken.tip"));
        api.AddBoolOption(manifest, () => get().GreenRainIsFestival, v => get().GreenRainIsFestival = v,
            () => T("greenrain"));
        api.AddTextOption(manifest, () => string.Join(", ", get().SpecialDates),
            v => get().SpecialDates = ModConfig.NormalizeDates(v.Split(',', '，', ';', '；')),
            () => T("dates"), () => T("dates.tip"));
        api.AddNumberOption(manifest, () => get().OfferingWeight, v => get().OfferingWeight = v,
            () => T("weight"), min: 1f, max: 10f, interval: 0.1f);
        for (int i = 1; i <= 3; i++)
        {
            int level = i;
            TierRules Tier() => get().Tier(level);
            api.AddSectionTitle(manifest, () => helper.Translation.Get("config.tier", new { level }));
            api.AddNumberOption(manifest, () => Tier().Amplifier, v => Tier().Amplifier = v,
                () => T("amp"), min: 0.1f, max: 10f, interval: 0.1f);
            api.AddNumberOption(manifest, () => Tier().Stamina, v => Tier().Stamina = v,
                () => T("stamina"), min: 0, max: 270);
            api.AddNumberOption(manifest, () => Tier().CooldownDays, v => Tier().CooldownDays = v,
                () => T("cooldown"), min: 1, max: 28);
            api.AddNumberOption(manifest, () => Tier().Casts, v => Tier().Casts = v,
                () => T("casts"), min: 1, max: 10);
        }
    }
}
