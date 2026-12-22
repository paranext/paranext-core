/**
 * Full-app dialogs in the combined window: they cover the app area only, from just below the title
 * bar to the bottom of the window, so the title bar (and the review strip above it) stays in view.
 * Their top corners are square against the title bar and their bottom corners rounded.
 *
 * Dialogs portal to `<body>`, outside the window's tree, so the app area's top comes from a CSS
 * variable on `<html>` that {@link useFullAppDialogArea} keeps at the title bar's bottom edge.
 */
import { useEffect } from 'react';

const APP_TOP_VARIABLE = '--combined-app-top';

/**
 * Top, bottom and corners for a dialog that spans the app area's height. Pass it with a width of
 * your own, or use {@link FULL_APP_DIALOG_CLASS_NAME} for the whole area.
 */
export const FULL_APP_DIALOG_HEIGHT_CLASS_NAME =
  'tw:top-[var(--combined-app-top,0px)] tw:bottom-0 tw:h-auto tw:max-h-none tw:translate-x-0 tw:translate-y-0 tw:rtl:translate-x-0 tw:rounded-none tw:rounded-b-lg';

/** A pbr `DialogContent` className that fills the app area below the title bar. */
export const FULL_APP_DIALOG_CLASS_NAME = `${FULL_APP_DIALOG_HEIGHT_CLASS_NAME} tw:start-0 tw:end-0 tw:w-auto tw:max-w-none tw:sm:max-w-none`;

/** A pbr `DialogContent` `overlayClassName` that leaves the title bar uncovered. */
export const FULL_APP_DIALOG_OVERLAY_CLASS_NAME = 'tw:top-[var(--combined-app-top,0px)]';

/**
 * A full view's dialog (Version history's full history, Biblical terms expanded): nearly the whole
 * app area, 2rem in from each side under the title bar, so a little of the window stays in view
 * behind it, blurred by {@link FULL_APP_INSET_BACKDROP_CLASS_NAME}; the title bar stays sharp.
 */
export const FULL_APP_INSET_DIALOG_CLASS_NAME =
  'tw:top-[calc(var(--combined-app-top,0px)+2rem)] tw:bottom-8 tw:start-8 tw:end-8 tw:flex tw:h-auto tw:max-h-none tw:w-auto tw:max-w-none tw:translate-x-0 tw:translate-y-0 tw:flex-col tw:gap-0 tw:rounded-xl tw:p-0 tw:sm:max-w-none tw:rtl:translate-x-0';

/** The blurred backdrop of a full view, from the title bar's bottom edge down. */
export const FULL_APP_INSET_BACKDROP_CLASS_NAME = `${FULL_APP_DIALOG_OVERLAY_CLASS_NAME} tw:backdrop-blur-sm`;

const TITLE_BAR_SELECTOR = '[data-testid="toolbar-reserved-space-wrapper"]';

/**
 * Keeps the app area's top, the title bar's bottom edge, in a CSS variable on `<html>` while
 * mounted. The title bar remounts when the interface mode changes, so it is looked up again on
 * every change to the document.
 */
export function useFullAppDialogArea() {
  useEffect(() => {
    const root = document.documentElement;
    let top = '';
    const update = () => {
      const titleBar = document.querySelector(TITLE_BAR_SELECTOR);
      // Dialogs are placed in `<body>`'s box, which is the whole page unless `<body>` is drawn as a
      // smaller, possibly scaled, window (see `WINDOWED_CSS` in the design strip).
      const body = document.body.getBoundingClientRect();
      const scale = document.body.offsetWidth ? body.width / document.body.offsetWidth : 1;
      const next = titleBar
        ? `${Math.round((titleBar.getBoundingClientRect().bottom - body.top) / scale)}px`
        : '';
      if (next === top) return;
      top = next;
      if (next) root.style.setProperty(APP_TOP_VARIABLE, next);
      else root.style.removeProperty(APP_TOP_VARIABLE);
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      root.style.removeProperty(APP_TOP_VARIABLE);
    };
  }, []);
}
