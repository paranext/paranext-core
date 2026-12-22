/**
 * The reviewer's control bar above the combined window: the operating system whose window buttons
 * frame the title bar, the artifact's story picker, the role, the panel colours, and the open
 * design questions of the story and its bets. Styled apart from the app on purpose, so it never
 * reads as part of the design under review.
 */
import { Monitor, Moon, MoreVertical, Sun } from 'lucide-react';
import { Z_INDEX_FIRST_RUN } from 'platform-bible-react';
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { WindowSizeContext } from '../../platform/current-app-window-controls';
import { toggleWindowMaximized, useIsWindowMaximized } from './combined-window-size';
import {
  ThemeMockContext,
  type ThemeMockColorScheme,
} from '../../../../.storybook/mocks/theme-mock-channel';
import { useFullAppDialogArea } from './combined-full-app-dialog';
import { useCombinedThemeMock } from './combined-theme';
import { LOGO_THEME_CSS } from './combined-logo-theme';
import { CAPPUCCINO_THEME_CSS } from './combined-cappuccino-theme';
import { PANEL_COLOURS_CSS, PANEL_COLOURS_OPTION, usePanelColours } from './combined-panel-colours';
import type { CombinedBet } from './combined-bet.model';
import {
  type DesignOption,
  ROLES,
  setDesignOption,
  setOfferedDesignOptions,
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

/**
 * The Scripture editor's stylesheet (`_editor-overrides.scss`, imported for the Real editor) rings
 * every focused element on the page with a box-shadow. In the app it applies only inside the
 * editor's frame, so a search field in the window's own popovers (the reference control's, the
 * command lists') shows no ring there; nor does it here. The selector outranks that rule's.
 */
const SEARCH_INPUT_FOCUS_CSS = `
input[cmdk-input]:focus-visible { box-shadow: none; }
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

/** The strip's menus' own look, in the strip's neutral colours. */
const STRIP_MENU_CSS = `
[data-strip-menu-trigger] { display: inline-grid; place-items: center; box-sizing: border-box; width: 24px; height: 24px; padding: 0; font: inherit; color: #d4d4d8; background: #27272a; border: 1px solid #52525b; border-radius: 6px; cursor: pointer; }
[data-strip-menu-trigger]:hover, [data-strip-menu-trigger][aria-expanded='true'] { color: #fff; background: #3f3f46; }
[data-strip-menu-trigger]:focus-visible, [data-strip-menu] [role='menuitemradio']:focus-visible { outline: 2px solid #a1a1aa; outline-offset: 1px; }
[data-strip-menu] { position: fixed; min-width: 160px; padding: 4px; font: 12px/1.2 system-ui, sans-serif; color: #e4e4e7; background: #18181b; border: 1px solid #3f3f46; border-radius: 8px; box-shadow: 0 8px 24px rgb(0 0 0 / 0.4); }
[data-strip-menu] [data-strip-menu-heading] { display: block; padding: 6px 8px 4px; color: #a1a1aa; }
[data-strip-menu] [role='menuitemradio'] { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px 8px; font: inherit; color: inherit; text-align: start; background: transparent; border: 0; border-radius: 4px; cursor: pointer; }
[data-strip-menu] [role='menuitemradio']:hover, [data-strip-menu] [role='menuitemradio']:focus { background: #27272a; outline: none; }
[data-strip-menu] [data-strip-menu-check] { display: inline-block; width: 8px; height: 8px; border: 1px solid #a1a1aa; border-radius: 50%; }
[data-strip-menu] [role='menuitemradio'][aria-checked='true'] [data-strip-menu-check] { background: #e4e4e7; border-color: #e4e4e7; }
`;

/** One choice in a {@link StripRadioMenu}. */
type StripMenuChoice = { value: string; label: string; icon?: ReactNode };

/**
 * An icon button with a menu of radio items, the current one checked. A plain menu of the strip's
 * own, not the app's, so it opens over the strip wherever the strip sits, also while the window is
 * not maximized and the strip is outside `<body>`. Escape, a click outside and a pick close it; the
 * arrow keys move between its items.
 */
function StripRadioMenu({
  label,
  trigger,
  groupLabel,
  choices,
  value,
  onChange,
}: {
  /** The button's and the menu's accessible name. */
  label: string;
  trigger: ReactNode;
  /** A heading over the choices, when the menu's name does not say what they are. */
  groupLabel?: string;
  choices: readonly StripMenuChoice[];
  value: string;
  onChange: (value: string) => void;
}) {
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const isOpen = !!position;
  // React refs start as null until the elements mount.
  // eslint-disable-next-line no-null/no-null
  const triggerRef = useRef<HTMLButtonElement>(null);
  // As above: null until the menu mounts.
  // eslint-disable-next-line no-null/no-null
  const menuRef = useRef<HTMLDivElement>(null);
  const close = (shouldFocusTrigger: boolean) => {
    setPosition(undefined);
    if (shouldFocusTrigger) triggerRef.current?.focus();
  };
  const items = () => [
    ...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []),
  ];
  useEffect(() => {
    if (!isOpen) return undefined;
    (items().find((item) => item.getAttribute('aria-checked') === 'true') ?? items()[0])?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const path = event.composedPath();
      if (menuRef.current && path.includes(menuRef.current)) return;
      if (triggerRef.current && path.includes(triggerRef.current)) return;
      setPosition(undefined);
    };
    // Escape is taken before the window's own key handlers see it, some of which stop it.
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setPosition(undefined);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onEscape, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onEscape, true);
    };
  }, [isOpen]);
  const onMenuKeyDown = (event: KeyboardEvent) => {
    const all = items();
    const index = all.findIndex((item) => item.matches(':focus'));
    if (event.key === 'Tab') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      all[(index + step + all.length) % all.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      all[event.key === 'Home' ? 0 : all.length - 1]?.focus();
    }
  };
  const radioItems = choices.map((choice) => (
    <button
      key={choice.value}
      type="button"
      role="menuitemradio"
      aria-checked={choice.value === value}
      tabIndex={-1}
      onClick={() => {
        onChange(choice.value);
        close(true);
      }}
    >
      <span aria-hidden data-strip-menu-check="" />
      {choice.icon}
      <span>{choice.label}</span>
    </button>
  ));
  return (
    <>
      <style>{STRIP_MENU_CSS}</style>
      <button
        ref={triggerRef}
        type="button"
        data-strip-menu-trigger=""
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          if (isOpen) return close(false);
          const rect = triggerRef.current?.getBoundingClientRect();
          if (rect) setPosition({ left: rect.left, top: rect.bottom + 4 });
          return undefined;
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' || isOpen) return;
          event.preventDefault();
          triggerRef.current?.click();
        }}
      >
        {trigger}
      </button>
      {position && (
        <div
          ref={menuRef}
          role="menu"
          tabIndex={-1}
          aria-label={label}
          data-strip-menu=""
          style={{ left: position.left, top: position.top, zIndex: Z_INDEX_FIRST_RUN }}
          onKeyDown={onMenuKeyDown}
        >
          {groupLabel ? (
            <div role="group" aria-label={groupLabel}>
              <span aria-hidden data-strip-menu-heading="">
                {groupLabel}
              </span>
              {radioItems}
            </div>
          ) : (
            radioItems
          )}
        </div>
      )}
    </>
  );
}

const ICON_CLASS_NAME = 'tw:size-3.5';

/** The appearances, with the icons the app's user menu gives them. */
const APPEARANCES: readonly (StripMenuChoice & { value: ThemeMockColorScheme })[] = [
  { value: 'light', label: 'Light', icon: <Sun aria-hidden className={ICON_CLASS_NAME} /> },
  { value: 'dark', label: 'Dark', icon: <Moon aria-hidden className={ICON_CLASS_NAME} /> },
  { value: 'system', label: 'System', icon: <Monitor aria-hidden className={ICON_CLASS_NAME} /> },
];

/**
 * Light, dark or system, as the app's user menu sets it: both read and set the window's theme mock,
 * so they always agree.
 */
function AppearanceMenu() {
  const theme = useContext(ThemeMockContext);
  if (!theme) return undefined;
  const current = APPEARANCES.find((each) => each.value === theme.colorScheme) ?? APPEARANCES[0];
  return (
    <StripRadioMenu
      label="Appearance"
      trigger={current.icon}
      choices={APPEARANCES}
      value={current.value}
      onChange={(next) => {
        const appearance = APPEARANCES.find((each) => each.value === next);
        if (appearance) theme.setColorScheme(appearance.value);
      }}
    />
  );
}

/** The ⋮ menu of settings for every story: the banner color. */
function DesignSettingsMenu() {
  const value = useDesignOption(PANEL_COLOURS_OPTION);
  return (
    <StripRadioMenu
      label="More design settings"
      trigger={<MoreVertical aria-hidden className={ICON_CLASS_NAME} />}
      groupLabel={PANEL_COLOURS_OPTION.label}
      choices={PANEL_COLOURS_OPTION.choices}
      value={value}
      onChange={(next) => setDesignOption(PANEL_COLOURS_OPTION.id, next)}
    />
  );
}

/**
 * The appearance and the ⋮ settings menu, for every story. In the artifact build they show in the
 * picker, right after the Theme select; in plain Storybook, where there is no picker, in the strip
 * after the role.
 */
function DesignSettingsControl() {
  const [pickerHost] = useState(findPickerAfterTheme);
  const menus = (
    <span
      slot={pickerHost ? STORY_PICKER_AFTER_THEME_SLOT : undefined}
      className="tw:inline-flex tw:shrink-0 tw:items-center tw:gap-1.5"
    >
      <AppearanceMenu />
      <DesignSettingsMenu />
    </span>
  );
  return pickerHost ? createPortal(menus, pickerHost) : menus;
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
  const offeredIdsKey = options.map((option) => option.id).join('\n');
  useLayoutEffect(() => {
    setOfferedDesignOptions(offeredIdsKey ? offeredIdsKey.split('\n') : []);
  }, [offeredIdsKey]);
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
      <DesignSettingsControl />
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
 * to the window instead. Clipped rather than hidden: it holds more than the window's height (a
 * decorator keeps the screen's), and a hidden overflow still scrolls when a list brings a row into
 * view, which would shift the whole app up inside the window. Radix places popovers, menus, selects
 * and tooltips in the canvas's coordinates (Floating UI never takes `<body>` for their containing
 * block), so their wrappers are moved back by the window's offset and scale: they sit where Radix
 * means them to, at the canvas's size rather than the window's. On a canvas too small for it, the
 * window is scaled down whole, so its layout stays the one it has at 1280 × 720.
 * {@link useDesktopPlacement} sets the variables.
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
  overflow: clip;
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
            <style>{CAPPUCCINO_THEME_CSS}</style>
            <style>{SEARCH_INPUT_FOCUS_CSS}</style>
            {children}
          </div>
        </div>
      </WindowSizeContext.Provider>
    </ThemeMockContext.Provider>
  );
}
