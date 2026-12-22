/**
 * The left column, set up the same way by the user for themselves (Texts in the column's bar) and
 * by an administrator for the team (the Team layout dialog): the source text with an Enhanced
 * Resource, a Base and a Model text, how they are arranged, and whether Base and Model are
 * labelled. A project with a team layout shows the team's set-up to everyone; one without shows the
 * user's own, which starts with only the Model text's picker.
 *
 * The set-up asks a few questions in turn, each with its choices in view (see `LeftColumnForm`).
 * The strip's "Left column setup" offers all of them ("Current") or a reduced set that is little
 * more than picking texts: the MACULA source text, the source text and the Enhanced Resource side
 * by side, every text one below the other, and Base and Model labelled whenever both are used.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { BookOpen, ChevronDown, Layers } from 'lucide-react';
import { type ReactNode, useEffect, useId, useMemo, useState, useSyncExternalStore } from 'react';
import {
  LayoutArrivalGate,
  ModelTextPanel,
  ModelTextPanelOptionsContext,
  useCurrentProjectId,
  useHasTeamLayout,
  useModelTextChoice,
  useModelTextShortName,
} from '../unified-designs.stories';
import { useCombinedEditor } from './combined-editor.context';
import { type DesignOption, useOfferedDesignOption } from './combined-design-options';
import { BaseTextPanel, TextLabel } from './bets/exegetical-base-text-panel';
import { BASE_TEXTS } from './bets/exegetical-base-text.data';
import { sourceChapter } from './bets/exegetical-chapters';
import {
  CopyrightDialog,
  ExegeticalSourceTextPanel,
  type Shown,
  useSourceViewOptions,
} from './bets/exegetical-source-text.component';
import { CARD_SELECTION_CLASS_NAME } from './combined-selection';

const STRINGS = {
  texts: 'Texts',
  preview: 'Your left column',
  previewSource: 'Source',
  previewEnhanced: 'ER',
  originalQuestion: 'What to show from the original language?',
  originalHelp: 'The source text, an Enhanced Resource that explains it, or both side by side.',
  originalNone: 'Nothing',
  originalNoneHint: 'Only reference texts',
  originalSourceHint: 'Hebrew and Greek',
  originalBoth: 'Source text and ER',
  originalBothHint: 'Side by side',
  originalEnhanced: 'Enhanced Resource only',
  originalEnhancedHint: 'Without the source text',
  whichSourceText: 'Which source text',
  whichEnhancedResource: 'Which Enhanced Resource',
  referenceQuestion: 'Which reference texts?',
  referenceHelp:
    'A Base text (a literal translation) and your Model text, to read beside your project.',
  whichBaseText: 'Which Base text',
  whichModelText: 'Which Model text',
  arrangementQuestion: 'How to arrange them?',
  arrangementHelp: 'The source text stays on top; tabs show one text at a time.',
  labelsQuestion: 'Label Base and Model?',
  labelsHelp: 'A “Base text” or “Model text” tag on each panel.',
  labelled: 'Labelled',
  notLabelled: 'No labels',
  reducedFixed:
    'Your texts show one below the other, the source text and the Enhanced Resource side by side. Base and Model are labelled when both are used.',
  setUpColumn: 'Set up the left column',
  customLayout: 'Custom layout',
  pickedForYouOnly: 'Picked for you only. A team layout for this project would replace it.',
  sourceText: 'Source text',
  enhancedResource: 'Enhanced Resource',
  pickEnhancedResource: 'Pick an Enhanced Resource…',
  notInSketch: 'Not available in this sketch',
  baseText: 'Base text',
  modelText: 'Model text',
  pickBaseText: 'Pick a Base text…',
  pickModelText: 'Pick a Model text…',
  modelTextInDialog: 'The Model text is the one picked above.',
  sourceTab: (language: string) => `Source (${language})`,
  teamSetting: 'Everyone on the project sees the left column set up this way.',
  leftColumn: 'Left column',
  noBaseText: 'No Base text selected. Pick a literal translation to read beside your project.',
  noSourceForBook: (source: string, chapter: string) =>
    `${source} has no text for ${chapter}. Pick another source text in Texts.`,
};

export const LEFT_COLUMN_SETUP_CURRENT = 'current';
export const LEFT_COLUMN_SETUP_REDUCED = 'reduced';

/** How much of the left column's set-up the user and the Team layout dialog offer. */
export const LEFT_COLUMN_SETUP_OPTION: DesignOption = {
  id: 'leftColumn.setup',
  label: 'Left column setup',
  question:
    'How much the left column’s set-up asks, in Texts in its bar and in the Team layout dialog; each question shows its choices as cards, over a drawing of the column. Current: 1. What to show from the original language: nothing, the source text, the source text and an Enhanced Resource, or the Enhanced Resource only, then which source text (MACULA Hebrew and Greek preselected) and which Enhanced Resource; 2. Which reference texts: Model, Base, both or none, then which of each; 3. With two texts or more, how to arrange them: stacked, side by side (Base and Model, when both) or tabs; 4. With Base or Model, whether to label them. Reduced: only 1 (nothing, the source text, or the source text and an Enhanced Resource side by side, then which Enhanced Resource) and 2; the MACULA source text, every text one below the other, labelled whenever both Base and Model are used.',
  choices: [
    { value: LEFT_COLUMN_SETUP_CURRENT, label: 'Current' },
    { value: LEFT_COLUMN_SETUP_REDUCED, label: 'Reduced' },
  ],
  defaultValue: LEFT_COLUMN_SETUP_CURRENT,
};

const useIsReduced = () =>
  useOfferedDesignOption(LEFT_COLUMN_SETUP_OPTION) === LEFT_COLUMN_SETUP_REDUCED;

/** Which source text: MACULA Hebrew and Greek following the book, or one of them. */
type SourceTextId = 'macula' | 'maculaHebrew' | 'maculaGreek';

const SOURCE_TEXTS: readonly { id: SourceTextId; label: string; language?: 'hbo' | 'grc' }[] = [
  { id: 'macula', label: 'MACULA Hebrew (OT) and Greek (NT)' },
  { id: 'maculaHebrew', label: 'MACULA Hebrew (OT)', language: 'hbo' },
  { id: 'maculaGreek', label: 'MACULA Greek (NT)', language: 'grc' },
];

/** The sketch's one Enhanced Resource with sample data, named for the chapter it shows. */
const SAMPLE_ENHANCED_RESOURCE_ID = 'sample';

/** Which of the Base and Model texts the column uses; none only beside the source text. */
type ReferenceTexts = 'both' | 'model' | 'base' | 'none';

const REFERENCE_TEXTS: readonly { value: ReferenceTexts; label: string; hint: string }[] = [
  { value: 'model', label: 'Model text', hint: 'The translation you follow' },
  { value: 'base', label: 'Base text', hint: 'A literal translation' },
  { value: 'both', label: 'Both', hint: 'Base and Model' },
  { value: 'none', label: 'None', hint: 'Only the original language' },
];

/** How the column's texts line up: Base and Model side by side, all one above the other, or tabs. */
type Arrangement = 'sideBySide' | 'stacked' | 'tabs';

const ARRANGEMENTS: readonly { value: Arrangement; label: string }[] = [
  { value: 'stacked', label: 'Stacked' },
  { value: 'sideBySide', label: 'Side by side' },
  { value: 'tabs', label: 'Tabs' },
];

/** The left column's set-up: the user's own for a project, or the team's. */
export type LeftColumnConfig = {
  isSourceUsed: boolean;
  sourceShown: Shown;
  sourceTextId: SourceTextId;
  /** Undefined until one is picked: there is no default Enhanced Resource. */
  enhancedResourceId?: string;
  referenceTexts: ReferenceTexts;
  /** Undefined until one is picked. The Model text is the window's model text. */
  baseTextId?: string;
  arrangement: Arrangement;
  areLabelsShown: boolean;
};

/** A project's left column before anyone sets it up: the Model text's picker only. */
const EMPTY_LEFT_COLUMN: LeftColumnConfig = {
  isSourceUsed: false,
  sourceShown: 'source',
  sourceTextId: 'macula',
  referenceTexts: 'model',
  arrangement: 'stacked',
  areLabelsShown: true,
};

/** The sample projects' team layouts' left columns; any other team layout has the Model text. */
const TEAM_LEFT_COLUMNS: Readonly<Record<string, LeftColumnConfig>> = {
  'p-nnb': {
    isSourceUsed: true,
    sourceShown: 'both',
    sourceTextId: 'macula',
    enhancedResourceId: SAMPLE_ENHANCED_RESOURCE_ID,
    referenceTexts: 'both',
    baseTextId: 'KJV',
    arrangement: 'tabs',
    areLabelsShown: true,
  },
  'p-mrsyr': {
    isSourceUsed: true,
    sourceShown: 'both',
    sourceTextId: 'macula',
    enhancedResourceId: SAMPLE_ENHANCED_RESOURCE_ID,
    referenceTexts: 'none',
    arrangement: 'stacked',
    areLabelsShown: true,
  },
  'p-sw-obt': { ...EMPTY_LEFT_COLUMN, referenceTexts: 'base', baseTextId: 'WEB' },
};

/** The set-up as the column shows it: the reduced set-up fixes what it does not offer. */
function effectiveConfig(config: LeftColumnConfig, isReduced: boolean): LeftColumnConfig {
  const hasEnhancedResource = !!config.enhancedResourceId;
  const sourceShown = hasEnhancedResource ? config.sourceShown : 'source';
  if (!isReduced) return { ...config, sourceShown };
  return {
    ...config,
    sourceShown: hasEnhancedResource ? 'both' : 'source',
    sourceTextId: 'macula',
    arrangement: 'stacked',
    areLabelsShown: config.referenceTexts === 'both',
  };
}

/**
 * The left columns, by scope (the story's situation, or the combined window's) and project: the
 * team's, the user's own, the user's Base text within a team layout, and the Team layout dialog's
 * draft. Kept for the session, so they stay when the strip switches.
 */
type LeftColumnState = {
  team: Readonly<Record<string, LeftColumnConfig>>;
  personal: Readonly<Record<string, LeftColumnConfig>>;
  teamBaseTextIds: Readonly<Record<string, string>>;
  draft?: { key: string; config: LeftColumnConfig };
};

let leftColumnState: LeftColumnState = { team: {}, personal: {}, teamBaseTextIds: {} };
const leftColumnListeners = new Set<() => void>();
const subscribeLeftColumn = (listener: () => void) => {
  leftColumnListeners.add(listener);
  return () => leftColumnListeners.delete(listener);
};
const getLeftColumnState = () => leftColumnState;
const useLeftColumnState = () => useSyncExternalStore(subscribeLeftColumn, getLeftColumnState);

function updateLeftColumnState(update: (state: LeftColumnState) => LeftColumnState) {
  leftColumnState = update(leftColumnState);
  leftColumnListeners.forEach((listener) => listener());
}

/** The combined window's scope, for every story but Layout and project settings. */
const COMBINED_SCOPE = 'combined';

const keyOf = (scope: string, projectId: string) => `${scope}:${projectId}`;
const projectIdOf = (key: string) => key.slice(key.indexOf(':') + 1);

const knownTeamConfig = (state: LeftColumnState, key: string): LeftColumnConfig | undefined =>
  state.team[key] ?? TEAM_LEFT_COLUMNS[projectIdOf(key)];
const teamConfigOf = (state: LeftColumnState, key: string) =>
  knownTeamConfig(state, key) ?? EMPTY_LEFT_COLUMN;
const personalConfigOf = (state: LeftColumnState, key: string) =>
  state.personal[key] ?? EMPTY_LEFT_COLUMN;

const isSameConfig = (a: LeftColumnConfig, b: LeftColumnConfig) =>
  JSON.stringify(a) === JSON.stringify(b);

/** The set-up with `change` applied, keeping at least one text in the column. */
function withChange(config: LeftColumnConfig, change: Partial<LeftColumnConfig>): LeftColumnConfig {
  const next = { ...config, ...change };
  if (!next.isSourceUsed && next.referenceTexts === 'none') next.referenceTexts = 'model';
  return next;
}

function updatePersonal(key: string, change: Partial<LeftColumnConfig>) {
  updateLeftColumnState((state) => ({
    ...state,
    personal: { ...state.personal, [key]: withChange(personalConfigOf(state, key), change) },
  }));
}

/** Whether the Team layout dialog changed the left column, so the layout can be saved. */
export function useHasLeftColumnDraft(scope: string = COMBINED_SCOPE): boolean {
  const state = useLeftColumnState();
  const { draft } = state;
  return (
    draft !== undefined &&
    draft.key.startsWith(`${scope}:`) &&
    !isSameConfig(draft.config, teamConfigOf(state, draft.key))
  );
}

/** Saving a team layout makes the dialog's left column the team's. */
export function commitLeftColumnDraft(scope: string, projectId: string) {
  const key = keyOf(scope, projectId);
  updateLeftColumnState((state) =>
    state.draft?.key === key
      ? { ...state, team: { ...state.team, [key]: state.draft.config }, draft: undefined }
      : state,
  );
}

/** The Enhanced Resource's name for the editor's chapter: the sample's, Genesis 1's elsewhere. */
function useEnhancedResourceName(): string {
  const { location } = useCombinedEditor();
  const chapter = sourceChapter(location) ?? sourceChapter({ book: 'GEN', chapter: 1 });
  return chapter ? `${chapter.english.label} - ${chapter.english.name}` : '';
}

/** The texts the window can use as its Model text: installed Bible texts and other projects. */
function useModelTextItems() {
  const { items, modelTextId, setModelTextId } = useModelTextChoice();
  const currentProjectId = useCurrentProjectId();
  const usable = useMemo(
    () =>
      items.filter(
        (item) =>
          (item.type === 'ScriptureResource' || item.type === 'Project') &&
          item.id !== currentProjectId &&
          !item.isHidden &&
          item.status.startsWith('installed'),
      ),
    [items, currentProjectId],
  );
  return { items: usable, modelTextId, setModelTextId };
}

/** One choice of a question: a card with a radio button, its label, and a line on what it means. */
function ChoiceCard({
  id,
  value,
  label,
  hint,
  isPicked,
  diagram,
}: {
  id: string;
  value: string;
  label: string;
  hint?: string;
  isPicked: boolean;
  diagram?: ReactNode;
}) {
  return (
    <Label
      htmlFor={`${id}-${value}`}
      className={`tw:flex tw:min-w-0 tw:cursor-pointer tw:flex-col tw:items-stretch tw:gap-1 tw:rounded-lg tw:border tw:p-2 tw:text-start tw:font-normal ${
        isPicked ? `tw:border-primary ${CARD_SELECTION_CLASS_NAME}` : 'tw:hover:bg-muted/40'
      }`}
    >
      <span className="tw:flex tw:items-center tw:gap-2">
        <RadioGroupItem value={value} id={`${id}-${value}`} />
        <span className="tw:text-sm tw:font-medium">{label}</span>
      </span>
      {hint && <span className="tw:text-xs tw:text-muted-foreground">{hint}</span>}
      {diagram}
    </Label>
  );
}

/** A numbered question: its heading, a line of help, its choices and what follows from them. */
function Question({
  id,
  number,
  title,
  help,
  children,
}: {
  id: string;
  number: number;
  title: string;
  help: string;
  children: ReactNode;
}) {
  return (
    <section className="tw:flex tw:flex-col tw:gap-2" aria-labelledby={id}>
      <div className="tw:flex tw:flex-col tw:gap-0.5">
        <span id={id} className="tw:font-medium">
          {number}. {title}
        </span>
        <span className="tw:text-xs tw:text-muted-foreground">{help}</span>
      </div>
      {children}
    </section>
  );
}

/** A follow-up pick under a question's choices: which text. */
function TextPick({
  id,
  label,
  placeholder,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string | undefined;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <Label htmlFor={id} className="tw:text-xs tw:text-muted-foreground">
        {label}
      </Label>
      <Select value={value ?? ''} onValueChange={onChange}>
        <SelectTrigger id={id} className="tw:w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

/** A block of the column preview: one text's panel, named. */
function PreviewBlock({ label }: { label: string }) {
  return (
    <span className="tw:flex tw:min-h-5 tw:min-w-0 tw:flex-1 tw:items-center tw:justify-center tw:truncate tw:rounded-sm tw:border tw:bg-background tw:px-1 tw:text-[10px] tw:leading-none tw:text-muted-foreground">
      {label}
    </span>
  );
}

/** A small drawing of the column `config` sets up: which panels, and where each sits. */
function ColumnPreview({ config }: { config: LeftColumnConfig }) {
  const usesBase = config.referenceTexts === 'both' || config.referenceTexts === 'base';
  const usesModel = config.referenceTexts === 'both' || config.referenceTexts === 'model';
  const hasEnhancedResource = !!config.enhancedResourceId;
  const sourceRow = config.isSourceUsed && (
    <span className="tw:flex tw:flex-1 tw:gap-1">
      {config.sourceShown !== 'english' && <PreviewBlock label={STRINGS.previewSource} />}
      {config.sourceShown !== 'source' && hasEnhancedResource && (
        <PreviewBlock label={STRINGS.previewEnhanced} />
      )}
    </span>
  );
  const base = <PreviewBlock label={STRINGS.baseText} />;
  const model = <PreviewBlock label={STRINGS.modelText} />;
  const count = [config.isSourceUsed, usesBase, usesModel].filter(Boolean).length;
  let body: ReactNode;
  if (config.arrangement === 'tabs' && count > 1) {
    const tabs = [
      config.isSourceUsed && STRINGS.previewSource,
      usesBase && STRINGS.baseText,
      usesModel && STRINGS.modelText,
    ].filter((tab): tab is string => !!tab);
    body = (
      <>
        <span className="tw:flex tw:gap-1">
          {tabs.map((tab, index) => (
            <span
              key={tab}
              className={`tw:rounded-sm tw:px-1 tw:text-[10px] ${index === 0 ? 'tw:bg-muted tw:text-foreground' : 'tw:text-muted-foreground'}`}
            >
              {tab}
            </span>
          ))}
        </span>
        {sourceRow || (usesBase ? base : model)}
      </>
    );
  } else {
    const isSideBySide = config.arrangement === 'sideBySide' && usesBase && usesModel;
    body = (
      <>
        {sourceRow}
        {isSideBySide ? (
          <span className="tw:flex tw:flex-1 tw:gap-1">
            {base}
            {model}
          </span>
        ) : (
          <>
            {usesBase && base}
            {usesModel && model}
          </>
        )}
      </>
    );
  }
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.preview}</span>
      <div
        role="img"
        aria-label={STRINGS.preview}
        className="tw:flex tw:h-24 tw:flex-col tw:gap-1 tw:rounded-md tw:border tw:bg-muted/40 tw:p-1"
      >
        {body}
      </div>
    </div>
  );
}

/** A tiny drawing of an arrangement, for its choice card. */
function ArrangementDiagram({ arrangement }: { arrangement: Arrangement }) {
  const cell = 'tw:min-h-2 tw:flex-1 tw:rounded-[2px] tw:bg-muted-foreground/30';
  if (arrangement === 'tabs')
    return (
      <span aria-hidden className="tw:flex tw:h-8 tw:w-full tw:flex-col tw:gap-0.5">
        <span className="tw:flex tw:gap-0.5">
          <span className="tw:h-1.5 tw:w-3 tw:rounded-[2px] tw:bg-muted-foreground/60" />
          <span className="tw:h-1.5 tw:w-3 tw:rounded-[2px] tw:bg-muted-foreground/30" />
          <span className="tw:h-1.5 tw:w-3 tw:rounded-[2px] tw:bg-muted-foreground/30" />
        </span>
        <span className={cell} />
      </span>
    );
  return (
    <span aria-hidden className="tw:flex tw:h-8 tw:w-full tw:flex-col tw:gap-0.5">
      <span className={cell} />
      {arrangement === 'sideBySide' ? (
        <span className="tw:flex tw:flex-1 tw:gap-0.5">
          <span className={cell} />
          <span className={cell} />
        </span>
      ) : (
        <>
          <span className={cell} />
          <span className={cell} />
        </>
      )}
    </span>
  );
}

/** What question 1 picks: nothing from the original language, or which of its texts. */
type OriginalChoice = 'none' | Shown;

/**
 * The left column's set-up, as Texts and the Team layout dialog offer it: a few questions, each
 * with its choices in view, and a drawing of the column they give. The column itself shows each
 * change as it is made. In the dialog the Model text is the dialog's own pick, so it is not here.
 *
 * Current asks what to show from the original language (nothing, the source text, the source text
 * and an Enhanced Resource, or the Enhanced Resource alone; then which source text and which
 * Enhanced Resource), which reference texts (Model, Base, both or none; then which), how to arrange
 * them once there are two or more texts, and whether to label Base and Model. Reduced asks only the
 * first two, without the Enhanced Resource alone or a choice of source text: the arrangement is
 * fixed (see {@link effectiveConfig}).
 */
function LeftColumnForm({
  config,
  onChange,
  isReduced,
  isInDialog = false,
}: {
  config: LeftColumnConfig;
  onChange: (change: Partial<LeftColumnConfig>) => void;
  isReduced: boolean;
  isInDialog?: boolean;
}) {
  const id = useId();
  const enhancedResourceName = useEnhancedResourceName();
  const modelText = useModelTextItems();
  const shown = effectiveConfig(config, isReduced);
  const usesBase = config.referenceTexts === 'both' || config.referenceTexts === 'base';
  const usesModel = config.referenceTexts === 'both' || config.referenceTexts === 'model';
  const textCount = [config.isSourceUsed, usesBase, usesModel].filter(Boolean).length;
  let original: OriginalChoice = 'none';
  if (config.isSourceUsed)
    original = isReduced && config.sourceShown === 'english' ? 'both' : config.sourceShown;
  const usesEnhancedResource = config.isSourceUsed && original !== 'source';

  const originalChoices: readonly { value: OriginalChoice; label: string; hint: string }[] = [
    { value: 'none', label: STRINGS.originalNone, hint: STRINGS.originalNoneHint },
    { value: 'source', label: STRINGS.sourceText, hint: STRINGS.originalSourceHint },
    { value: 'both', label: STRINGS.originalBoth, hint: STRINGS.originalBothHint },
    ...(isReduced
      ? []
      : [
          {
            value: 'english' as const,
            label: STRINGS.originalEnhanced,
            hint: STRINGS.originalEnhancedHint,
          },
        ]),
  ];
  const referenceChoices = REFERENCE_TEXTS.filter(
    (each) => each.value !== 'none' || config.isSourceUsed,
  );
  // Side by side puts Base and Model next to each other, so it is offered only with both.
  const arrangements = ARRANGEMENTS.filter(
    (each) => each.value !== 'sideBySide' || config.referenceTexts === 'both',
  );
  let number = 0;
  const next = () => {
    number += 1;
    return number;
  };
  return (
    <div className="tw:flex tw:flex-col tw:gap-4 tw:text-sm">
      <ColumnPreview config={shown} />
      <Question
        id={`${id}-original`}
        number={next()}
        title={STRINGS.originalQuestion}
        help={STRINGS.originalHelp}
      >
        <RadioGroup
          aria-labelledby={`${id}-original`}
          className="tw:grid tw:grid-cols-2 tw:gap-2"
          value={original}
          onValueChange={(value) => {
            if (value === 'none') onChange({ isSourceUsed: false });
            else if (value === 'source' || value === 'both' || value === 'english')
              onChange({ isSourceUsed: true, sourceShown: value });
          }}
        >
          {originalChoices.map((choice) => (
            <ChoiceCard
              key={choice.value}
              id={`${id}-original`}
              value={choice.value}
              label={choice.label}
              hint={choice.hint}
              isPicked={original === choice.value}
            />
          ))}
        </RadioGroup>
        {config.isSourceUsed && !isReduced && (
          <TextPick
            id={`${id}-source-text`}
            label={STRINGS.whichSourceText}
            placeholder={STRINGS.sourceText}
            value={config.sourceTextId}
            onChange={(value) => {
              const source = SOURCE_TEXTS.find((each) => each.id === value);
              if (source) onChange({ sourceTextId: source.id });
            }}
          >
            {SOURCE_TEXTS.map((source) => (
              <SelectItem key={source.id} value={source.id}>
                {source.label}
              </SelectItem>
            ))}
          </TextPick>
        )}
        {usesEnhancedResource && (
          <TextPick
            id={`${id}-enhanced`}
            label={STRINGS.whichEnhancedResource}
            placeholder={STRINGS.pickEnhancedResource}
            value={config.enhancedResourceId}
            onChange={(value) => onChange({ enhancedResourceId: value })}
          >
            <SelectItem value={SAMPLE_ENHANCED_RESOURCE_ID}>{enhancedResourceName}</SelectItem>
            <SelectItem value="esv" disabled>
              ESV16UK+ - English Standard Version ({STRINGS.notInSketch})
            </SelectItem>
          </TextPick>
        )}
      </Question>
      <Question
        id={`${id}-reference`}
        number={next()}
        title={STRINGS.referenceQuestion}
        help={STRINGS.referenceHelp}
      >
        <RadioGroup
          aria-labelledby={`${id}-reference`}
          className="tw:grid tw:grid-cols-2 tw:gap-2"
          value={config.referenceTexts}
          onValueChange={(value) => {
            const choice = REFERENCE_TEXTS.find((each) => each.value === value);
            if (choice) onChange({ referenceTexts: choice.value });
          }}
        >
          {referenceChoices.map((choice) => (
            <ChoiceCard
              key={choice.value}
              id={`${id}-reference`}
              value={choice.value}
              label={choice.label}
              hint={choice.hint}
              isPicked={config.referenceTexts === choice.value}
            />
          ))}
        </RadioGroup>
        {usesBase && (
          <TextPick
            id={`${id}-base`}
            label={STRINGS.whichBaseText}
            placeholder={STRINGS.pickBaseText}
            value={config.baseTextId}
            onChange={(value) => onChange({ baseTextId: value })}
          >
            {BASE_TEXTS.map((text) => (
              <SelectItem key={text.id} value={text.id}>
                {text.name} - {text.fullName}
              </SelectItem>
            ))}
          </TextPick>
        )}
        {usesModel &&
          (isInDialog ? (
            <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.modelTextInDialog}</span>
          ) : (
            <TextPick
              id={`${id}-model`}
              label={STRINGS.whichModelText}
              placeholder={STRINGS.pickModelText}
              value={modelText.modelTextId}
              onChange={(value) => modelText.setModelTextId(value)}
            >
              {modelText.items.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.shortName} - {item.fullName}
                </SelectItem>
              ))}
            </TextPick>
          ))}
      </Question>
      {isReduced && (
        <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.reducedFixed}</span>
      )}
      {!isReduced && textCount > 1 && (
        <Question
          id={`${id}-arrangement`}
          number={next()}
          title={STRINGS.arrangementQuestion}
          help={STRINGS.arrangementHelp}
        >
          <RadioGroup
            aria-labelledby={`${id}-arrangement`}
            className="tw:grid tw:grid-cols-3 tw:gap-2"
            value={shown.arrangement}
            onValueChange={(value) => {
              const choice = ARRANGEMENTS.find((each) => each.value === value);
              if (choice) onChange({ arrangement: choice.value });
            }}
          >
            {arrangements.map((choice) => (
              <ChoiceCard
                key={choice.value}
                id={`${id}-arrangement`}
                value={choice.value}
                label={choice.label}
                isPicked={shown.arrangement === choice.value}
                diagram={<ArrangementDiagram arrangement={choice.value} />}
              />
            ))}
          </RadioGroup>
        </Question>
      )}
      {!isReduced && (usesBase || usesModel) && (
        <Question
          id={`${id}-labels`}
          number={next()}
          title={STRINGS.labelsQuestion}
          help={STRINGS.labelsHelp}
        >
          <RadioGroup
            aria-labelledby={`${id}-labels`}
            className="tw:grid tw:grid-cols-2 tw:gap-2"
            value={config.areLabelsShown ? 'labelled' : 'plain'}
            onValueChange={(value) => onChange({ areLabelsShown: value === 'labelled' })}
          >
            <ChoiceCard
              id={`${id}-labels`}
              value="labelled"
              label={STRINGS.labelled}
              isPicked={config.areLabelsShown}
            />
            <ChoiceCard
              id={`${id}-labels`}
              value="plain"
              label={STRINGS.notLabelled}
              isPicked={!config.areLabelsShown}
            />
          </RadioGroup>
        </Question>
      )}
    </div>
  );
}

/**
 * The Team layout dialog's left column set-up, under its Model text picker. Each opening of the
 * dialog starts from the team's set-up, or for a new team layout from the user's own.
 */
export function TeamLayoutLeftColumnSetting({
  scope = COMBINED_SCOPE,
  projectId,
}: {
  scope?: string;
  projectId: string;
}) {
  const key = keyOf(scope, projectId);
  const state = useLeftColumnState();
  const isReduced = useIsReduced();
  useEffect(() => {
    updateLeftColumnState((current) => ({
      ...current,
      draft: { key, config: knownTeamConfig(current, key) ?? personalConfigOf(current, key) },
    }));
  }, [key]);
  const config = state.draft?.key === key ? state.draft.config : teamConfigOf(state, key);
  return (
    <div className="tw:flex tw:flex-col tw:gap-2 tw:border-t tw:pt-3">
      <div className="tw:flex tw:flex-col tw:gap-1">
        <span className="tw:font-medium">{STRINGS.leftColumn}</span>
        <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.teamSetting}</span>
      </div>
      <LeftColumnForm
        config={config}
        isReduced={isReduced}
        isInDialog
        onChange={(change) =>
          updateLeftColumnState((current) => ({
            ...current,
            draft: { key, config: withChange(config, change) },
          }))
        }
      />
    </div>
  );
}

/** The custom-layout marking: the column's icon, with what a choice of the user's own means. */
function CustomLayoutMark() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          // Focusable, so the tooltip also opens from the keyboard.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          aria-label={STRINGS.customLayout}
          className="tw:flex tw:shrink-0 tw:items-center tw:text-muted-foreground"
        >
          <BookOpen className="tw:size-4" aria-hidden />
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <div className="tw:flex tw:flex-col tw:gap-0.5">
          <span className="tw:font-medium">{STRINGS.customLayout}</span>
          <span className="tw:opacity-80">{STRINGS.pickedForYouOnly}</span>
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

/** A Base text not yet picked: the empty state, with the Base texts to pick from. */
function BaseTextEmpty({ onPick }: { onPick: (textId: string) => void }) {
  return (
    <div className="tw:flex tw:h-full tw:items-center tw:justify-center tw:bg-background">
      <Empty className="tw:border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BookOpen />
          </EmptyMedia>
          <EmptyDescription>{STRINGS.noBaseText}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="tw:gap-1">
                {STRINGS.pickBaseText}
                <ChevronDown className="tw:size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>{STRINGS.baseText}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value="" onValueChange={onPick}>
                {BASE_TEXTS.map((text) => (
                  <DropdownMenuRadioItem key={text.id} value={text.id}>
                    {text.name} - {text.fullName}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </EmptyContent>
      </Empty>
    </div>
  );
}

/** In place of the source text, for a chapter the picked source text does not have. */
function NoSourceForBook({ sourceTextId }: { sourceTextId: SourceTextId }) {
  const { location } = useCombinedEditor();
  const source = SOURCE_TEXTS.find((each) => each.id === sourceTextId)?.label ?? '';
  return (
    <p className="tw:h-full tw:bg-background tw:px-6 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">
      {STRINGS.noSourceForBook(source, `${location.book} ${location.chapter}`)}
    </p>
  );
}

type TextKey = 'source' | 'base' | 'model';

const TAB_CLASS = 'tw:h-8 tw:truncate tw:rounded-md tw:px-2.5 tw:text-sm';
const SELECTED_TAB_CLASS = 'tw:bg-muted tw:font-medium tw:text-foreground';
const OTHER_TAB_CLASS = 'tw:text-muted-foreground tw:hover:bg-muted/50 tw:hover:text-foreground';

/** The column's texts as `config` sets them up, arranged side by side, stacked or as tabs. */
function LeftColumnBody({
  config,
  isReduced,
  onSourceShownChange,
  onBaseTextChange,
}: {
  config: LeftColumnConfig;
  isReduced: boolean;
  onSourceShownChange: (shown: Shown) => void;
  onBaseTextChange: (textId: string) => void;
}) {
  const shownConfig = effectiveConfig(config, isReduced);
  const ownSourceOptions = useSourceViewOptions();
  const sourceOptions = useMemo(
    () => (isReduced ? { ...ownSourceOptions, layout: 'sideBySide' as const } : ownSourceOptions),
    [isReduced, ownSourceOptions],
  );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isCopyrightOpen, setIsCopyrightOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TextKey>('source');
  const modelShortName = useModelTextShortName();
  const { location } = useCombinedEditor();
  const chapterLanguage = sourceChapter(location)?.language;
  const sourceLanguage = SOURCE_TEXTS.find(
    (each) => each.id === shownConfig.sourceTextId,
  )?.language;
  const isSourceMissing =
    !!sourceLanguage && !!chapterLanguage && sourceLanguage !== chapterLanguage;

  const usesBase = shownConfig.referenceTexts === 'both' || shownConfig.referenceTexts === 'base';
  const usesModel = shownConfig.referenceTexts === 'both' || shownConfig.referenceTexts === 'model';
  const isUsed: Readonly<Record<TextKey, boolean>> = {
    source: shownConfig.isSourceUsed,
    base: usesBase,
    model: usesModel,
  };
  const keys = (['source', 'base', 'model'] as const).filter((key) => isUsed[key]);
  const isTabs = shownConfig.arrangement === 'tabs' && keys.length > 1;
  const isSideBySide = shownConfig.arrangement === 'sideBySide' && usesBase && usesModel && !isTabs;

  let showChoices: readonly Shown[] = ['source'];
  if (isReduced && shownConfig.enhancedResourceId) showChoices = ['both'];
  else if (shownConfig.enhancedResourceId) showChoices = ['source', 'both', 'english'];
  const sourcePanel = isSourceMissing ? (
    <NoSourceForBook sourceTextId={shownConfig.sourceTextId} />
  ) : (
    <ExegeticalSourceTextPanel
      options={sourceOptions}
      shown={shownConfig.sourceShown}
      onShownChange={onSourceShownChange}
      columnTexts={{ showChoices, isLayoutFixed: isReduced }}
      menu={{
        topItems: undefined,
        bottomItems: undefined,
        onCopyright: () => setIsCopyrightOpen(true),
        menuOpen: { open: isMenuOpen, onOpenChange: setIsMenuOpen },
      }}
    />
  );
  const basePanel = shownConfig.baseTextId ? (
    <BaseTextPanel
      textId={shownConfig.baseTextId}
      onTextIdChange={onBaseTextChange}
      isLabelShown={shownConfig.areLabelsShown}
    />
  ) : (
    <BaseTextEmpty onPick={onBaseTextChange} />
  );
  const modelPanel = (
    <ModelTextPanelOptions isLabelShown={shownConfig.areLabelsShown}>
      <ModelTextPanel />
    </ModelTextPanelOptions>
  );
  const panels: Readonly<Record<TextKey, ReactNode>> = {
    source: sourcePanel,
    base: basePanel,
    model: modelPanel,
  };
  const copyrightDialog = (
    <CopyrightDialog isOpen={isCopyrightOpen} onOpenChange={setIsCopyrightOpen} />
  );

  if (isTabs) {
    const shownTab = keys.includes(activeTab) ? activeTab : keys[0];
    const baseName = BASE_TEXTS.find((text) => text.id === shownConfig.baseTextId)?.name;
    const tabLabels: Readonly<Record<TextKey, string>> = {
      source: STRINGS.sourceTab(chapterLanguage === 'grc' ? 'Greek' : 'Hebrew'),
      base: baseName ?? STRINGS.baseText,
      model: modelShortName ?? STRINGS.modelText,
    };
    return (
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <div
          role="tablist"
          aria-label={STRINGS.texts}
          className="tw:flex tw:h-[42px] tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2"
        >
          {keys.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`left-column-tab-${key}`}
              aria-selected={key === shownTab}
              aria-controls={`left-column-tabpanel-${key}`}
              onClick={() => setActiveTab(key)}
              className={`${TAB_CLASS} ${key === shownTab ? SELECTED_TAB_CLASS : OTHER_TAB_CLASS}`}
            >
              {tabLabels[key]}
            </button>
          ))}
        </div>
        {/* Every tab stays mounted, so each text keeps its own options while another shows. */}
        {keys.map((key) => (
          <div
            key={key}
            role="tabpanel"
            id={`left-column-tabpanel-${key}`}
            aria-labelledby={`left-column-tab-${key}`}
            hidden={key !== shownTab}
            className="tw:min-h-0 tw:flex-1"
          >
            {panels[key]}
          </div>
        ))}
        {copyrightDialog}
      </div>
    );
  }

  const parts = [
    shownConfig.isSourceUsed && (
      <ResizablePanel key="source" id="left-column-source" defaultSize={50} minSize={15}>
        {sourcePanel}
      </ResizablePanel>
    ),
    isSideBySide && (
      <ResizablePanel key="reference" id="left-column-reference" defaultSize={50} minSize={15}>
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel id="left-column-base" defaultSize={50} minSize={20}>
            {basePanel}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel id="left-column-model" defaultSize={50} minSize={20}>
            {modelPanel}
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    ),
    !isSideBySide && usesBase && (
      <ResizablePanel key="base" id="left-column-base" defaultSize={25} minSize={10}>
        {basePanel}
      </ResizablePanel>
    ),
    !isSideBySide && usesModel && (
      <ResizablePanel key="model" id="left-column-model" defaultSize={25} minSize={10}>
        {modelPanel}
      </ResizablePanel>
    ),
  ].filter((part) => part !== false);
  // A new arrangement starts from its default sizes.
  const arrangementKey = `${keys.join('+')}:${isSideBySide}`;
  return (
    <>
      <ResizablePanelGroup key={arrangementKey} orientation="vertical" className="tw:bg-background">
        {parts.flatMap((part, index) =>
          index === 0 ? [part] : [<ResizableHandle key={`handle-${part.key}`} withHandle />, part],
        )}
      </ResizablePanelGroup>
      {copyrightDialog}
    </>
  );
}

/** The Model text panel's picker always shows here, with its label when the set-up has labels. */
function ModelTextPanelOptions({
  isLabelShown,
  children,
}: {
  isLabelShown: boolean;
  children: ReactNode;
}) {
  const options = useMemo(
    () => ({
      isPickerAlwaysShown: true,
      rowEnd: isLabelShown ? <TextLabel kind="model" /> : undefined,
    }),
    [isLabelShown],
  );
  return (
    <ModelTextPanelOptionsContext.Provider value={options}>
      {children}
    </ModelTextPanelOptionsContext.Provider>
  );
}

/** Texts in the column's bar: the user's own set-up, changing the column as they choose. */
function LeftColumnTextsPopover({
  config,
  onChange,
  isReduced,
}: {
  config: LeftColumnConfig;
  onChange: (change: Partial<LeftColumnConfig>) => void;
  isReduced: boolean;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="tw:ms-auto tw:h-7 tw:gap-1 tw:px-2"
          title={STRINGS.setUpColumn}
        >
          <Layers className="tw:size-4" aria-hidden />
          {STRINGS.texts}
          <ChevronDown className="tw:size-3.5" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={STRINGS.setUpColumn}
        className="tw:max-h-[80vh] tw:w-80 tw:overflow-y-auto"
      >
        <LeftColumnForm config={config} onChange={onChange} isReduced={isReduced} />
      </PopoverContent>
    </Popover>
  );
}

/**
 * Column 1 with a project open. A team layout sets the column up for everyone; a member reads it as
 * set, changing only the texts in its panels. Without one, the column's bar marks it as the user's
 * own and Texts sets it up.
 */
export function LeftColumn({ scope = COMBINED_SCOPE }: { scope?: string }) {
  const hasTeamLayout = useHasTeamLayout();
  const key = keyOf(scope, useCurrentProjectId() ?? '');
  const state = useLeftColumnState();
  const isReduced = useIsReduced();
  // Within a team layout, the Show buttons are the user's view of the team's texts.
  const [teamShown, setTeamShown] = useState<Readonly<Record<string, Shown>>>({});
  if (hasTeamLayout) {
    const team = teamConfigOf(state, key);
    const config = {
      ...team,
      sourceShown: teamShown[key] ?? team.sourceShown,
      baseTextId: state.teamBaseTextIds[key] ?? team.baseTextId,
    };
    return (
      <div className="tw:h-full tw:overflow-hidden tw:bg-background">
        <LayoutArrivalGate panel="modelText">
          <LeftColumnBody
            key={key}
            config={config}
            isReduced={isReduced}
            onSourceShownChange={(shown) =>
              setTeamShown((current) => ({ ...current, [key]: shown }))
            }
            onBaseTextChange={(textId) =>
              updateLeftColumnState((current) => ({
                ...current,
                teamBaseTextIds: { ...current.teamBaseTextIds, [key]: textId },
              }))
            }
          />
        </LayoutArrivalGate>
      </div>
    );
  }
  const config = personalConfigOf(state, key);
  return (
    <TooltipProvider>
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <div className="tw:flex tw:h-10 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-2">
          <CustomLayoutMark />
          <LeftColumnTextsPopover
            config={config}
            isReduced={isReduced}
            onChange={(change) => updatePersonal(key, change)}
          />
        </div>
        <div className="tw:min-h-0 tw:flex-1">
          <LayoutArrivalGate panel="modelText">
            <LeftColumnBody
              key={key}
              config={config}
              isReduced={isReduced}
              onSourceShownChange={(shown) => updatePersonal(key, { sourceShown: shown })}
              onBaseTextChange={(textId) => updatePersonal(key, { baseTextId: textId })}
            />
          </LayoutArrivalGate>
        </div>
      </div>
    </TooltipProvider>
  );
}

/** The Team layout dialog's left column set-up in the combined window. */
export function renderCombinedLeftColumnSetting(projectId: string) {
  return <TeamLayoutLeftColumnSetting projectId={projectId} />;
}

/** Saving a team layout in the combined window. */
export function commitCombinedLeftColumnDraft(projectId: string) {
  commitLeftColumnDraft(COMBINED_SCOPE, projectId);
}
