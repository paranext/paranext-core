/**
 * The reviewer's control bar above the combined window: the operating system whose window buttons
 * frame the title bar, the artifact's story picker, the role, the panel colours, and the open
 * design questions of the story and its bets. Styled apart from the app on purpose, so it never
 * reads as part of the design under review.
 */
import { type CSSProperties, type ReactNode, useState } from 'react';
import { createPortal } from 'react-dom';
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
  useFullAppDialogArea();
  return (
    <ThemeMockContext.Provider value={themeMock}>
      <div className="tw:flex tw:h-screen tw:w-full tw:flex-col tw:overflow-hidden">
        <CombinedDesignStrip bets={bets} storyOptions={storyOptions} />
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
    </ThemeMockContext.Provider>
  );
}
