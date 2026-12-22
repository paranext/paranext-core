/**
 * The reviewer's control bar above the combined window: the operating system whose window buttons
 * frame the title bar, the artifact's story picker, the role, the panel colours, and the open
 * design questions of the story and its bets. Styled apart from the app on purpose, so it never
 * reads as part of the design under review.
 */
import { type CSSProperties, type ReactNode, useLayoutEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { WindowSizeContext } from '../../platform/current-app-window-controls';
import { toggleWindowMaximized, useIsWindowMaximized } from './combined-window-size';
import { ThemeMockContext } from '../../../../.storybook/mocks/theme-mock-channel';
import { useFullAppDialogArea } from './combined-full-app-dialog';
import { useCombinedThemeMock } from './combined-theme';
import { LOGO_THEME_CSS } from './combined-logo-theme';
import { PANEL_COLOURS_CSS, PANEL_COLOURS_OPTION, usePanelColours } from './combined-panel-colours';
import type { CombinedBet } from './combined-bet.model';
import {
  type DesignOption,
  ROLES,
  setDesignOption,
  setRole,
  setWindowOs,
  useDesignOption,
  useRole,
  useWindowOs,
  WINDOW_OSES,
} from './combined-design-options';

/** The strip's height; the window below it takes the rest of the screen. */
export const DESIGN_STRIP_HEIGHT_PX = 40;

/**
 * The id `.storybook-artifact/picker.js` looks for: its story picker moves into this element while
 * it exists. Without the artifact build there is no picker and the slot stays empty.
 */
const STORY_PICKER_SLOT_ID = 'artifact-story-slot';

/**
 * `.storybook-artifact/picker.js`'s picker element, and the named slot in it, right after its Theme
 * select, where the panel colours show in the artifact build.
 */
const STORY_PICKER_ID = 'artifact-story-picker';
const STORY_PICKER_AFTER_THEME_SLOT = 'after-theme';

/** The artifact picker, when it offers a place beside its Theme select; otherwise undefined. */
function findPickerAfterTheme(): HTMLElement | undefined {
  const picker = document.getElementById(STORY_PICKER_ID);
  return picker?.shadowRoot?.querySelector(`slot[name='${STORY_PICKER_AFTER_THEME_SLOT}']`)
    ? picker
    : undefined;
}

/** Choices up to this many, with labels this short in total, show as buttons; longer ones a select. */
const MAX_SEGMENTED_CHOICES = 3;
const MAX_SEGMENTED_LABEL_LENGTH = 28;

const STRIP_STYLE: CSSProperties = {
  height: DESIGN_STRIP_HEIGHT_PX,
  background: '#18181b',
  color: '#e4e4e7',
  borderBottom: '1px solid #3f3f46',
  font: '12px/1.2 system-ui, sans-serif',
};

/** Buttons and selects in the strip's own neutral look, independent of the app's theme. */
const STRIP_CSS = `
[data-design-strip] .strip-segments { display: inline-flex; border: 1px solid #52525b; border-radius: 6px; overflow: hidden; }
[data-design-strip] .strip-segments button { font: inherit; color: #d4d4d8; background: transparent; border: 0; padding: 3px 8px; cursor: pointer; white-space: nowrap; }
[data-design-strip] .strip-segments button + button { border-inline-start: 1px solid #52525b; }
[data-design-strip] .strip-segments button:hover { color: #fff; background: #27272a; }
[data-design-strip] .strip-segments button[aria-pressed='true'] { color: #18181b; background: #e4e4e7; }
[data-design-strip] select { font: inherit; color: #fff; background: #27272a; border: 1px solid #52525b; border-radius: 6px; padding: 3px 4px; }
[data-design-strip] :is(button, select):focus-visible { outline: 2px solid #a1a1aa; outline-offset: 1px; }
`;

function Segments<T extends string>({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <span role="group" aria-label={label} className="strip-segments">
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === value}
          onClick={() => onChange(choice.value)}
        >
          {choice.label}
        </button>
      ))}
    </span>
  );
}

/** A control with its label before it. The controls carry no tooltips. */
function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="tw:inline-flex tw:shrink-0 tw:items-center tw:gap-1.5">
      <span className="tw:text-[#a1a1aa]">{label}:</span>
      {children}
    </span>
  );
}

/** A select for `option`, named by its label. */
function DesignOptionSelect({ option }: { option: DesignOption }) {
  const value = useDesignOption(option);
  return (
    <select
      aria-label={option.label}
      value={value}
      onChange={(event) => setDesignOption(option.id, event.target.value)}
    >
      {option.choices.map((choice) => (
        <option key={choice.value} value={choice.value}>
          {choice.label}
        </option>
      ))}
    </select>
  );
}

/**
 * The panel colours, a question for every story, as a select. In the artifact build it shows in the
 * picker, right after the Theme select; in plain Storybook, where there is no picker, it shows in
 * the strip after the role. It reads and sets the same option store either way.
 */
function PanelColoursControl() {
  const [pickerHost] = useState(findPickerAfterTheme);
  if (pickerHost)
    return createPortal(
      <span
        slot={STORY_PICKER_AFTER_THEME_SLOT}
        className="tw:inline-flex tw:items-center tw:gap-1.5"
      >
        <span>{PANEL_COLOURS_OPTION.label}</span>
        <DesignOptionSelect option={PANEL_COLOURS_OPTION} />
      </span>,
      pickerHost,
    );
  return (
    <Labelled label={PANEL_COLOURS_OPTION.label}>
      <DesignOptionSelect option={PANEL_COLOURS_OPTION} />
    </Labelled>
  );
}

function DesignOptionControl({ option }: { option: DesignOption }) {
  const value = useDesignOption(option);
  const labelLength = option.choices.reduce((total, choice) => total + choice.label.length, 0);
  const isSegmented =
    option.choices.length <= MAX_SEGMENTED_CHOICES && labelLength <= MAX_SEGMENTED_LABEL_LENGTH;
  return (
    <Labelled label={option.label}>
      {isSegmented ? (
        <Segments
          label={option.label}
          choices={option.choices}
          value={value}
          onChange={(next) => setDesignOption(option.id, next)}
        />
      ) : (
        <DesignOptionSelect option={option} />
      )}
    </Labelled>
  );
}

function Divider() {
  return <span aria-hidden className="tw:h-5 tw:w-px tw:shrink-0 tw:bg-[#3f3f46]" />;
}

/** The strip itself. Scrolls sideways when the questions do not fit, so its height never changes. */
export function CombinedDesignStrip({
  bets,
  storyOptions = [],
}: {
  bets: readonly CombinedBet[];
  /** The story's own demo controls, shown before its bets' questions. */
  storyOptions?: readonly DesignOption[];
}) {
  const role = useRole();
  const windowOs = useWindowOs();
  const options = [...storyOptions, ...bets.flatMap((bet) => bet.designOptions ?? [])];
  return (
    <div
      data-design-strip
      // The first-use tour lets clicks through to elements marked so, so the strip stays usable.
      data-tour-passthrough=""
      role="toolbar"
      aria-label="Design review controls"
      className="tw:flex tw:w-full tw:shrink-0 tw:items-center tw:gap-3 tw:overflow-x-auto tw:overflow-y-hidden tw:px-2"
      style={STRIP_STYLE}
    >
      <style>{STRIP_CSS}</style>
      <select
        aria-label="Operating system"
        value={windowOs}
        onChange={(event) => {
          const next = WINDOW_OSES.find((each) => each.value === event.target.value);
          if (next) setWindowOs(next.value);
        }}
      >
        {WINDOW_OSES.map((each) => (
          <option key={each.value} value={each.value}>
            {each.label}
          </option>
        ))}
      </select>
      <div
        id={STORY_PICKER_SLOT_ID}
        className="tw:flex tw:shrink-0 tw:items-center tw:empty:hidden"
      />
      <Labelled label="Role">
        <Segments label="Role" choices={ROLES} value={role} onChange={setRole} />
      </Labelled>
      <PanelColoursControl />
      {options.length > 0 && <Divider />}
      {options.map((option) => (
        <DesignOptionControl key={option.id} option={option} />
      ))}
    </div>
  );
}

/**
 * Whatever is inside the frame takes the frame's height rather than the screen's: the window sizes
 * itself to the screen when it runs on its own.
 */
const FRAME_CSS = `
[data-design-strip-frame] .tw\\:h-screen {
  height: 100%;
}`;

/** The window's size when it is not maximized, and its least distance from the desktop's edges. */
const WINDOW_WIDTH_PX = 1280;
const WINDOW_HEIGHT_PX = 720;
const DESKTOP_MARGIN_PX = 24;

/**
 * The window when it is not maximized: `<body>` becomes the 1280 × 720 window, centred on a desktop
 * under the strip, which moves out of `<body>` to the top of the page. Making `<body>` the window
 * keeps what portals to `<body>` (dialogs, popovers, menus, tooltips, full views) inside it: the
 * window's transform makes it the containing block of their fixed positions. They are not clipped
 * to it: popovers still keep clear of the canvas's edges rather than the window's, so one opened by
 * the window's edge may reach past it, rather than being cut off; the story's own root is clipped
 * to the window instead. Radix places popovers, menus, selects and tooltips in the canvas's
 * coordinates (Floating UI never takes `<body>` for their containing block), so their wrappers are
 * moved back by the window's offset and scale: they sit where Radix means them to, at the canvas's
 * size rather than the window's. On a canvas too small for it, the window is scaled down whole, so
 * its layout stays the one it has at 1280 × 720. {@link useDesktopPlacement} sets the variables.
 */
const WINDOWED_CSS = `
html {
  overflow: hidden;
  background: linear-gradient(160deg, #6b7a8c, #3f4a57) fixed !important;
}
html body {
  position: fixed !important;
  left: var(--combined-window-left, 0px) !important;
  top: var(--combined-window-top, 0px) !important;
  width: ${WINDOW_WIDTH_PX}px !important;
  height: ${WINDOW_HEIGHT_PX}px !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: visible !important;
  transform: scale(var(--combined-window-scale, 1));
  transform-origin: 0 0;
  background: var(--background);
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35), 0 24px 64px rgb(0 0 0 / 0.45);
}
[data-combined-window-root] {
  height: ${WINDOW_HEIGHT_PX}px;
}
html body #storybook-root {
  height: 100%;
  overflow: hidden;
  border-radius: inherit;
}
[data-radix-popper-content-wrapper] {
  translate: calc(var(--combined-window-left, 0px) / var(--combined-window-scale, 1) * -1)
    calc(var(--combined-window-top, 0px) / var(--combined-window-scale, 1) * -1);
  scale: calc(1 / var(--combined-window-scale, 1));
  transform-origin: 0 0 !important;
}`;

/** MacOS rounds a window's corners. */
const WINDOWED_MACOS_CSS = `
html body {
  border-radius: 10px;
}`;

const DESKTOP_VARIABLES = [
  '--combined-window-left',
  '--combined-window-top',
  '--combined-window-scale',
] as const;

/**
 * A place for the strip outside `<body>` while the window is not maximized, appended to `<html>`
 * while mounted. React portals aimed at `<html>` itself land in `<body>`, so it needs its own.
 */
function useDesktopStripHost(isMaximized: boolean): HTMLElement | undefined {
  const [host] = useState(() => document.createElement('div'));
  useLayoutEffect(() => {
    if (isMaximized) return undefined;
    host.setAttribute('data-combined-desktop-strip', '');
    host.style.cssText = 'position: fixed; inset: 0 0 auto 0;';
    document.documentElement.appendChild(host);
    return () => host.remove();
  }, [host, isMaximized]);
  return isMaximized ? undefined : host;
}

/**
 * While the window is not maximized, centres it on the desktop below the strip and scales it down
 * when the desktop is smaller than the window, through variables on `<html>` that
 * {@link WINDOWED_CSS} reads.
 */
function useDesktopPlacement(isMaximized: boolean) {
  useLayoutEffect(() => {
    if (isMaximized) return undefined;
    const root = document.documentElement;
    const place = () => {
      const width = window.innerWidth;
      const height = window.innerHeight - DESIGN_STRIP_HEIGHT_PX;
      const scale = Math.min(
        1,
        (width - 2 * DESKTOP_MARGIN_PX) / WINDOW_WIDTH_PX,
        (height - 2 * DESKTOP_MARGIN_PX) / WINDOW_HEIGHT_PX,
      );
      const left = (width - WINDOW_WIDTH_PX * scale) / 2;
      const top = DESIGN_STRIP_HEIGHT_PX + (height - WINDOW_HEIGHT_PX * scale) / 2;
      root.style.setProperty('--combined-window-left', `${left}px`);
      root.style.setProperty('--combined-window-top', `${top}px`);
      root.style.setProperty('--combined-window-scale', String(scale));
    };
    place();
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      DESKTOP_VARIABLES.forEach((variable) => root.style.removeProperty(variable));
    };
  }, [isMaximized]);
}

/**
 * The strip above `children`, together exactly the screen's height. The window's user menu sets the
 * appearance, and full-app dialogs learn where the app area starts.
 */
export function WithCombinedDesignStrip({
  bets,
  storyOptions,
  children,
}: {
  bets: readonly CombinedBet[];
  /** See {@link CombinedDesignStrip}. */
  storyOptions?: readonly DesignOption[];
  children: ReactNode;
}) {
  const themeMock = useCombinedThemeMock();
  const panelColours = usePanelColours();
  const windowOs = useWindowOs();
  const isMaximized = useIsWindowMaximized();
  const windowSize = useMemo(
    () => ({ isMaximized, onToggleMaximized: toggleWindowMaximized }),
    [isMaximized],
  );
  useFullAppDialogArea();
  useDesktopPlacement(isMaximized);
  const desktopStripHost = useDesktopStripHost(isMaximized);
  const strip = <CombinedDesignStrip bets={bets} storyOptions={storyOptions} />;
  return (
    <ThemeMockContext.Provider value={themeMock}>
      <WindowSizeContext.Provider value={windowSize}>
        <div
          data-combined-window-root
          className="tw:flex tw:h-screen tw:w-full tw:flex-col tw:overflow-hidden"
        >
          {/* Out of the window while it is not maximized, at the top of the page. The window's content
            keeps its place in the tree either way, so toggling never remounts it. */}
          {desktopStripHost
            ? createPortal(
                <>
                  {strip}
                  <style>{WINDOWED_CSS}</style>
                  {windowOs === 'macos' && <style>{WINDOWED_MACOS_CSS}</style>}
                </>,
                desktopStripHost,
              )
            : strip}
          <div
            data-design-strip-frame
            data-panel-colours={panelColours}
            className="tw:relative tw:min-h-0 tw:flex-1"
          >
            <style>{FRAME_CSS}</style>
            <style>{PANEL_COLOURS_CSS}</style>
            <style>{LOGO_THEME_CSS}</style>
            {children}
          </div>
        </div>
      </WindowSizeContext.Provider>
    </ThemeMockContext.Provider>
  );
}
