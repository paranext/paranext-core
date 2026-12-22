/**
 * The operating system's window buttons over the title bar, drawn where the real app gets them, for
 * design stories that show the window as it looks on Windows or macOS. Minimize and maximize are
 * drawn only; close runs the story's `onClose`, if it gives one.
 *
 * Where the real app puts them: `src/main/main.ts` opens the window with `titleBarStyle: 'hidden'`
 * and, on Windows and Linux, a `titleBarOverlay` `TITLE_BAR_BUTTON_HEIGHT` (47 px) high.
 *
 * - **Windows** (Electron's `win_caption_button.cc` and `win_caption_button_container.cc`): minimize,
 *   maximize and close at the top right edge, top-aligned, each 45 px wide and 47 px high, with 1
 *   px before maximize and close that never takes the hover colour. The toolbar reserves their
 *   width plus 4 px (`RESERVED_SPACE_BREATHING_ROOM_PX` in `platform-bible-toolbar.tsx`).
 * - **macOS**: with `hidden` and no `trafficLightPosition`, the traffic lights stay where AppKit puts
 *   them in a standard title bar: button frames of 14 × 16 at x = 7, 27 and 47 and y = 6, so the 12
 *   px circles sit 8 px from the top and the left edge, 20 px apart. They don't move to the middle
 *   of Paratext's taller title bar. The toolbar reserves 85 px at the start.
 *
 * Under a {@link WindowSizeContext}, the window can change size as a real one does: Windows'
 * maximize button (restore while maximized), macOS's green button and a double-click on the title
 * bar's empty space all toggle it. Without one they are drawn only.
 */
import { type CSSProperties, createContext, useContext, useEffect, useRef } from 'react';

/** The operating system whose window buttons to draw. */
export type WindowControlsOs = 'windows' | 'macos';

const WIN_BUTTON_WIDTH = 45;
const WIN_BUTTON_GAP = 1;
const WIN_BUTTON_HEIGHT = 47;
const WIN_RESERVE = WIN_BUTTON_WIDTH * 3 + WIN_BUTTON_GAP * 2 + 4;
/** As `getToolbarOSReservedSpaceClassName('darwin')` reserves: the lights' 61 px plus a 24 px gap. */
const MAC_RESERVE = 85;
const MAC_FIRST_X = 7;
const MAC_FRAME_Y = 6;
const MAC_FRAME_WIDTH = 14;
const MAC_FRAME_HEIGHT = 16;
const MAC_STEP = 20;

const WRAPPER = '[data-window-controls-os]';

/** Whether the window fills its screen, and how to toggle that; provided by whoever sizes it. */
export type WindowSize = { isMaximized: boolean; onToggleMaximized: () => void };
export const WindowSizeContext = createContext<WindowSize | undefined>(undefined);

/** What a double-click on the title bar leaves alone: its controls. */
const TITLE_BAR_CONTROL_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [role="menuitem"], [role="combobox"], [role="tab"], [contenteditable="true"]';

/** Keeps the title bar's content clear of the buttons, as the real app reserves the space. */
const RESERVE_CSS: Record<WindowControlsOs, string> = {
  // The real wrapper also draws the bar's border round the reserved strip, as an inset box-shadow.
  windows: `${WRAPPER}[data-window-controls-os='windows'] { padding-right: ${WIN_RESERVE}px; box-shadow: inset 0 0 0 1px var(--border); }`,
  // The toolbar's root, the wrapper's first div: the wrapper also holds style elements.
  macos: `${WRAPPER}[data-window-controls-os='macos'] > div:first-of-type { padding-inline-start: ${MAC_RESERVE}px; }`,
};

const WINDOWS_HOVER_CSS = `
[data-win-button]:hover { background: color-mix(in srgb, var(--foreground) 10%, transparent) !important; }
[data-win-button='close']:hover { background: #c42b1c !important; color: #fff !important; }`;

/** The green light shows its glyph while hovered, as macOS does. */
const MAC_HOVER_CSS = `
[data-mac-light] svg { opacity: 0; }
[data-mac-light]:hover svg { opacity: 1; }`;

function WindowsGlyph({ kind }: { kind: 'minimize' | 'maximize' | 'restore' | 'close' }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      aria-hidden
    >
      {kind === 'minimize' && <path d="M0 5.5h10" />}
      {kind === 'maximize' && <rect x="0.5" y="0.5" width="9" height="9" />}
      {kind === 'restore' && (
        <>
          <path d="M2.5 2.5V0.5h7v7h-2" />
          <rect x="0.5" y="2.5" width="7" height="7" />
        </>
      )}
      {kind === 'close' && <path d="M0 0l10 10M10 0L0 10" />}
    </svg>
  );
}

const WINDOWS_BUTTONS = [
  { kind: 'minimize', label: 'Minimize' },
  { kind: 'maximize', label: 'Maximize' },
  { kind: 'close', label: 'Close' },
] as const;

const MAC_LIGHTS = [
  { label: 'Close', color: '#ff5f57' },
  { label: 'Minimize', color: '#febc2e' },
  { label: 'Zoom', color: '#28c840' },
] as const;

function WindowsButtons({ onClose }: { onClose?: () => void }) {
  const windowSize = useContext(WindowSizeContext);
  // Without a size to toggle the button stays Maximize, as it was drawn.
  const isMaximized = windowSize?.isMaximized ?? false;
  return (
    <div className="tw:absolute tw:top-0 tw:right-0 tw:flex" style={{ zIndex: 1 }}>
      <style>{WINDOWS_HOVER_CSS}</style>
      {WINDOWS_BUTTONS.map((button) => {
        const { kind } = button;
        // While maximized the middle button restores the window, as on Windows.
        const isRestore = kind === 'maximize' && isMaximized;
        const label = isRestore ? 'Restore' : button.label;
        let onClick: (() => void) | undefined;
        if (kind === 'close') onClick = onClose;
        else if (kind === 'maximize') onClick = windowSize?.onToggleMaximized;
        const gap = kind === 'minimize' ? 0 : WIN_BUTTON_GAP;
        const style: CSSProperties = {
          width: WIN_BUTTON_WIDTH + gap,
          height: WIN_BUTTON_HEIGHT,
          paddingLeft: gap,
          // The gap is part of the button but never takes the hover colour.
          backgroundClip: 'content-box',
        };
        return (
          <button
            key={kind}
            type="button"
            aria-label={label}
            title={label}
            data-win-button={kind}
            onClick={onClick}
            className="tw:grid tw:cursor-default tw:place-items-center tw:border-0 tw:bg-transparent tw:p-0 tw:text-foreground"
            style={style}
          >
            <WindowsGlyph kind={isRestore ? 'restore' : kind} />
          </button>
        );
      })}
    </div>
  );
}

/**
 * The green light's glyph: arrows out to fill the screen, or in to leave it once it does, as macOS
 * draws them.
 */
function MacZoomGlyph({ isMaximized }: { isMaximized: boolean }) {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden className="tw:absolute">
      <path
        d={
          isMaximized
            ? 'M3.6 3.6H0.6L3.6 0.6Z M4.4 4.4h3L4.4 7.4Z'
            : 'M1.5 1.5h3.6L1.5 5.1Z M6.5 6.5H2.9L6.5 2.9Z'
        }
        fill="#0a5c12"
      />
    </svg>
  );
}

function MacTrafficLights({ onClose }: { onClose?: () => void }) {
  const windowSize = useContext(WindowSizeContext);
  return (
    <div
      className="tw:absolute tw:top-0 tw:left-0"
      style={{
        zIndex: 1,
        width: MAC_FIRST_X + MAC_STEP * 2 + MAC_FRAME_WIDTH,
        height: MAC_FRAME_Y + MAC_FRAME_HEIGHT,
      }}
    >
      <style>{MAC_HOVER_CSS}</style>
      {MAC_LIGHTS.map(({ label, color }, index) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          title={label}
          data-mac-light={index === 2 && windowSize ? 'zoom' : undefined}
          // The first light, red, closes the window; the third, green, zooms it.
          onClick={[onClose, undefined, windowSize?.onToggleMaximized][index]}
          className="tw:absolute tw:grid tw:cursor-default tw:place-items-center tw:border-0 tw:bg-transparent tw:p-0"
          style={{
            left: MAC_FIRST_X + MAC_STEP * index,
            top: MAC_FRAME_Y,
            width: MAC_FRAME_WIDTH,
            height: MAC_FRAME_HEIGHT,
          }}
        >
          <span
            aria-hidden
            className="tw:relative tw:grid tw:size-3 tw:place-items-center tw:rounded-full"
            style={{ background: color, boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,.18)' }}
          >
            {index === 2 && windowSize && <MacZoomGlyph isMaximized={windowSize.isMaximized} />}
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * The window buttons for `os`, plus the space the title bar keeps clear for them. Render inside the
 * title bar's wrapper, which must carry `data-window-controls-os={os}` and `position: relative`.
 */
export function WindowControls({ os, onClose }: { os: WindowControlsOs; onClose?: () => void }) {
  const windowSize = useContext(WindowSizeContext);
  const onToggleMaximized = windowSize?.onToggleMaximized;
  // The style element sits in the title bar's wrapper, which takes the double-clicks. React refs
  // start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const styleRef = useRef<HTMLStyleElement>(null);
  useEffect(() => {
    const titleBar = styleRef.current?.parentElement;
    if (!titleBar || !onToggleMaximized) return undefined;
    const onDoubleClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(TITLE_BAR_CONTROL_SELECTOR))
        return;
      onToggleMaximized();
    };
    titleBar.addEventListener('dblclick', onDoubleClick);
    return () => titleBar.removeEventListener('dblclick', onDoubleClick);
  }, [onToggleMaximized]);
  return (
    <>
      <style ref={styleRef}>{RESERVE_CSS[os]}</style>
      {os === 'windows' ? (
        <WindowsButtons onClose={onClose} />
      ) : (
        <MacTrafficLights onClose={onClose} />
      )}
    </>
  );
}
