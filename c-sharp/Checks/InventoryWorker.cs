using System.Globalization;
using System.Text;
using Paranext.DataProvider.Projects;
using Paratext.Checks;
using Paratext.Checks.Checks;
using Paratext.Data;
using Paratext.Data.Filters;
using Paratext.Data.Find;
using SIL.Linq;
using SIL.Scripture;

namespace Paranext.DataProvider.Checks;

using static InventoryTextType;

/// <summary>
/// Represents the state needed to build and summarize an inventory for a specific project and set
/// of input ranges. The state is also needed to produce itemized inventory results.
/// </summary>
internal sealed class InventoryWorker
{
    /// <summary>
    /// How many results of a job for all items may wait to be retrieved before the job waits too.
    /// </summary>
    internal const int MaxResultsWaiting = 50_000;

    private const int ResultsPerBatch = 10_000;

    private readonly object _lock = new();
    private bool _isInventoryBuilt = false;
    private readonly Dictionary<InventoryTextType, TextInventory> _summarizedInventoriesByType = [];
    private readonly ScriptureInventoryBase _inventory;
    private readonly ScrText _scrText;
    private readonly ChecksDataSource _dataSource;
    private readonly InputRange[] _inputRanges;
    private readonly InputRangesFilter<TextInventoryItem> _inputRangesFilter;

    /// <summary>
    /// Placeholder for the selected chapter.
    /// <br/>
    /// This is a parameter of TextInventory.ProcessTokens() but isn't used inside the function.
    /// InventoryForm.cs iterates by chapter, but that isn't necessary and would require
    /// iterating through the scrText to find how many chapters are in each book.
    /// </summary>
    private SelectedChapter _selectedChapterPlaceholder = new();

    public InventoryWorker(string inventoryId, InputRange[] inputRanges)
    {
        ArgumentException.ThrowIfNullOrEmpty(inventoryId);
        ArgumentNullException.ThrowIfNull(inputRanges);
        if (inputRanges.Length == 0)
            throw new ArgumentException("inputRanges must contain at least one range");

        InventoryId = inventoryId;
        ProjectId = inputRanges[0].ProjectId;
        _inputRanges = inputRanges;
        ScrText scrText = LocalParatextProjects.GetParatextProject(ProjectId);
        scrText.ThrowIfOpenBlocked();
        _dataSource = new ChecksDataSource(scrText)
        {
            SelectedPassageSet = new SelectedPassages(
                new BookSet(inputRanges.Select(range => range.Start.BookNum).Distinct())
            ),
        };
        // It is possible for ChecksDataSource to change the ScrText
        _scrText = _dataSource.ScrText;
        _inventory = InventoryFactory.CreateInventoryInItsOwnWriteScope(
            ProjectId,
            inventoryId,
            _dataSource
        );
        _inputRangesFilter = new InputRangesFilter<TextInventoryItem>(
            inputRanges,
            item =>
            {
                return item.References.Select(@ref => new VerseRef(@ref.VerseBCV, Versification));
            }
        );

        _summarizedInventoriesByType[AllText] = new TextInventory(AllText);
        _summarizedInventoriesByType[VerseText] = new TextInventory(VerseText);
        _summarizedInventoriesByType[NonVerseText] = new TextInventory(NonVerseText);
        _summarizedInventoriesByType[RegularContent] = new TextInventory(RegularContent);
        _summarizedInventoriesByType[StudyBibleContent] = new TextInventory(StudyBibleContent);
    }

    /// <summary>
    /// The ID of the inventory being processed.
    /// </summary>
    public string InventoryId { get; init; }

    /// <summary>
    /// The ID of the project being processed.
    /// </summary>
    public string ProjectId { get; init; }

    /// <summary>
    /// Indicates whether the project contains Study Bible additions.
    /// </summary>
    private bool IsStudyBibleAdditions
    {
        get => _scrText.Settings.IsStudyBibleAdditions;
    }

    /// <summary>
    /// The versification used by the project.
    /// </summary>
    private ScrVers Versification
    {
        get => _scrText.Settings.Versification;
    }

    /// <summary>
    /// Indicates whether summarized inventory results should be reported separately for verse and
    /// non-verse text. Note that itemized inventory results are always aggregated.
    /// </summary>
    private bool SeparateVerseAndNonVerseText
    {
        get => _inventory.SetVerseAndNonVerseSeparately ?? false;
    }

    // Adapted from various pieces of code in InventoryForm.cs in Paratext 9
    public List<SummarizedInventoryItemList> GetInventorySummary()
    {
        lock (_lock)
        {
            if (!_isInventoryBuilt)
                BuildInventory();

            var retVal = new List<SummarizedInventoryItemList>();

            // Prepare which types of text to include in summary based on project settings
            if (IsStudyBibleAdditions)
            {
                if (SeparateVerseAndNonVerseText)
                {
                    retVal.Add(new(VerseText));
                    retVal.Add(new(NonVerseText));
                }
                else
                {
                    retVal.Add(new(RegularContent));
                }
                retVal.Add(new(StudyBibleContent));
            }
            else if (SeparateVerseAndNonVerseText)
            {
                retVal.Add(new(VerseText));
                retVal.Add(new(NonVerseText));
            }
            else
            {
                retVal.Add(new(AllText));
            }

            // Filter counts by input ranges and prepare return value
            foreach (var list in retVal)
            {
                var textInventory = _summarizedInventoriesByType[list.TextType];
                foreach (var item in textInventory)
                {
                    list.Items.Add(
                        new(
                            item.Key,
                            item.Value.GetFilteredCount(_inputRangesFilter, Versification)
                        )
                    );
                }
            }
            return retVal;
        }
    }

    public void RunItemizedInventoryJob(ItemizedInventoryJobStatus job)
    {
        lock (_lock)
        {
            if (job.StopRequested)
                return;

            if (!_isInventoryBuilt)
                BuildInventory();

            if (job.JobScope.AllItems)
            {
                FindAllItems(job);
                return;
            }

            var finder = new TextInventoryItemInstanceFinder(
                _scrText,
                _dataSource,
                _inventory,
                job.JobScope.TextType,
                _inputRangesFilter
            );
            var allTextInventory = _summarizedInventoriesByType[AllText];
            if (!allTextInventory.TryGetValue(job.JobScope.Key, out var itemToFind))
                throw new KeyNotFoundException(
                    $"Item \"{job.JobScope.Key}\" not found in inventory for project {ProjectId}"
                );
            int onItem = 0;
            var finalList = finder.Find(
                itemToFind,
                0,
                out bool maxExceeded,
                () => job.StopRequested,
                results =>
                {
                    job.AppendResults(ConvertToItemizedInventoryItems(results, onItem));
                    onItem = results.Count;
                    job.PercentComplete = Math.Round(
                        100.0 * job.AllResults.TotalCountAdded / itemToFind.Count,
                        0
                    );
                }
            );

            // The "earlyUpdate" function passed to "Find" only works in discrete batch sizes,
            // leaving any remaining items to be processed here
            if (onItem < finalList.Count)
                job.AppendResults(ConvertToItemizedInventoryItems(finalList, onItem));

            // In some cases the percent complete may not reach 100 in the updates above
            job.PercentComplete = 100.0;
        }
    }

    /// <summary>
    /// Finds every occurrence of every item in one pass over the text. There can be millions, so it
    /// waits for the caller to retrieve them as it goes. Call it holding <see cref="_lock"/>.
    /// <br/>
    /// It finds what a one-item job finds for each item in turn, with one exception. When a project
    /// lists the quotation marks around each quotation problem, those marks are items too, and a
    /// one-item job finds only those around a problem with its own mark. This job finds them all.
    /// <br/>
    /// For whole books, that is what the summary counts. When a range starts after a book's start,
    /// the summary can count occurrences that no job returns, a one-item job included: a marker at
    /// the start of the range shown with the marker before it, for example, or a quotation mark.
    /// </summary>
    private void FindAllItems(ItemizedInventoryJobStatus job)
    {
        var allTextInventory = _summarizedInventoriesByType[AllText];
        // With marker combinations shown, an item is a marker and the one before it in the ranges
        bool areItemsPairs = _inventory is MarkerCheck && _dataSource.MarkerShowCombinations;
        var bookNums = _inputRanges.Select(range => range.Start.BookNum).Distinct().ToList();
        foreach (var (bookNum, booksDone) in bookNums.Select((bookNum, index) => (bookNum, index)))
        {
            if (job.StopRequested)
                return;

            // Whole books whatever the ranges, as a one-item job does: what comes before and after a
            // chapter can decide whether some inventories find an item in it
            // open-block: exempt — _dataSource is built in the constructor, which refuses the project
            _dataSource.GetText(bookNum, 0, _inventory.NeededFormat | CheckDataFormat.TextTokens);
            var tokens = _dataSource.TextTokens.ToList();
            var indexesByToken = tokens
                .Select((token, index) => (token, index))
                .ToDictionary(pair => pair.token, pair => pair.index);
            var paragraphStarts = GetParagraphStarts(tokens);

            var occurrences = new List<(string Key, TextTokenSubstring Reference)>();
            string? previousText = null;
            foreach (var reference in _inventory.GetReferences(tokens, ""))
            {
                if (
                    !IsSelectedTextType(reference.Token, job.JobScope.TextType)
                    || !_inputRangesFilter.AcceptReference(reference.Token.VerseRef)
                )
                    continue;

                string key =
                    areItemsPairs && previousText != null
                        ? $"{reference.InventoryText} {previousText}"
                        : reference.InventoryText;
                previousText = reference.InventoryText;
                // An inventory can leave out some of what it finds, as Characters does spaces
                if (allTextInventory.ContainsKey(key))
                    occurrences.Add((key, reference));
            }

            int occurrencesDone = 0;
            foreach (var batch in occurrences.Chunk(ResultsPerBatch))
            {
                // Waiting gives up the lock, so other jobs on this summary can run meanwhile
                while (job.AllResults.Count >= MaxResultsWaiting && !job.StopRequested)
                    Monitor.Wait(_lock, TimeSpan.FromMilliseconds(10));
                if (job.StopRequested)
                    return;

                job.AllResults.AddRange(
                    batch.Select(occurrence =>
                    {
                        var (key, reference) = occurrence;
                        var token = (ParatextTextToken)reference.Token;
                        bool isInTextToken = indexesByToken.TryGetValue(token, out int index);
                        return new ItemizedInventoryItem(
                            new UsfmLocation(token.VerseRef, token.VerseOffset + reference.Offset),
                            reference.Text,
                            ""
                        )
                        {
                            Key = key,
                            TextType = GetTextType(token),
                            TokenIndex = isInTextToken ? index : null,
                            TokenOffset = isInTextToken ? reference.Offset : null,
                            TokenLength = isInTextToken ? token.Text.Length : null,
                            IsParagraphStart = isInTextToken
                                ? paragraphStarts.Contains(token)
                                : null,
                        };
                    })
                );
                occurrencesDone += batch.Length;
                double shareOfBook = (double)occurrencesDone / occurrences.Count;
                // Rounded down, as a job at 100% counts as completed even if it is then stopped
                job.PercentComplete = Math.Floor(
                    100.0 * (booksDone + shareOfBook) / bookNums.Count
                );
            }
        }

        job.PercentComplete = 100.0;
    }

    /// <summary>
    /// Finds where the words of each paragraph and each note start: its first token with a letter, a
    /// mark or a digit, passing over chapter and verse numbers and the reference that a note opens
    /// with. The words of a note and of a figure's caption aren't part of the paragraph around them,
    /// so a paragraph that opens with a note or a figure has its own start after it.
    /// <br/>
    /// The tokens' own paragraph start flag alone can't tell. It is on the paragraph's very first
    /// token, which is empty when a verse number, a note or a character style comes first.
    /// </summary>
    private static HashSet<ITextToken> GetParagraphStarts(List<ITextToken> tokens)
    {
        var starts = new HashSet<ITextToken>();
        bool needsParagraphStart = false;
        bool needsNoteStart = false;
        ITextToken? previousToken = null;
        foreach (var token in tokens)
        {
            needsParagraphStart |= token.IsParagraphStart;
            needsNoteStart |= token.IsNoteStart;
            var (previous, isFigure) = (previousToken, token.StyleName == "fig");
            previousToken = token;
            if (isFigure)
            {
                // A caption is one token, unless another style is nested in it. The figure's
                // reference, such as 1:18, is the next one, and is given the same place
                bool isReference =
                    previous?.StyleName == "fig"
                    && ((ParatextTextToken)previous).VerseOffset
                        == ((ParatextTextToken)token).VerseOffset;
                if (!isReference && CanHoldTheStart(token))
                    starts.Add(token);
                continue;
            }

            bool isNote = token.TextType == TextType.Note;
            if (!(isNote ? needsNoteStart : needsParagraphStart) || !CanHoldTheStart(token))
                continue;

            starts.Add(token);
            if (isNote)
                needsNoteStart = false;
            else
                needsParagraphStart = false;
        }
        return starts;
    }

    private static bool CanHoldTheStart(ITextToken token) =>
        token.TextType is not (TextType.ChapterNumber or TextType.VerseNumber)
        // The styles of the references that footnotes and cross references open with
        && token.StyleName is not ("fr" or "xo")
        && token
            .Text.EnumerateRunes()
            .Any(rune =>
                Rune.IsLetterOrDigit(rune)
                || Rune.GetUnicodeCategory(rune)
                    is UnicodeCategory.NonSpacingMark
                        or UnicodeCategory.SpacingCombiningMark
                        or UnicodeCategory.EnclosingMark
            );

    private static InventoryTextType GetTextType(ITextToken token)
    {
        if (token.IsStudyBibleContent)
            return StudyBibleContent;
        return token.TextType == TextType.Verse ? VerseText : NonVerseText;
    }

    /// <summary>
    /// Whether an occurrence in this token is of the selected text type: the type each result is
    /// given, or for regular content any but Study Bible content. It must select what a one-item
    /// job with the same text type returns. That job counts Study Bible content as verse text too
    /// when it is in a verse, but in the projects this provider opens, only markers are Study Bible
    /// content, and no marker is verse text.
    /// </summary>
    private static bool IsSelectedTextType(ITextToken token, InventoryTextType selected) =>
        selected switch
        {
            AllText => true,
            RegularContent => GetTextType(token) != StudyBibleContent,
            _ => GetTextType(token) == selected,
        };

    private static List<ItemizedInventoryItem> ConvertToItemizedInventoryItems(
        List<VerseListItem> instances,
        int startingIndex
    )
    {
        var retVal = new List<ItemizedInventoryItem>();
        int onItem = startingIndex;
        for (; onItem < instances.Count; onItem++)
        {
            var instance = instances[onItem];
            var verseRef = instance.VerseReference;
            if (verseRef == null)
                continue;
            retVal.Add(
                new ItemizedInventoryItem(
                    new UsfmLocation(verseRef.Value, instance.Selection.StartPosition),
                    instance.Selection.SelectedText,
                    instance.Message
                )
            );
        }
        return retVal;
    }

    // Adapted from InventoryForm.BuildInventory() in Paratext 9
    private void BuildInventory()
    {
        if (_isInventoryBuilt)
            return;

        lock (_lock)
        {
            if (IsStudyBibleAdditions)
            {
                _dataSource.SbaContentOnly = false;
                _dataSource.MarkStudyBibleContent = _inventory is MarkerCheck;
            }

            _summarizedInventoriesByType.Values.ForEach(inventory => inventory.ClearInventory());

            foreach (var range in _inputRanges)
            {
                if (range.ProjectId != ProjectId)
                    throw new ArgumentException("All inputRanges must have the same projectId");

                // TextInventory requires TextTokens
                var requiredFormat = _inventory.NeededFormat | CheckDataFormat.TextTokens;

                // See if we only need to tokenize one chapter or all chapters (0 means all)
                int chapterToTokenize = 0;
                if (range.End.HasValue && range.End.Value.ChapterNum == range.Start.ChapterNum)
                    chapterToTokenize = range.Start.ChapterNum;

                // Now tokenize
                // open-block: exempt — _dataSource is built in the constructor, which refuses the project
                _dataSource.GetText(range.Start.BookNum, chapterToTokenize, requiredFormat);
                var textTokens = _dataSource.TextTokens.ToList();

                if (IsStudyBibleAdditions)
                {
                    if (SeparateVerseAndNonVerseText)
                    {
                        ProcessTokens(textTokens, VerseText);
                        ProcessTokens(textTokens, NonVerseText);
                        ProcessTokens(textTokens, StudyBibleContent);
                    }
                    else
                    {
                        ProcessTokens(textTokens, RegularContent);
                        ProcessTokens(textTokens, StudyBibleContent);
                    }
                }
                else if (SeparateVerseAndNonVerseText)
                {
                    ProcessTokens(textTokens, VerseText);
                    ProcessTokens(textTokens, NonVerseText);
                }
                else
                {
                    ProcessTokens(textTokens, AllText);
                }
            }

            // I think this is necessary to see which items are not allowed or denied but in the text
            if (IsStudyBibleAdditions)
            {
                if (SeparateVerseAndNonVerseText)
                {
                    _summarizedInventoriesByType[VerseText].RecalculateStatus(_inventory);
                    _summarizedInventoriesByType[NonVerseText].RecalculateStatus(_inventory);
                    _summarizedInventoriesByType[RegularContent]
                        .Combine(
                            _summarizedInventoriesByType[VerseText],
                            _summarizedInventoriesByType[NonVerseText]
                        );
                }
                _summarizedInventoriesByType[RegularContent].RecalculateStatus(_inventory);
                _summarizedInventoriesByType[StudyBibleContent].RecalculateStatus(_inventory);
                _summarizedInventoriesByType[AllText]
                    .Combine(
                        _summarizedInventoriesByType[RegularContent],
                        _summarizedInventoriesByType[StudyBibleContent]
                    );
            }
            else if (SeparateVerseAndNonVerseText)
            {
                _summarizedInventoriesByType[VerseText].RecalculateStatus(_inventory);
                _summarizedInventoriesByType[NonVerseText].RecalculateStatus(_inventory);
                _summarizedInventoriesByType[AllText]
                    .Combine(
                        _summarizedInventoriesByType[VerseText],
                        _summarizedInventoriesByType[NonVerseText]
                    );
            }
            else
            {
                _summarizedInventoriesByType[AllText].RecalculateStatus(_inventory);
            }

            _isInventoryBuilt = true;
        }
    }

    private void ProcessTokens(IEnumerable<ITextToken> tokens, InventoryTextType textType)
    {
        _summarizedInventoriesByType[textType]
            .ProcessTokens(tokens, _dataSource, _inventory, _selectedChapterPlaceholder);
    }
}
