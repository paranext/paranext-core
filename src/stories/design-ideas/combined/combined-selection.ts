/**
 * The selection tints, by role: the one place to change how strongly the sketch marks what is
 * selected. Each is primary at a fixed share, the same in light and dark mode and in every theme.
 *
 * - {@link CARD_SELECTION_CLASS_NAME}: a selected card or row, a block of text and controls.
 * - {@link ITEM_SELECTION_CLASS_NAME} and {@link TOGGLE_SELECTION_CLASS_NAME}: a selected item, a
 *   button, word or toggle; small, so it takes more than a card's large area needs.
 *
 * The classes are whole literal strings so Tailwind finds them. The primary tints of banners,
 * chips, highlights and hovers are not selections and keep their own classes.
 */

/**
 * A selected card or row: primary at 15%, kept under the pointer over any hover background of its
 * own (a list row's or a ghost button's).
 */
export const CARD_SELECTION_CLASS_NAME = 'tw:bg-primary/15 tw:hover:bg-primary/15!';

/**
 * A selected item, such as a pressed button or a picked word: primary at 20%, under the pointer
 * too.
 */
export const ITEM_SELECTION_CLASS_NAME = 'tw:bg-primary/20 tw:hover:bg-primary/20';

/** A toggle group item while it is on: the item selection, for Radix's `data-state="on"`. */
export const TOGGLE_SELECTION_CLASS_NAME = 'tw:data-[state=on]:bg-primary/20';
