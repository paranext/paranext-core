using Paratext.Checks;

namespace Paranext.DataProvider.Checks;

/// <summary>
/// Describes which key (e.g., a character in the Characters inventory) to retrieve from which parts
/// of which projects. Because a summarized inventory must be run prior to getting itemized results,
/// this class specifies an inventory summary ID instead of the inventory ID and scripture ranges
/// on a project.
/// <br/>
/// This class must serialize/deserialize to the ItemizedInventoryJobScope type defined in
/// TypeScript.
/// </summary>
internal sealed class ItemizedInventoryJobScope
{
    public string SummarizedInventoryId { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;

    /// <summary>
    /// Which occurrences to return, by the type of text they are in. All of them by default.
    /// </summary>
    public InventoryTextType TextType { get; set; } = InventoryTextType.AllText;

    /// <summary>
    /// Whether to return the occurrences of every item in the inventory, in place of those of
    /// <see cref="Key"/>. A job for all items is refused if it is given a key. An empty
    /// <see cref="Key"/> doesn't mean every item.
    /// </summary>
    public bool AllItems { get; set; }
}
