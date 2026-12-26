using SIL.Scripture;
using static Paranext.DataProvider.NetworkObjects.Documentation.ExperimentalMethodDocumentation;

namespace Paranext.DataProvider.Projects;

/// <summary>
/// PAPI commands that convert a Scripture reference between versifications: between two projects',
/// between a project's and a standard versification named by its <see cref="ScrVersType"/>, or
/// between two standard versifications. The standard ones serve resources that are not projects,
/// such as a Hebrew/Greek source text, which uses <c>Original</c>. Hosted as project-agnostic
/// commands (not a per-project data provider) because each takes more than one frame.
/// </summary>
internal class VersificationConversionService(PapiClient papiClient)
{
    protected PapiClient PapiClient { get; } = papiClient;

    public async Task InitializeAsync()
    {
        await PapiClient.RegisterRequestHandlerAsync(
            "command:platformScripture.mapVerseRefBetweenProjects",
            MapVerseRefBetweenProjects,
            null,
            Create(
                "Converts a Scripture reference from a source project's versification into a target "
                    + "project's versification. If the source frame is unknown (null sourceProjectId) "
                    + "the reference is returned unchanged (it is NOT assumed English). Best-effort "
                    + "and display-oriented: if a NAMED project's versification cannot be resolved "
                    + "(e.g. not a Scripture project, or still loading) or the mapping fails, this "
                    + "THROWS so the caller can fall back to the raw reference without caching a "
                    + "transient failure. Unmapped verses are returned unchanged; segments are "
                    + "preserved.",
                [
                    Param("verseRef", "The Scripture reference to convert.", "object"),
                    Param(
                        "sourceProjectId",
                        "Project whose versification the reference is currently in; null = unknown "
                            + "project (returned unchanged, NOT assumed English).",
                        "string"
                    ),
                    Param(
                        "targetProjectId",
                        "Project whose versification to convert into.",
                        "string"
                    ),
                ],
                ResultOf(
                    "object",
                    "The reference converted into the target project's versification, or unchanged "
                        + "when it could not be converted."
                )
            )
        );

        await PapiClient.RegisterRequestHandlerAsync(
            "command:platformScripture.mapVerseRefFromProjectToVersification",
            MapVerseRefFromProjectToVersification,
            null,
            Create(
                "Converts a Scripture reference from a project's versification into a standard "
                    + "versification, named as in ScrVersType (Original, Septuagint, Vulgate, English, "
                    + "RussianProtestant, RussianOrthodox). If the source frame is unknown (null "
                    + "sourceProjectId) the reference is returned unchanged. Throws if the project's "
                    + "versification cannot be resolved, the name is not a standard versification, or "
                    + "the mapping fails. Unmapped verses are returned unchanged; segments are preserved.",
                [
                    Param("verseRef", "The Scripture reference to convert.", "object"),
                    Param(
                        "sourceProjectId",
                        "Project whose versification the reference is currently in; null = unknown "
                            + "project (returned unchanged, NOT assumed English).",
                        "string"
                    ),
                    Param(
                        "targetVersification",
                        "Name of the standard versification to convert into, e.g. Original.",
                        "string"
                    ),
                ],
                ResultOf("object", "The reference in the named versification.")
            )
        );

        await PapiClient.RegisterRequestHandlerAsync(
            "command:platformScripture.mapVerseRefFromVersificationToProject",
            MapVerseRefFromVersificationToProject,
            null,
            Create(
                "Converts a Scripture reference from a standard versification, named as in "
                    + "ScrVersType (Original, Septuagint, Vulgate, English, RussianProtestant, "
                    + "RussianOrthodox), into a project's versification. Throws if the project's "
                    + "versification cannot be resolved, the name is not a standard versification, or "
                    + "the mapping fails. Unmapped verses are returned unchanged; segments are preserved.",
                [
                    Param("verseRef", "The Scripture reference to convert.", "object"),
                    Param(
                        "sourceVersification",
                        "Name of the standard versification the reference is in, e.g. Original.",
                        "string"
                    ),
                    Param(
                        "targetProjectId",
                        "Project whose versification to convert into.",
                        "string"
                    ),
                ],
                ResultOf("object", "The reference in the project's versification.")
            )
        );

        await PapiClient.RegisterRequestHandlerAsync(
            "command:platformScripture.mapVerseRefBetweenVersifications",
            MapVerseRefBetweenVersifications,
            null,
            Create(
                "Converts a Scripture reference between two standard versifications, named as in "
                    + "ScrVersType (Original, Septuagint, Vulgate, English, RussianProtestant, "
                    + "RussianOrthodox). Throws if either name is not a standard versification or the "
                    + "mapping fails. Unmapped verses are returned unchanged; segments are preserved.",
                [
                    Param("verseRef", "The Scripture reference to convert.", "object"),
                    Param(
                        "sourceVersification",
                        "Name of the standard versification the reference is in, e.g. Original.",
                        "string"
                    ),
                    Param(
                        "targetVersification",
                        "Name of the standard versification to convert into, e.g. English.",
                        "string"
                    ),
                ],
                ResultOf("object", "The reference in the target versification.")
            )
        );
    }

    /// <summary>
    /// Converts <paramref name="verseRef"/> from <paramref name="sourceProjectId"/>'s versification
    /// into <paramref name="targetProjectId"/>'s versification. Display-oriented: a <c>null</c>
    /// <paramref name="sourceProjectId"/> means the source frame is unknown, so the reference is
    /// returned unchanged (NOT assumed English). If a NAMED project's versification cannot be
    /// resolved (e.g. not a Scripture project, or still loading) or libpalaso cannot map the
    /// reference, this throws <see cref="VersificationConversionException"/> so the caller can fall
    /// back to the raw reference WITHOUT caching a transient failure as though it were a real
    /// identity conversion.
    /// </summary>
    /// <exception cref="VersificationConversionException">
    /// A named project's versification could not be resolved, or the mapping failed.
    /// </exception>
    public VerseRef MapVerseRefBetweenProjects(
        VerseRef verseRef,
        string? sourceProjectId,
        string targetProjectId
    )
    {
        // Unknown source project (null) is NOT assumed to be English: converting a reference whose
        // versification we don't actually know would mis-frame it. Pass it through unchanged instead.
        // (This is the one non-throwing "returned unchanged" path; VerseRefConverter.Write tolerates
        // the null versification such a ref carries.)
        if (sourceProjectId is null)
            return verseRef;

        // A named source or target whose versification we cannot resolve is a genuine failure, not
        // an intentional passthrough. Throw rather than returning the input unchanged: a silent
        // passthrough is indistinguishable from a real identity conversion, so the caller would cache
        // it and latch a transient failure (e.g. a still-loading project) for the whole session.
        // Throwing routes the caller to its raw-ref fallback, which does NOT cache. (Serialization of
        // a null-versification ref is handled separately by VerseRefConverter.Write's null guard —
        // that is what keeps the null-source passthrough above safe — so it is not a reason to throw
        // here.)
        var sourceVers = TryGetVersification(sourceProjectId);
        var targetVers = TryGetVersification(targetProjectId);
        if (sourceVers is null)
            throw new VersificationConversionException(
                sourceProjectId,
                targetProjectId,
                "source project versification could not be resolved"
            );
        if (targetVers is null)
            throw new VersificationConversionException(
                sourceProjectId,
                targetProjectId,
                "target project versification could not be resolved"
            );

        return ConvertBetween(verseRef, sourceVers, targetVers, sourceProjectId, targetProjectId);
    }

    /// <summary>
    /// Converts <paramref name="verseRef"/> from <paramref name="sourceProjectId"/>'s versification
    /// into the standard versification named <paramref name="targetVersification"/>. A <c>null</c>
    /// <paramref name="sourceProjectId"/> means the source frame is unknown, so the reference is
    /// returned unchanged.
    /// </summary>
    /// <exception cref="VersificationConversionException">
    /// The project's versification could not be resolved, the name is not a standard versification,
    /// or the mapping failed.
    /// </exception>
    public VerseRef MapVerseRefFromProjectToVersification(
        VerseRef verseRef,
        string? sourceProjectId,
        string targetVersification
    )
    {
        if (sourceProjectId is null)
            return verseRef;

        var targetFrame = VersificationFrameName(targetVersification);
        var sourceVers =
            TryGetVersification(sourceProjectId)
            ?? throw new VersificationConversionException(
                sourceProjectId,
                targetFrame,
                "source project versification could not be resolved"
            );
        var targetVers =
            TryGetStandardVersification(targetVersification)
            ?? throw new VersificationConversionException(
                sourceProjectId,
                targetFrame,
                "not a standard versification"
            );
        return ConvertBetween(verseRef, sourceVers, targetVers, sourceProjectId, targetFrame);
    }

    /// <summary>
    /// Converts <paramref name="verseRef"/> from the standard versification named
    /// <paramref name="sourceVersification"/> into <paramref name="targetProjectId"/>'s
    /// versification.
    /// </summary>
    /// <exception cref="VersificationConversionException">
    /// The project's versification could not be resolved, the name is not a standard versification,
    /// or the mapping failed.
    /// </exception>
    public VerseRef MapVerseRefFromVersificationToProject(
        VerseRef verseRef,
        string sourceVersification,
        string targetProjectId
    )
    {
        var sourceFrame = VersificationFrameName(sourceVersification);
        var sourceVers =
            TryGetStandardVersification(sourceVersification)
            ?? throw new VersificationConversionException(
                sourceFrame,
                targetProjectId,
                "not a standard versification"
            );
        var targetVers =
            TryGetVersification(targetProjectId)
            ?? throw new VersificationConversionException(
                sourceFrame,
                targetProjectId,
                "target project versification could not be resolved"
            );
        return ConvertBetween(verseRef, sourceVers, targetVers, sourceFrame, targetProjectId);
    }

    /// <summary>
    /// Converts <paramref name="verseRef"/> from the standard versification named
    /// <paramref name="sourceVersification"/> into the one named
    /// <paramref name="targetVersification"/>.
    /// </summary>
    /// <exception cref="VersificationConversionException">
    /// Either name is not a standard versification, or the mapping failed.
    /// </exception>
    public VerseRef MapVerseRefBetweenVersifications(
        VerseRef verseRef,
        string sourceVersification,
        string targetVersification
    )
    {
        var sourceFrame = VersificationFrameName(sourceVersification);
        var targetFrame = VersificationFrameName(targetVersification);
        var sourceVers =
            TryGetStandardVersification(sourceVersification)
            ?? throw new VersificationConversionException(
                sourceFrame,
                targetFrame,
                "source is not a standard versification"
            );
        var targetVers =
            TryGetStandardVersification(targetVersification)
            ?? throw new VersificationConversionException(
                sourceFrame,
                targetFrame,
                "target is not a standard versification"
            );
        return ConvertBetween(verseRef, sourceVers, targetVers, sourceFrame, targetFrame);
    }

    /// <summary>
    /// Grounds <paramref name="verseRef"/> in <paramref name="sourceVers"/> (ignoring any
    /// versification it carries) and converts it into <paramref name="targetVers"/>. The frame names
    /// only label the exception.
    /// </summary>
    private static VerseRef ConvertBetween(
        VerseRef verseRef,
        ScrVers sourceVers,
        ScrVers targetVers,
        string sourceFrame,
        string targetFrame
    )
    {
        var working = verseRef; // VerseRef is a struct; copies by value
        working.Versification = sourceVers; // ground the source frame in data
        try
        {
            // VerseRef.ChangeVersification already dispatches to ChangeVersificationWithRanges
            // internally when the ref HasMultiple (libpalaso VerseRef.cs), so a single call handles
            // both cases.
            working.ChangeVersification(targetVers);
        }
        catch (Exception ex)
        {
            // An edge/malformed ref that libpalaso can't map is a best-effort failure. Throw so the
            // caller falls back to the raw reference (and does not cache). Name the offending ref in
            // the message as a breadcrumb for the log.
            throw new VersificationConversionException(
                sourceFrame,
                targetFrame,
                $"libpalaso could not map the reference {verseRef}",
                ex
            );
        }
        return working;
    }

    /// <summary>How a standard versification is named in a <see cref="VersificationConversionException"/></summary>
    private static string VersificationFrameName(string versificationName) =>
        $"versification {versificationName}";

    /// <summary>
    /// Resolves a standard versification from its <see cref="ScrVersType"/> name, or returns
    /// <c>null</c> when the name is not one (including <c>Unknown</c>, which has no mapping).
    /// </summary>
    private static ScrVers? TryGetStandardVersification(string versificationName)
    {
        if (
            !Enum.TryParse<ScrVersType>(versificationName, ignoreCase: false, out var type)
            || !Enum.IsDefined(type)
            || type == ScrVersType.Unknown
        )
            return null;
        return new ScrVers(type);
    }

    /// <summary>
    /// Resolves a project's versification, or returns <c>null</c> when the project cannot be resolved
    /// (e.g. it is not a Scripture project or is not currently loaded) so callers can fall back to
    /// returning the reference unconverted.
    /// </summary>
    private static ScrVers? TryGetVersification(string projectId)
    {
        try
        {
            return LocalParatextProjects.GetParatextProject(projectId).Settings.Versification;
        }
        catch (Exception)
        {
            return null;
        }
    }
}
