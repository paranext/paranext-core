/**
 * The project editor's column as the app draws it in Simple mode, for the "Real editor" story: the
 * real Scripture editor (`Editorial`) under the editor web view's own toolbar components, on the
 * sketch's Hawaiʻi Pidgin draft.
 *
 * The editor web view itself (`platform-scripture-editor.web-view.tsx`) cannot run in Storybook: it
 * reads its project, its chapter and its settings through PAPI. This puts together the same parts
 * it renders and wires them to the live editor the way it does: the toolbar's ☰ menu is the
 * editor's own menu contribution, Undo and Redo and the paragraph-style trigger act on the editor,
 * and the structure lock switches the editor between guarded and protected. The text is held per
 * chapter for the story's session; nothing is saved.
 */
import {
  type EditorRef,
  Editorial,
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
import { TabToolbar, UndoRedoButtons } from 'platform-bible-react';
import type { LanguageStrings } from 'platform-bible-utils';
import { useCallback, useMemo, useRef, useState } from 'react';
import { getLocalizationMap } from '../../../../.storybook/localization.utils';
import { getCurrentAppWebViewTopMenu } from '../../platform/current-app-menus';
import { getEditorViewOptions } from '../../../../extensions/src/platform-scripture-editor/src/editor-view-options.util';
import { ParagraphStyleTrigger } from '../../../../extensions/src/platform-scripture-editor/src/paragraph-style-trigger.component';
import {
  generateParagraphMenuListItems,
  getParagraphMarkerTitle,
  getSimpleModeRootClassNames,
} from '../../../../extensions/src/platform-scripture-editor/src/platform-scripture-editor.utils';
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

/** Simple mode's view: the paragraph-structure preset, with each paragraph's marker in a gutter. */
const VIEW_OPTIONS = getEditorViewOptions('formatted', false, false);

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
  // Starts protected, as a Simple-mode project does.
  const [isStructureProtected, setIsStructureProtected] = useState(true);
  const structureProtectionMode: StructureProtectionMode = isStructureProtected
    ? 'protected'
    : 'guarded';
  const options = useMemo(
    () => ({
      isReadonly: false,
      structureProtectionMode,
      hasSpellCheck: false,
      markerMenuTrigger: '\\',
      view: VIEW_OPTIONS,
      hasExternalUI: true,
    }),
    [structureProtectionMode],
  );
  const { isMenuOpen, setIsMenuOpen, requestMenuFromEditor } = useParagraphMenuOpenState({
    isReadOnly: false,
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
        () => editorRef.current?.focus(),
      ),
    [isStructureProtected],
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
          isPowerMode: false,
          isInterfaceModeLoading: false,
          isDurablyReadOnly: false,
        }),
      ].join(' ')}
    >
      <TabToolbar
        // The story has no commands behind the menu's entries.
        onSelectProjectMenuItem={() => {}}
        onSelectViewInfoMenuItem={() => {}}
        projectMenuData={projectMenu}
        className="scripture-editor-tab-nav scripture-editor-tab-nav-simple tw:z-10"
        startAreaChildren={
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
              onReturnFocusToEditor={() => editorRef.current?.focus()}
            />
          </>
        }
        endAreaChildren={
          <LockToggleButtonView
            isLocked={isStructureProtected}
            isDisabled={false}
            isStateLoading={false}
            onToggle={() => setIsStructureProtected((isProtected) => !isProtected)}
            unlockedTooltipKey="%webView_platformScriptureEditor_structureProtection_stateEditable%"
            lockedTooltipKey="%webView_platformScriptureEditor_structureProtection_stateProtected%"
            disabledTooltipKey="%webView_platformScriptureEditor_structureProtection_lockedByAdmin%"
            ariaLabelKey="%webView_platformScriptureEditor_structureProtection_ariaLabel%"
            shortcut={STRUCTURE_LOCK_SHORTCUT}
            localizedStrings={LOCALIZED_STRINGS}
            className="tw:h-8"
          />
        }
      />
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
        <Editorial
          // A new chapter starts a new editor, with that chapter's text.
          key={chapterKey}
          ref={editorRef}
          defaultUsj={defaultUsj}
          scrRef={scrRef}
          onScrRefChange={handleScrRefChange}
          options={options}
          onUsjChange={handleUsjChange}
          onParaMarkerMenuRequest={requestMenuFromEditor}
          onStateChange={(state) => {
            setCanUndo(state.canUndo);
            setCanRedo(state.canRedo);
            setBlockMarker(state.blockMarker);
          }}
        />
      </div>
    </div>
  );
}
