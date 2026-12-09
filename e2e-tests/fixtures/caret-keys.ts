/**
 * Caret-movement chords for the platform the test runs on.
 *
 * Chromium on macOS does not move the caret on Home, End, Ctrl+Home or Ctrl+End: Home and End
 * scroll the page, and Control+Home/End do nothing. A Mac user moves to the line ends with Cmd+Left
 * and Cmd+Right, and to the document ends with Cmd+Up and Cmd+Down, so a spec that presses the
 * Windows/Linux keys on a Mac leaves the caret where it was and fails a later step for no reason
 * that has to do with what it tests.
 *
 * Shortcuts that differ only by modifier (Ctrl+Z vs Cmd+Z) do not need a constant here: press
 * Playwright's `ControlOrMeta+z` instead.
 */
const isMac = process.platform === 'darwin';

/** Moves the caret to the start of the line (Home; Cmd+Left on macOS). */
export const LINE_START_KEY = isMac ? 'Meta+ArrowLeft' : 'Home';
/** Moves the caret to the end of the line (End; Cmd+Right on macOS). */
export const LINE_END_KEY = isMac ? 'Meta+ArrowRight' : 'End';
/** Moves the caret to the start of the document (Ctrl+Home; Cmd+Up on macOS). */
export const DOC_START_KEY = isMac ? 'Meta+ArrowUp' : 'Control+Home';
/** Moves the caret to the end of the document (Ctrl+End; Cmd+Down on macOS). */
export const DOC_END_KEY = isMac ? 'Meta+ArrowDown' : 'Control+End';
