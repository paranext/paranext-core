import { logger } from '@papi/frontend';
import { useEffect } from 'react';

/**
 * The editing events held off while editing is paused, besides the keys themselves. Holding off
 * `contextmenu` keeps shut any right-click menu that listens on the editor root, such as the editor
 * package's own menu where a host shows it. The platform's right-click menu listens on the
 * document, ahead of this hook, so the web view turns that menu off itself while a chapter loads.
 */
const PAUSED_EDIT_EVENTS = ['beforeinput', 'paste', 'cut', 'drop', 'contextmenu'] as const;

/** Keys that move the caret, with or without a modifier. */
const CARET_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/**
 * Whether a key press is held off while editing is paused: one that edits the document (a key that
 * types a character, Enter, Backspace, Delete, Tab, and the undo, redo, word-delete, paste and cut
 * chords) or moves the caret (the arrow and page keys, Home, End, and select-all). The caret counts
 * because the editor still shows the chapter being left: moving it there reports that chapter's
 * verse as the current reference, which pulls the reference back to the chapter the user just left.
 * The paste chords count because the editor takes them itself and reads the clipboard, which raises
 * no `paste` event to hold off, and whose result could land in the new chapter. The cut chord
 * counts because the editor takes it itself and dispatches its cut command, with no `cut` event.
 * Alt with either key, or Shift with X, is a different chord, as in the editor. Unlike the editor,
 * Ctrl and Cmd both count on every platform, so slightly more is held off than the editor acts on.
 * Every other chord is let through so the application's shortcuts keep working.
 */
function isHeldOffKey(event: KeyboardEvent): boolean {
  if (event.isComposing || CARET_KEYS.has(event.key)) return true;
  if (event.ctrlKey || event.metaKey) {
    const key = event.key.toLowerCase();
    return (
      key === 'z' ||
      key === 'y' ||
      key === 'a' ||
      (key === 'v' && !event.altKey) ||
      (key === 'x' && !event.shiftKey && !event.altKey) ||
      key === 'backspace' ||
      key === 'delete'
    );
  }
  if (event.altKey) return false;
  return (
    event.key.length === 1 ||
    event.key === 'Enter' ||
    event.key === 'Backspace' ||
    event.key === 'Delete' ||
    event.key === 'Tab'
  );
}

/**
 * Holds off every edit to the editor while `isPaused`, without making it read-only.
 *
 * After the user moves to another chapter the editor goes on showing the one being left, still
 * editable, until the new chapter's content arrives; anything typed there in the meantime cannot be
 * saved to either chapter, and is replaced a moment later when the new one loads. Making the editor
 * read-only instead would take the DOM focus from it (a non-editable element cannot hold it), so
 * the user moving between chapters from the keyboard would have to click back in. So the editor
 * stays editable and focused, and the edits themselves are stopped: caught on the way down to the
 * editor root, above the listeners the editor registers there, and cancelled so the browser does
 * not make them either. Copying and the application's shortcuts go on working.
 *
 * A paste the browser runs itself is held off as the `paste` event it raises, and the Edit flyout's
 * Paste is refused by the web view's read-only check while a chapter loads. A right-click opens no
 * menu: the web view turns the platform's right-click menu off while a chapter loads, and any menu
 * listening on the editor root is held off here as the `contextmenu` event, so Cut, Copy and Paste
 * are not offered until the chapter loads. The web view closes a right-click menu still open when
 * the chapter changes; a pick that lands during the load anyway has its Cut and Paste refused by
 * the read-only check, and its Insert items do nothing.
 *
 * The hold-off starts after the chapter's last save. The chapter-switch flush runs in the commit
 * that changes the chapter selector, the loading flag is set in an effect after it, and this hook
 * attaches its listeners a commit later. So a paste or keystroke in that gap, or a clipboard read
 * that lands after the flush, is not held off and is not saved (`isEditorContentForChapter` refuses
 * it): it shows in the chapter being left until the new one replaces it. A clipboard read started
 * in that gap can also outlast a short load, and then lands in the new chapter and is saved there.
 *
 * @param getEditorRoot Returns the editor's root element, or `undefined` while there is none.
 * @param isPaused Whether edits are held off now.
 */
export function usePauseEditing(
  getEditorRoot: () => HTMLElement | undefined,
  isPaused: boolean,
): void {
  useEffect(() => {
    if (!isPaused) return undefined;
    const root = getEditorRoot();
    // Listened for on the root's parent, in the capture phase, so they run before any listener on
    // the root itself whatever the order listeners at an event's own target run in.
    const container = root?.parentElement;
    if (!root || !container) return undefined;

    let hasLoggedHoldOff = false;
    const holdOff = (event: Event) => {
      if (!(event.target instanceof Node) || !root.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      // The user sees nothing happen, so say in the log why the edit did not land. Once per pause,
      // since a held key repeats, and by event type only, so the log never holds what was typed.
      if (hasLoggedHoldOff) return;
      hasLoggedHoldOff = true;
      logger.debug(`Held off a ${event.type} in the editor while the chapter loads`);
    };
    const holdOffEditingKey = (event: KeyboardEvent) => {
      if (isHeldOffKey(event)) holdOff(event);
    };

    container.addEventListener('keydown', holdOffEditingKey, true);
    PAUSED_EDIT_EVENTS.forEach((type) => container.addEventListener(type, holdOff, true));
    return () => {
      container.removeEventListener('keydown', holdOffEditingKey, true);
      PAUSED_EDIT_EVENTS.forEach((type) => container.removeEventListener(type, holdOff, true));
    };
  }, [getEditorRoot, isPaused]);
}
