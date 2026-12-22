namespace Paranext.DataProvider.Services;

public class LocalizationSelector(string localizeKey)
{
    /// <summary>
    /// Localized string key to look up, in the form <c>%key%</c>
    /// </summary>
    public string LocalizeKey { get; } = localizeKey;
}
