/**
 * The Layout and resources story's own pieces: the strip's choice of layout situation, and the
 * reading panels for the situation with no project open, where only free resources can be picked by
 * an unregistered user.
 *
 * The no-project states follow PT-4326 ("Allow selecting free resources for columns 1 & 3 when no
 * project is open", paranext/paranext-core#2774): their copy is that branch's localized strings,
 * and their order is its `getResourcePanelReadiness` — registration required, then empty, then the
 * chosen text.
 */
import {
  Button,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from 'platform-bible-react';
import { BookOpen, BookOpenCheck, ChevronDown, CircleUserRound } from 'lucide-react';
import { type ComponentProps, type ReactNode, useState, useSyncExternalStore } from 'react';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import { BASE_TEXTS } from './bets/exegetical-base-text.data';
import { type DesignOption, setDesignOption, useDesignOption } from './combined-design-options';
import { FULL_CATALOG } from '../unified-items.data';
import type { CombinedDesignsApp, StoryTabs } from '../combined-designs.stories';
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
  freeEmpty: 'Choose a freely available text to read.',
  freePick: 'Choose a text…',
  bibleTextsPick: 'Pick Bible texts…',
  commentariesPick: 'Pick commentaries…',
  freeNotice:
    'You can use freely available texts without a project. Register with an organization to access more resources.',
  register: 'Register Paratext',
  registrationRequired: 'Register Paratext to browse freely available texts.',
  // The sketch's own.
  search: 'Search texts',
  noneFound: 'No texts found.',
  noFreeCommentaries: 'No freely available commentaries yet.',
  bibleTexts: 'Bible texts',
  commentaries: 'Commentaries',
};

export const WITH_TEAM_LAYOUT = 'teamLayout';
export const NO_LAYOUT = 'noLayout';
export const FREE_RESOURCES_ONLY = 'freeResources';

/** The layout situation the story shows. */
export const LAYOUT_SITUATION_OPTION: DesignOption = {
  id: 'layoutResources.situation',
  label: 'Layout',
  question:
    'What the user finds when they set up the window’s texts. With a team layout, the project’s administrator chose the texts and the user changes them within it (an administrator edits it from the project editor’s toolbar). Without one, the panels start empty and the user picks texts for themselves, or an administrator makes a team layout, which fills the empty panels and asks before replacing a text the user picked. With no project open there is no layout at all: only Bible texts and Commentaries can be read, from free resources unless the user is registered.',
  choices: [
    { value: WITH_TEAM_LAYOUT, label: 'With existing team layout' },
    { value: NO_LAYOUT, label: 'No existing layout' },
    { value: FREE_RESOURCES_ONLY, label: 'No layout, only free resources' },
  ],
  defaultValue: WITH_TEAM_LAYOUT,
};

const REGISTERED = 'registered';
const UNREGISTERED = 'unregistered';
const UNREGISTERED_OFFLINE = 'unregisteredOffline';

/** Demo only: the user's Paratext registration, which decides what the no-project panels offer. */
export const REGISTRATION_OPTION: DesignOption = {
  id: 'layoutResources.registration',
  label: 'Registration',
  question:
    'Demo only, for “No layout, only free resources”: a registered user picks from the whole catalogue; an unregistered user only from the freely licensed texts (the curated list holds WEB for now); an unregistered user who cannot reach the Digital Bible Library is asked to register instead of seeing an empty picker.',
  choices: [
    { value: REGISTERED, label: 'Registered' },
    { value: UNREGISTERED, label: 'Not registered' },
    { value: UNREGISTERED_OFFLINE, label: 'Not registered, library unreachable' },
  ],
  defaultValue: UNREGISTERED,
};

type ReadingKind = 'bible' | 'commentary';

type ReadingText = {
  id: string;
  shortName: string;
  fullName: string;
  kind: ReadingKind;
  /** On the curated list of freely licensed texts an unregistered user may read. */
  isFree?: boolean;
};

/** The curated free list: PT-4326's `FREE_RESOURCE_DBL_ENTRY_UIDS` holds WEB alone so far. */
const FREE_TEXT_SHORT_NAMES: readonly string[] = ['WEB'];

const CATALOG_TEXTS: readonly ReadingText[] = [
  ...BASE_TEXTS.map((text) => ({
    id: `base-${text.id}`,
    shortName: text.name,
    fullName: text.fullName,
    kind: 'bible' as const,
  })),
  ...FULL_CATALOG.filter(
    (item) =>
      (item.type === 'ScriptureResource' || item.type === 'CommentaryResource') &&
      !BASE_TEXTS.some((text) => text.name === item.shortName),
  ).map((item) => ({
    id: item.id,
    shortName: item.shortName,
    fullName: item.fullName,
    kind: item.type === 'CommentaryResource' ? ('commentary' as const) : ('bible' as const),
  })),
].map((text) => ({ ...text, isFree: FREE_TEXT_SHORT_NAMES.includes(text.shortName) }));

/**
 * The texts picked with no project open, one per panel. They belong to the app, not to a project,
 * so they stay across stories and situations the way app settings stay across restarts.
 */
let picks: Partial<Record<ReadingKind, string>> = {};
const pickListeners = new Set<() => void>();
const subscribePicks = (listener: () => void) => {
  pickListeners.add(listener);
  return () => pickListeners.delete(listener);
};
const getPicks = () => picks;
function setPick(kind: ReadingKind, id: string) {
  picks = { ...picks, [kind]: id };
  pickListeners.forEach((listener) => listener());
}

/** The texts the user may pick: all of them when registered, else only the free ones. */
function useOfferedTexts(kind: ReadingKind) {
  const registration = useDesignOption(REGISTRATION_OPTION);
  const isFreeOnly = registration !== REGISTERED;
  const texts = CATALOG_TEXTS.filter((text) => text.kind === kind && (!isFreeOnly || text.isFree));
  return { registration, isFreeOnly, texts };
}

/** Stands in for registering: the registration dialog is out of scope, so it just succeeds. */
const register = () => setDesignOption(REGISTRATION_OPTION.id, REGISTERED);

function TextPicker({
  kind,
  trigger,
  onPicked,
}: {
  kind: ReadingKind;
  trigger: ReactNode;
  onPicked?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { isFreeOnly, texts } = useOfferedTexts(kind);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="start" className="tw:w-80 tw:p-0">
        {isFreeOnly && (
          <div className="tw:flex tw:flex-col tw:items-start tw:gap-2 tw:border-b tw:p-3">
            <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.freeNotice}</p>
            <Button size="sm" variant="outline" onClick={register}>
              {STRINGS.register}
            </Button>
          </div>
        )}
        <Command>
          <CommandInput placeholder={STRINGS.search} />
          <CommandList>
            <CommandEmpty>
              {isFreeOnly && kind === 'commentary' ? STRINGS.noFreeCommentaries : STRINGS.noneFound}
            </CommandEmpty>
            <CommandGroup>
              {texts.map((text) => (
                <CommandItem
                  key={text.id}
                  value={`${text.shortName} ${text.fullName}`}
                  onSelect={() => {
                    setPick(kind, text.id);
                    setIsOpen(false);
                    onPicked?.();
                  }}
                >
                  <span className="tw:font-medium">{text.shortName}</span>
                  <span className="tw:truncate tw:text-muted-foreground">{text.fullName}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** A text's verses in the title bar's chapter: Genesis 1 from the Base texts' samples. */
function ReadingVerses({ text }: { text: ReadingText }) {
  const where = useSampleChapter();
  const verses = isGenesis1(where)
    ? BASE_TEXTS.find((base) => base.name === text.shortName)?.verses
    : sampleChapterVerses(text.shortName, where);
  if (!verses)
    return (
      <p className="tw:px-6 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">
        {noSampleText(where)}
      </p>
    );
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

/** Commentaries have no sample text, so a picked one says so for the title bar's chapter. */
function NoSampleCommentary() {
  const where = useSampleChapter();
  return (
    <p className="tw:px-6 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">
      {noSampleText(where)}
    </p>
  );
}

/**
 * Bible texts or Commentaries with no project open. Free-only, a text picked while registered is no
 * longer offered, so the panel is empty again, as the branch filters the kept picks.
 */
export function NoProjectReadingPanel({ kind }: { kind: ReadingKind }) {
  const { registration, isFreeOnly, texts } = useOfferedTexts(kind);
  const pickedId = useSyncExternalStore(subscribePicks, getPicks)[kind];
  const picked = texts.find((text) => text.id === pickedId);
  const Icon = kind === 'bible' ? BookOpen : BookOpenCheck;

  if (registration === UNREGISTERED_OFFLINE)
    return (
      <div className="tw:flex tw:h-full tw:items-center tw:justify-center tw:bg-background">
        <Empty role="alert" className="tw:border-0">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CircleUserRound />
            </EmptyMedia>
            <EmptyDescription>{STRINGS.registrationRequired}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={register}>{STRINGS.register}</Button>
          </EmptyContent>
        </Empty>
      </div>
    );

  if (!picked) {
    let prompt = kind === 'bible' ? STRINGS.bibleTextsEmpty : STRINGS.commentariesEmpty;
    if (isFreeOnly) prompt = STRINGS.freeEmpty;
    let pickLabel = kind === 'bible' ? STRINGS.bibleTextsPick : STRINGS.commentariesPick;
    if (isFreeOnly) pickLabel = STRINGS.freePick;
    return (
      <div className="tw:flex tw:h-full tw:items-center tw:justify-center tw:bg-background">
        <Empty className="tw:border-0">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon />
            </EmptyMedia>
            <EmptyDescription>{prompt}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <TextPicker kind={kind} trigger={<Button>{pickLabel}</Button>} />
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:bg-background">
      <div className="tw:flex tw:h-[42px] tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-2">
        <TextPicker
          kind={kind}
          trigger={
            <Button
              variant="ghost"
              size="sm"
              aria-label={kind === 'bible' ? STRINGS.bibleTexts : STRINGS.commentaries}
            >
              <Icon aria-hidden />
              <span className="tw:font-medium">{picked.shortName}</span>
              <span className="tw:truncate tw:text-muted-foreground">{picked.fullName}</span>
              <ChevronDown aria-hidden />
            </Button>
          }
        />
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
        {kind === 'bible' ? <ReadingVerses text={picked} /> : <NoSampleCommentary />}
      </div>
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

const LAYOUT_STORY_TABS: StoryTabs = { usedWebViewTypes: LAYOUT_WEB_VIEW_TYPES };

/**
 * The story's tabs in each situation. With no project open, only Bible texts and Commentaries can
 * be read, which leaves the Text Collection out of scope.
 */
export const STORY_TABS_BY_SITUATION: Readonly<Record<string, StoryTabs>> = {
  [WITH_TEAM_LAYOUT]: LAYOUT_STORY_TABS,
  [NO_LAYOUT]: LAYOUT_STORY_TABS,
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
      [BIBLE_TEXTS_WEB_VIEW_TYPE]: <NoProjectReadingPanel kind="bible" />,
      [COMMENTARIES_WEB_VIEW_TYPE]: <NoProjectReadingPanel kind="commentary" />,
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
  [NO_LAYOUT]: { initialProjectId: 'p-hnf', isInitialProjectEmpty: true },
  [FREE_RESOURCES_ONLY]: { initialProjectId: '' },
};
