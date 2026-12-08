// @vitest-environment jsdom
/**
 * The `\` inline markers menu in the popover's non-editable marker modes (the built-in menu, not
 * the standard-view marker palette). The popover opens with the caret inside one of the note's
 * character runs, and those runs define no child markers of their own — so what the menu offers has
 * to come from the enclosing note, or the documented shortcut opens nothing while still swallowing
 * the key.
 *
 * Mounts the REAL editor via the shared harness: the menu is gated on a live DOM selection inside
 * the note, which only a real Lexical mount produces.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  CARET_IN_NOTE_TEXT,
  caretAncestry,
  hiddenView,
  installPopoverJsdomStubs,
  REAL_EDITOR_TEST_TIMEOUT_MS,
  renderPopoverAndWaitForInit,
  settle,
  visibleView,
} from './footnote-editor.test-harness';

installPopoverJsdomStubs();
vi.setConfig({ testTimeout: REAL_EDITOR_TEST_TIMEOUT_MS });

const MARKER_MENU_TRIGGER = '\\';

/** Sends a key to the popover's document-level handler and lets the result render. */
async function pressKey(key: string) {
  act(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
  await settle();
}

function markerMenuSearchBox() {
  return screen.queryByPlaceholderText('%markerMenu_searchPlaceholder%');
}

describe('FootnoteEditor inline markers menu', () => {
  it('opens on the trigger typed into a hidden-marker view without the "can\'t be typed" notice', async () => {
    const onUnstorableTextRemoved = vi.fn();
    const { editorInput } = await renderPopoverAndWaitForInit(hiddenView, {
      onUnstorableTextRemoved,
    });
    editorInput.focus();

    // Typed into the editor, so its own keydown handling sees the key before the document does:
    // a hidden-marker view's editor refuses a typed `\` and says so, unless the menu takes it first.
    act(() => {
      editorInput.dispatchEvent(
        new KeyboardEvent('keydown', { key: MARKER_MENU_TRIGGER, bubbles: true, cancelable: true }),
      );
    });
    await settle();

    expect(markerMenuSearchBox()).not.toBeNull();
    expect(onUnstorableTextRemoved).not.toHaveBeenCalled();
  });

  it("leaves the trigger to a hidden-marker view's editor, which refuses it and says so, when there is no menu to open", async () => {
    const onUnstorableTextRemoved = vi.fn();
    const { editorInput } = await renderPopoverAndWaitForInit(hiddenView, {
      onUnstorableTextRemoved,
    });
    editorInput.focus();
    // The menu has no selection to anchor to.
    window.getSelection()?.removeAllRanges();

    act(() => {
      editorInput.dispatchEvent(
        new KeyboardEvent('keydown', { key: MARKER_MENU_TRIGGER, bubbles: true, cancelable: true }),
      );
    });
    await settle();

    expect(markerMenuSearchBox()).toBeNull();
    expect(onUnstorableTextRemoved).toHaveBeenCalledTimes(1);
    expect(onUnstorableTextRemoved).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'typing' }),
    );
  });

  it('swallows the trigger in a hidden-marker view while the right-click menu is open: no markers menu and no notice', async () => {
    const onUnstorableTextRemoved = vi.fn();
    const { editorInput } = await renderPopoverAndWaitForInit(hiddenView, {
      onUnstorableTextRemoved,
    });
    editorInput.focus();
    await act(async () => {
      (editorInput.querySelector('span.note') ?? editorInput).dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 10,
          clientY: 10,
        }),
      );
      await Promise.resolve();
    });
    // The editor package marks its own root while its menu is up.
    expect(editorInput.getAttribute('aria-controls')).toBe('editor-context-menu');

    const event = new KeyboardEvent('keydown', {
      key: MARKER_MENU_TRIGGER,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      editorInput.dispatchEvent(event);
    });
    await settle();

    expect(event.defaultPrevented).toBe(true);
    expect(markerMenuSearchBox()).toBeNull();
    expect(onUnstorableTextRemoved).not.toHaveBeenCalled();
  });

  it('opens from the trigger key with the caret in the note text, and closes on Escape', async () => {
    const { editorInput, lexical } = await renderPopoverAndWaitForInit(visibleView);
    editorInput.focus();

    await pressKey(MARKER_MENU_TRIGGER);

    // The caret sits in a character run, whose marker defines no children of its own, so a menu
    // only appears here if the markers are taken from the enclosing note.
    expect(markerMenuSearchBox()).not.toBeNull();

    await pressKey('Escape');

    expect(markerMenuSearchBox()).toBeNull();
    // Dismissing focuses the editor again; that bare focus must not push the caret out of the
    // character runs, or the user is back to typing where their text joins nothing.
    expect(caretAncestry(lexical)).toEqual(CARET_IN_NOTE_TEXT);
  });

  it('offers the markers of the note actually being edited, not a fixed note type', async () => {
    const { editorInput } = await renderPopoverAndWaitForInit(visibleView);

    // Switch the note to a cross-reference, then ask for the menu from inside its text.
    await userEvent.click(
      screen.getByRole('button', { name: /footnoteEditor_noteType_footnote_label/ }),
    );
    await userEvent.click(
      await screen.findByRole('menuitemcheckbox', {
        name: /footnoteEditor_noteType_crossReference_label/,
      }),
    );
    editorInput.focus();
    await pressKey(MARKER_MENU_TRIGGER);

    // `xo` belongs to `\x` alone — `\f` offers only `\xt` from the cross-reference group — so this
    // can only pass if the note's own marker is what the menu was built from.
    expect(markerMenuSearchBox()).not.toBeNull();
    expect(screen.queryByText('xo')).not.toBeNull();
  });

  describe('with the built-in context menu turned off', () => {
    /** Sends the trigger key and returns the event. */
    async function pressTrigger() {
      const event = new KeyboardEvent('keydown', {
        key: MARKER_MENU_TRIGGER,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        document.dispatchEvent(event);
      });
      await settle();
      return event;
    }

    it('opens the menu on the trigger', async () => {
      const { editorInput } = await renderPopoverAndWaitForInit(visibleView, {
        extraProps: { hasBuiltInContextMenu: false },
      });
      editorInput.focus();

      await pressTrigger();

      expect(markerMenuSearchBox()).not.toBeNull();
    });
  });
});
