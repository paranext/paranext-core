namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// What <see cref="RemoteChangesPoller.GetState"/> reports, read together.
/// </summary>
/// <param name="ToReceive">The projects the last successful poll reported as having server changes
/// not yet received here.</param>
/// <param name="IsRechecking">True from the start of a sync until the poll that follows its end has
/// finished.</param>
internal readonly record struct RemoteChangesState(
    IReadOnlyCollection<string> ToReceive,
    bool IsRechecking
);
