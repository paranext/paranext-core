/** How many views Back can return through */
const HISTORY_LIMIT = 100;

/** The views the reader has been shown, and which one is current. Never empty. */
export type LibraryHistory<View> = { readonly views: readonly View[]; readonly index: number };

export function createHistory<View>(view: View): LibraryHistory<View> {
  return { views: [view], index: 0 };
}

export function currentView<View>(history: LibraryHistory<View>): View {
  return history.views[history.index];
}

export function canGoBack<View>(history: LibraryHistory<View>): boolean {
  return history.index > 0;
}

export function canGoForward<View>(history: LibraryHistory<View>): boolean {
  return history.index < history.views.length - 1;
}

/** Shows a new view; the views Forward would have returned to are dropped, as in a browser */
export function pushView<View>(history: LibraryHistory<View>, view: View): LibraryHistory<View> {
  const views = [...history.views.slice(0, history.index + 1), view].slice(-HISTORY_LIMIT);
  return { views, index: views.length - 1 };
}

/** Changes the current view without adding a step, e.g. when a list moves to another page */
export function replaceView<View>(history: LibraryHistory<View>, view: View): LibraryHistory<View> {
  const views = [...history.views];
  views[history.index] = view;
  return { views, index: history.index };
}

export function goBack<View>(history: LibraryHistory<View>): LibraryHistory<View> {
  return canGoBack(history) ? { ...history, index: history.index - 1 } : history;
}

export function goForward<View>(history: LibraryHistory<View>): LibraryHistory<View> {
  return canGoForward(history) ? { ...history, index: history.index + 1 } : history;
}
