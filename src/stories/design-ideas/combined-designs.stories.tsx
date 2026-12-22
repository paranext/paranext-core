/*
 * Design-ideas story: the Unified designs window (`unified-designs.stories.tsx`) with the current
 * bets built into it. Default has every bet; each bet also has a story of its own, and "First use"
 * runs the first-use wizard into the combined window.
 *
 * The bets share one mechanism (`combined/combined-editor.context.tsx`): clicking a card in a bet's
 * tab either dims the project text around the card's verses or shows the bet's content in the
 * project editor's place, and once the project text is back the card keeps a muted background as
 * the last one selected.
 */
import type { Meta, StoryObj } from '@storybook/react-webpack5';
import {
  SIMPLE_PANEL_ID_MODEL_TEXT,
  SIMPLE_PANEL_ID_PROJECT,
  SIMPLE_PANEL_ID_RESOURCES,
} from '@renderer/components/docking/simple-layout.data';
import { TooltipProvider } from 'platform-bible-react';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import {
  getReferenceHistorySync,
  navigateReferenceHistorySync,
  setScrRefSync,
} from '@renderer/services/scroll-group.service';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import {
  type ComponentProps,
  Fragment,
  isValidElement,
  type ReactElement,
  useCallback,
  useMemo,
  useState,
} from 'react';
import type {
  CurrentAppShellBox,
  CurrentAppShellPanel,
  CurrentAppShellTab,
} from '../platform/current-app-shell';
import {
  type ProjectEditorMenu,
  type RenamedItems,
  TextCollectionOptionsContext,
  UnifiedDesignsApp,
} from './unified-designs.stories';
import { StructureLockProvider } from './simple-editor-toolbar.component';
import {
  FIRST_USE_DECORATORS,
  FirstUseExperience,
  firstUseBeforeEach,
  type StoryUser,
} from './first-use-experience.stories';
import type { BetTab, CombinedBet, SimpleColumn } from './combined/combined-bet.model';
import {
  CombinedEditorProvider,
  type EditorAction,
  type EditorActionTarget,
  type EditorLocation,
  useCombinedEditor,
  useCombinedEditorConnections,
} from './combined/combined-editor.context';
import { CombinedProjectText } from './combined/combined-project-text.component';
import { CombinedRealEditor } from './combined/combined-real-editor.component';
import { WithCombinedDesignStrip } from './combined/combined-design-strip.component';
import { NotInStoryPlaceholder } from './combined/combined-not-in-story.component';
import { ProjectScopedEditorBody, ProjectScopedToolTab } from './combined/combined-project-scope';
import {
  BIBLE_TEXTS_WEB_VIEW_TYPE,
  TEXT_COLLECTION_WEB_VIEW_TYPE,
} from '../platform/current-app-mock-panels';
import {
  APP_PROPS_BY_SITUATION,
  arrivingTeamLayoutFor,
  LAYOUT_SITUATION_OPTION,
  STORY_TABS_BY_SITUATION,
  WITH_TEAM_LAYOUT,
} from './combined/combined-layout-and-project-settings';
import { projectSettingsBet } from './combined/combined-project-settings';
import {
  commitCombinedLeftColumnDraft,
  commitLeftColumnDraft,
  LEFT_COLUMN_SETUP_OPTION,
  renderCombinedLeftColumnSetting,
  TeamLayoutLeftColumnSetting,
  useHasLeftColumnDraft,
} from './combined/combined-left-column';
import {
  type DesignOption,
  useDesignOption,
  useRole,
  useWindowOs,
} from './combined/combined-design-options';
import { findBet } from './combined/bets/find.bet';
import { checkingAssistantBet } from './combined/bets/checking-assistant.bet';
import { exegeticalBet } from './combined/bets/exegetical.bet';
import { biblicalTermsBet } from './combined/bets/biblical-terms.bet';
import { OCCURRENCES_PLACE_OPTION } from './combined/combined-occurrences-place.option';
import { LIST_SCOPE_OPTION } from './combined/combined-list-scope.option';
import { versionHistoryBet } from './combined/bets/version-history.bet';
import { commentsBet } from './combined/bets/comments.bet';
import { CONFLICT_CASE_OPTION, CONFLICT_READER_OPTION } from './combined/bets/comments-data';
import { printExportBet } from './combined/bets/print-export.bet';
import { autoUpdateBet } from './combined/bets/auto-update.bet';
import { syncBet } from './combined/bets/sync.bet';
import { AutoUpdateOverlay, ClosedDesktop } from './combined/bets/auto-update-overlay';
import { closeApp, useAutoUpdateState } from './combined/bets/auto-update-store';
import { getItemBookIds } from './combined/combined-project-books';
import {
  bookInfo,
  COMBINED_BOOK,
  COMBINED_PROJECT_SHORT_NAME,
  SCRIPTURE_BOUNDS,
} from './combined/combined-text.data';
import { canEditChapter } from './combined/combined-chapter-editing';
import {
  INSERT_COMMENT_COMMAND,
  INSERT_FOOTNOTE_COMMAND,
  useCanInsertFootnote,
} from './combined/combined-footnotes';
import { useInterfaceMode } from './combined/combined-interface-mode';
import {
  seedHistoryFavorites,
  setHistoryFavorites,
  useHistoryFavorites,
} from './combined/combined-history-favorites.store';
import { HISTORY_MENU_OPTION, useHistoryMenuLayout } from './combined/combined-history-menu.option';
import { BookChapterControl as BookChapterControlFork } from './book-chapter-control-fork/book-chapter-control.component';
import { BookReadOnlyContext } from './book-chapter-control-fork/book-read-only.context';
import { newProjectBet } from './combined/bets/new-project.bet';
import { verseOverviewBet } from './combined/bets/verse-overview.bet';
import { ProjectPlanBadge } from './combined/bets/verse-overview-plan-dialog';

/** The Text collection's View Options button is a ⋮, as the story's other view options menus are. */
const TEXT_COLLECTION_OPTIONS = { isViewOptionsEllipsis: true };

/**
 * The sample project's text is in Hawaiʻi Pidgin (see `combined-text.data.ts`), so the project and
 * its back translation are named for it; the shared sample's catalog ids stay as they are.
 */
const COMBINED_PROJECT_NAMES: RenamedItems = {
  'p-nnb': {
    shortName: COMBINED_PROJECT_SHORT_NAME,
    fullName: 'Hawaiʻi Pidgin Bible — Working Draft',
    language: 'Hawaiʻi Pidgin',
  },
  'p-nnb-bt': { shortName: 'HPB-BT', fullName: 'Hawaiʻi Pidgin Bible — Back Translation' },
};

const ALL_BETS: readonly CombinedBet[] = [
  findBet,
  exegeticalBet,
  biblicalTermsBet,
  checkingAssistantBet,
  versionHistoryBet,
  commentsBet,
  printExportBet,
  newProjectBet,
  verseOverviewBet,
  syncBet,
];

/**
 * Default's bets: every bet, with automatic updates that start off (turning them on in Help starts
 * the check and the download; the Automatic updates story has the whole flow from the start), the
 * Sync button without the Sync story's strip options, and Project settings.
 */
const DEFAULT_BETS: readonly CombinedBet[] = [
  ...ALL_BETS.slice(0, ALL_BETS.indexOf(printExportBet) + 1),
  { ...autoUpdateBet, overlay: <AutoUpdateOverlay isInitiallyOn={false} /> },
  ...ALL_BETS.slice(ALL_BETS.indexOf(printExportBet) + 1).map((bet) =>
    bet === syncBet ? { ...syncBet, designOptions: [] } : bet,
  ),
  projectSettingsBet,
];

const PANEL_ID_BY_COLUMN: Record<SimpleColumn, string> = {
  modelText: SIMPLE_PANEL_ID_MODEL_TEXT,
  project: SIMPLE_PANEL_ID_PROJECT,
  resources: SIMPLE_PANEL_ID_RESOURCES,
};

const SIMPLE_COLUMNS: readonly SimpleColumn[] = ['modelText', 'project', 'resources'];

const isPanel = (node: CurrentAppShellBox | CurrentAppShellPanel): node is CurrentAppShellPanel =>
  'tabs' in node;

const webViewTypeOf = (tab: CurrentAppShellPanel['tabs'][number]) =>
  'webViewType' in tab ? tab.webViewType : undefined;

function withBetTabs(
  panel: CurrentAppShellPanel,
  betTabs: readonly BetTab[],
): CurrentAppShellPanel {
  let tabs = [...panel.tabs];
  const lastTabs: CurrentAppShellTab[] = [];
  const tabsAfter: { tab: CurrentAppShellTab; webViewType: string }[] = [];
  betTabs.forEach(
    ({ tab, replacesWebViewType, replacesContentOnly, isLast, insertsAfterWebViewType }) => {
      // Dock tabs have no tooltip provider of their own, and bets' tabs use tooltips.
      const shellTab: CurrentAppShellTab = {
        isClosable: false,
        ...tab,
        content: <TooltipProvider>{tab.content}</TooltipProvider>,
      };
      const replaced = replacesWebViewType
        ? tabs.findIndex((existing) => webViewTypeOf(existing) === replacesWebViewType)
        : -1;
      if (replaced >= 0) {
        const existing = tabs[replaced];
        tabs[replaced] =
          replacesContentOnly && 'webViewType' in existing
            ? { ...existing, content: shellTab.content }
            : shellTab;
      } else if (insertsAfterWebViewType)
        tabsAfter.push({ tab: shellTab, webViewType: insertsAfterWebViewType });
      else if (isLast) lastTabs.push(shellTab);
      else tabs = [...tabs, shellTab];
    },
  );
  tabsAfter.forEach(({ tab, webViewType }) => {
    const at = tabs.findIndex((existing) => webViewTypeOf(existing) === webViewType);
    if (at >= 0) tabs.splice(at + 1, 0, tab);
    else tabs.push(tab);
  });
  const placed = [...tabs, ...lastTabs];
  betTabs.forEach(({ tab, movesAfterTabId }) => {
    if (!movesAfterTabId) return;
    const from = placed.findIndex((existing) => existing.id === tab.id);
    if (from < 0) return;
    const [moved] = placed.splice(from, 1);
    const at = placed.findIndex((existing) => existing.id === movesAfterTabId);
    placed.splice(at >= 0 ? at + 1 : from, 0, moved);
  });
  return { ...panel, tabs: placed };
}

function withActiveTab(
  panel: CurrentAppShellPanel,
  activeTabIds: readonly string[],
): CurrentAppShellPanel {
  const activeId = panel.tabs.find((tab) => tab.id && activeTabIds.includes(tab.id))?.id;
  return activeId ? { ...panel, activeId } : panel;
}

/**
 * Existing tabs, by web view type, that each bet works with besides its own tabs: the project
 * editor for every bet that works on the text. A bet missing here uses none.
 */
const TABS_USED_BY_BET: Partial<Record<CombinedBet['id'], readonly string[]>> = {
  find: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
  checkingAssistant: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
  exegetical: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
  biblicalTerms: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
  versionHistory: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
  comments: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
  // The PDF dialog opens from the project editor's ☰ menu and prints its text.
  printExport: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
  verseOverview: [SCRIPTURE_EDITOR_WEBVIEW_TYPE],
};

/** Whether a bet's own story shows the tab: one of the bet's tabs, or one the bet works with. */
function isTabUsedByBet(bet: CombinedBet, tab: CurrentAppShellPanel['tabs'][number]) {
  const webViewType = webViewTypeOf(tab);
  return (
    bet.tabs.some(
      (betTab) =>
        betTab.tab.id === tab.id || (!!webViewType && betTab.replacesWebViewType === webViewType),
    ) ||
    (!!webViewType && !!TABS_USED_BY_BET[bet.id]?.includes(webViewType))
  );
}

/** The tabs that show read-only text, which stay outside the sample project's tool scoping. */
const READ_ONLY_WEB_VIEW_TYPES: readonly string[] = [
  'platformScriptureEditor.modelText',
  BIBLE_TEXTS_WEB_VIEW_TYPE,
  TEXT_COLLECTION_WEB_VIEW_TYPE,
  'platformScriptureEditor.commentaries',
];

/**
 * Scopes the panel's tool tabs to the sample project, leaving its read-only text tabs, the editor
 * and placeholder tabs as they are.
 */
function withProjectScopedToolTabs(panel: CurrentAppShellPanel): CurrentAppShellPanel {
  return {
    ...panel,
    tabs: panel.tabs.map((tab) => {
      const webViewType = webViewTypeOf(tab);
      const { content } = tab;
      if (!isValidElement(content) || content.type === NotInStoryPlaceholder) return tab;
      if (webViewType && READ_ONLY_WEB_VIEW_TYPES.includes(webViewType)) return tab;
      if (webViewType === SCRIPTURE_EDITOR_WEBVIEW_TYPE) return tab;
      return { ...tab, content: <ProjectScopedToolTab>{content}</ProjectScopedToolTab> };
    }),
  };
}

/** The reading tabs a focused story's right-hand column keeps, showing the placeholder. */
const READING_WEB_VIEW_TYPES: readonly string[] = [
  BIBLE_TEXTS_WEB_VIEW_TYPE,
  TEXT_COLLECTION_WEB_VIEW_TYPE,
  'platformScriptureEditor.commentaries',
];

/**
 * A column of a story focused on one design. A tab the story uses keeps its content; any other
 * shows {@link NotInStoryPlaceholder} with its title and icon. In the right-hand column, the only
 * other tabs kept are Bible texts, Text Collection and Commentaries; the rest are left out, and the
 * column opens on its first tab when the tab it would open on is gone.
 */
function focusOnStory(
  panel: CurrentAppShellPanel,
  column: SimpleColumn,
  isUsed: (tab: CurrentAppShellPanel['tabs'][number]) => boolean,
): CurrentAppShellPanel {
  const withPlaceholder = (tab: CurrentAppShellPanel['tabs'][number]) => ({
    ...tab,
    content: <NotInStoryPlaceholder />,
  });
  if (column !== 'resources')
    return { ...panel, tabs: panel.tabs.map((tab) => (isUsed(tab) ? tab : withPlaceholder(tab))) };
  const tabs = panel.tabs.flatMap((tab) => {
    if (isUsed(tab)) return [tab];
    const webViewType = webViewTypeOf(tab);
    return webViewType && READING_WEB_VIEW_TYPES.includes(webViewType)
      ? [withPlaceholder(tab)]
      : [];
  });
  const activeId = tabs.some((tab) => tab.id === panel.activeId) ? panel.activeId : tabs[0]?.id;
  return { ...panel, tabs, activeId };
}

/**
 * Puts the bets' tabs in Simple's columns. A single bet's own story, and the `isRealEditor` story,
 * are focused (see {@link focusOnStory}): the bet uses its own tabs and the tabs it depends on, and
 * the real editor story uses only the middle column, where the real editor is. With `storyTabs`,
 * the tabs it lists keep their content or take the content it gives, and every other tab shows the
 * placeholder.
 */
function buildLayoutTransform(
  bets: readonly CombinedBet[],
  activeTabIds: readonly string[],
  isRealEditor = false,
  storyTabs: StoryTabs | undefined = undefined,
) {
  const ownStoryBet = bets.length === 1 ? bets[0] : undefined;
  const transformPanel = (child: CurrentAppShellPanel): CurrentAppShellPanel => {
    const column = SIMPLE_COLUMNS.find((key) => PANEL_ID_BY_COLUMN[key] === child.id);
    if (!column) return child;
    const columnTabs = bets.flatMap((bet) => bet.tabs.filter((betTab) => betTab.column === column));
    const panel = withActiveTab(withBetTabs(child, columnTabs), activeTabIds);
    if (isRealEditor) return focusOnStory(panel, column, () => column === 'project');
    if (storyTabs) {
      return {
        ...panel,
        tabs: panel.tabs.map((tab) => {
          const webViewType = webViewTypeOf(tab);
          if (!webViewType || !storyTabs.usedWebViewTypes.includes(webViewType))
            return { ...tab, content: <NotInStoryPlaceholder /> };
          const content = storyTabs.contentByWebViewType?.[webViewType];
          return content ? { ...tab, content } : tab;
        }),
      };
    }
    if (!ownStoryBet) return panel;
    return focusOnStory(panel, column, (tab) => isTabUsedByBet(ownStoryBet, tab));
  };
  const transform = (box: CurrentAppShellBox): CurrentAppShellBox => ({
    ...box,
    children: box.children.map((child) =>
      isPanel(child) ? withProjectScopedToolTabs(transformPanel(child)) : transform(child),
    ),
  });
  return transform;
}

/** The tabs of a story that is about Simple's own tabs rather than a bet's. */
export type StoryTabs = {
  /** Web view types of the tabs the story uses; the others show {@link NotInStoryPlaceholder}. */
  usedWebViewTypes: readonly string[];
  /** Content in place of a used tab's own, by web view type. */
  contentByWebViewType?: Readonly<Record<string, ReactElement>>;
};

type CombinedDesignsAppProps = ComponentProps<typeof UnifiedDesignsApp> & {
  /** The bets in the window. Defaults to all of them. */
  bets?: readonly CombinedBet[];
  /** Tabs to open on, by id. Defaults to the first bet's own. */
  activeTabIds?: readonly string[];
  /**
   * The project editor is the real Scripture editor under its own toolbar, instead of the sketch's
   * project text. The bets' tabs then show {@link NotInStoryPlaceholder}.
   */
  isRealEditor?: boolean;
  /**
   * For a story about Simple's own tabs: which of them it uses, and what some of them show. Pass a
   * constant: the layout is rebuilt whenever it changes.
   */
  storyTabs?: StoryTabs;
  /**
   * How the title bar's history dropdown lays out the history. The columns when unset; only the
   * Navigation story offers the other.
   */
  historyMenuLayout?: HistoryMenuLayout;
};

type HistoryMenuLayout = 'columns' | 'singleColumn';

/** The Unified designs window with the given bets built in. */
/**
 * Simple's icon tabs in column 3 share the bar's width: each tab's padding grows or shrinks with
 * the space left, and tabs only go into the overflow menu once that padding is gone.
 */
const TABS_SHARE_SPACE_CSS = `
body[data-interface-mode='simple'] .dock-panel.dock-style-resources .dock-bar .dock-nav,
body[data-interface-mode='simple'] .dock-panel.dock-style-resources .dock-bar .dock-nav-wrap,
body[data-interface-mode='simple'] .dock-panel.dock-style-resources .dock-bar .dock-nav-list {
  flex: 1 1 auto;
  min-width: 0;
}
body[data-interface-mode='simple'] .dock-panel.dock-style-resources .dock-bar .dock-nav-list .dock-tab {
  flex: 1 1 0;
  min-width: 16px;
  max-width: none;
}
body[data-interface-mode='simple'] .dock-panel.dock-style-resources .dock-bar .dock-tab .dock-tab-btn {
  flex: 1 1 auto;
}
body[data-interface-mode='simple'] .dock-panel.dock-style-resources .dock-bar .dock-tab .drag-initiator {
  padding-inline: 0;
  justify-content: center;
}
`;

export function CombinedDesignsApp({
  bets = ALL_BETS,
  activeTabIds,
  isRealEditor = false,
  storyTabs,
  ...unifiedProps
}: CombinedDesignsAppProps) {
  const opened = activeTabIds ?? bets[0]?.initialActiveTabIds ?? [];
  const openedKey = opened.join('|');
  const betKey = bets.map((bet) => bet.id).join('|');
  const simpleLayoutTransform = useMemo(
    () => buildLayoutTransform(bets, opened, isRealEditor, storyTabs),
    // The keys stand for the arrays, which stories pass as new literals on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [betKey, openedKey, isRealEditor, storyTabs],
  );
  const hasLeftColumnDraft = useHasLeftColumnDraft();
  return (
    <CombinedEditorProvider>
      {/* One structure lock for the project editor's toolbar and the project text. */}
      <StructureLockProvider>
        <style>{TABS_SHARE_SPACE_CSS}</style>
        <ConnectedUnifiedDesignsApp
          // The Team layout dialog sets up the left column too; a story may set up its own.
          renderTeamLayoutDialogSettings={renderCombinedLeftColumnSetting}
          hasTeamLayoutDialogSettingsChanges={hasLeftColumnDraft}
          onTeamLayoutSaved={commitCombinedLeftColumnDraft}
          {...unifiedProps}
          bets={bets}
          isRealEditor={isRealEditor}
          simpleLayoutTransform={simpleLayoutTransform}
        />
      </StructureLockProvider>
    </CombinedEditorProvider>
  );
}

/** The ☰ menu's Insert section, where the bets' editor actions go. */
const EDITOR_ACTIONS_MENU_GROUP = 'platformScriptureEditor.insertTextualNotes';
const EDITOR_ACTION_COMMAND_PREFIX = 'combinedDesigns.editorAction.';

/**
 * Where a ☰ menu action applies: the verse holding the text selection when it is in the project
 * text, otherwise the current verse.
 */
function selectionTarget(location: EditorLocation): EditorActionTarget {
  const selection = window.getSelection();
  const anchor = selection?.anchorNode;
  const element = anchor instanceof Element ? anchor : anchor?.parentElement;
  const verseAttribute = element?.closest('[data-verse]')?.getAttribute('data-verse');
  if (!verseAttribute) return { chapter: location.chapter, verse: location.verse };
  const selectedText = selection?.toString().trim() || undefined;
  return { chapter: location.chapter, verse: Number(verseAttribute), selectedText };
}

const toLocation = (scrRef: SerializedVerseRef): EditorLocation => ({
  book: scrRef.book,
  chapter: scrRef.chapterNum,
  verse: scrRef.verseNum,
});

/** The window, connected to the bets' shared editor state: title bar, dock and main menu. */
function ConnectedUnifiedDesignsApp({
  bets,
  isRealEditor,
  historyMenuLayout,
  ...unifiedProps
}: ComponentProps<typeof UnifiedDesignsApp> & {
  bets: readonly CombinedBet[];
  isRealEditor: boolean;
  historyMenuLayout?: HistoryMenuLayout;
}) {
  const {
    titleBarRequest,
    setLocationFromTitleBar,
    setDock,
    dispatchMainMenuCommand,
    isNavigationLocked,
    navigationLockReason,
  } = useCombinedEditorConnections();
  const windowOs = useWindowOs();
  const role = useRole();
  // A book is read-only in the reference control when the role may edit none of its chapters.
  const isBookReadOnly = useCallback(
    (book: string) => {
      const chapterCount = bookInfo(book)?.verseCounts.length ?? 0;
      return !Array.from({ length: chapterCount }, (_, index) => index + 1).some((chapter) =>
        canEditChapter(role, book, chapter),
      );
    },
    [role],
  );
  const historyFavorites = useHistoryFavorites();
  const historySplitButton = useMemo(
    () => ({
      favorites: historyFavorites,
      onFavoritesChange: setHistoryFavorites,
      menuLayout: historyMenuLayout,
    }),
    [historyFavorites, historyMenuLayout],
  );
  // The window's close button closes Paratext. With the Automatic updates bet in the story, its
  // store closes and starts Paratext, so an update waiting is offered at the next start; otherwise
  // the story closes it itself. Closed, the window is gone: starting again opens it afresh.
  const hasAutoUpdate = bets.some((bet) => bet.id === autoUpdateBet.id);
  const autoUpdateApp = useAutoUpdateState().app;
  const [isClosedHere, setIsClosedHere] = useState(false);
  const isClosed = hasAutoUpdate ? autoUpdateApp === 'closed' : isClosedHere;
  const handleWindowClose = useCallback(() => {
    if (hasAutoUpdate) closeApp();
    else setIsClosedHere(true);
  }, [hasAutoUpdate]);
  const scrRefRequest = useMemo<SerializedVerseRef | undefined>(
    () =>
      titleBarRequest && {
        book: titleBarRequest.book,
        chapterNum: titleBarRequest.chapter,
        verseNum: titleBarRequest.verse,
      },
    [titleBarRequest],
  );
  const handleScrRefChange = useCallback(
    (scrRef: SerializedVerseRef) => setLocationFromTitleBar(toLocation(scrRef)),
    [setLocationFromTitleBar],
  );
  const { mainMenuItemsByBet, editorActions, location, takeover, highlight, focus } =
    useCombinedEditor();
  // In Simple, a chapter the role cannot edit has no undo / redo or structure lock in the toolbar.
  const isSimple = useInterfaceMode() === 'simple';
  const isProjectEditorReadOnly =
    isSimple && !canEditChapter(role, location.book, location.chapter);
  const betKey = bets.map((bet) => bet.id).join('|');
  const canInsertFootnote = useCanInsertFootnote();
  const projectEditorMenu = useMemo<ProjectEditorMenu>(() => {
    const actions = Object.values(editorActions).flat();
    const commandOf = (action: EditorAction) =>
      action.menuCommand ?? `${EDITOR_ACTION_COMMAND_PREFIX}${action.id}`;
    // Insert footnote needs the caret in a chapter the user may edit. Insert comment comments on
    // the caret's verse, or the current verse, in the books the comments cover; an observer cannot
    // comment, and without the Comments bet nothing takes it.
    const canInsertComment =
      role !== 'observer' &&
      location.book === COMBINED_BOOK &&
      actions.some((action) => action.menuCommand === INSERT_COMMENT_COMMAND);
    const disabledCommands = [
      ...(canInsertFootnote ? [] : [INSERT_FOOTNOTE_COMMAND]),
      ...(canInsertComment ? [] : [INSERT_COMMENT_COMMAND]),
    ];
    return {
      disabledCommands,
      items: [
        ...bets.flatMap((bet) => bet.projectMenuItems ?? []),
        ...actions
          .filter((action) => !action.menuCommand)
          .map((action, index) => ({
            label: action.label,
            localizeNotes: 'Project editor ☰ menu > Insert: an action a design bet adds',
            group: EDITOR_ACTIONS_MENU_GROUP,
            order: 100 + index,
            command: commandOf(action),
          })),
      ],
      groups: Object.assign({}, ...bets.map((bet) => bet.projectMenuGroups ?? {})),
      // The bets' own tabs are reached from column 3, so the menu leaves out Tools and resources.
      hiddenColumns: ['platformScriptureEditor.simpleTools', 'platformScriptureEditor.edit'],
      onSelect: (command) => {
        const action = actions.find((candidate) => commandOf(candidate) === command);
        if (action) action.onSelect(selectionTarget(location));
        else dispatchMainMenuCommand(command);
      },
    };
    // The key stands for the bets, which stories pass as a new array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorActions, location, betKey, dispatchMainMenuCommand, canInsertFootnote, role]);
  const mainMenuItems = useMemo(
    () => bets.flatMap((bet) => mainMenuItemsByBet[bet.id] ?? bet.mainMenuItems ?? []),
    // The key stands for the array, which stories pass as a new literal on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [betKey, mainMenuItemsByBet],
  );
  return (
    // Tells the forked reference control which books the role may edit no chapter of.
    <BookReadOnlyContext.Provider value={isBookReadOnly}>
      <TextCollectionOptionsContext.Provider value={TEXT_COLLECTION_OPTIONS}>
        {!isClosed && (
          <UnifiedDesignsApp
            {...unifiedProps}
            renamedItems={COMBINED_PROJECT_NAMES}
            isTitleBarProjectNameShrinking
            projectEditorBody={
              <ProjectScopedEditorBody>
                {isRealEditor ? <CombinedRealEditor /> : <CombinedProjectText />}
              </ProjectScopedEditorBody>
            }
            // Each project in the title bar's picker shows its stored layout: team, custom or none.
            isCustomLayoutMarked
            extraMainMenuItems={mainMenuItems}
            onMainMenuCommand={dispatchMainMenuCommand}
            scrRefRequest={scrRefRequest}
            onScrRefChange={handleScrRefChange}
            onDockReady={setDock}
            isScrRefDisabled={isNavigationLocked}
            scrRefDisabledReason={navigationLockReason}
            // The history is a dropdown joined to the reference control as one split button, with
            // the favorites; the control is the fork with "read-only" badges and collapsible sections.
            historySplitButton={historySplitButton}
            bookChapterControlComponent={BookChapterControlFork}
            // The strip's OS choice frames the title bar with that system's window buttons.
            windowControlsOs={windowOs}
            onWindowClose={handleWindowClose}
            // The reference control lists the project's books: HPB has only Genesis, Exodus and John.
            getItemBookIds={getItemBookIds}
            // Only an administrator may edit the team layout.
            isTeamLayoutEditable={role === 'administrator'}
            scriptureBounds={SCRIPTURE_BOUNDS}
            projectEditorMenu={projectEditorMenu}
            hasProjectEditorParagraphStyle={false}
            isProjectEditorReadOnly={isProjectEditorReadOnly}
            // A bar over the project text (a takeover's, a highlight's or a focus's) takes the toolbar's
            // place at the top of the editor.
            // The real editor draws its own toolbar.
            isProjectEditorToolbarHidden={
              isRealEditor || !!takeover || !!highlight || !!focus?.toolbar
            }
            // The project plan belongs to the This verse bet: its stage filter follows the plan.
            // The Sync bet draws the title bar's Sync button.
            titleBarSyncSlot={bets.find((bet) => bet.titleBarSync)?.titleBarSync}
            titleBarAfterMenusSlot={
              bets.some((bet) => bet.id === verseOverviewBet.id) ? <ProjectPlanBadge /> : undefined
            }
          />
        )}
      </TextCollectionOptionsContext.Provider>
      {isClosed && !hasAutoUpdate && <ClosedDesktop onStart={() => setIsClosedHere(false)} />}
      <TooltipProvider>
        {bets.map(
          (bet) =>
            bet.overlay &&
            // Closed, only the Automatic updates bet stays: it draws the desktop and remembers an
            // update waiting for the next start.
            (!isClosed || bet.id === autoUpdateBet.id) && (
              <Fragment key={bet.id}>
                {typeof bet.overlay === 'function'
                  ? bet.overlay({ isOwnStory: bets.length === 1 })
                  : bet.overlay}
              </Fragment>
            ),
        )}
      </TooltipProvider>
    </BookReadOnlyContext.Provider>
  );
}

const meta: Meta<typeof CombinedDesignsApp> = {
  title: 'Design ideas/Combined designs',
  component: CombinedDesignsApp,
  excludeStories: ['CombinedDesignsApp'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '⚠️ **Prototype only.** The Unified designs window with the current bets built in: Find, ' +
          'Checking Assistant, Exegetical research in the source languages, Biblical terms, ' +
          'Version history, Comments, Export to PDF, Automatic updates, New project and Sync. ' +
          'Clicking a card in a bet’s tab dims the project text around it or shows the bet’s ' +
          'content in the project editor; once the project text is back, the card keeps a muted ' +
          'background as the last one selected. The title bar’s book, chapter and verse control ' +
          'moves the project editor (only Genesis 1 has drafted text), and the Paratext menu ' +
          'holds the menu entries the bets add.',
      },
    },
  },
  tags: ['!autodocs'],
  // Every story gets the reviewer's strip above the window, with the questions of its own bets.
  decorators: [
    (Story, context) => (
      <WithCombinedDesignStrip
        bets={context.args.bets ?? ALL_BETS}
        storyOptions={context.parameters.combinedStoryOptions}
      >
        <Story />
      </WithCombinedDesignStrip>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof CombinedDesignsApp>;

/**
 * Every bet in one window, opening on the Checking Assistant, with the source-language tools in the
 * first column.
 */
export const Default: Story = {
  args: {
    bets: DEFAULT_BETS,
    activeTabIds: [
      ...checkingAssistantBet.initialActiveTabIds,
      ...exegeticalBet.initialActiveTabIds,
    ],
  },
  parameters: {
    combinedStoryOptions: [OCCURRENCES_PLACE_OPTION, LIST_SCOPE_OPTION],
  },
};

/**
 * The window of Default with the real Scripture editor in the project editor's place, under the
 * editor's own toolbar, on the sketch's Hawaiʻi Pidgin Genesis 1. The bets' tabs show "Not part of
 * this story": they work on the sketch's own project text.
 */
export const RealEditor: Story = {
  name: 'Real editor',
  args: { isRealEditor: true, activeTabIds: [...checkingAssistantBet.initialActiveTabIds] },
};

/** The first-use wizard, opening into the combined window. */
/** Demo only: who starts Paratext for the first time, which decides what setup finds. */
const FIRST_USE_USER_OPTION: DesignOption = {
  id: 'firstUse.user',
  label: 'Starting user',
  question:
    'Demo only: who starts Paratext for the first time. A Paratext 9 user is offered to copy their Paratext 9 projects and resources; a user with projects gets theirs from the server; a user without projects finds none and starts without one, to get or create one.',
  choices: [
    { value: 'paratext9Import', label: 'Paratext 9 user' },
    { value: 'prefilled', label: 'User with projects' },
    { value: 'noServerProjects', label: 'User without projects' },
  ],
  defaultValue: 'prefilled',
};

const FIRST_USE_USERS: readonly StoryUser[] = ['paratext9Import', 'prefilled', 'noServerProjects'];

/** First use for the user the strip picks; picking another starts setup over for them. */
function CombinedFirstUse() {
  const choice = useDesignOption(FIRST_USE_USER_OPTION);
  const user = FIRST_USE_USERS.find((each) => each === choice) ?? 'prefilled';
  const windowOs = useWindowOs();
  return (
    <FirstUseExperience
      key={user}
      user={user}
      windowOs={windowOs}
      renamedItems={COMBINED_PROJECT_NAMES}
      renderApp={({ firstRun, startTour }) => (
        <CombinedDesignsApp
          firstRun={firstRun}
          startTour={startTour}
          activeTabIds={[
            ...checkingAssistantBet.initialActiveTabIds,
            ...exegeticalBet.initialActiveTabIds,
          ]}
        />
      )}
    />
  );
}

export const FirstUse: Story = {
  name: 'First use',
  decorators: FIRST_USE_DECORATORS,
  beforeEach: firstUseBeforeEach,
  parameters: { combinedStoryOptions: [FIRST_USE_USER_OPTION] },
  render: () => <CombinedFirstUse />,
};

function betStory(bet: CombinedBet): Story {
  return {
    name: bet.name,
    args: { bets: [bet], activeTabIds: bet.initialActiveTabIds },
    parameters: { docs: { description: { story: bet.description } } },
  };
}

export const Find: Story = betStory(findBet);
/** A bet's story with `options` in the strip. */
function withStoryOptions(story: Story, options: readonly DesignOption[]): Story {
  return { ...story, parameters: { ...story.parameters, combinedStoryOptions: options } };
}

export const CheckingAssistant: Story = withStoryOptions(betStory(checkingAssistantBet), [
  LIST_SCOPE_OPTION,
]);
export const ExegeticalResearch: Story = withStoryOptions(betStory(exegeticalBet), [
  OCCURRENCES_PLACE_OPTION,
  LEFT_COLUMN_SETUP_OPTION,
]);
export const BiblicalTerms: Story = withStoryOptions(betStory(biblicalTermsBet), [
  OCCURRENCES_PLACE_OPTION,
  LIST_SCOPE_OPTION,
]);
export const VersionHistory: Story = withStoryOptions(betStory(versionHistoryBet), [
  LIST_SCOPE_OPTION,
]);
const commentsStory = betStory(commentsBet);
// The conflict note's demo switches matter only where the Comments tab is the story.
export const Comments: Story = {
  ...commentsStory,
  parameters: {
    ...commentsStory.parameters,
    combinedStoryOptions: [CONFLICT_CASE_OPTION, CONFLICT_READER_OPTION, LIST_SCOPE_OPTION],
  },
};
export const AutomaticUpdates: Story = betStory(autoUpdateBet);
export const Sync: Story = betStory(syncBet);
export const VerseOverview: Story = betStory(verseOverviewBet);

const NO_BETS: readonly CombinedBet[] = [];
const NO_TAB_IDS: readonly string[] = [];

/**
 * Places the Navigation story's history walks through, oldest first, each in another chapter than
 * the one before: the history keeps one place per stay in a chapter.
 */
const NAVIGATION_SEED_HISTORY: readonly SerializedVerseRef[] = [
  { book: 'EXO', chapterNum: 1, verseNum: 1 },
  { book: 'JHN', chapterNum: 1, verseNum: 1 },
  { book: 'GEN', chapterNum: 1, verseNum: 14 },
  { book: 'JHN', chapterNum: 1, verseNum: 14 },
];
/** Favorites the Navigation story starts with while none were ever saved. */
const NAVIGATION_SEED_FAVORITES: SerializedVerseRef[] = [
  { book: 'GEN', chapterNum: 1, verseNum: 1 },
  { book: 'JHN', chapterNum: 1, verseNum: 3 },
];

/**
 * Gives the scroll group a history with places behind and one ahead, the first time a story asks in
 * this page: it walks through {@link NAVIGATION_SEED_HISTORY} and steps back once, so the window
 * opens on GEN 1:14.
 */
function seedNavigationHistory() {
  const history = getReferenceHistorySync(0);
  if (history.back.length > 0 || history.forward.length > 0) return;
  NAVIGATION_SEED_HISTORY.forEach((scrRef) => setScrRefSync(0, scrRef));
  navigateReferenceHistorySync(0, -1);
}

/** The window with no bets, its history dropdown laid out as the strip's History picks. */
function CombinedNavigation() {
  const historyMenuLayout = useHistoryMenuLayout();
  // Before the window mounts, so it opens on the seeded place.
  useState(() => {
    seedNavigationHistory();
    seedHistoryFavorites(NAVIGATION_SEED_FAVORITES);
    return undefined;
  });
  return (
    <CombinedDesignsApp
      bets={NO_BETS}
      activeTabIds={NO_TAB_IDS}
      historyMenuLayout={historyMenuLayout}
    />
  );
}

export const Navigation: Story = {
  args: { bets: NO_BETS },
  parameters: {
    combinedStoryOptions: [HISTORY_MENU_OPTION],
    docs: {
      description: {
        story:
          'Moving through the reference history from the dropdown on the left of the reference control. The strip’s History picks its layout: Current lists the places behind and ahead in two columns; Single column puts Back and Forward side by side over the place one step back, the current place (highlighted; choose it to star it as a favorite or remove its star) and the place one step forward, then the favorites. The story opens with a few places behind and one ahead, and two favorites.',
      },
    },
  },
  render: () => <CombinedNavigation />,
};
const PROJECT_SETTINGS_BETS: readonly CombinedBet[] = [projectSettingsBet];

/**
 * Layout and project settings in the situation the strip picks; picking another opens the window
 * afresh.
 */
function CombinedLayoutAndProjectSettings() {
  const situation = useDesignOption(LAYOUT_SITUATION_OPTION);
  const known = situation in STORY_TABS_BY_SITUATION ? situation : WITH_TEAM_LAYOUT;
  const hasLeftColumnDraft = useHasLeftColumnDraft(known);
  return (
    <CombinedDesignsApp
      key={known}
      {...APP_PROPS_BY_SITUATION[known]}
      bets={PROJECT_SETTINGS_BETS}
      activeTabIds={NO_TAB_IDS}
      storyTabs={STORY_TABS_BY_SITUATION[known]}
      arrivingTeamLayout={arrivingTeamLayoutFor(known)}
      renderTeamLayoutDialogSettings={(projectId) => (
        <TeamLayoutLeftColumnSetting scope={known} projectId={projectId} />
      )}
      hasTeamLayoutDialogSettingsChanges={hasLeftColumnDraft}
      onTeamLayoutSaved={(projectId) => commitLeftColumnDraft(known, projectId)}
    />
  );
}

export const LayoutAndProjectSettings: Story = {
  name: 'Layout and project settings',
  args: { bets: NO_BETS },
  parameters: {
    combinedStoryOptions: [LAYOUT_SITUATION_OPTION, LEFT_COLUMN_SETUP_OPTION],
    docs: {
      description: {
        story:
          'Setting up the texts around the project, and the project’s settings. The strip’s Layout picks the situation, and with it the project that opens and what it has. Each project in the title bar’s picker shows the layout it has: the team layout icon, the custom layout icon (texts you picked, no team layout), or nothing. Each team layout sets up the left column for everyone: HPB’s the source text with its Enhanced Resource, KJV as Base text and its Model text, as tabs; MRSYR’s the source text alone; SW-OBT’s a Base text. With an existing team layout, HPB opens: change a text with a panel’s picker, and as an Administrator (strip) edit the team layout from the project editor’s toolbar. With a custom layout, HNF opens on texts you picked (BSB, LSG, the Old Testament commentary), yours to change. With a custom layout and a team layout arrived, the panels it would change are blurred and ask to Apply now or Postpone until next sync: postponed, your own layout stays yours to change until the next sync, and HNF has the team layout once every panel has applied it. With no existing layout, HNF has none and its panels start empty, the left column with only the Model text’s picker: pick texts for yourself, and set up the left column with Texts in its bar (the source text and an Enhanced Resource, which you pick, showing the source, both or the Enhanced Resource; Base and Model text, both or one, each picked; side by side, vertical or as tabs; labelled or not); or as an Administrator make a team layout, whose dialog sets up the left column the same way for everyone, gives HNF the icon, fills the empty panels and asks before replacing a text you picked. The strip’s Left column setup offers the reduced set-up instead. With only free resources, MYDRAFT opens: your own project, on this computer only, so it has no team and can have no team layout. Its text is empty, and you pick every text; Bible texts and Commentaries pick from the whole catalogue in the resource picker, each pick joining the panel’s dropdown above “Download resources…”. The project editor’s ☰ menu, Project ▸ Project settings, opens the Project Settings tab for the open project, floating as in the app: its settings groups, each setting’s control and which ones are locked are the app’s own; changes last the session.',
      },
    },
  },
  render: () => <CombinedLayoutAndProjectSettings />,
};
// The dialog stories come last: each starts in its own dialog.
// The literal names are for Storybook's index, which can't read `betStory`'s.
export const ExportToPdf: Story = { ...betStory(printExportBet), name: 'Export to PDF' };
export const NewProject: Story = { ...betStory(newProjectBet), name: 'New project' };
