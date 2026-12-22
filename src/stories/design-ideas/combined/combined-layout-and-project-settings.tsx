/**
 * The Layout and project settings story's own pieces: the strip's choice of layout situation, the
 * left column whose kind of text (source, model or base) can be picked as well as the text, and the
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
  Spinner,
} from 'platform-bible-react';
import {
  ResourcePickerDialog,
  RESOURCE_PICKER_DIALOG_STRING_KEYS,
} from 'platform-bible-react/experimental';
import type { DblResourceData } from 'platform-bible-utils';
import { BookOpen, ChevronDown } from 'lucide-react';
import { type ComponentProps, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import { getLocalizedStrings } from '../../../../.storybook/localization.utils';
import { BASE_TEXTS } from './bets/exegetical-base-text.data';
import { LeftColumn } from './combined-left-column';
import { type DesignOption } from './combined-design-options';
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
};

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

/** A situation with a project open: Simple's layout tabs, the left column set up as in Texts. */
const layoutStoryTabs = (situation: string): StoryTabs => ({
  usedWebViewTypes: LAYOUT_WEB_VIEW_TYPES,
  contentByWebViewType: {
    [MODEL_TEXT_WEB_VIEW_TYPE]: <LeftColumn scope={situation} />,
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
      [MODEL_TEXT_WEB_VIEW_TYPE]: <LeftColumn scope={FREE_RESOURCES_ONLY} />,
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
