/**
 * The signal that the user changed the project in the window: its text, a footnote, a comment,
 * Biblical terms renderings, checking decisions, a version restored, a project setting, the project
 * plan or the team layout. The Sync bet's status listens, so the project then has changes to send.
 * Changes that only affect the view (selection, filters, panels) do not send it.
 */

const listeners = new Set<() => void>();

/** Tells the listeners the project has a change that a sync would send. */
export function markProjectChanged() {
  listeners.forEach((listener) => listener());
}

/** Calls `listener` on every {@link markProjectChanged}; returns the unsubscriber. */
export function onProjectChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
