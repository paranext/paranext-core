/**
 * The Layout and resources story's own pieces: the strip's choice of layout situation, the left
 * column whose kind of text (source, model or base) can be picked as well as the text, and the
 * reading panels of the situation with only free resources: a local project, never shared, so never
 * with a team layout.
 *
 * Those reading panels follow PT-4326's `ResourceTextPanel` ("Allow selecting free resources for
 * columns 1 & 3 when no project is open", paranext/paranext-core#2774) with a project open: its
 * resource picker, selector dropdown and states, in that branch's localized strings. Paratext 10
 * only starts with a valid registration, so the user picks from the whole catalogue.
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
  Spinner,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import {
  ResourcePickerDialog,
  RESOURCE_PICKER_DIALOG_STRING_KEYS,
} from 'platform-bible-react/experimental';
import type { DblResourceData } from 'platform-bible-utils';
import { BookOpen, ChevronDown, Columns2, Layers, PanelTop, Rows2 } from 'lucide-react';
import {
  type ComponentProps,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import { getLocalizedStrings } from '../../../../.storybook/localization.utils';
import { BASE_TEXTS } from './bets/exegetical-base-text.data';
import { TextLabel } from './bets/exegetical-base-text-panel';
import {
  ExegeticalSourceTextPanel,
  type Shown,
  type SourceViewOptions,
  useSourceViewOptions,
} from './bets/exegetical-source-text.component';
import { type DesignOption } from './combined-design-options';
import {
  LayoutArrivalGate,
  ModelTextPanel,
  ModelTextPanelOptionsContext,
  useCurrentProjectId,
  useHasTeamLayout,
} from '../unified-designs.stories';
import { FULL_CATALOG } from '../unified-items.data';
import type { UnifiedItem } from '../home-unified.component';
import { getItemBookIds } from './combined-project-books';
import type { CombinedDesignsApp, StoryTabs } from '../combined-designs.stories';
import type { TeamLayoutDesignResult } from '../team-layout-design.component';
import {
  BIBLE_TEXTS_WEB_VIEW_TYPE,
  TEXT_COLLECTION_WEB_VIEW_TYPE,
} from '../../platform/current-app-mock-panels';
import {
  isGenesis1,
  noSampleText,
  sampleChapterVerses,
  useSampleChapter,
} from '../sample-chapter-texts.data';

const STRINGS = {
  // PT-4326's strings (platform-scripture-editor's localizedStrings on its branch).
  bibleTextsEmpty:
    'No Bible texts selected. Pick one to display a reference translation alongside your project.',
  commentariesEmpty:
    'No commentaries selected. Pick one to display a commentary alongside your project.',
  moreInfo: 'More info',
  lessInfo: 'Less info',
  bibleTextsMoreInfo:
    "These are the Bible texts your team cares about for making a good translation. You can add some of your own, and you'll see your team's choices in addition to your own.",
  bibleTextsPick: 'Pick Bible texts…',
  commentariesPick: 'Pick commentaries…',
  bibleTextsBookNotAvailable: 'This book does not exist in this Bible text.',
  commentariesBookNotAvailable: 'This book does not exist in this commentary.',
  downloadResources: 'Download resources…',
  selecting: 'Selecting resource…',
  // The sketch's own.
  leftColumnShows: 'Left column shows',
  texts: 'Texts',
  alsoShow: 'Also show',
  sourceLanguageText: 'Source language text (Hebrew or Greek)',
  enhancedResource: 'Enhanced Resource',
  arrangement: 'Arrangement',
  arrangementNeeds: 'Show the source text or the Enhanced Resource to arrange them.',
  sourceTab: {
    source: 'Source text',
    english: 'Enhanced Resource',
    both: 'Source and Enhanced',
  } satisfies Record<Shown, string>,
  customLayout: 'Custom layout',
  pickedForYouOnly: 'Picked for you only. A team layout for this project would replace it.',
  teamLayoutSetsLeftColumn:
    'Everyone on the project sees this kind of text in the left column, with the text picked above.',
};

/** What the left column shows: a source language text, or a reference text used as Model or Base. */
type LeftColumnKind = 'source' | 'model' | 'base';

const LEFT_COLUMN_KINDS: readonly { value: LeftColumnKind; label: string }[] = [
  { value: 'source', label: 'Source text' },
  { value: 'model', label: 'Model text' },
  { value: 'base', label: 'Base text' },
];

const isLeftColumnKind = (value: string): value is LeftColumnKind =>
  LEFT_COLUMN_KINDS.some((kind) => kind.value === value);

export const WITH_TEAM_LAYOUT = 'teamLayout';
export const CUSTOM_LAYOUT = 'customLayout';
export const CUSTOM_LAYOUT_ARRIVED = 'customLayoutArrived';
export const NO_LAYOUT = 'noLayout';
export const FREE_RESOURCES_ONLY = 'freeResources';

/** The layout situation the story shows. */
export const LAYOUT_SITUATION_OPTION: DesignOption = {
  id: 'layoutResources.situation',
  label: 'Layout',
  question:
    'What the user finds when they set up the window’s texts, and which project opens. With a team layout (HPB), the project’s administrator chose the texts and the kind of text in the left column, and the user changes texts within it (an administrator edits it from the project editor’s toolbar). With a custom layout (HNF), there is no team layout but the user picked texts for themselves, marked with the panel’s icon in each picker, and changes them freely. With a custom layout where a team layout has just arrived, it asks before replacing them: Apply now, or Postpone until next sync, which leaves the user’s own layout as theirs to change until then. Without one (HNF), the panels start empty and the user picks texts for themselves, sets up the left column (a Model or Base text, with the source text and the Enhanced Resource beside it if they like, side by side, stacked or as tabs), or as an administrator makes a team layout. With only free resources, the user’s project (MYDRAFT) is on this computer only, so it has no team and no team layout: its text is empty, and the user picks every text, the Bible texts and Commentaries from the whole catalogue. Each project in the title bar’s picker shows the layout it has: a team layout, a custom layout, or none.',
  choices: [
    { value: WITH_TEAM_LAYOUT, label: 'With existing team layout' },
    { value: CUSTOM_LAYOUT, label: 'Custom layout' },
    { value: CUSTOM_LAYOUT_ARRIVED, label: 'Custom, team layout arrived' },
    { value: NO_LAYOUT, label: 'No existing layout' },
    { value: FREE_RESOURCES_ONLY, label: 'No layout, only free resources' },
  ],
  defaultValue: WITH_TEAM_LAYOUT,
};

/**
 * The team layout that arrives as the window opens on a custom layout, as after the user synced:
 * ESV as the model text, ESV and KJV as Bible texts, and the New Testament commentary.
 */
const ARRIVING_TEAM_LAYOUT: TeamLayoutDesignResult = {
  modelTextId: 'r-esv',
  scriptureIds: ['r-esv', 'r-kjv'],
  commentaryIds: ['r-nt-comm'],
  isStructureLocked: false,
};

/** The team layout that arrives for the situation's project, if one does. */
export function arrivingTeamLayoutFor(situation: string): TeamLayoutDesignResult | undefined {
  return situation === CUSTOM_LAYOUT_ARRIVED ? ARRIVING_TEAM_LAYOUT : undefined;
}

/** The two reading panels' resource types, as the real panels name them. */
type ReadingType = 'ScriptureResource' | 'CommentaryResource';

const LANGUAGE_NAMES: Readonly<Record<string, string>> = {
  en: 'English',
  fr: 'French',
  es: 'Spanish',
};

/**
 * The resource catalogue as `platformGetResources.getCachedResources` would deliver it: the
 * sketch's Bible texts and commentaries, plus the Base texts that have sample text. Installed or
 * not, as the sample data says.
 */
const CATALOG: readonly DblResourceData[] = [
  ...FULL_CATALOG.filter(
    (item) => item.type === 'ScriptureResource' || item.type === 'CommentaryResource',
  ).map(
    (item): DblResourceData => ({
      dblEntryUid: item.id,
      displayName: item.shortName,
      fullName: item.fullName,
      bestLanguageName: item.language,
      type: item.type === 'CommentaryResource' ? 'CommentaryResource' : 'ScriptureResource',
      size: (item.sizeMb ?? 10) * 1_000_000,
      installed: item.status.startsWith('installed'),
      updateAvailable: item.status === 'installedNeedsUpdate',
      projectId: item.status.startsWith('installed') ? `project-${item.id}` : '',
    }),
  ),
  ...BASE_TEXTS.filter((text) => !FULL_CATALOG.some((item) => item.shortName === text.name)).map(
    (text): DblResourceData => ({
      dblEntryUid: `base-${text.id}`,
      displayName: text.name,
      fullName: text.fullName,
      bestLanguageName: LANGUAGE_NAMES[text.lang] ?? text.lang,
      type: 'ScriptureResource',
      size: 8_000_000,
      installed: false,
      updateAvailable: false,
      projectId: '',
    }),
  ),
];

/** How long the sketch takes to download a resource picked while it is not installed. */
const INSTALL_DELAY_MS = 1200;

/**
 * The local project's referenced resources: one list of DBL resource references for both panels,
 * newest pick first, each panel showing the entries of its own type. The sketch keeps it for the
 * session, so it stays across situations. Installed resources are tracked beside it.
 */
type ReadingState = {
  items: readonly { id: string; name: string }[];
  installedIds: readonly string[];
  selectedByType: Partial<Record<ReadingType, string>>;
};
let readingState: ReadingState = { items: [], installedIds: [], selectedByType: {} };
const readingListeners = new Set<() => void>();
const subscribeReading = (listener: () => void) => {
  readingListeners.add(listener);
  return () => readingListeners.delete(listener);
};
const getReadingState = () => readingState;
function updateReadingState(update: (state: ReadingState) => ReadingState) {
  readingState = update(readingState);
  readingListeners.forEach((listener) => listener());
}

/**
 * Adds a pick as `selectTextConnection` does: the resource goes to the front of the list, any
 * earlier entry for it removed, and it becomes the panel's selection.
 */
function addReadingPick(resource: DblResourceData, type: ReadingType) {
  updateReadingState((state) => ({
    ...state,
    items: [
      { id: resource.dblEntryUid, name: resource.displayName },
      ...state.items.filter((item) => item.id !== resource.dblEntryUid),
    ],
    installedIds: state.installedIds.includes(resource.dblEntryUid)
      ? state.installedIds
      : [...state.installedIds, resource.dblEntryUid],
    selectedByType: { ...state.selectedByType, [type]: resource.dblEntryUid },
  }));
}

const isInstalled = (resource: DblResourceData, state: ReadingState) =>
  resource.installed || state.installedIds.includes(resource.dblEntryUid);

/** `getRefLabel`: short name first, then the full name. */
const labelOf = (resource: DblResourceData) => `${resource.displayName} - ${resource.fullName}`;

const RESOURCE_PICKER_STRINGS = getLocalizedStrings([...RESOURCE_PICKER_DIALOG_STRING_KEYS]);

/**
 * The resource picker dialog (`platform.resourcePicker`) as the reading panels open it for a
 * registered user: the whole catalogue of the panel's type, no notice, the panel's picks as
 * selected.
 */
function ReadingResourcePicker({
  type,
  selectedIds,
  open,
  onOpenChange,
  onSelect,
}: {
  type: ReadingType;
  selectedIds: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (resource: DblResourceData) => void;
}) {
  const state = useSyncExternalStore(subscribeReading, getReadingState);
  const resources = useMemo(
    () => CATALOG.map((resource) => ({ ...resource, installed: isInstalled(resource, state) })),
    [state],
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="tw:flex tw:h-[600px] tw:max-w-[560px] tw:flex-col tw:p-0">
        <DialogTitle className="tw:sr-only">
          {RESOURCE_PICKER_STRINGS['%resourcePicker_title%']}
        </DialogTitle>
        <ResourcePickerDialog
          allResources={resources}
          resourceType={type}
          selectedResourceIds={selectedIds}
          localizedStrings={RESOURCE_PICKER_STRINGS}
          onSelect={onSelect}
        />
      </DialogContent>
    </Dialog>
  );
}

/** `LoadingView`: a spinner beside what is being waited on. */
function LoadingView({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="tw:flex tw:h-full tw:items-center tw:justify-center tw:gap-2 tw:bg-background tw:p-8 tw:text-center tw:text-sm"
    >
      <Spinner aria-hidden />
      <span>{label}</span>
    </div>
  );
}

/** The books a resource has; the whole canon where the sample data does not say. */
function hasBook(resource: DblResourceData, book: string) {
  const books = getItemBookIds(resource.dblEntryUid);
  return !books || books.includes(book);
}

/** The selected resource's text in the title bar's chapter, or why there is none. */
function ReadingResourceContent({ resource }: { resource: DblResourceData }) {
  const where = useSampleChapter();
  const message = (text: string) => (
    <p className="tw:px-6 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">{text}</p>
  );
  if (!hasBook(resource, where.book))
    return message(
      resource.type === 'ScriptureResource'
        ? STRINGS.bibleTextsBookNotAvailable
        : STRINGS.commentariesBookNotAvailable,
    );
  const verses = isGenesis1(where)
    ? BASE_TEXTS.find((base) => base.name === resource.displayName)?.verses
    : sampleChapterVerses(resource.displayName, where);
  // The sketch has sample text for a few texts and chapters only.
  if (!verses || resource.type !== 'ScriptureResource') return message(noSampleText(where));
  return (
    <p dir="auto" className="tw:px-6 tw:py-4 tw:font-serif tw:text-lg tw:leading-loose">
      {verses.map((verse, index) => (
        <span key={verse}>
          <sup className="tw:text-xs">{index + 1}</sup> {verse}{' '}
        </span>
      ))}
    </p>
  );
}

/**
 * Bible texts or Commentaries of a project without a team, for a registered user, as PT-4326's
 * `ResourceTextPanel` renders them: a pick in flight ("Selecting resource…"), the empty state with
 * its pick button (Bible texts' with More info), or the selector dropdown (every pick of the
 * panel's type, then "Download resources…") above the selected resource's text. The selection falls
 * back to the first pick when it is not in the list. The catalogue and the stored list are local to
 * the sketch, so the loading, unreadable-setting and catalogue-error states do not occur.
 */
export function ReadingPanel({ type }: { type: ReadingType }) {
  const state = useSyncExternalStore(subscribeReading, getReadingState);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const rows = state.items
    .map((item) => CATALOG.find((resource) => resource.dblEntryUid === item.id))
    .filter((resource): resource is DblResourceData => resource?.type === type);
  const selected = rows.find((row) => row.dblEntryUid === state.selectedByType[type]) ?? rows[0];
  const isBible = type === 'ScriptureResource';

  const pick = (resource: DblResourceData) => {
    setIsPickerOpen(false);
    if (isInstalled(resource, state)) {
      addReadingPick(resource, type);
      return;
    }
    setIsSelecting(true);
    setTimeout(() => {
      addReadingPick(resource, type);
      setIsSelecting(false);
    }, INSTALL_DELAY_MS);
  };
  const picker = (
    <ReadingResourcePicker
      type={type}
      selectedIds={rows.map((row) => row.dblEntryUid)}
      open={isPickerOpen}
      onOpenChange={setIsPickerOpen}
      onSelect={pick}
    />
  );

  if (isSelecting) return <LoadingView label={STRINGS.selecting} />;

  if (!selected)
    return (
      <div className="tw:flex tw:h-full tw:items-center tw:justify-center tw:bg-background">
        <Empty className="tw:border-0">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <BookOpen />
            </EmptyMedia>
            <EmptyDescription>
              {isBible ? STRINGS.bibleTextsEmpty : STRINGS.commentariesEmpty}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {/* The Commentaries prompt says what it asks for, so only Bible texts explain more. */}
            {isBible && <MoreInfo body={STRINGS.bibleTextsMoreInfo} />}
            <Button onClick={() => setIsPickerOpen(true)}>
              {isBible ? STRINGS.bibleTextsPick : STRINGS.commentariesPick}
            </Button>
          </EmptyContent>
        </Empty>
        {picker}
      </div>
    );

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:bg-background">
      <div className="tw:px-2 tw:py-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="tw:h-8 tw:w-full tw:justify-between tw:overflow-hidden tw:text-ellipsis tw:whitespace-nowrap"
            >
              <span className="tw:overflow-hidden tw:text-ellipsis tw:whitespace-nowrap" dir="auto">
                {labelOf(selected)}
              </span>
              <ChevronDown className="tw:ml-1 tw:h-4 tw:w-4 tw:shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="tw:w-72">
            {rows.map((row) => (
              <DropdownMenuCheckboxItem
                key={row.dblEntryUid}
                checked={row.dblEntryUid === selected.dblEntryUid}
                onCheckedChange={() =>
                  updateReadingState((current) => ({
                    ...current,
                    selectedByType: { ...current.selectedByType, [type]: row.dblEntryUid },
                  }))
                }
                dir="auto"
              >
                {labelOf(row)}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setIsPickerOpen(true)}>
              {STRINGS.downloadResources}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
        <ReadingResourceContent resource={selected} />
      </div>
      {picker}
    </div>
  );
}

/** `ExpandableInfo`: a link that shows the prompt's longer explanation, or hides it again. */
function MoreInfo({ body }: { body: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const bodyId = useId();
  return (
    <>
      <Button
        variant="link"
        className="tw:h-auto tw:p-0 tw:text-sm"
        aria-expanded={isOpen}
        aria-controls={bodyId}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        {isOpen ? STRINGS.lessInfo : STRINGS.moreInfo}
      </Button>
      <div id={bodyId} hidden={!isOpen} className="tw:max-w-xs tw:text-sm tw:text-muted-foreground">
        {body}
      </div>
    </>
  );
}

/** How the source text and the Enhanced Resource line up with the Base or Model text. */
type Arrangement = 'sideBySide' | 'stacked' | 'tabs';

const ARRANGEMENTS: readonly { value: Arrangement; label: string; Icon: typeof Columns2 }[] = [
  { value: 'sideBySide', label: 'Side by side', Icon: Columns2 },
  { value: 'stacked', label: 'Stacked', Icon: Rows2 },
  { value: 'tabs', label: 'Tabs', Icon: PanelTop },
];

const isArrangement = (value: string): value is Arrangement =>
  ARRANGEMENTS.some((each) => each.value === value);

/** The text the left column reads beside the project when no team layout sets it. */
type ReferenceKind = 'model' | 'base';

/** The left column a user sets up for themselves, for a project without a team layout. */
type PersonalLeftColumn = {
  reference: ReferenceKind;
  isSourceShown: boolean;
  isEnhancedShown: boolean;
  arrangement: Arrangement;
};

const DEFAULT_PERSONAL_LEFT_COLUMN: PersonalLeftColumn = {
  reference: 'model',
  isSourceShown: false,
  isEnhancedShown: false,
  arrangement: 'sideBySide',
};

/**
 * The kind each sample project's team layout gives the left column, so switching projects shows a
 * different one. A team layout that arrives or is saved without one shows the Model text.
 */
const TEAM_LEFT_COLUMN_KINDS: Readonly<Record<string, LeftColumnKind>> = {
  'p-nnb': 'model',
  'p-mrsyr': 'source',
  'p-sw-obt': 'base',
};

/**
 * The left column per situation and project: the kind a team layout set, the user's own set-up, and
 * the kind the Team layout dialog is editing. Kept for the session, so it stays when the strip
 * switches; each situation keeps its own, as each opens its window afresh.
 */
type LeftColumnState = {
  teamKinds: Readonly<Record<string, LeftColumnKind>>;
  personal: Readonly<Record<string, PersonalLeftColumn>>;
  draft?: { key: string; kind: LeftColumnKind };
};

let leftColumnState: LeftColumnState = { teamKinds: {}, personal: {} };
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

const keyOf = (situation: string, projectId: string) => `${situation}:${projectId}`;
const projectIdOf = (key: string) => key.slice(key.indexOf(':') + 1);

/** The kind the team layout set, or the sample project's, if either is known. */
const knownTeamKind = (state: LeftColumnState, key: string): LeftColumnKind | undefined =>
  state.teamKinds[key] ?? TEAM_LEFT_COLUMN_KINDS[projectIdOf(key)];

const teamKindOf = (state: LeftColumnState, key: string): LeftColumnKind =>
  knownTeamKind(state, key) ?? 'model';

const personalOf = (state: LeftColumnState, key: string): PersonalLeftColumn =>
  state.personal[key] ?? DEFAULT_PERSONAL_LEFT_COLUMN;

function updatePersonal(key: string, change: Partial<PersonalLeftColumn>) {
  updateLeftColumnState((state) => ({
    ...state,
    personal: { ...state.personal, [key]: { ...personalOf(state, key), ...change } },
  }));
}

/** Whether the Team layout dialog changed the left column's kind, so the layout can be saved. */
export function useHasLeftColumnDraft(situation: string): boolean {
  const state = useLeftColumnState();
  const { draft } = state;
  return (
    draft !== undefined &&
    draft.key.startsWith(`${situation}:`) &&
    draft.kind !== teamKindOf(state, draft.key)
  );
}

/** Saving a team layout makes the dialog's kind the team's. */
export function commitLeftColumnDraft(situation: string, projectId: string) {
  const key = keyOf(situation, projectId);
  updateLeftColumnState((state) =>
    state.draft?.key === key
      ? { ...state, teamKinds: { ...state.teamKinds, [key]: state.draft.kind }, draft: undefined }
      : state,
  );
}

/**
 * The Team layout dialog's setting for the left column's kind, under its Base or Model text picker,
 * which picks the text itself. Each opening of the dialog starts from the team's kind, or for a new
 * team layout from the kind of text the user reads there now.
 */
export function TeamLayoutLeftColumnSetting({
  situation,
  projectId,
}: {
  situation: string;
  projectId: string;
}) {
  const key = keyOf(situation, projectId);
  const state = useLeftColumnState();
  const id = useId();
  useEffect(() => {
    updateLeftColumnState((current) => ({
      ...current,
      draft: { key, kind: knownTeamKind(current, key) ?? personalOf(current, key).reference },
    }));
  }, [key]);
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <Label htmlFor={id} className="tw:text-sm tw:font-medium">
        {STRINGS.leftColumnShows}
      </Label>
      <span className="tw:text-xs tw:text-muted-foreground">
        {STRINGS.teamLayoutSetsLeftColumn}
      </span>
      <Select
        value={state.draft?.key === key ? state.draft.kind : teamKindOf(state, key)}
        onValueChange={(value) => {
          if (isLeftColumnKind(value))
            updateLeftColumnState((current) => ({ ...current, draft: { key, kind: value } }));
        }}
      >
        <SelectTrigger id={id} className="tw:w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LEFT_COLUMN_KINDS.map((kind) => (
            <SelectItem key={kind.value} value={kind.value}>
              {kind.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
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

/** The Model or Base text: the model text panel and its picker, labelled with its kind. */
function ReferenceTextPanel({ kind }: { kind: ReferenceKind }) {
  const options = useMemo(() => ({ rowEnd: <TextLabel kind={kind} /> }), [kind]);
  return (
    <ModelTextPanelOptionsContext.Provider value={options}>
      <ModelTextPanel />
    </ModelTextPanelOptionsContext.Provider>
  );
}

/** Which of the source panel's texts show, from the user's set-up; undefined for neither. */
function sourceShownOf({ isSourceShown, isEnhancedShown }: PersonalLeftColumn): Shown | undefined {
  if (isSourceShown && isEnhancedShown) return 'both';
  if (isSourceShown) return 'source';
  return isEnhancedShown ? 'english' : undefined;
}

const TAB_CLASS = 'tw:h-8 tw:truncate tw:rounded-md tw:px-2.5 tw:text-sm';
const SELECTED_TAB_CLASS = 'tw:bg-muted tw:font-medium tw:text-foreground';
const OTHER_TAB_CLASS = 'tw:text-muted-foreground tw:hover:bg-muted/50 tw:hover:text-foreground';

/**
 * The user's own left column: the Base or Model text, and with it the source text and the Enhanced
 * Resource if the user shows them, side by side, stacked, or as tabs.
 */
function PersonalLeftColumnBody({
  personalKey,
  personal,
  sourceOptions,
}: {
  personalKey: string;
  personal: PersonalLeftColumn;
  sourceOptions: SourceViewOptions;
}) {
  const [isSourceTabActive, setIsSourceTabActive] = useState(true);
  const sourceShown = sourceShownOf(personal);
  const referencePanel = <ReferenceTextPanel kind={personal.reference} />;
  if (!sourceShown) return referencePanel;
  const sourcePanel = (
    <ExegeticalSourceTextPanel
      options={sourceOptions}
      shown={sourceShown}
      onShownChange={(shown) =>
        updatePersonal(personalKey, {
          isSourceShown: shown !== 'english',
          isEnhancedShown: shown !== 'source',
        })
      }
    />
  );
  if (personal.arrangement === 'tabs') {
    const tabs = [
      { id: 'source', label: STRINGS.sourceTab[sourceShown], panel: sourcePanel },
      {
        id: 'reference',
        label: LEFT_COLUMN_KINDS.find((each) => each.value === personal.reference)?.label,
        panel: referencePanel,
      },
    ];
    const activeId = isSourceTabActive ? 'source' : 'reference';
    return (
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden">
        <div
          role="tablist"
          aria-label={STRINGS.texts}
          className="tw:flex tw:h-[42px] tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`left-column-tab-${tab.id}`}
              aria-selected={tab.id === activeId}
              aria-controls={`left-column-tabpanel-${tab.id}`}
              onClick={() => setIsSourceTabActive(tab.id === 'source')}
              className={`${TAB_CLASS} ${tab.id === activeId ? SELECTED_TAB_CLASS : OTHER_TAB_CLASS}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {/* Both tabs stay mounted, so each text keeps its own options while the other shows. */}
        {tabs.map((tab) => (
          <div
            key={tab.id}
            role="tabpanel"
            id={`left-column-tabpanel-${tab.id}`}
            aria-labelledby={`left-column-tab-${tab.id}`}
            hidden={tab.id !== activeId}
            className="tw:min-h-0 tw:flex-1"
          >
            {tab.panel}
          </div>
        ))}
      </div>
    );
  }
  return (
    // A new arrangement starts from its default sizes.
    <ResizablePanelGroup
      key={personal.arrangement}
      orientation={personal.arrangement === 'sideBySide' ? 'horizontal' : 'vertical'}
    >
      <ResizablePanel id="left-column-source" defaultSize={50} minSize={20}>
        {sourcePanel}
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel id="left-column-reference" defaultSize={50} minSize={20}>
        {referencePanel}
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

/**
 * The user's choice of what reads beside the Base or Model text, and how it lines up with it. The
 * column changes as the user chooses, with the popover still open.
 */
function LeftColumnTextsPopover({
  personalKey,
  personal,
}: {
  personalKey: string;
  personal: PersonalLeftColumn;
}) {
  const sourceId = useId();
  const enhancedId = useId();
  const hasOtherTexts = personal.isSourceShown || personal.isEnhancedShown;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="tw:ms-auto tw:h-7 tw:gap-1 tw:px-2">
          <Layers className="tw:size-4" aria-hidden />
          {STRINGS.texts}
          <ChevronDown className="tw:size-3.5" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="tw:flex tw:w-72 tw:flex-col tw:gap-3">
        <span className="tw:text-sm tw:font-medium">{STRINGS.alsoShow}</span>
        <div className="tw:flex tw:items-center tw:gap-2">
          <Checkbox
            id={sourceId}
            checked={personal.isSourceShown}
            onCheckedChange={(checked) =>
              updatePersonal(personalKey, { isSourceShown: checked === true })
            }
          />
          <Label htmlFor={sourceId} className="tw:font-normal">
            {STRINGS.sourceLanguageText}
          </Label>
        </div>
        <div className="tw:flex tw:items-center tw:gap-2">
          <Checkbox
            id={enhancedId}
            checked={personal.isEnhancedShown}
            onCheckedChange={(checked) =>
              updatePersonal(personalKey, { isEnhancedShown: checked === true })
            }
          />
          <Label htmlFor={enhancedId} className="tw:font-normal">
            {STRINGS.enhancedResource}
          </Label>
        </div>
        <span className="tw:text-sm tw:font-medium">{STRINGS.arrangement}</span>
        <ToggleGroup
          type="single"
          size="sm"
          variant="outline"
          aria-label={STRINGS.arrangement}
          className="tw:w-full"
          disabled={!hasOtherTexts}
          value={personal.arrangement}
          onValueChange={(value) => {
            if (isArrangement(value)) updatePersonal(personalKey, { arrangement: value });
          }}
        >
          {ARRANGEMENTS.map(({ value, label, Icon }) => (
            <ToggleGroupItem
              key={value}
              value={value}
              className="tw:flex-1 tw:gap-1 tw:text-xs tw:data-[state=on]:bg-primary/20"
            >
              <Icon className="tw:size-4" aria-hidden />
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {!hasOtherTexts && (
          <span className="tw:text-xs tw:text-muted-foreground">{STRINGS.arrangementNeeds}</span>
        )}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Column 1 with a project open. A team layout sets its kind of text as it sets the text, for
 * everyone; as with the team's model text, a member does not override it. Without one, the user
 * picks a Model or Base text for themselves and may show the source text and the Enhanced Resource
 * beside it, arranged as they choose.
 */
function LayoutLeftColumn({ situation }: { situation: string }) {
  const hasTeamLayout = useHasTeamLayout();
  const key = keyOf(situation, useCurrentProjectId() ?? '');
  const state = useLeftColumnState();
  const sourceOptions = useSourceViewOptions();
  if (hasTeamLayout) {
    const kind = teamKindOf(state, key);
    return (
      <div className="tw:h-full tw:overflow-hidden tw:bg-background">
        <LayoutArrivalGate panel="modelText">
          {kind === 'source' ? (
            <ExegeticalSourceTextPanel options={sourceOptions} />
          ) : (
            <ReferenceTextPanel kind={kind} />
          )}
        </LayoutArrivalGate>
      </div>
    );
  }
  const personal = personalOf(state, key);
  return (
    <TooltipProvider>
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <div className="tw:flex tw:h-10 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-2">
          <CustomLayoutMark />
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            aria-label={STRINGS.leftColumnShows}
            value={personal.reference}
            onValueChange={(value) => {
              if (value === 'model' || value === 'base') updatePersonal(key, { reference: value });
            }}
          >
            {LEFT_COLUMN_KINDS.filter((each) => each.value !== 'source').map((each) => (
              <ToggleGroupItem
                key={each.value}
                value={each.value}
                className="tw:px-2 tw:text-xs tw:data-[state=on]:bg-primary/20"
              >
                {each.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <LeftColumnTextsPopover personalKey={key} personal={personal} />
        </div>
        <div className="tw:min-h-0 tw:flex-1">
          <LayoutArrivalGate panel="modelText">
            <PersonalLeftColumnBody
              personalKey={key}
              personal={personal}
              sourceOptions={sourceOptions}
            />
          </LayoutArrivalGate>
        </div>
      </div>
    </TooltipProvider>
  );
}

const MODEL_TEXT_WEB_VIEW_TYPE = 'platformScriptureEditor.modelText';
const COMMENTARIES_WEB_VIEW_TYPE = 'platformScriptureEditor.commentaries';

/** The tabs that make up a layout: the model text, the project, and the texts read beside it. */
const LAYOUT_WEB_VIEW_TYPES: readonly string[] = [
  MODEL_TEXT_WEB_VIEW_TYPE,
  SCRIPTURE_EDITOR_WEBVIEW_TYPE,
  BIBLE_TEXTS_WEB_VIEW_TYPE,
  TEXT_COLLECTION_WEB_VIEW_TYPE,
  COMMENTARIES_WEB_VIEW_TYPE,
];

/** A situation with a project open: Simple's layout tabs, the left column's kind pickable. */
const layoutStoryTabs = (situation: string): StoryTabs => ({
  usedWebViewTypes: LAYOUT_WEB_VIEW_TYPES,
  contentByWebViewType: {
    [MODEL_TEXT_WEB_VIEW_TYPE]: <LayoutLeftColumn situation={situation} />,
  },
});

/**
 * The story's tabs in each situation. With only free resources, Bible texts and Commentaries are
 * PT-4326's reading panels.
 */
export const STORY_TABS_BY_SITUATION: Readonly<Record<string, StoryTabs>> = {
  [WITH_TEAM_LAYOUT]: layoutStoryTabs(WITH_TEAM_LAYOUT),
  [CUSTOM_LAYOUT]: layoutStoryTabs(CUSTOM_LAYOUT),
  [CUSTOM_LAYOUT_ARRIVED]: layoutStoryTabs(CUSTOM_LAYOUT_ARRIVED),
  [NO_LAYOUT]: layoutStoryTabs(NO_LAYOUT),
  [FREE_RESOURCES_ONLY]: {
    usedWebViewTypes: LAYOUT_WEB_VIEW_TYPES,
    contentByWebViewType: {
      [MODEL_TEXT_WEB_VIEW_TYPE]: <LayoutLeftColumn situation={FREE_RESOURCES_ONLY} />,
      [BIBLE_TEXTS_WEB_VIEW_TYPE]: <ReadingPanel type="ScriptureResource" />,
      [COMMENTARIES_WEB_VIEW_TYPE]: <ReadingPanel type="CommentaryResource" />,
    },
  },
};

/**
 * The user's own project, on this computer only: a draft never shared with a team, as one imported
 * from Paratext 9 is until it is sent to the server.
 */
const LOCAL_PROJECT: UnifiedItem = {
  id: 'p-mydraft',
  isAdmin: true,
  isLocalOnly: true,
  shortName: 'MYDRAFT',
  fullName: 'My Personal Draft',
  language: 'English',
  type: 'Project',
  status: 'installedProject',
  lastUsedIso: new Date().toISOString(),
};

/**
 * The project the window opens on in each situation: HPB, whose team layout sets its texts; HNF, a
 * project the user administers that has no team layout, with texts the user picked or none (as the
 * Unified designs' "Tour without team layout – admin"); or MYDRAFT, on this computer only, with
 * none.
 */
export const APP_PROPS_BY_SITUATION: Readonly<
  Record<string, Partial<ComponentProps<typeof CombinedDesignsApp>>>
> = {
  [WITH_TEAM_LAYOUT]: {},
  [CUSTOM_LAYOUT]: { initialProjectId: 'p-hnf', isInitialProjectUserPicked: true },
  [CUSTOM_LAYOUT_ARRIVED]: { initialProjectId: 'p-hnf', isInitialProjectUserPicked: true },
  [NO_LAYOUT]: { initialProjectId: 'p-hnf', isInitialProjectEmpty: true },
  [FREE_RESOURCES_ONLY]: {
    initialProjectId: LOCAL_PROJECT.id,
    isInitialProjectEmpty: true,
    extraCatalogItems: [LOCAL_PROJECT],
  },
};
