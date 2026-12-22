using Paratext.Data;
using Paratext.Data.Archiving;
using Paratext.Data.Languages;

namespace Paranext.DataProvider.Projects.DigitalBibleLibrary;

public class DblMigrationOperations : IMigrationOperations
{
    /// <summary>
    /// See `Paratext.Migration.PTMigration.Migrate` for steps involved in migrating data
    /// </summary>
    public UnsupportedReason MigrateProjectIfNeeded(ScrText scrText)
    {
        return scrText.NeedsMigration
            ? UnsupportedReason.CannotUpgrade
            : UnsupportedReason.Supported;
    }

    /// <summary>
    /// Adapted from `Paratext.Migration.MigrateLanguage`
    /// </summary>
    public LanguageId DetermineBestLangIdToUseForResource(
        string languageIdLDML,
        string languageIdDBL
    )
    {
        LanguageId ethnologueDblLanguageId = LanguageId.FromEthnologueCode(languageIdDBL);
        if (string.IsNullOrEmpty(languageIdLDML))
            return ethnologueDblLanguageId;

        LanguageId ethnologueLdmlLanguageId = LanguageId.FromEthnologueCode(languageIdLDML);
        if (ethnologueLdmlLanguageId.Code == ethnologueDblLanguageId.Code)
            return ethnologueLdmlLanguageId;
        return ethnologueDblLanguageId;
    }
}
