/**
 * The left column, set up the same way by the user for themselves (Texts in the column's bar) and
 * by an administrator for the team (the Team layout dialog): the source text with an Enhanced
 * Resource, a Base and a Model text, how they are arranged, and whether Base and Model are
 * labelled. A project with a team layout shows the team's set-up to everyone; one without shows the
 * user's own, which starts with only the Model text's picker.
 *
 * The strip's "Left column setup" offers the full set-up ("Current") or a reduced one: the source
 * text and the Enhanced Resource always side by side, the Base and Model texts as tabs or one below
 * the other, and no labels switch.
 */
import {
  Button,
  Checkbox,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { BookOpen, ChevronDown, Columns2, Layers, PanelTop, Rows2 } from 'lucide-react';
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
import { TOGGLE_SELECTION_CLASS_NAME } from './combined-selection';

const STRINGS = {
  texts: 'Texts',
  setUpColumn: 'Set up the left column',
  customLayout: 'Custom layout',
  pickedForYouOnly: 'Picked for you only. A team layout for this project would replace it.',
  sourceSection: 'Source text and Enhanced Resource',
  useSource: 'Show the source text and an Enhanced Resource',
  show: 'Show',
  showSource: 'Source',
  showBoth: 'Both',
  showEnhanced: 'ER',
  showSourceLabel: 'The source text only',
  showBothLabel: 'The source text and the Enhanced Resource',
  showEnhancedLabel: 'The Enhanced Resource only',
  needsEnhancedResource: 'Pick an Enhanced Resource first',
  sourceText: 'Source text',
  enhancedResource: 'Enhanced Resource',
  pickEnhancedResource: 'Pick an Enhanced Resource…',
  sideBySideAlways: 'The source text and the Enhanced Resource show side by side.',
  notInSketch: 'Not available in this sketch',
  referenceSection: 'Base and Model text',
  use: 'Use',
  baseText: 'Base text',
  modelText: 'Model text',
  pickBaseText: 'Pick a Base text…',
  pickModelText: 'Pick a Model text…',
  modelTextInDialog: 'The Model text is the one picked above.',
  arrangement: 'Arrangement',
  needsBothTexts: 'Use both Base and Model text to put them side by side',
  needsTwoTexts: 'Show at least two texts to show them as tabs',
  labels: 'Label them “Base text” and “Model text”',
  labelsShownForBoth: 'With both texts, each is labelled Base or Model.',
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
    'How much the left column’s set-up offers, in Texts in its bar and in the Team layout dialog. Current: whether to show the source text and an Enhanced Resource, and then Source, Both or the Enhanced Resource, the source text (MACULA Hebrew and Greek preselected) and the Enhanced Resource (picked, none by default); whether to use Base and Model text, one or the other, each text, side by side, one above the other or as tabs, and whether to label them. Reduced: the source text and the Enhanced Resource always side by side, the source text preselected; Base and Model as tabs or one below the other; labelled whenever both are used.',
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

const REFERENCE_TEXTS: readonly { value: ReferenceTexts; label: string }[] = [
  { value: 'both', label: 'Both' },
  { value: 'model', label: 'Model' },
  { value: 'base', label: 'Base' },
  { value: 'none', label: 'Neither' },
];

/** How the column's texts line up: Base and Model side by side, all one above the other, or tabs. */
type Arrangement = 'sideBySide' | 'stacked' | 'tabs';

const ARRANGEMENTS: readonly { value: Arrangement; label: string; Icon: typeof Columns2 }[] = [
  { value: 'sideBySide', label: 'Side by side', Icon: Columns2 },
  { value: 'stacked', label: 'Vertical', Icon: Rows2 },
  { value: 'tabs', label: 'Tabs', Icon: PanelTop },
];

const REDUCED_ARRANGEMENTS: readonly {
  value: Arrangement;
  label: string;
  Icon: typeof Columns2;
}[] = [
  { value: 'tabs', label: 'Tabs', Icon: PanelTop },
  { value: 'stacked', label: 'Below', Icon: Rows2 },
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
    arrangement: config.arrangement === 'tabs' ? 'tabs' : 'stacked',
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

/** The combined window's scope, for every story but Layout and resources. */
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

/** A setting's heading, and the control under it. */
function Setting({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="tw:flex tw:flex-col tw:gap-1.5">
      {htmlFor ? (
        <Label htmlFor={htmlFor} className="tw:text-xs tw:text-muted-foreground">
          {label}
        </Label>
      ) : (
        <span className="tw:text-xs tw:text-muted-foreground">{label}</span>
      )}
      {children}
    </div>
  );
}

const TOGGLE_ITEM_CLASS = `tw:flex-1 tw:gap-1 tw:text-xs tw:data-[state=off]:bg-background ${TOGGLE_SELECTION_CLASS_NAME}`;

/**
 * The left column's set-up, as Texts and the Team layout dialog offer it. The column shows each
 * change as it is made. In the dialog the Model text is the dialog's own pick, so it is not here.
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
  const hasEnhancedResource = !!config.enhancedResourceId;
  const usesBase = config.referenceTexts === 'both' || config.referenceTexts === 'base';
  const usesModel = config.referenceTexts === 'both' || config.referenceTexts === 'model';
  const textCount = [config.isSourceUsed, usesBase, usesModel].filter(Boolean).length;
  const arrangements = isReduced ? REDUCED_ARRANGEMENTS : ARRANGEMENTS;
  const { arrangement } = effectiveConfig(config, isReduced);
  const arrangementDisabledReason = (value: Arrangement) => {
    if (value === 'sideBySide') return config.referenceTexts !== 'both' && STRINGS.needsBothTexts;
    if (value === 'tabs') return textCount < 2 && STRINGS.needsTwoTexts;
    return false;
  };
  return (
    <div className="tw:flex tw:flex-col tw:gap-4 tw:text-sm">
      <section className="tw:flex tw:flex-col tw:gap-3" aria-labelledby={`${id}-source`}>
        <span id={`${id}-source`} className="tw:font-medium">
          {STRINGS.sourceSection}
        </span>
        <div className="tw:flex tw:items-center tw:gap-2">
          <Switch
            id={`${id}-use-source`}
            checked={config.isSourceUsed}
            onCheckedChange={(checked) => onChange({ isSourceUsed: checked })}
          />
          <Label htmlFor={`${id}-use-source`} className="tw:font-normal">
            {STRINGS.useSource}
          </Label>
        </div>
        {config.isSourceUsed && (
          <>
            {!isReduced && (
              <Setting label={STRINGS.show}>
                <ToggleGroup
                  type="single"
                  size="sm"
                  variant="outline"
                  aria-label={STRINGS.show}
                  className="tw:w-full"
                  value={hasEnhancedResource ? config.sourceShown : 'source'}
                  onValueChange={(value) => {
                    if (value === 'source' || value === 'both' || value === 'english')
                      onChange({ sourceShown: value });
                  }}
                >
                  {(
                    [
                      ['source', STRINGS.showSource, STRINGS.showSourceLabel],
                      ['both', STRINGS.showBoth, STRINGS.showBothLabel],
                      ['english', STRINGS.showEnhanced, STRINGS.showEnhancedLabel],
                    ] as const
                  ).map(([value, text, label]) => {
                    const disabledReason =
                      value !== 'source' && !hasEnhancedResource && STRINGS.needsEnhancedResource;
                    return (
                      <span
                        key={value}
                        title={disabledReason || label}
                        className="tw:flex tw:flex-1"
                      >
                        <ToggleGroupItem
                          value={value}
                          aria-label={label}
                          disabled={!!disabledReason}
                          className={TOGGLE_ITEM_CLASS}
                        >
                          {text}
                        </ToggleGroupItem>
                      </span>
                    );
                  })}
                </ToggleGroup>
              </Setting>
            )}
            {!isReduced && (
              <Setting label={STRINGS.sourceText} htmlFor={`${id}-source-text`}>
                <Select
                  value={config.sourceTextId}
                  onValueChange={(value) => {
                    const source = SOURCE_TEXTS.find((each) => each.id === value);
                    if (source) onChange({ sourceTextId: source.id });
                  }}
                >
                  <SelectTrigger id={`${id}-source-text`} className="tw:w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SOURCE_TEXTS.map((source) => (
                      <SelectItem key={source.id} value={source.id}>
                        {source.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Setting>
            )}
            <Setting label={STRINGS.enhancedResource} htmlFor={`${id}-enhanced`}>
              <Select
                value={config.enhancedResourceId ?? ''}
                onValueChange={(value) =>
                  onChange({
                    enhancedResourceId: value,
                    // Picking the first Enhanced Resource shows it beside the source text.
                    ...(hasEnhancedResource ? {} : { sourceShown: 'both' }),
                  })
                }
              >
                <SelectTrigger id={`${id}-enhanced`} className="tw:w-full">
                  <SelectValue placeholder={STRINGS.pickEnhancedResource} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SAMPLE_ENHANCED_RESOURCE_ID}>
                    {enhancedResourceName}
                  </SelectItem>
                  <SelectItem value="esv" disabled>
                    ESV16UK+ - English Standard Version ({STRINGS.notInSketch})
                  </SelectItem>
                </SelectContent>
              </Select>
            </Setting>
            {isReduced && (
              <span className="tw:text-xs tw:text-muted-foreground">
                {STRINGS.sideBySideAlways}
              </span>
            )}
          </>
        )}
      </section>
      <section className="tw:flex tw:flex-col tw:gap-3" aria-labelledby={`${id}-reference`}>
        <span id={`${id}-reference`} className="tw:font-medium">
          {STRINGS.referenceSection}
        </span>
        <Setting label={STRINGS.use}>
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            aria-label={`${STRINGS.referenceSection}: ${STRINGS.use}`}
            className="tw:w-full"
            value={config.referenceTexts}
            onValueChange={(value) => {
              const choice = REFERENCE_TEXTS.find((each) => each.value === value);
              if (choice) onChange({ referenceTexts: choice.value });
            }}
          >
            {REFERENCE_TEXTS.filter((each) => each.value !== 'none' || config.isSourceUsed).map(
              (each) => (
                <ToggleGroupItem key={each.value} value={each.value} className={TOGGLE_ITEM_CLASS}>
                  {each.label}
                </ToggleGroupItem>
              ),
            )}
          </ToggleGroup>
        </Setting>
        {usesBase && (
          <Setting label={STRINGS.baseText} htmlFor={`${id}-base`}>
            <Select
              value={config.baseTextId ?? ''}
              onValueChange={(value) => onChange({ baseTextId: value })}
            >
              <SelectTrigger id={`${id}-base`} className="tw:w-full">
                <SelectValue placeholder={STRINGS.pickBaseText} />
              </SelectTrigger>
              <SelectContent>
                {BASE_TEXTS.map((text) => (
                  <SelectItem key={text.id} value={text.id}>
                    {text.name} - {text.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Setting>
        )}
        {usesModel &&
          (isInDialog ? (
            <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.modelTextInDialog}</span>
          ) : (
            <Setting label={STRINGS.modelText} htmlFor={`${id}-model`}>
              <Select
                value={modelText.modelTextId ?? ''}
                onValueChange={(value) => modelText.setModelTextId(value)}
              >
                <SelectTrigger id={`${id}-model`} className="tw:w-full">
                  <SelectValue placeholder={STRINGS.pickModelText} />
                </SelectTrigger>
                <SelectContent>
                  {modelText.items.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.shortName} - {item.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Setting>
          ))}
        <Setting label={STRINGS.arrangement}>
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            aria-label={STRINGS.arrangement}
            className="tw:w-full"
            value={arrangement}
            onValueChange={(value) => {
              const choice = arrangements.find((each) => each.value === value);
              if (choice) onChange({ arrangement: choice.value });
            }}
          >
            {arrangements.map(({ value, label, Icon }) => {
              const disabledReason = arrangementDisabledReason(value);
              return (
                // The span carries the reason a button is disabled: a disabled button shows none.
                <span key={value} title={disabledReason || label} className="tw:flex tw:flex-1">
                  <ToggleGroupItem
                    value={value}
                    aria-label={label}
                    disabled={!!disabledReason}
                    className={TOGGLE_ITEM_CLASS}
                  >
                    <Icon className="tw:size-4" aria-hidden />
                    {label}
                  </ToggleGroupItem>
                </span>
              );
            })}
          </ToggleGroup>
        </Setting>
        {isReduced ? (
          <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.labelsShownForBoth}</span>
        ) : (
          <div className="tw:flex tw:items-center tw:gap-2">
            <Checkbox
              id={`${id}-labels`}
              checked={config.areLabelsShown}
              onCheckedChange={(checked) => onChange({ areLabelsShown: checked === true })}
            />
            <Label htmlFor={`${id}-labels`} className="tw:font-normal">
              {STRINGS.labels}
            </Label>
          </div>
        )}
      </section>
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
