using Paratext.Checks;
using Paratext.Checks.CMS;
using Paratext.Data;
using Paratext.Data.Checking;
using PtxUtils;

namespace Paranext.DataProvider.Checks;

/// <summary>
/// Inventory of every word in the text, as written. Words are split the way Paratext's
/// <see cref="Paratext.Checks.Checks.RepeatedWordsCheck"/> splits them.
/// <br/>
/// This is an inventory only, not a check that can be run. Its words are neither valid nor invalid,
/// so it has no lists to save: setting the status of a word changes nothing.
/// </summary>
internal sealed class WordsInventory : ScriptureInventoryBase
{
    /// <summary>The inventory's ID. Not one of Paratext's own <see cref="CheckType"/>s.</summary>
    public static readonly Enum<CheckType> InventoryType = new("Word");

    private CharacterCategorizer? _characterCategorizer;

    public override Enum<CheckType> Type => InventoryType;
    public override CheckDataFormat NeededFormat => CheckDataFormat.TextTokens;
    public override string CheckName => "Words";
    public override string InventoryColumnHeader => "Words";
    public override List<CMSOption> InventoryOptions => [];
    public override string CheckMarkSettingsKey => "";
    public override string LocalizedSetupCommand => "";

    // With no parameter to keep them in, valid and invalid items are never saved
    protected override string ValidItemsParameterName => "";
    protected override string InvalidItemsParameterName => "";

    public override void Initialize(ChecksDataSource source)
    {
        base.Initialize(source);
        _characterCategorizer = source.CharacterCategorizer;
    }

    public override void Run(int bookNum, ChecksDataSource source, IRecordCheckError recordError) =>
        throw new NotSupportedException("The words inventory is not a check that can be run");

    protected override List<TextTokenSubstring> GetReferencesInternal(
        IEnumerable<ITextToken> tokens,
        string desiredKey
    ) =>
        [
            .. from token in tokens
            // Paratext's other inventories don't count chapter and verse numbers as text either
            where token.TextType is not (TextType.ChapterNumber or TextType.VerseNumber)
            from word in _characterCategorizer!.WordAndPuncts(token.Text, true, true)
            where word.Word != "" && (desiredKey == "" || word.Word == desiredKey)
            select new TextTokenSubstring(token, word.Offset, word.Word.Length),
        ];
}
