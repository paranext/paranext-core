/**
 * Which of two bars in the project editor's column carries which background: a tool's header above
 * the project text (Find, Comments, Checks, Biblical terms, Version history and the others), and
 * the "Read-only" notice right below it. Applies to every story.
 *
 * Current: the header in primary at 10%, the read-only notice in muted at 40%. Flipped: the two
 * swap, so the header is muted at 40% and the notice primary at 10%. Only the backgrounds swap;
 * borders and text stay as they are. Warning: both take the theme's warning colours, the header in
 * warning at 15% and the notice at 30%, each with a warning border and its text in
 * warning-foreground. That text reads at 12.8:1 or more on either tint in the Paratext theme, light
 * (amber-950 on amber-400) and dark (amber-50 on amber-900), where the header's muted text would
 * fall to 3.9:1 in light.
 */
import { type DesignOption, useDesignOption } from './combined-design-options';

const CURRENT = 'current';
const FLIPPED = 'flipped';
const WARNING = 'warning';

export const PANEL_COLOURS_OPTION: DesignOption = {
  id: 'panelColours',
  label: 'Banner color',
  question:
    'Which bar takes which background: the tool header above the project text in the primary tint and the read-only notice below it in muted, the other way round, or both in the warning colour.',
  choices: [
    { value: CURRENT, label: 'Current' },
    { value: FLIPPED, label: 'Flipped' },
    { value: WARNING, label: 'Warning' },
  ],
  defaultValue: CURRENT,
};

/** The frame's attribute value for the strip's choice. */
export function usePanelColours(): string {
  return useDesignOption(PANEL_COLOURS_OPTION);
}

/** The two backgrounds, as the bars' Tailwind classes draw them (`bg-primary/10`, `bg-muted/40`). */
const TOOL_HEADER_BACKGROUND = 'color-mix(in oklab, var(--primary) 10%, transparent)';
const READ_ONLY_BAR_BACKGROUND = 'color-mix(in oklab, var(--muted) 40%, transparent)';

const warningTint = (percent: number) =>
  `color-mix(in oklab, var(--warning) ${percent}%, transparent)`;

/**
 * Flipped and warning colours, for the frame that carries `data-panel-colours`. The tool headers
 * carry `data-tool-header` (`combined-project-text.component.tsx` and Version history's compare
 * header); the read-only notice carries `data-read-only-banner`.
 */
export const PANEL_COLOURS_CSS = `
[data-panel-colours='${FLIPPED}'] [data-tool-header] {
  background-color: ${READ_ONLY_BAR_BACKGROUND};
}
[data-panel-colours='${FLIPPED}'] [data-read-only-banner] {
  background-color: ${TOOL_HEADER_BACKGROUND};
}
[data-panel-colours='${WARNING}'] [data-tool-header] {
  --muted-foreground: var(--warning-foreground);
  background-color: ${warningTint(15)};
  border-color: var(--warning);
  color: var(--warning-foreground);
}
[data-panel-colours='${WARNING}'] [data-read-only-banner] {
  background-color: ${warningTint(30)};
  border-color: var(--warning);
  color: var(--warning-foreground);
}`;
