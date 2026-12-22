/**
 * The Layout and resources story's own pieces: the strip's choice of layout situation, the left
 * column whose kind of text (source, model or base) can be picked as well as the text, and the
 * reading panels for the situation with no project open.
 *
 * The no-project panels follow PT-4326 ("Allow selecting free resources for columns 1 & 3 when no
 * project is open", paranext/paranext-core#2774): their copy is that branch's localized strings.
 * Paratext 10 only starts with a valid registration, so the user picks from the whole catalogue.
 */
import {
  Button,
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
import { BookOpen, ChevronDown } from 'lucide-react';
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
  useSourceViewOptions,
} from './bets/exegetical-source-text.component';
import { type DesignOption, useDesignOption } from './combined-design-options';
import {
  LayoutArrivalGate,
  ModelTextPanel,
  ModelTextPanelOptionsContext,
  useHasTeamLayout,
} from '../unified-designs.stories';
import { FULL_CATALOG } from '../unified-items.data';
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
  modelTextNoProject: 'No project selected.',
  editorNoProject: 'No project selected',
  bibleTextsEmpty: 'No Bible texts selected. Pick one to read.',
  commentariesEmpty: 'No commentaries selected. Pick one to read.',
  bibleTextsPick: 'Pick Bible texts…',
  commentariesPick: 'Pick commentaries…',
  bibleTextsBookNotAvailable: 'This book does not exist in this Bible text.',
  commentariesBookNotAvailable: 'This book does not exist in this commentary.',
  downloadResources: 'Download resources…',
  selecting: 'Selecting resource…',
  // The sketch's own.
  leftColumnShows: 'Left column shows',
  setByTeamLayout: 'Set by the team layout',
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
export const NO_LAYOUT = 'noLayout';
export const FREE_RESOURCES_ONLY = 'freeResources';

/** The layout situation the story shows. */
export const LAYOUT_SITUATION_OPTION: DesignOption = {
  id: 'layoutResources.situation',
  label: 'Layout',
  question:
    'What the user finds when they set up the window’s texts. With a team layout, the project’s administrator chose the texts and the user changes them within it (an administrator edits it from the project editor’s toolbar). With a custom layout, there is no team layout but the user picked texts for themselves, marked with the panel’s icon in each picker; a team layout that arrives asks before replacing them, and an administrator can still make one, starting from their model text. Without one, the panels start empty and the user picks texts for themselves, or an administrator makes a team layout, which fills the empty panels and asks before replacing a text the user picked. With no project open there is no layout at all: the model text says no project is selected and offers no picker, and Bible texts and Commentaries can be read, picked from the whole catalogue. In every situation with a project, the left column shows a source text, a Model text or a Base text: the team layout sets it, or the user picks it for themselves.',
  choices: [
    { value: WITH_TEAM_LAYOUT, label: 'With existing team layout' },
    { value: CUSTOM_LAYOUT, label: 'Custom layout' },
    { value: NO_LAYOUT, label: 'No existing layout' },
    { value: FREE_RESOURCES_ONLY, label: 'No layout, only free resources' },
  ],
  defaultValue: WITH_TEAM_LAYOUT,
};

const NOT_YET = 'notYet';
const ARRIVED = 'arrived';

/** Demo only: whether the administrator's team layout has reached the user's project. */
export const TEAM_LAYOUT_ARRIVAL_OPTION: DesignOption = {
  id: 'layoutResources.teamLayoutArrival',
  label: 'Team layout',
  question:
    'Demo only, for a project open in the window: switch to Arrived to receive a team layout from the project’s administrator (ESV as the model text, ESV and KJV as Bible texts, the New Testament commentary), as after the user syncs. A panel that showed nothing takes the layout’s text; a panel showing a text the user picked is blurred and asks to Apply the layout or Postpone it until the next sync.',
  choices: [
    { value: NOT_YET, label: 'Not arrived' },
    { value: ARRIVED, label: 'Arrived' },
  ],
  defaultValue: NOT_YET,
};

const ARRIVING_TEAM_LAYOUT: TeamLayoutDesignResult = {
  modelTextId: 'r-esv',
  scriptureIds: ['r-esv', 'r-kjv'],
  commentaryIds: ['r-nt-comm'],
  isStructureLocked: false,
};

/** The team layout that has arrived, once the strip says so and a project is open. */
export function useArrivingTeamLayout(situation: string): TeamLayoutDesignResult | undefined {
  const arrival = useDesignOption(TEAM_LAYOUT_ARRIVAL_OPTION);
  return arrival === ARRIVED && situation !== FREE_RESOURCES_ONLY
    ? ARRIVING_TEAM_LAYOUT
    : undefined;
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
 * The app-scoped no-project reading choice, `platformScriptureEditor.noProjectReferencedResources`:
 * one list of DBL resource references for both panels, newest pick first, each panel showing the
 * entries of its own type. App settings, not a project's, so it stays across stories and
 * situations, the way the setting stays across restarts. Installed resources are tracked beside
 * it.
 */
type NoProjectState = {
  items: readonly { id: string; name: string }[];
  installedIds: readonly string[];
  selectedByType: Partial<Record<ReadingType, string>>;
};
let noProjectState: NoProjectState = { items: [], installedIds: [], selectedByType: {} };
const noProjectListeners = new Set<() => void>();
const subscribeNoProject = (listener: () => void) => {
  noProjectListeners.add(listener);
  return () => noProjectListeners.delete(listener);
};
const getNoProjectState = () => noProjectState;
function updateNoProjectState(update: (state: NoProjectState) => NoProjectState) {
  noProjectState = update(noProjectState);
  noProjectListeners.forEach((listener) => listener());
}

/**
 * Adds a pick as `selectTextConnection` does: the resource goes to the front of the list, any
 * earlier entry for it removed, and it becomes the panel's selection.
 */
function addNoProjectPick(resource: DblResourceData, type: ReadingType) {
  updateNoProjectState((state) => ({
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

const isInstalled = (resource: DblResourceData, state: NoProjectState) =>
  resource.installed || state.installedIds.includes(resource.dblEntryUid);

/** `getRefLabel`: short name first, then the full name. */
const labelOf = (resource: DblResourceData) => `${resource.displayName} - ${resource.fullName}`;

const RESOURCE_PICKER_STRINGS = getLocalizedStrings([...RESOURCE_PICKER_DIALOG_STRING_KEYS]);

/**
 * The resource picker dialog (`platform.resourcePicker`) as the no-project panels open it for a
 * registered user: the whole catalogue of the panel's type, no notice, the panel's picks as
 * selected.
 */
function NoProjectResourcePicker({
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
  const state = useSyncExternalStore(subscribeNoProject, getNoProjectState);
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
function NoProjectResourceContent({ resource }: { resource: DblResourceData }) {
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
 * Bible texts or Commentaries with no project open, for a registered user, as PT-4326's
 * `ResourceTextPanel` renders them: a pick in flight ("Selecting resource…"), the empty state with
 * its pick button, or the selector dropdown (every pick of the panel's type, then "Download
 * resources…") above the selected resource's text. The selection falls back to the first pick when
 * it is not in the list. The catalogue and the stored list are local to the sketch, so the loading,
 * unreadable-setting and catalogue-error states do not occur.
 */
export function NoProjectReadingPanel({ type }: { type: ReadingType }) {
  const state = useSyncExternalStore(subscribeNoProject, getNoProjectState);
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
      addNoProjectPick(resource, type);
      return;
    }
    setIsSelecting(true);
    setTimeout(() => {
      addNoProjectPick(resource, type);
      setIsSelecting(false);
    }, INSTALL_DELAY_MS);
  };
  const picker = (
    <NoProjectResourcePicker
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
                  updateNoProjectState((current) => ({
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
        <NoProjectResourceContent resource={selected} />
      </div>
      {picker}
    </div>
  );
}

/** A panel's message with no project open, such as the model text's. */
function NoProjectMessage({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="tw:flex tw:h-full tw:items-center tw:justify-center tw:bg-background tw:p-6 tw:text-center tw:text-sm tw:text-muted-foreground"
    >
      {message}
    </div>
  );
}

/**
 * Column 1 with no project: nothing to read and nothing to pick, as PT-4326 scopes it. Changing a
 * model text is possible now (PT-4780), so the ticket notes this may offer a picker later.
 */
export function NoProjectModelTextPanel() {
  return <NoProjectMessage message={STRINGS.modelTextNoProject} />;
}

/** Column 2 with no project open; the title bar's project picker opens one. */
export function NoProjectEditorPanel() {
  return <NoProjectMessage message={STRINGS.editorNoProject} />;
}

/**
 * The left column's kind in each situation: the team layout's, the user's own, and the one the Team
 * layout dialog is editing. Kept for the session, so it stays when the strip switches.
 */
type LeftColumnChoice = {
  team: LeftColumnKind;
  personal: LeftColumnKind;
  draft?: LeftColumnKind;
};

const DEFAULT_LEFT_COLUMN_CHOICE: LeftColumnChoice = { team: 'model', personal: 'model' };
let leftColumnChoices: Readonly<Record<string, LeftColumnChoice>> = {};
const leftColumnListeners = new Set<() => void>();
const subscribeLeftColumn = (listener: () => void) => {
  leftColumnListeners.add(listener);
  return () => leftColumnListeners.delete(listener);
};
const getLeftColumnChoices = () => leftColumnChoices;

function updateLeftColumnChoice(
  situation: string,
  update: (choice: LeftColumnChoice) => LeftColumnChoice,
) {
  const choice = leftColumnChoices[situation] ?? DEFAULT_LEFT_COLUMN_CHOICE;
  leftColumnChoices = { ...leftColumnChoices, [situation]: update(choice) };
  leftColumnListeners.forEach((listener) => listener());
}

function useLeftColumnChoice(situation: string): LeftColumnChoice {
  return (
    useSyncExternalStore(subscribeLeftColumn, getLeftColumnChoices)[situation] ??
    DEFAULT_LEFT_COLUMN_CHOICE
  );
}

/** Whether the Team layout dialog changed the left column's kind, so the layout can be saved. */
export function useHasLeftColumnDraft(situation: string): boolean {
  const { team, draft } = useLeftColumnChoice(situation);
  return draft !== undefined && draft !== team;
}

/** Saving a team layout makes the dialog's kind the team's. */
export function commitLeftColumnDraft(situation: string) {
  updateLeftColumnChoice(situation, ({ team, draft, ...rest }) => ({
    ...rest,
    team: draft ?? team,
  }));
}

/**
 * The Team layout dialog's setting for the left column's kind, under its Base or Model text picker,
 * which picks the text itself. Each opening of the dialog starts from the team's kind.
 */
export function TeamLayoutLeftColumnSetting({ situation }: { situation: string }) {
  const { team, draft } = useLeftColumnChoice(situation);
  const id = useId();
  useEffect(() => {
    updateLeftColumnChoice(situation, (choice) => ({ ...choice, draft: undefined }));
  }, [situation]);
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <Label htmlFor={id} className="tw:text-sm tw:font-medium">
        {STRINGS.leftColumnShows}
      </Label>
      <span className="tw:text-xs tw:text-muted-foreground">
        {STRINGS.teamLayoutSetsLeftColumn}
      </span>
      <Select
        value={draft ?? team}
        onValueChange={(value) => {
          if (isLeftColumnKind(value))
            updateLeftColumnChoice(situation, (choice) => ({ ...choice, draft: value }));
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

/**
 * Column 1 with a project open: which kind of text it shows, then the text, with that kind's own
 * picker — the source text's (Source Language Tools) or the Base / model text's. A team layout sets
 * the kind as it sets the text, for everyone; without one, the user picks both for themselves. As
 * with the team's model text, a member does not override the team's kind.
 */
function LayoutLeftColumn({ situation }: { situation: string }) {
  const hasTeamLayout = useHasTeamLayout();
  const { team, personal } = useLeftColumnChoice(situation);
  const kind = hasTeamLayout ? team : personal;
  const sourceOptions = useSourceViewOptions();
  const referenceOptions = useMemo(
    () => ({ rowEnd: kind === 'source' ? undefined : <TextLabel kind={kind} /> }),
    [kind],
  );
  const kindLabel = LEFT_COLUMN_KINDS.find((each) => each.value === kind)?.label;
  return (
    <TooltipProvider>
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <div className="tw:flex tw:h-10 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-2">
          {hasTeamLayout ? (
            <span className="tw:truncate tw:text-xs tw:text-muted-foreground">
              {kindLabel} · {STRINGS.setByTeamLayout}
            </span>
          ) : (
            <>
              <CustomLayoutMark />
              <ToggleGroup
                type="single"
                size="sm"
                variant="outline"
                aria-label={STRINGS.leftColumnShows}
                value={kind}
                onValueChange={(value) => {
                  if (isLeftColumnKind(value))
                    updateLeftColumnChoice(situation, (choice) => ({ ...choice, personal: value }));
                }}
              >
                {LEFT_COLUMN_KINDS.map((each) => (
                  <ToggleGroupItem
                    key={each.value}
                    value={each.value}
                    className="tw:px-2 tw:text-xs tw:data-[state=on]:bg-primary/20"
                  >
                    {each.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </>
          )}
        </div>
        <div className="tw:min-h-0 tw:flex-1">
          <LayoutArrivalGate panel="modelText">
            {kind === 'source' ? (
              <ExegeticalSourceTextPanel options={sourceOptions} />
            ) : (
              <ModelTextPanelOptionsContext.Provider value={referenceOptions}>
                <ModelTextPanel />
              </ModelTextPanelOptionsContext.Provider>
            )}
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
 * The story's tabs in each situation. With no project open, only Bible texts and Commentaries can
 * be read, which leaves the Text Collection out of scope.
 */
export const STORY_TABS_BY_SITUATION: Readonly<Record<string, StoryTabs>> = {
  [WITH_TEAM_LAYOUT]: layoutStoryTabs(WITH_TEAM_LAYOUT),
  [CUSTOM_LAYOUT]: layoutStoryTabs(CUSTOM_LAYOUT),
  [NO_LAYOUT]: layoutStoryTabs(NO_LAYOUT),
  [FREE_RESOURCES_ONLY]: {
    usedWebViewTypes: [
      MODEL_TEXT_WEB_VIEW_TYPE,
      SCRIPTURE_EDITOR_WEBVIEW_TYPE,
      BIBLE_TEXTS_WEB_VIEW_TYPE,
      COMMENTARIES_WEB_VIEW_TYPE,
    ],
    contentByWebViewType: {
      [MODEL_TEXT_WEB_VIEW_TYPE]: <NoProjectModelTextPanel />,
      [SCRIPTURE_EDITOR_WEBVIEW_TYPE]: <NoProjectEditorPanel />,
      [BIBLE_TEXTS_WEB_VIEW_TYPE]: <NoProjectReadingPanel type="ScriptureResource" />,
      [COMMENTARIES_WEB_VIEW_TYPE]: <NoProjectReadingPanel type="CommentaryResource" />,
    },
  },
};

/**
 * The project the window opens on in each situation: HPB, whose team layout sets its texts; HNF, a
 * project the user administers that has no team layout and starts with no texts (as the Unified
 * designs' "Tour without team layout – admin"); or none.
 */
export const APP_PROPS_BY_SITUATION: Readonly<
  Record<string, Partial<ComponentProps<typeof CombinedDesignsApp>>>
> = {
  [WITH_TEAM_LAYOUT]: {},
  [CUSTOM_LAYOUT]: { initialProjectId: 'p-hnf', isInitialProjectUserPicked: true },
  [NO_LAYOUT]: { initialProjectId: 'p-hnf', isInitialProjectEmpty: true },
  [FREE_RESOURCES_ONLY]: { initialProjectId: '' },
};
