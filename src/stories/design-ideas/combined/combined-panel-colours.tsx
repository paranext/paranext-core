/**
 * Which panels carry the selection colour: the project editor's tool bars (Current), or the
 * read-only text panels around the editor (Flipped). Applies to every story, so the strip shows it
 * after the role and the OS.
 *
 * Flipped, the read-only text panels (the left column, Bible texts, Text Collection and
 * Commentaries) take the selection colour, primary at 20% as the Dictionary's selected word and the
 * verse-number pill use it, and the bars above the project text take the "last selected" colour,
 * `muted`, as a card or row keeps once the editor is back to the project text
 * (`cardSelectionClassName`'s `'last'`).
 */
import type { ReactNode } from 'react';
import { type DesignOption, useDesignOption } from './combined-design-options';

const CURRENT = 'current';
const FLIPPED = 'flipped';

export const PANEL_COLOURS_OPTION: DesignOption = {
  id: 'panelColours',
  label: 'Panel colours',
  question:
    'Which panels are tinted: the tool bars above the project text (primary tint) with plain read-only text panels, or the read-only text panels (the selection colour) with the bars in the last-selected colour (muted).',
  choices: [
    { value: CURRENT, label: 'Current' },
    { value: FLIPPED, label: 'Flipped' },
  ],
  defaultValue: CURRENT,
};

/** The frame's attribute value for the strip's choice. */
export function usePanelColours(): string {
  return useDesignOption(PANEL_COLOURS_OPTION);
}

/**
 * Flipped colours, for the frame that carries `data-panel-colours`.
 *
 * A read-only panel redefines `--background` for everything in it, so its own and its controls'
 * `bg-background` take the tint too. The frame keeps the theme's background in its own variable,
 * since a variable cannot be mixed from itself.
 *
 * The bars are the project editor's (`BAR_CLASS_NAME` and `HISTORY_BAR_CLASS_NAME` in
 * `combined-project-text.component.tsx`, and Version history's compare header), found by the
 * classes they share: a bottom border in primary at 40% over a primary tint at 10%.
 */
export const PANEL_COLOURS_CSS = `
[data-panel-colours] {
  --combined-page-background: var(--background);
}
[data-panel-colours='${FLIPPED}'] [data-read-only-panel] {
  --background: color-mix(in oklab, var(--primary) 20%, var(--combined-page-background));
  background-color: var(--background);
}
[data-panel-colours='${FLIPPED}'] .tw\\:border-b.tw\\:border-primary\\/40.tw\\:bg-primary\\/10 {
  background-color: var(--muted);
}`;

/** Marks a read-only text panel, which the flipped colours tint. */
export function ReadOnlyPanel({ children }: { children: ReactNode }) {
  return (
    <div data-read-only-panel="" className="tw:h-full">
      {children}
    </div>
  );
}
