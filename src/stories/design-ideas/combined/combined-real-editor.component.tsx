/**
 * The project editor's column as the app draws it in Simple mode, for the "Real editor" story: the
 * real Scripture editor (`Editorial`) under the editor web view's own toolbar components, on the
 * sketch's Hawaiʻi Pidgin draft.
 *
 * The editor web view itself (`platform-scripture-editor.web-view.tsx`) cannot run in Storybook: it
 * reads its project, its chapter and its settings through PAPI. This puts together the same parts
 * it renders and wires them to the live editor the way it does:
 *
 * - The toolbar's ☰ menu is the editor's own menu contribution. Its Insert entries (comment,
 *   footnote, cross-reference, endnote) run here; its other entries have no command behind them.
 * - Undo and Redo and the paragraph-style trigger act on the editor, and the structure lock switches
 *   the editor between guarded and protected.
 * - The character-marker bar beside the caret's line is the web view's own `CharacterMarkerBar`.
 * - `\` opens the web view's inline marker menu in Simple's view, and in Standard view a list of the
 *   editor's own `\` menu items, applied as the app applies them. The app shows those in a command
 *   palette that the window draws; here they open in the same `MarkerMenu` the other views use.
 * - The right-click menu has the web view's Insert items, and Ctrl+T, Ctrl+Shift+T and Ctrl+Shift+N
 *   (Ctrl+Alt+M) insert a footnote, a cross-reference and a comment, as in the app.
 * - Footnotes, cross-references and endnotes go in through the editor's own insert. The app then
 *   opens the new note's editor; this does not.
 * - A comment opens the app's `CommentEditor` over the selection, which stays marked; a saved comment
 *   keeps its mark for the session and goes nowhere else.
 * - The view menu next to the lock switches between Simple's view and Power's two views, Standard
 *   view and Preview. The app offers only one of those sets at a time, by interface mode.
 *
 * The text is held per chapter for the story's session; nothing is saved.
 */
import {
  type AnnotationRange,
  defaultStyleInfo,
  type EditorRef,
  Editorial,
  getMarkerMenuItems,
  type SelectionRange,
  type StructureProtectionMode,
} from '@eten-tech-foundation/platform-editor';
import {
  USJ_TYPE,
  USJ_VERSION,
  type MarkerContent,
  type Usj,
  VALID_BOOK_CODES,
} from '@eten-tech-foundation/scripture-utilities';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import { Eye } from 'lucide-react';
import {
  Button,
  CommentEditor,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  leftEdgeRect,
  measureBox,
  MarkerMenu,
  type MarkerMenuItem,
  Popover,
  PopoverAnchor,
  PopoverContent,
  TabToolbar,
  UndoRedoButtons,
  useLivePopoverAnchor,
} from 'platform-bible-react';
import type { LanguageStrings } from 'platform-bible-utils';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getLocalizationMap } from '../../../../.storybook/localization.utils';
import { getCurrentAppWebViewTopMenu } from '../../platform/current-app-menus';
import { getEditorViewOptions } from '../../../../extensions/src/platform-scripture-editor/src/editor-view-options.util';
import { CharacterMarkerBar } from '../../../../extensions/src/platform-scripture-editor/src/character-marker-bar/character-marker-bar.component';
import { CharacterMarkerBarOverlay } from '../../../../extensions/src/platform-scripture-editor/src/character-marker-bar/character-marker-bar-overlay.component';
import { createPendingCommentAnchorSource } from '../../../../extensions/src/platform-scripture-editor/src/editor-dom.util';
import { matchEditorChord } from '../../../../extensions/src/platform-scripture-editor/src/editor-chords.util';
import { MARKER_MENU_POPOVER_WIDTH_CLASSES } from '../../../../extensions/src/platform-scripture-editor/src/marker-menu-popover.const';
import { ParagraphStyleTrigger } from '../../../../extensions/src/platform-scripture-editor/src/paragraph-style-trigger.component';
import {
  generateParagraphMenuListItems,
  getParagraphMarkerTitle,
  getSimpleModeRootClassNames,
  validateCommentSelection,
} from '../../../../extensions/src/platform-scripture-editor/src/platform-scripture-editor.utils';
import {
  createInsertContextMenuItems,
  generateInlineMarkerMenuListItems,
  NOTE_INSERT_CONFIG,
  restoreSelectionIfLost,
} from '../../../../extensions/src/platform-scripture-editor/src/platform-scripture-editor.web-view.utils';
import {
  LockToggleButtonView,
  type ShortcutSpec,
} from '../../../../extensions/src/platform-scripture-editor/src/structure-protection-button.component';
import { useParagraphMenuOpenState } from '../../../../extensions/src/platform-scripture-editor/src/use-paragraph-menu-open-state.hook';
// The editor web view's stylesheets, as its own `platform-scripture-editor.web-view.scss` uses them
// (without that file's page-wide rules and Tailwind entry, which Storybook has already).
import '../../../../extensions/src/platform-scripture-editor/src/_usj-nodes.scss';
import '../../../../extensions/src/platform-scripture-editor/src/_editor.scss';
import '../../../../extensions/src/platform-scripture-editor/src/_editor-overrides.scss';
import { useCombinedEditor } from './combined-editor.context';
import {
  COMBINED_BOOK,
  COMBINED_CHAPTER,
  DRAFT_GENESIS_1,
  DRAFT_GENESIS_1_PARAGRAPHS,
  type DraftParagraph,
  otherDraftedChapter,
} from './combined-text.data';

/** Every string the app has, so the toolbar and the paragraph menu find theirs. */
const LOCALIZED_STRINGS: LanguageStrings = getLocalizationMap();

/** The structure lock's shortcut, as `StructureProtectionButton` binds it. */
const STRUCTURE_LOCK_SHORTCUT: ShortcutSpec = {
  matches: (event) =>
    (event.ctrlKey || event.metaKey) &&
    event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === 'l',
  hint: 'Ctrl+Shift+L',
};

/**
 * The views the app's editor has: Simple's (the paragraph-structure preset, with each paragraph's
 * marker in a gutter), and Power's Standard view and Preview (the read-only formatted text).
 */
const VIEWS = {
  simple: {
    labelKey: undefined,
    options: getEditorViewOptions('formatted', false, false),
    isPower: false,
    isReadOnly: false,
  },
  standard: {
    labelKey: '%webView_platformScriptureEditor_standardView%',
    options: getEditorViewOptions('standard', true, false),
    isPower: true,
    isReadOnly: false,
  },
  preview: {
    labelKey: '%webView_platformScriptureEditor_preview%',
    options: getEditorViewOptions('formatted', true, false),
    isPower: true,
    isReadOnly: true,
  },
} as const;

type ViewKey = keyof typeof VIEWS;

const VIEW_KEYS: readonly ViewKey[] = ['simple', 'standard', 'preview'];

const STRINGS = {
  /** Simple mode has one view, so the app has no name for it. */
  simpleView: 'Simple view',
  viewMenuLabel: LOCALIZED_STRINGS['%webView_platformScriptureEditor_switchScriptureView%'],
};

const viewLabel = (view: ViewKey) => {
  const { labelKey } = VIEWS[view];
  return labelKey ? LOCALIZED_STRINGS[labelKey] : STRINGS.simpleView;
};

/** The annotation type and id the web view marks a comment's text with while it is written. */
const COMMENT_ANNOTATION_TYPE = 'translator-comment';
const PENDING_COMMENT_ANNOTATION_ID = 'pending-comment';

/**
 * The comment mark. In the app the comments extension registers its style with the editor; here it
 * is a plain highlight.
 */
const COMMENT_MARK_CSS = `
.editor-typed-mark-external-${COMMENT_ANNOTATION_TYPE} {
  background-color: color-mix(in srgb, var(--primary) 18%, transparent);
  border-bottom: 2px solid var(--primary);
}
`;

/** The comment shortcut, as the web view reads it on Windows and Linux. */
const isInsertCommentChord = (event: KeyboardEvent) =>
  !event.isComposing &&
  ((event.ctrlKey && event.altKey && event.key.toLowerCase() === 'm') ||
    (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'n'));

type NoteKind = keyof typeof NOTE_INSERT_CONFIG;

/** The ☰ menu's Insert commands, by the note kind they insert. */
const NOTE_KIND_BY_COMMAND: Record<string, NoteKind> = {
  'platformScriptureEditor.insertFootnoteAtSelection': 'insertFootnoteAtSelection',
  'platformScriptureEditor.insertCrossReferenceAtSelection': 'insertCrossReferenceAtSelection',
  'platformScriptureEditor.insertEndnoteAtSelection': 'insertEndnoteAtSelection',
};
const INSERT_COMMENT_COMMAND = 'platformScriptureEditor.insertCommentAtSelection';

/** A chapter of the sketch's draft as USJ: its paragraphs, or only the chapter marker. */
function chapterUsj(book: string, chapter: number): Usj {
  const draft =
    book === COMBINED_BOOK && chapter === COMBINED_CHAPTER
      ? { verses: DRAFT_GENESIS_1, paragraphs: DRAFT_GENESIS_1_PARAGRAPHS }
      : otherDraftedChapter(book, chapter);
  const paragraph = (each: DraftParagraph): MarkerContent => {
    if ('heading' in each) return { type: 'para', marker: each.marker, content: [each.heading] };
    const content: MarkerContent[] = [];
    for (let verse = each.startVerse; verse <= each.endVerse; verse += 1) {
      content.push(
        { type: 'verse', marker: 'v', number: `${verse}`, sid: `${book} ${chapter}:${verse}` },
        `${draft?.verses[verse - 1] ?? ''} `,
      );
    }
    return { type: 'para', marker: each.marker, content };
  };
  return {
    type: USJ_TYPE,
    version: USJ_VERSION,
    content: [
      {
        type: 'book',
        marker: 'id',
        code: VALID_BOOK_CODES.find((code) => code === book),
        content: [],
      },
      { type: 'chapter', marker: 'c', number: `${chapter}`, sid: `${book} ${chapter}` },
      ...(draft?.paragraphs.map(paragraph) ?? []),
    ],
  };
}

/** The text of each chapter shown this session, by "BOOK chapter", with the user's edits. */
const editedChapters = new Map<string, Usj>();

export function CombinedRealEditor() {
  const { location, followVerse } = useCombinedEditor();
  // React refs passed to components must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const editorRef = useRef<EditorRef>(null);
  const chapterKey = `${location.book} ${location.chapter}`;
  const defaultUsj = useMemo(
    () => editedChapters.get(chapterKey) ?? chapterUsj(location.book, location.chapter),
    // The chapter key stands for the book and chapter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapterKey],
  );
  const scrRef = useMemo<SerializedVerseRef>(
    () => ({ book: location.book, chapterNum: location.chapter, verseNum: location.verse }),
    [location.book, location.chapter, location.verse],
  );
  // The caret moving to another verse of the chapter moves the title bar's reference, as in the app.
  const handleScrRefChange = useCallback(
    (next: SerializedVerseRef) => {
      if (
        next.book === location.book &&
        next.chapterNum === location.chapter &&
        next.verseNum !== location.verse
      )
        followVerse(next.verseNum);
    },
    [location.book, location.chapter, location.verse, followVerse],
  );
  const handleUsjChange = useCallback(
    (usj: Usj) => editedChapters.set(chapterKey, usj),
    [chapterKey],
  );

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [blockMarker, setBlockMarker] = useState<string>();
  const [contextMarker, setContextMarker] = useState<string>();
  const [view, setView] = useState<ViewKey>('simple');
  const { isPower, isReadOnly } = VIEWS[view];
  // Starts protected, as a Simple-mode project does. Power has no structure lock.
  const [isLockOn, setIsLockOn] = useState(true);
  const isStructureProtected = !isPower && isLockOn;
  let structureProtectionMode: StructureProtectionMode = 'off';
  if (!isPower) structureProtectionMode = isLockOn ? 'protected' : 'guarded';

  // The selection as the editor last reported it, and as it was before focus left the text (for a
  // menu that takes focus, to put back before it acts).
  const selectionRef = useRef<SelectionRange | undefined>(undefined);
  const lastSelectionRef = useRef<SelectionRange | undefined>(undefined);
  const handleSelectionChange = useCallback((selection: SelectionRange | undefined) => {
    selectionRef.current = selection;
    if (selection) lastSelectionRef.current = selection;
  }, []);
  const getSelection = useCallback(() => selectionRef.current, []);
  const restoreSelection = useCallback(
    () => restoreSelectionIfLost(editorRef.current, lastSelectionRef.current),
    [],
  );
  const focusEditor = useCallback(() => editorRef.current?.focus(), []);

  const insertNote = useCallback(
    (kind: NoteKind) => {
      if (isReadOnly) return;
      restoreSelection();
      editorRef.current?.insertMarker(NOTE_INSERT_CONFIG[kind].marker);
    },
    [isReadOnly, restoreSelection],
  );

  // Insert comment: the app's comment editor over the selection, which is marked while it is open.
  const commentAnchor = useLivePopoverAnchor();
  const [isCommentEditorOpen, setIsCommentEditorOpen] = useState(false);
  const [savedCommentCount, setSavedCommentCount] = useState(0);
  const pendingCommentRangeRef = useRef<AnnotationRange | undefined>(undefined);
  const insertComment = useCallback(() => {
    restoreSelection();
    const editor = editorRef.current;
    // Puts the restored selection back in the page too, for the popover to anchor to.
    editor?.focus();
    const selection = editor?.getSelection();
    const usj = editor?.getUsj();
    const container = document.querySelector('.usfm');
    if (!editor || !selection?.start || !usj || !container) return;
    const validation = validateCommentSelection(selection, usj);
    if ('notice' in validation) return;
    pendingCommentRangeRef.current = validation.range;
    editor.setAnnotation(validation.range, COMMENT_ANNOTATION_TYPE, PENDING_COMMENT_ANNOTATION_ID);
    const domSelection = window.getSelection();
    if (domSelection && domSelection.rangeCount > 0)
      commentAnchor.setSource(
        createPendingCommentAnchorSource(
          domSelection.getRangeAt(0).cloneRange(),
          () =>
            editorRef.current?.getAnnotationRanges(
              COMMENT_ANNOTATION_TYPE,
              PENDING_COMMENT_ANNOTATION_ID,
            ) ?? [],
          container,
        ),
      );
    setIsCommentEditorOpen(true);
  }, [restoreSelection, commentAnchor]);
  const closeCommentEditor = useCallback(
    (isSaved: boolean) => {
      const editor = editorRef.current;
      const range = pendingCommentRangeRef.current;
      pendingCommentRangeRef.current = undefined;
      editor?.removeAnnotation(COMMENT_ANNOTATION_TYPE, PENDING_COMMENT_ANNOTATION_ID);
      if (isSaved && range) {
        editor?.setAnnotation(range, COMMENT_ANNOTATION_TYPE, `comment-${savedCommentCount}`);
        setSavedCommentCount((count) => count + 1);
      }
      setIsCommentEditorOpen(false);
      focusEditor();
    },
    [savedCommentCount, focusEditor],
  );

  const options = useMemo(
    () => ({
      isReadonly: isReadOnly,
      structureProtectionMode,
      hasSpellCheck: false,
      markerMenuTrigger: '\\',
      view: VIEWS[view].options,
      hasExternalUI: true,
      contextMenu: createInsertContextMenuItems(
        LOCALIZED_STRINGS,
        {
          insertComment,
          insertFootnote: () => insertNote('insertFootnoteAtSelection'),
          insertCrossReference: () => insertNote('insertCrossReferenceAtSelection'),
          insertEndnote: () => insertNote('insertEndnoteAtSelection'),
        },
        { isReadOnly, canUserCreateComments: true, isSyncBlocked: false, isResource: false },
      ),
    }),
    [isReadOnly, structureProtectionMode, view, insertComment, insertNote],
  );
  const { isMenuOpen, setIsMenuOpen, requestMenuFromEditor } = useParagraphMenuOpenState({
    isReadOnly,
    isStructureProtected,
    hasBlockMarker: !!blockMarker,
    notifyStructureProtected: () => {},
  });
  const markerMenuItems = useMemo(
    () =>
      generateParagraphMenuListItems(
        editorRef,
        LOCALIZED_STRINGS,
        isStructureProtected,
        () => {},
        restoreSelection,
      ),
    [isStructureProtected, restoreSelection],
  );

  // The `\` marker menu at the caret: the web view's inline menu in Simple's view, and the editor's
  // `\` menu items in Standard view.
  const markersMenuAnchor = useLivePopoverAnchor();
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const markerMenuSearchRef = useRef<HTMLInputElement>(null);
  const [markersMenuItems, setMarkersMenuItems] = useState<MarkerMenuItem[]>();
  const closeMarkersMenu = useCallback(() => setMarkersMenuItems(undefined), []);
  const inlineMarkerMenuItems = useMemo(
    () =>
      generateInlineMarkerMenuListItems(
        editorRef,
        closeMarkersMenu,
        LOCALIZED_STRINGS,
        isStructureProtected,
        () => {},
        restoreSelection,
        contextMarker,
      ),
    [closeMarkersMenu, isStructureProtected, restoreSelection, contextMarker],
  );
  const openMarkersMenu = useCallback((): boolean => {
    let items = inlineMarkerMenuItems;
    if (view === 'standard') {
      const context = editorRef.current?.getMarkerMenuContext();
      items = context
        ? getMarkerMenuItems(defaultStyleInfo, context).map((item) => ({
            marker: item.marker,
            title: item.description ?? item.marker,
            action: () => {
              restoreSelection();
              editorRef.current?.applyMarkerMenuSelection(item, {
                trigger: 'backslash',
                literalPrefixLanded: false,
              });
              closeMarkersMenu();
            },
          }))
        : [];
    }
    const domSelection = window.getSelection();
    if (!items.length || !domSelection || domSelection.rangeCount === 0) return false;
    const range = domSelection.getRangeAt(0).cloneRange();
    const element =
      range.startContainer instanceof Element
        ? range.startContainer
        : range.startContainer.parentElement;
    const contextElement = element?.closest('.editor-input') ?? element;
    if (!contextElement) return false;
    markersMenuAnchor.setSource({
      measure: () => {
        const rect = measureBox(range);
        return rect && leftEdgeRect(rect);
      },
      contextElement,
    });
    setMarkersMenuItems(items);
    return true;
  }, [inlineMarkerMenuItems, view, restoreSelection, closeMarkersMenu, markersMenuAnchor]);
  useEffect(() => {
    if (markersMenuItems) markerMenuSearchRef.current?.focus();
  }, [markersMenuItems]);

  // The editor's keys, as the web view handles them: `\` for the marker menu, and the insert chords.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!editorRef.current?.isFocused() || isReadOnly) return;
      if (event.key === '\\' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        if (!markersMenuItems && openMarkersMenu()) event.preventDefault();
        return;
      }
      if (isInsertCommentChord(event)) {
        event.preventDefault();
        insertComment();
        return;
      }
      const chord = matchEditorChord(event);
      if (chord?.chord !== 'insertFootnote' && chord?.chord !== 'insertCrossReference') return;
      event.preventDefault();
      if (chord.isRepeat) return;
      insertNote(
        chord.chord === 'insertFootnote'
          ? 'insertFootnoteAtSelection'
          : 'insertCrossReferenceAtSelection',
      );
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isReadOnly, markersMenuItems, openMarkersMenu, insertComment, insertNote]);

  const handleProjectMenuCommand = useCallback(
    (command: string) => {
      if (command === INSERT_COMMENT_COMMAND) insertComment();
      const kind = NOTE_KIND_BY_COMMAND[command];
      if (kind) insertNote(kind);
    },
    [insertComment, insertNote],
  );
  const projectMenu = useMemo(
    () => getCurrentAppWebViewTopMenu(SCRIPTURE_EDITOR_WEBVIEW_TYPE, 'simple'),
    [],
  );

  return (
    <div
      className={[
        'tw:flex tw:h-full tw:min-h-0 tw:flex-col tw:bg-background',
        ...getSimpleModeRootClassNames({
          isPowerMode: isPower,
          isInterfaceModeLoading: false,
          isDurablyReadOnly: false,
        }),
      ].join(' ')}
    >
      <style>{COMMENT_MARK_CSS}</style>
      <TabToolbar
        onSelectProjectMenuItem={(item) => handleProjectMenuCommand(item.command)}
        onSelectViewInfoMenuItem={() => {}}
        projectMenuData={projectMenu}
        className={`scripture-editor-tab-nav tw:z-10${isPower ? '' : 'scripture-editor-tab-nav-simple'}`}
        startAreaChildren={
          !isReadOnly && (
            <>
              <UndoRedoButtons
                className="tw:h-8"
                onUndoClick={() => editorRef.current?.undo()}
                onRedoClick={() => editorRef.current?.redo()}
                canUndo={canUndo}
                canRedo={canRedo}
                localizedStrings={LOCALIZED_STRINGS}
              />
              <ParagraphStyleTrigger
                blockMarker={blockMarker}
                styleName={
                  blockMarker ? getParagraphMarkerTitle(blockMarker, LOCALIZED_STRINGS) : undefined
                }
                isStructureProtected={isStructureProtected}
                markerMenuItems={markerMenuItems}
                localizedStrings={LOCALIZED_STRINGS}
                isMenuOpen={isMenuOpen}
                onMenuOpenChange={setIsMenuOpen}
                onReturnFocusToEditor={focusEditor}
              />
            </>
          )
        }
        endAreaChildren={
          <>
            {/* The end area is flex-row-reverse: the view menu comes first to render last. */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="tw:h-8"
                  aria-label={STRINGS.viewMenuLabel}
                >
                  <Eye />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{STRINGS.viewMenuLabel}</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={view}
                  onValueChange={(value) => {
                    const next = VIEW_KEYS.find((key) => key === value);
                    if (next) setView(next);
                  }}
                >
                  {VIEW_KEYS.map((key) => (
                    <DropdownMenuRadioItem key={key} value={key}>
                      {viewLabel(key)}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            {!isPower && (
              <LockToggleButtonView
                isLocked={isStructureProtected}
                isDisabled={false}
                isStateLoading={false}
                onToggle={() => setIsLockOn((isLocked) => !isLocked)}
                unlockedTooltipKey="%webView_platformScriptureEditor_structureProtection_stateEditable%"
                lockedTooltipKey="%webView_platformScriptureEditor_structureProtection_stateProtected%"
                disabledTooltipKey="%webView_platformScriptureEditor_structureProtection_lockedByAdmin%"
                ariaLabelKey="%webView_platformScriptureEditor_structureProtection_ariaLabel%"
                shortcut={STRUCTURE_LOCK_SHORTCUT}
                localizedStrings={LOCALIZED_STRINGS}
                className="tw:h-8"
              />
            )}
          </>
        }
      />
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
        <CharacterMarkerBarOverlay
          bar={
            VIEWS[view].options.hasGutterParaMarkers && !isReadOnly ? (
              <CharacterMarkerBar
                editorRef={editorRef}
                getSelection={getSelection}
                blockMarker={blockMarker}
                contextMarker={contextMarker}
                isSyncBlocked={false}
                textDirection="ltr"
                localizedStrings={LOCALIZED_STRINGS}
              />
            ) : undefined
          }
        >
          <Editorial
            // A new chapter starts a new editor, with that chapter's text.
            key={chapterKey}
            ref={editorRef}
            defaultUsj={defaultUsj}
            scrRef={scrRef}
            onScrRefChange={handleScrRefChange}
            options={options}
            onUsjChange={handleUsjChange}
            onSelectionChange={handleSelectionChange}
            onParaMarkerMenuRequest={requestMenuFromEditor}
            onStateChange={(state) => {
              setCanUndo(state.canUndo);
              setCanRedo(state.canRedo);
              setBlockMarker(state.blockMarker);
              setContextMarker(state.contextMarker);
            }}
          />
        </CharacterMarkerBarOverlay>
      </div>
      <Popover open={!!markersMenuItems} onOpenChange={(isOpen) => !isOpen && closeMarkersMenu()}>
        <PopoverAnchor virtualRef={markersMenuAnchor.virtualRef} />
        <PopoverContent
          className={`${MARKER_MENU_POPOVER_WIDTH_CLASSES} tw:p-0`}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            focusEditor();
          }}
        >
          <MarkerMenu
            markerMenuItems={markersMenuItems ?? []}
            localizedStrings={LOCALIZED_STRINGS}
            searchRef={markerMenuSearchRef}
            searchPlaceholder={LOCALIZED_STRINGS['%markerMenu_searchPlaceholder_insert%']}
          />
        </PopoverContent>
      </Popover>
      <Popover
        open={isCommentEditorOpen}
        onOpenChange={(isOpen) => !isOpen && closeCommentEditor(false)}
      >
        <PopoverAnchor virtualRef={commentAnchor.virtualRef} />
        <PopoverContent
          className="tw:w-[400px] tw:p-[10px]"
          updatePositionStrategy="always"
          // Only a click elsewhere or Escape closes it, not focus going back to the menu that
          // opened it.
          onFocusOutside={(event) => event.preventDefault()}
        >
          <CommentEditor
            assignableUsers={[]}
            onSave={() => closeCommentEditor(true)}
            onClose={() => closeCommentEditor(false)}
            localizedStrings={LOCALIZED_STRINGS}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
