namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>What happened to the whole book between the two sides.</summary>
public enum BookChangeKind
{
    /// <summary>On both sides, with the same verses.</summary>
    Unchanged,

    /// <summary>On both sides, with some verses changed.</summary>
    Changed,

    /// <summary>Only on the later side.</summary>
    Added,

    /// <summary>Only on the earlier side.</summary>
    Removed,

    /// <summary>On neither side.</summary>
    Absent,
}
