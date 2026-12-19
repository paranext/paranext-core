using System.Text.Json.Serialization;
using Paratext.Checks;

namespace Paranext.DataProvider.Checks;

/// <summary>
/// Represents a single location where an inventory item is found in a given project. This class
/// must serialize/deserialize to the ItemizedInventoryItem type defined in TypeScript.
/// </summary>
internal sealed class ItemizedInventoryItem(
    UsfmLocation location,
    string inventoryText,
    string sourceText
) : IEquatable<ItemizedInventoryItem>
{
    public UsfmLocation Location { get; init; } = location;
    public string InventoryText { get; init; } = inventoryText;
    public string SourceText { get; init; } = sourceText;

    // The rest are given only by a job for all items, and left out of the JSON otherwise

    /// <summary>The key of the inventory item this is an occurrence of.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public string? Key { get; init; }

    /// <summary>
    /// The type of text this is in: verse text, non-verse text or Study Bible content.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public InventoryTextType? TextType { get; init; }

    /// <summary>
    /// The index, among the book's text tokens, of the token this is in. Null when it isn't in one,
    /// as with markers. Ordering a book's occurrences by this and then by offset puts them in text
    /// order, which the location alone can't do: two verses with the same number share their
    /// locations, and so do a picture's caption and its reference.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? TokenIndex { get; init; }

    /// <summary>The offset of this in its token. Null when it has no token index.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? TokenOffset { get; init; }

    /// <summary>
    /// The length of the token's text. Null when this has no token index. With the offsets, it tells
    /// what lies between occurrences: an inventory can leave things out, as Characters does spaces.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public int? TokenLength { get; init; }

    /// <summary>
    /// Whether the words of a paragraph or of a note start in the token. Null when this has no token
    /// index.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public bool? IsParagraphStart { get; init; }

    public bool Equals(ItemizedInventoryItem? other)
    {
        if (other is null)
            return false;

        return Location == other.Location
            && InventoryText == other.InventoryText
            && SourceText == other.SourceText
            && Key == other.Key
            && TextType == other.TextType
            && TokenIndex == other.TokenIndex
            && TokenOffset == other.TokenOffset
            && TokenLength == other.TokenLength
            && IsParagraphStart == other.IsParagraphStart;
    }

    public override bool Equals(object? obj)
    {
        if (obj is null || obj is not ItemizedInventoryItem)
            return false;
        return Equals((ItemizedInventoryItem)obj);
    }

    public override int GetHashCode()
    {
        return HashCode.Combine(
            Location,
            InventoryText,
            SourceText,
            Key,
            TextType,
            TokenIndex,
            TokenOffset
        );
    }
}
