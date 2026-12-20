namespace Paranext.DataProvider.Checks;

/// <summary>
/// Selector for the items an inventory always counts as valid.
/// This class corresponds to the InventoryAlwaysValidItemsSelector type defined in
/// platform-scripture.d.ts. Keep their structures in sync for serialization compatibility.
/// </summary>
internal sealed class InventoryAlwaysValidItemsSelector
{
    public string ProjectId { get; set; } = string.Empty;
    public string InventoryId { get; set; } = string.Empty;
};
