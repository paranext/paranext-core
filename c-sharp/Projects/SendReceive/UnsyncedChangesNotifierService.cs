using Paranext.DataProvider.NetworkObjects.Documentation;
using static Paranext.DataProvider.NetworkObjects.Documentation.ExperimentalMethodDocumentation;

namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Bridges <see cref="ParatextProjectSendReceiveService.UnsyncedChangesChanged"/> to the PAPI so
/// the renderer can show, per project, which direction Send/Receive has work in: local changes this
/// user's next sync would send (<c>toSend</c>) and server changes not yet received
/// (<c>toReceive</c>).
/// <para>
/// Two surfaces, both carrying the same wire shape <c>{ toSend, toReceive, isRechecking }</c> (an
/// <see cref="UnsyncedChangesState"/> serialized via the shared camelCase PAPI JSON options):
/// <list type="bullet">
/// <item><description>
/// A <c>paratextBibleSendReceive.onUnsyncedChangesChanged</c> event, pushed on every raise of
/// <see cref="ParatextProjectSendReceiveService.UnsyncedChangesChanged"/> with the live snapshot.
/// </description></item>
/// <item><description>
/// A <c>command:paratextBibleSendReceive.getUnsyncedChanges</c> request handler returning the
/// current snapshot, so a renderer can seed its state on demand without waiting for the next
/// transition.
/// </description></item>
/// </list>
/// Both read <see cref="ParatextProjectSendReceiveService.GetUnsyncedChanges"/>, which is always
/// empty in public Platform.Bible. The registration, baseline-emit, and forwarding mechanics all
/// live in <see cref="SendReceiveSnapshotNotifierService{TSnapshot}"/>, which this shares with
/// <see cref="SyncActivityNotifierService"/>.
/// </para>
/// </summary>
internal class UnsyncedChangesNotifierService(
    PapiClient papiClient,
    ParatextProjectSendReceiveService sendReceiveService
)
{
    /// <summary>
    /// Wire name of the unsynced-changes-changed event. camelCase to match the PAPI event-name
    /// convention; the renderer subscribes to this exact string.
    /// </summary>
    private const string UnsyncedChangesChangedEvent =
        "paratextBibleSendReceive.onUnsyncedChangesChanged";

    /// <summary>
    /// Wire name of the "which projects have unsynced changes?" pull command.
    /// </summary>
    private const string GetUnsyncedChangesCommand =
        "command:paratextBibleSendReceive.getUnsyncedChanges";

    /// <summary>
    /// What both wire surfaces report, in the words of their OpenRPC summaries.
    /// </summary>
    private const string SnapshotDescription =
        "toSend lists the projects with local changes this user's next Send/Receive would send, "
        + "never a project the user is an Observer on or not a member of. toReceive lists the "
        + "projects for which the server holds changes not yet received here; it is refreshed "
        + "periodically, so it can lag the server. isRechecking is true while a sync runs and until "
        + "the snapshot after it has been refreshed; the snapshot that clears it is pushed even when "
        + "neither list changed. All are empty in a build that does not implement Send/Receive, "
        + "such as public Platform.Bible.";

    /// <summary>
    /// OpenRPC documentation sent along with the <see cref="UnsyncedChangesChangedEvent"/>
    /// registration. The event is experimental, so this carries the <c>x-experimental</c> wire
    /// marker.
    /// </summary>
    private static readonly OpenRpcSingleNotificationDocumentation s_unsyncedChangesEventDocumentation =
        new()
        {
            Notification = new()
            {
                Experimental = true,
                Summary =
                    "Announces, per sync direction, the projects with changes waiting "
                    + "({ toSend, toReceive, isRechecking }), whenever the snapshot changes. "
                    + SnapshotDescription,
                Params =
                [
                    new()
                    {
                        Name = "state",
                        Summary =
                            "The current unsynced-changes snapshot ({ toSend, toReceive, isRechecking })",
                        Required = true,
                        Schema = new() { Type = "object" },
                    },
                ],
            },
        };

    private readonly SendReceiveSnapshotNotifierService<UnsyncedChangesState> _notifier =
        new(
            papiClient,
            UnsyncedChangesChangedEvent,
            GetUnsyncedChangesCommand,
            sendReceiveService.GetUnsyncedChanges,
            handler =>
            {
                // Raises can come from several threads at once. The gate serializes
                // read-then-forward, so two raises landing together cannot forward their reads in
                // the opposite order and leave the renderer on the older snapshot until the next
                // change. The forward never awaits, so the gate is held only for the synchronous
                // send start.
                var forwardGate = new object();
                sendReceiveService.UnsyncedChangesChanged += () =>
                {
                    lock (forwardGate)
                        handler(sendReceiveService.GetUnsyncedChanges());
                };
            },
            s_unsyncedChangesEventDocumentation,
            Create(
                "Returns, per sync direction, the projects with changes waiting ({ toSend, "
                    + "toReceive, isRechecking }) so a renderer can seed its indicator on demand "
                    + "instead of waiting for the next onUnsyncedChangesChanged transition. "
                    + SnapshotDescription,
                result: ResultOf(
                    "object",
                    "The current unsynced-changes snapshot ({ toSend, toReceive, isRechecking })"
                )
            )
        );

    /// <summary>
    /// Registers both wire surfaces and emits the current snapshot. See
    /// <see cref="SendReceiveSnapshotNotifierService{TSnapshot}.InitializeAsync"/> for the ordering
    /// guarantees this does and does not provide.
    /// </summary>
    public Task InitializeAsync() => _notifier.InitializeAsync();
}
