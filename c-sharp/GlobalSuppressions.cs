using System.Diagnostics.CodeAnalysis;

// Suppressions that cannot sit on the member itself. Prefer an attribute on the member; add an entry
// here only when the member's own file must stay untouched, and say why.

// Paratext 10 Studio's repo patch replaces this method's body with a read of instance state, and its
// hunk matches the method's exact surrounding lines, so an attribute there would stop the patch
// applying. In core the body reads no instance state, which is all CA1822 sees.
[assembly: SuppressMessage(
    "Performance",
    "CA1822:Mark members as static",
    Justification = "Instance handler that Paratext 10 Studio's patch fills with instance state",
    Scope = "member",
    Target = "~M:Paranext.DataProvider.Projects.SendReceive.ParatextProjectSendReceiveService.GetSyncActivity~Paranext.DataProvider.Projects.SendReceive.SyncActivityState"
)]
