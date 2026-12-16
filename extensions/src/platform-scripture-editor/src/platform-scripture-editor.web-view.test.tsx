// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { WebViewProps } from '@papi/core';
import { logger } from '@papi/frontend';
import { newPlatformError } from 'platform-bible-utils';
import { EMPTY_CHAPTER_VIEW_KEYS } from './empty-chapter-view.const';

// ---------------------------------------------------------------------------
// Hoisted mocks — must be before any import that touches the component
// ---------------------------------------------------------------------------

const UNSUPPORTED_KEY = '%project_unsupported_studyBibleAdditions%';
const UNSUPPORTED_SENTENCE = "Study Bible Additions projects aren't supported yet.";
const GENERIC_KEY = '%project_unsupported_generic%';
const GENERIC_SENTENCE = "This project can't be opened.";
const PROJECT_ID = 'PROJECT1';

const {
  mockUseProjectData,
  mockUseLocalizedStrings,
  mockNotifyEditActionBlocked,
  chapterUsjValue,
  editorHandle,
  projectDataProviders,
  projectSettings,
  loadingProjectSettings,
  appSettings,
  mockGetLocalizedStrings,
  toolbarProps,
  webViewMenu,
  mockContextKeysSet,
  captureSelectionHandler,
  chapterUsjFor,
  chapterUsjSave,
  notificationsSend,
  editorProps,
  pendingRowEdit,
} = vi.hoisted(() => {
  /** An empty, typed slot a test fills in. */
  const slot = <T,>(): { current: T | undefined } => ({ current: undefined });
  return {
    mockUseProjectData: vi.fn(),
    mockUseLocalizedStrings: vi.fn(),
    mockNotifyEditActionBlocked: vi.fn(),
    /** What the chapter subscription delivers instead of its default, when set. */
    chapterUsjValue: { current: undefined as unknown },
    /** What the stubbed editor exposes through its ref; nothing, as an unmounted editor, by default. */
    editorHandle: { current: undefined as unknown },
    /**
     * The project data providers `useProjectDataProvider` answers, by name; any other is
     * unavailable. Each must keep its identity across renders, or the web view refetches on every
     * render.
     */
    projectDataProviders: new Map<string, unknown>(),
    /** Project settings that read as something other than their default, by key. */
    projectSettings: new Map<string, unknown>(),
    /** Project settings whose read is still pending, by key; they read as their default meanwhile. */
    loadingProjectSettings: new Set<string>(),
    /** User settings that read as something other than their default, by key. */
    appSettings: new Map<string, unknown>(),
    /** Answers the localization service's `getLocalizedStrings` (used for the tab title). */
    mockGetLocalizedStrings: vi.fn(),
    /** The menu the toolbar was last rendered with. */
    toolbarProps: { current: undefined as unknown },
    /** What the web view menu subscription delivers instead of its default, when set. */
    webViewMenu: { current: undefined as unknown },
    mockContextKeysSet: vi.fn(),
    /** Receives the `onSelectionChange` the stubbed editor was last rendered with. */
    captureSelectionHandler: vi.fn<(handler: unknown) => void>(),
    /**
     * When set, what the chapter subscription delivers for a chapter number, and whether it is
     * still loading; takes precedence over {@link chapterUsjValue}.
     */
    chapterUsjFor: slot<(chapterNum: number) => [unknown, boolean]>(),
    /** When set, the chapter subscription's setter: called with the chapter number and the USJ. */
    chapterUsjSave: slot<(chapterNum: number, usj: unknown) => unknown>(),
    notificationsSend: vi.fn(() => Promise.resolve('notification-id')),
    /** The props the stubbed editor was last rendered with. */
    editorProps: slot<Record<string, unknown>>(),
    /**
     * What the stubbed footnotes-pane row editor holds that it has not put into the chapter yet:
     * the text, as the real one holds it until typing pauses.
     */
    pendingRowEdit: slot<string>(),
  };
});

/** What each key localizes to by default; any other key echoes itself, as an unresolved one does. */
const TRANSLATIONS: Record<string, string> = {
  [UNSUPPORTED_KEY]: UNSUPPORTED_SENTENCE,
  [GENERIC_KEY]: GENERIC_SENTENCE,
};

/** `useLocalizedStrings` resolving every key through `translations`, settled. */
function localizeWith(translations: Record<string, string>) {
  return (keys: string[]) => [
    Object.fromEntries(keys.map((key) => [key, translations[key] ?? key])),
    false,
  ];
}

/**
 * Stands in for the data-type-keyed hook objects `useProjectData` and `useData` return: every data
 * type answers with the default value its caller passed, settled and not loading, except that
 * `ChapterUSJ` answers with {@link chapterUsjValue} when one is set.
 */
function dataValueFor(dataType: string | symbol, defaultValue: unknown): unknown {
  if (dataType === 'ChapterUSJ' && chapterUsjValue.current !== undefined) {
    return chapterUsjValue.current;
  }
  if (dataType === 'WebViewMenu' && webViewMenu.current !== undefined) return webViewMenu.current;
  return defaultValue;
}

function dataHooks() {
  return new Proxy(
    {},
    {
      get: (_target, dataType) => (selector: unknown, defaultValue: unknown) => {
        if (dataType === 'ChapterUSJ' && chapterUsjFor.current) {
          // The real selector carries `chapterNum`; the chapter hooks are the only ones read here.
          // eslint-disable-next-line no-type-assertion/no-type-assertion
          const { chapterNum } = selector as { chapterNum: number };
          const [value, isLoading] = chapterUsjFor.current(chapterNum);
          return [value, chapterSetter(chapterNum), isLoading];
        }
        return [dataValueFor(dataType, defaultValue), vi.fn(), false];
      },
    },
  );
}

/** One setter per chapter, kept across renders as the real hook keeps it, bound to its chapter. */
const chapterSetters = new Map<number, (usj: unknown) => unknown>();
function chapterSetter(chapterNum: number) {
  let setter = chapterSetters.get(chapterNum);
  if (!setter) {
    setter = (usj: unknown) => chapterUsjSave.current?.(chapterNum, usj);
    chapterSetters.set(chapterNum, setter);
  }
  return setter;
}

vi.mock('@papi/frontend', () => {
  // Any service the editor reaches for answers every call with a settled promise, so its effects run
  // without a backend. `then` is left undefined so the stand-in is never mistaken for a promise.
  const service: unknown = new Proxy(() => Promise.resolve(undefined), {
    get: (_target, property) => (property === 'then' ? undefined : service),
  });
  /** A network event that never fires; subscribing returns its unsubscriber. */
  const networkEvent = () => () => true;
  const papi: unknown = new Proxy(
    {},
    {
      get: (_target, property) => {
        if (property === 'contextKeys') return { set: mockContextKeysSet, remove: vi.fn() };
        if (property === 'localization') {
          return { getLocalizedStrings: mockGetLocalizedStrings };
        }
        if (property === 'notifications')
          return new Proxy(
            {},
            { get: (_t, method) => (method === 'send' ? notificationsSend : service) },
          );
        // A network event is subscribed to by calling it, so it must be a function, not a promise.
        if (property === 'network') return { getNetworkEvent: () => networkEvent };
        return service;
      },
    },
  );
  return {
    default: papi,
    logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
  };
});

vi.mock('@papi/frontend/react', () => ({
  useLocalizedStrings: (keys: string[]) => mockUseLocalizedStrings(keys),
  useProjectData: (...args: unknown[]) => {
    mockUseProjectData(...args);
    return dataHooks();
  },
  useData: () => dataHooks(),
  useEvaluatedMenu: (menu: unknown) => menu,
  useProjectDataProvider: (providerName: string) => projectDataProviders.get(providerName),
  useProjectSetting: (_projectId: unknown, key: string, defaultValue: unknown) => [
    projectSettings.has(key) ? projectSettings.get(key) : defaultValue,
    vi.fn(),
    vi.fn(),
    loadingProjectSettings.has(key),
  ],
  useSetting: (key: string, defaultValue: unknown) => [
    appSettings.has(key) ? appSettings.get(key) : defaultValue,
    vi.fn(),
    vi.fn(),
    false,
  ],
  useRecentScriptureRefs: () => ({ recentScriptureRefs: [], addRecentScriptureRef: vi.fn() }),
}));

/** A note op as the editor hands one out and takes one back, holding `text`. */
const noteOpWith = (text: string) => ({
  insert: { note: { style: 'f', caller: '+', contents: { ops: [{ insert: text }] } } },
});

vi.mock('platform-bible-react', async (importOriginal) => {
  const original = await importOriginal<typeof import('platform-bible-react')>();
  return {
    ...original,
    // The real hook builds an IntersectionObserver, which jsdom does not implement.
    useViewVisibility: () => true,
    // Wraps the real toolbar so a test can read the menu it was handed.
    TabToolbar: ({ projectMenuData, ...props }: Record<string, unknown>) => {
      toolbarProps.current = projectMenuData;
      return <original.TabToolbar projectMenuData={projectMenuData} {...props} />;
    },
    // Stands in for the note editor, which jsdom cannot type in. Like the real one in its inline
    // mode, it puts what it holds into the chapter when asked to and when it unmounts.
    FootnoteEditor: React.forwardRef(
      (
        {
          noteKey,
          parentEditorRef,
        }: Pick<
          React.ComponentProps<typeof original.FootnoteEditor>,
          'noteKey' | 'parentEditorRef'
        >,
        ref,
      ) => {
        const flushPendingEdits = React.useCallback(() => {
          const text = pendingRowEdit.current;
          pendingRowEdit.current = undefined;
          if (text !== undefined && noteKey)
            parentEditorRef?.current?.replaceEmbedUpdate(noteKey, [noteOpWith(text)]);
        }, [noteKey, parentEditorRef]);
        // The ref needs to start out with null for it to work as an element ref
        // eslint-disable-next-line no-null/no-null
        const noteTextRef = React.useRef<HTMLDivElement>(null);
        React.useImperativeHandle(ref, () => ({
          flushPendingEdits,
          focus: () => noteTextRef.current?.focus(),
          containsFocus: () =>
            !!noteTextRef.current && noteTextRef.current === document.activeElement,
        }));
        React.useLayoutEffect(() => flushPendingEdits, [flushPendingEdits]);
        return <div ref={noteTextRef} data-testid="note-row-editor" tabIndex={-1} />;
      },
    ),
  };
});

// Stub the editor so jsdom never needs to render it; everything else in the package stays real.
vi.mock('@eten-tech-foundation/platform-editor', async (importOriginal) => {
  const original = await importOriginal<typeof import('@eten-tech-foundation/platform-editor')>();
  return {
    ...original,
    Editorial: React.forwardRef((props: Record<string, unknown>, ref) => {
      editorProps.current = props;
      captureSelectionHandler(props.onSelectionChange);
      React.useImperativeHandle(ref, () => editorHandle.current);
      // The real editor wraps its content-editable in `.editor-container`; the web view scopes its
      // focus handling to that element.
      return (
        <div className="editor-container">
          <div data-testid="editorial" tabIndex={-1} />
        </div>
      );
    }),
  };
});

vi.mock('./editor-side-effects.utils', async (importOriginal) => {
  const original = await importOriginal<typeof import('./editor-side-effects.utils')>();
  return { ...original, notifyEditActionBlocked: mockNotifyEditActionBlocked };
});

// ---------------------------------------------------------------------------
// Import the component AFTER all mocks are set up.
// The file assigns to globalThis.webViewComponent as its side effect.
// ---------------------------------------------------------------------------
// Must follow vi.mock() calls so the side effect runs against the mock boundaries above.
// Vitest's hoisting ensures execution order is correct regardless of static position.
// eslint-disable-next-line import/first
import './platform-scripture-editor.web-view';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * WebViewProps for an editor tab on chapter 1 of `book` whose saved state carries
 * `unsupportedReason`, plus any other saved `state`. A key it does not carry reads as its default.
 */
function makeProps(
  unsupportedReason: string,
  state: Record<string, unknown> = {},
  book = 'GEN',
  chapterNum = 1,
): WebViewProps {
  // The object literal only provides the minimum props needed for testing — the double cast
  // avoids satisfying every optional field of WebViewProps.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return {
    id: 'editor-web-view-id',
    projectId: PROJECT_ID,
    title: 'Project',
    updateWebViewDefinition: vi.fn(),
    useWebViewState: vi.fn(
      // useWebViewState is generic (key → TState) but mocks can't express that genericity.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (key: string, defaultValue: any): [any, (val: any) => void, () => void] => {
        if (key === 'unsupportedReason') return [unsupportedReason, vi.fn(), vi.fn()];
        if (key in state) return [state[key], vi.fn(), vi.fn()];
        return [defaultValue, vi.fn(), vi.fn()];
      },
    ),
    useWebViewScrollGroupScrRef: vi.fn(() => [
      { book, chapterNum, verseNum: 1, versificationStr: 'English' },
      vi.fn(),
      undefined,
      vi.fn(),
    ]),
  } as unknown as WebViewProps;
}

/** Reads the component set by the web view file's side effect. */
function getEditorWebView(): React.ComponentType<WebViewProps> {
  // globalThis is a special interface; cast to Record<string, unknown> to access a property added at runtime.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return (globalThis as Record<string, unknown>)
    .webViewComponent as React.ComponentType<WebViewProps>;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  pendingRowEdit.current = undefined;
  mockUseProjectData.mockClear();
  mockNotifyEditActionBlocked.mockClear();
  chapterUsjValue.current = undefined;
  chapterUsjFor.current = undefined;
  chapterUsjSave.current = undefined;
  chapterSetters.clear();
  notificationsSend.mockClear();
  editorProps.current = undefined;
  editorHandle.current = undefined;
  captureSelectionHandler.mockClear();
  mockContextKeysSet.mockClear();
  projectDataProviders.clear();
  projectSettings.clear();
  loadingProjectSettings.clear();
  appSettings.clear();
  toolbarProps.current = undefined;
  webViewMenu.current = undefined;
  mockGetLocalizedStrings.mockReset();
  mockGetLocalizedStrings.mockImplementation(async ({ localizeKeys }: { localizeKeys: string[] }) =>
    Object.fromEntries(
      localizeKeys.map((key) => {
        if (key.includes('readonly_indicator')) return [key, '(Read-only)'];
        if (key.includes('editable_indicator')) return [key, '(Editable)'];
        return [key, '{editable} {projectName}'];
      }),
    ),
  );
  mockUseLocalizedStrings.mockReset();
  mockUseLocalizedStrings.mockImplementation(localizeWith(TRANSLATIONS));
  // The web view host supplies this global; the editor reads its persisted view type through it.
  vi.stubGlobal('getWebViewState', (_key: string, defaultValue: unknown) => defaultValue);
  // jsdom has no ResizeObserver, and the editor's resizable footnotes pane constructs one.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Scripture editor web view entry point', () => {
  it('shows why the project cannot be opened, and never asks for its text', () => {
    const EditorWebView = getEditorWebView();

    render(<EditorWebView {...makeProps(UNSUPPORTED_KEY)} />);

    expect(screen.getByText(UNSUPPORTED_SENTENCE)).toBeInTheDocument();
    expect(mockUseProjectData).not.toHaveBeenCalled();
  });

  it('opens the editor for a project with no reason', async () => {
    const EditorWebView = getEditorWebView();

    // The mounted editor's effects resolve their mocked PAPI calls and set state; letting them
    // settle inside `act` keeps those updates from landing outside it.
    await act(async () => {
      render(<EditorWebView {...makeProps('')} />);
    });

    expect(mockUseProjectData).toHaveBeenCalledWith('platformScripture.USJ_Chapter', PROJECT_ID);
    expect(screen.queryByText(UNSUPPORTED_SENTENCE)).not.toBeInTheDocument();
  });

  it('shows neither the editor nor a raw key while the reason is being localized', () => {
    mockUseLocalizedStrings.mockImplementation((keys: string[]) => [
      Object.fromEntries(keys.map((key) => [key, key])),
      true,
    ]);
    const EditorWebView = getEditorWebView();

    const { container } = render(<EditorWebView {...makeProps(UNSUPPORTED_KEY)} />);

    expect(mockUseProjectData).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain('%');
    // Positive control: the loading spinner rendered, so the empty text is not vacuous.
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('shows the generic reason when the reason has no translation', () => {
    mockUseLocalizedStrings.mockImplementation(localizeWith({ [GENERIC_KEY]: GENERIC_SENTENCE }));
    const EditorWebView = getEditorWebView();

    const { container } = render(<EditorWebView {...makeProps(UNSUPPORTED_KEY)} />);

    expect(screen.getByText(GENERIC_SENTENCE)).toBeInTheDocument();
    expect(container.textContent).not.toContain('%');
  });

  it('shows English text when nothing about the reason can be localized', () => {
    mockUseLocalizedStrings.mockImplementation(localizeWith({}));
    const EditorWebView = getEditorWebView();

    const { container } = render(<EditorWebView {...makeProps(UNSUPPORTED_KEY)} />);

    expect(screen.getByText(GENERIC_SENTENCE)).toBeInTheDocument();
    expect(container.textContent).not.toContain('%');
  });

  it('shows the generic reason for a saved value that is not a localize key', () => {
    const EditorWebView = getEditorWebView();

    render(<EditorWebView {...makeProps('not a key')} />);

    expect(screen.getByText(GENERIC_SENTENCE)).toBeInTheDocument();
    expect(screen.queryByText('not a key')).not.toBeInTheDocument();
  });
});

describe('Scripture editor when the backend refuses the project', () => {
  /** The chapter read's failure as the C# refusal delivers it over JSON-RPC. */
  const REFUSAL = newPlatformError(
    new Error(
      `JSON-RPC Request error (-32000): Project '${PROJECT_ID}' can't be opened in Platform.Bible: ${UNSUPPORTED_KEY} (PROJECT_OPEN_BLOCKED)`,
    ),
  );

  it('shows the reason instead of loading forever when the tab has no reason saved', async () => {
    chapterUsjValue.current = REFUSAL;
    const EditorWebView = getEditorWebView();

    await act(async () => {
      render(<EditorWebView {...makeProps('')} />);
    });

    // Positive control: the editor asked for the text, so the refusal is what it got back.
    expect(mockUseProjectData).toHaveBeenCalledWith('platformScripture.USJ_Chapter', PROJECT_ID);
    expect(screen.getByTestId('unsupported-project-message')).toHaveTextContent(
      UNSUPPORTED_SENTENCE,
    );
  });

  it('keeps loading for any other failure', async () => {
    chapterUsjValue.current = newPlatformError(new Error('Something else went wrong'));
    const EditorWebView = getEditorWebView();

    await act(async () => {
      render(<EditorWebView {...makeProps('')} />);
    });

    expect(mockUseProjectData).toHaveBeenCalledWith('platformScripture.USJ_Chapter', PROJECT_ID);
    expect(screen.queryByTestId('unsupported-project-message')).not.toBeInTheDocument();
  });
});

describe('Scripture editor "Add chapter number" on an empty book', () => {
  const ADD_CHAPTER_NUMBER_KEY = EMPTY_CHAPTER_VIEW_KEYS.ADD_CHAPTER_NUMBER_BUTTON_KEY;

  /**
   * An editor whose `insertFirstChapter` answers `isInserted`. Every other method the web view
   * reaches for is a no-op, so its effects run as they would against an editor showing nothing.
   */
  function makeEditorHandle(isInserted: boolean) {
    const insertFirstChapter = vi.fn(() => isInserted);
    const handle: unknown = new Proxy(
      {},
      {
        get: (_target, property) =>
          property === 'insertFirstChapter' ? insertFirstChapter : vi.fn(),
      },
    );
    editorHandle.current = handle;
    return insertFirstChapter;
  }

  /** Opens chapter 1 of `book`, which holds only its `\id` line. */
  async function renderEmptyBook(book: string) {
    chapterUsjValue.current = {
      type: 'USJ',
      version: '3.1',
      content: [{ type: 'book', marker: 'id', code: book }],
    };
    projectDataProviders.set('platformScripture.Versification', {
      getFinalVerseNumbersInBook: async () => [0, 31],
    });
    const EditorWebView = getEditorWebView();
    await act(async () => {
      render(<EditorWebView {...makeProps('', { isReadOnly: false }, book)} />);
    });
  }

  async function renderEmptyGenesis() {
    await renderEmptyBook('GEN');
    return screen.getByRole('button', { name: ADD_CHAPTER_NUMBER_KEY });
  }

  it('tells the user when the editor refuses the chapter, and accepts another click', async () => {
    const insertFirstChapter = makeEditorHandle(false);
    const button = await renderEmptyGenesis();

    fireEvent.click(button);
    fireEvent.click(button);

    expect(mockNotifyEditActionBlocked).toHaveBeenCalledTimes(2);
    // A refused insert must not leave the click marked in flight, or the second would be ignored.
    expect(insertFirstChapter).toHaveBeenCalledTimes(2);
  });

  it('ignores a second click while the first insert is on its way to the saved chapter', async () => {
    const insertFirstChapter = makeEditorHandle(true);
    const button = await renderEmptyGenesis();

    fireEvent.click(button);
    fireEvent.click(button);

    expect(insertFirstChapter).toHaveBeenCalledTimes(1);
    expect(insertFirstChapter).toHaveBeenCalledWith(31);
    expect(mockNotifyEditActionBlocked).not.toHaveBeenCalled();
  });

  it('offers no chapter number in a peripheral book, which never holds chapters', async () => {
    // The versification gives a peripheral book chapters and verses, so only the book stops it.
    await renderEmptyBook('FRT');

    // Positive control: the empty-chapter view is up, so the missing button is not vacuous.
    expect(screen.getByText(EMPTY_CHAPTER_VIEW_KEYS.MESSAGE_KEY)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ADD_CHAPTER_NUMBER_KEY })).not.toBeInTheDocument();
  });

  /** Turns the administrator's team lock on, for a user who may or may not lift it. */
  function lockForTeam(canUserLiftLock: boolean) {
    projectSettings.set('platformScripture.structureProtected', true);
    projectDataProviders.set('platformScripture.textConnectionSettings', {
      canUserWriteProjectTextConnectionSettings: async () => canUserLiftLock,
    });
  }

  it("keeps chapter 1 from being added under an administrator's team lock", async () => {
    lockForTeam(false);
    const insertFirstChapter = makeEditorHandle(true);
    const button = await renderEmptyGenesis();

    fireEvent.click(button);

    expect(button).toBeDisabled();
    expect(insertFirstChapter).not.toHaveBeenCalled();
  });

  it('lets an administrator who can lift the team lock add chapter 1 under it', async () => {
    lockForTeam(true);
    const insertFirstChapter = makeEditorHandle(true);
    const button = await renderEmptyGenesis();

    fireEvent.click(button);

    expect(insertFirstChapter).toHaveBeenCalledWith(31);
  });
});

describe('Scripture editor footnotes pane while the chapter is held back from the editor', () => {
  const ALLOW_INVISIBLE_KEY = 'platformScripture.allowInvisibleCharacters';

  /** A chapter with one footnote. */
  const chapterWithFootnote = {
    type: 'USJ',
    version: '3.1',
    content: [
      { type: 'book', marker: 'id', code: 'GEN' },
      { type: 'chapter', marker: 'c', number: '1' },
      {
        type: 'para',
        marker: 'p',
        content: [
          { type: 'verse', marker: 'v', number: '1' },
          'In the beginning',
          { type: 'note', marker: 'f', caller: '+', content: ['A footnote text'] },
        ],
      },
    ],
  };

  async function renderWithPaneOpen() {
    chapterUsjValue.current = chapterWithFootnote;
    const EditorWebView = getEditorWebView();
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(
        <EditorWebView {...makeProps('', { footnotesPaneVisible: true, isReadOnly: false })} />,
      );
    });
    return result;
  }

  it('lists no footnotes beside the spinner until the setting is read', async () => {
    loadingProjectSettings.add(ALLOW_INVISIBLE_KEY);

    await renderWithPaneOpen();

    // The editor is not mounted yet, so a row listed here could not be opened for editing.
    expect(screen.queryByTestId('editorial')).not.toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('lists the footnotes once the setting is read', async () => {
    await renderWithPaneOpen();

    // Positive control: the same chapter and pane list its footnote when nothing is held back.
    expect(screen.getByTestId('editorial')).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});

describe('Scripture editor while the invisible-characters setting cannot be read', () => {
  const ALLOW_INVISIBLE_KEY = 'platformScripture.allowInvisibleCharacters';
  const BANNER_KEY = '%webView_platformScriptureEditor_settingUnreadable_withheld_banner%';

  const chapterWithFootnote = {
    type: 'USJ',
    version: '3.1',
    content: [
      { type: 'book', marker: 'id', code: 'GEN' },
      { type: 'chapter', marker: 'c', number: '1' },
      {
        type: 'para',
        marker: 'p',
        content: [
          { type: 'verse', marker: 'v', number: '1' },
          'a~b',
          { type: 'note', marker: 'f', caller: '+', content: ['A footnote text'] },
        ],
      },
    ],
  };

  const EditorWebView = getEditorWebView();
  /** A new element each time, so a rerender is not skipped for identical props. */
  const webViewElement = () => (
    <EditorWebView {...makeProps('', { footnotesPaneVisible: true, isReadOnly: false })} />
  );

  it('shows the banner and no editor or footnote rows, then mounts the editor once it is read', async () => {
    chapterUsjValue.current = chapterWithFootnote;
    projectSettings.set(ALLOW_INVISIBLE_KEY, newPlatformError('project unavailable'));
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(webViewElement());
    });

    expect(screen.queryByTestId('editorial')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(BANNER_KEY);
    expect(screen.queryByRole('option')).not.toBeInTheDocument();

    projectSettings.set(ALLOW_INVISIBLE_KEY, true);
    await act(async () => {
      result?.rerender(webViewElement());
    });

    expect(screen.getByTestId('editorial')).toBeInTheDocument();
    expect(screen.queryByText(BANNER_KEY)).not.toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});

describe('Scripture editor "Change footnote pane location" request', () => {
  const chapterWithFootnote = {
    type: 'USJ',
    version: '3.1',
    content: [
      { type: 'book', marker: 'id', code: 'GEN' },
      { type: 'chapter', marker: 'c', number: '1' },
      {
        type: 'para',
        marker: 'p',
        content: [
          { type: 'verse', marker: 'v', number: '1' },
          'In the beginning',
          { type: 'note', marker: 'f', caller: '+', content: ['A footnote text'] },
        ],
      },
    ],
  };

  /** Every write the web view made to its web-view state, in order, as `[key, value]`. */
  let stateWrites: [string, unknown][] = [];

  beforeEach(() => {
    stateWrites = [];
  });

  /**
   * Props whose web-view state is kept per key across renders, starting from `initialState`, and
   * whose writes are recorded in {@link stateWrites}.
   */
  function makeStatefulProps(initialState: Record<string, unknown>): WebViewProps {
    const props = makeProps('', initialState);
    return {
      ...props,
      // useWebViewState is generic (key → TState) but this stand-in can't express that genericity.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      useWebViewState: (key: string, defaultValue: any) => {
        const [value, setValue] = React.useState(
          key in initialState ? initialState[key] : defaultValue,
        );
        return [
          value,
          (stateValue: unknown) => {
            stateWrites.push([key, stateValue]);
            setValue(stateValue);
          },
          () => setValue(defaultValue),
        ];
      },
    };
  }

  async function requestLocationChange() {
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', { data: { method: 'changeFootnotesPaneLocation' } }),
      );
    });
  }

  it('opens a hidden footnotes pane in the new position', async () => {
    chapterUsjValue.current = chapterWithFootnote;
    const EditorWebView = getEditorWebView();
    await act(async () => {
      render(
        <EditorWebView
          {...makeStatefulProps({ footnotesPaneVisible: false, isReadOnly: false })}
        />,
      );
    });
    // Positive control: the pane starts closed, so its footnote row is not listed.
    expect(screen.getByTestId('editorial')).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();

    await requestLocationChange();

    expect(screen.getAllByRole('option')).toHaveLength(1);
    // The pane starts at the bottom (the default), so it opens beside the text.
    expect(stateWrites).toContainEqual(['footnotesPanePosition', 'trailing']);
  });

  it('keeps a shown footnotes pane open', async () => {
    chapterUsjValue.current = chapterWithFootnote;
    const EditorWebView = getEditorWebView();
    await act(async () => {
      render(
        <EditorWebView {...makeStatefulProps({ footnotesPaneVisible: true, isReadOnly: false })} />,
      );
    });
    expect(screen.getAllByRole('option')).toHaveLength(1);

    await requestLocationChange();

    expect(screen.getAllByRole('option')).toHaveLength(1);
  });
});

const HAS_SELECTION_KEY = 'platformScriptureEditor.webView.editor-web-view-id.hasSelection';
const selectionStart = { jsonPath: '$.content[2].content[1]', offset: 0 };
const selectionRange = { start: selectionStart, end: { ...selectionStart, offset: 5 } };

const chapterWithText = {
  type: 'USJ',
  version: '3.1',
  content: [
    { type: 'book', marker: 'id', code: 'GEN' },
    { type: 'chapter', marker: 'c', number: '1' },
    {
      type: 'para',
      marker: 'p',
      content: [{ type: 'verse', marker: 'v', number: '1' }, 'In the beginning'],
    },
  ],
};

/** The values published for the hasSelection key, in order. */
const publishedValues = () =>
  mockContextKeysSet.mock.calls
    .filter(([key]) => key === HAS_SELECTION_KEY)
    .map(([, value]) => value);

describe('Scripture editor hasSelection context key', () => {
  const EditorWebViewUnderTest = getEditorWebView();
  const webViewElement = (chapterNum = 1) => (
    <EditorWebViewUnderTest {...makeProps('', { isReadOnly: false }, 'GEN', chapterNum)} />
  );

  const selectInEditor = async (selection: unknown) => {
    await act(async () => {
      const handler = captureSelectionHandler.mock.lastCall?.[0];
      expect(handler).toBeInstanceOf(Function);
      if (typeof handler === 'function') await handler(selection);
    });
  };

  it('publishes hasSelection true for a selectionRange and keeps it when the editor reports no selection on blur', async () => {
    chapterUsjValue.current = chapterWithText;
    await act(async () => {
      render(webViewElement());
    });
    // Positive control: the key starts false.
    expect(publishedValues()).toEqual([false]);

    await selectInEditor(selectionRange);
    await selectInEditor(undefined);

    expect(publishedValues()).toEqual([false, true]);
  });

  it('publishes hasSelection false when a later selection is a caret, writing only on a flip', async () => {
    chapterUsjValue.current = chapterWithText;
    await act(async () => {
      render(webViewElement());
    });

    await selectInEditor(selectionRange);
    await selectInEditor({ start: selectionStart, end: { ...selectionStart, offset: 7 } });
    await selectInEditor({ start: selectionStart });

    expect(publishedValues()).toEqual([false, true, false]);
  });

  it('publishes hasSelection false after a chapter change', async () => {
    chapterUsjValue.current = chapterWithText;
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(webViewElement(1));
    });
    await selectInEditor(selectionRange);
    expect(publishedValues()).toEqual([false, true]);

    await act(async () => {
      result?.rerender(webViewElement(2));
    });

    expect(publishedValues()).toEqual([false, true, false]);
  });

  it('publishes hasSelection false when new text from outside replaces the open chapter', async () => {
    // A mounted editor, so incoming text is applied to it; every method is a no-op.
    const setUsj = vi.fn();
    editorHandle.current = new Proxy(
      {},
      { get: (_target, property) => (property === 'setUsj' ? setUsj : vi.fn()) },
    );
    chapterUsjValue.current = chapterWithText;
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(webViewElement(1));
    });
    await selectInEditor(selectionRange);
    // Positive control: the same chapter re-rendered with the same text keeps the key on.
    await act(async () => {
      result?.rerender(webViewElement(1));
    });
    expect(publishedValues()).toEqual([false, true]);
    const setUsjCallsBeforeUpdate = setUsj.mock.calls.length;

    // A background update of the same chapter, such as an in-place resource update.
    chapterUsjValue.current = {
      ...chapterWithText,
      content: [
        ...chapterWithText.content,
        {
          type: 'para',
          marker: 'p',
          content: [{ type: 'verse', marker: 'v', number: '2' }, 'More'],
        },
      ],
    };
    await act(async () => {
      result?.rerender(webViewElement(1));
    });

    // The update really replaced the editor's content.
    expect(setUsj.mock.calls.length).toBeGreaterThan(setUsjCallsBeforeUpdate);
    expect(publishedValues()).toEqual([false, true, false]);
  });
});

describe('Scripture editor hasSelection context key across a view switch', () => {
  it('publishes hasSelection false after the Scripture view type changes', async () => {
    // Switching between Standard and Formatted view only takes effect in Power mode.
    appSettings.set('platform.interfaceMode', 'power');
    chapterUsjValue.current = chapterWithText;
    const EditorWebView = getEditorWebView();
    const elementFor = (viewType: string) => (
      <EditorWebView {...makeProps('', { isReadOnly: false, viewType })} />
    );
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(elementFor('standard'));
    });
    await act(async () => {
      const handler = captureSelectionHandler.mock.lastCall?.[0];
      expect(handler).toBeInstanceOf(Function);
      if (typeof handler === 'function') await handler(selectionRange);
    });
    expect(publishedValues().at(-1)).toBe(true);

    await act(async () => {
      result?.rerender(elementFor('formatted'));
    });

    expect(publishedValues().at(-1)).toBe(false);
  });
});

describe('Scripture editor resource wiring', () => {
  const TITLE_KEY = '%test_editor_title_format%';

  /** Props for a read-only tab whose saved title format asks for the read-only indicator. */
  const titleProps = () => makeProps('', { isReadOnly: true, unformattedTitle: TITLE_KEY });

  const renderTab = async (props: WebViewProps) => {
    const EditorWebView = getEditorWebView();
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(<EditorWebView {...props} />);
    });
    return result;
  };

  const rerenderTab = async (
    result: ReturnType<typeof render> | undefined,
    props: WebViewProps,
  ) => {
    const EditorWebView = getEditorWebView();
    await act(async () => {
      result?.rerender(<EditorWebView {...props} />);
    });
  };

  it('leaves the tab title alone until the published setting is read, then sets the short name alone', async () => {
    projectSettings.set('platform.name', 'engWEBUS');
    loadingProjectSettings.add('platform.isPublished');
    const props = titleProps();

    const result = await renderTab(props);
    // Held back while platform.isPublished loads; the same props send the title once it settles
    // (below).
    expect(props.updateWebViewDefinition).not.toHaveBeenCalled();

    loadingProjectSettings.delete('platform.isPublished');
    projectSettings.set('platform.isPublished', true);
    await rerenderTab(result, props);

    expect(props.updateWebViewDefinition).toHaveBeenCalledWith({ title: 'engWEBUS' });
    // The tab has no icon yet, so the resource's book icon is sent separately.
    expect(props.updateWebViewDefinition).toHaveBeenCalledWith({ iconName: 'book-open' });
    expect(props.updateWebViewDefinition).toHaveBeenCalledTimes(2);
  });

  it('keeps the read-only indicator in the title of a read-only project', async () => {
    projectSettings.set('platform.name', 'engWEBUS');
    projectSettings.set('platform.isPublished', false);
    const props = titleProps();

    await renderTab(props);

    expect(props.updateWebViewDefinition).toHaveBeenCalledWith({ title: '(Read-only) engWEBUS' });
  });

  /** The `iconName` values sent through `updateWebViewDefinition`, in call order. */
  const sentIconNames = (props: WebViewProps) =>
    vi
      .mocked(props.updateWebViewDefinition)
      .mock.calls.filter(([update]) => 'iconName' in update)
      .map(([update]) => update.iconName);

  it('gives a resource tab the book icon once the published setting is read', async () => {
    loadingProjectSettings.add('platform.isPublished');
    const props: WebViewProps = { ...makeProps(''), iconName: undefined };

    const result = await renderTab(props);
    expect(sentIconNames(props)).toEqual([]);

    loadingProjectSettings.delete('platform.isPublished');
    projectSettings.set('platform.isPublished', true);
    await rerenderTab(result, props);

    expect(sentIconNames(props)).toEqual(['book-open']);
  });

  it('sends no icon to a resource tab that already shows the book icon', async () => {
    projectSettings.set('platform.name', 'engWEBUS');
    projectSettings.set('platform.isPublished', true);
    const props: WebViewProps = { ...titleProps(), iconName: 'book-open' };

    await renderTab(props);

    // Positive control: the tab is read as a resource, as its title without "(Read-only)" shows.
    expect(props.updateWebViewDefinition).toHaveBeenCalledWith({ title: 'engWEBUS' });
    expect(sentIconNames(props)).toEqual([]);
  });

  it('never takes the book icon away from a tab, for a project or when the setting cannot be read', async () => {
    projectSettings.set('platform.isPublished', false);
    const projectProps: WebViewProps = { ...makeProps(''), iconName: 'book-open' };
    const projectResult = await renderTab(projectProps);
    expect(sentIconNames(projectProps)).toEqual([]);
    projectResult?.unmount();

    projectSettings.set('platform.isPublished', newPlatformError('project unavailable'));
    const failedProps: WebViewProps = { ...makeProps(''), iconName: 'book-open' };
    await renderTab(failedProps);
    expect(sentIconNames(failedProps)).toEqual([]);

    // Positive control: a resource tab without the icon does get one under the same props.
    projectSettings.set('platform.isPublished', true);
    const resourceProps: WebViewProps = { ...makeProps(''), iconName: undefined };
    await renderTab(resourceProps);
    expect(sentIconNames(resourceProps)).toEqual(['book-open']);
  });

  beforeEach(() => {
    webViewMenu.current = {
      topMenu: {
        columns: { 'platform.app': { label: 'Project', order: 1 } },
        groups: {},
        items: [],
      },
      includeDefaults: true,
      contextMenu: undefined,
    };
  });

  /** Reads `value[key]` when `value` is an object that has it. */
  const read = (value: unknown, key: string): unknown =>
    value && typeof value === 'object' && key in value
      ? Object.entries(value).find(([k]) => k === key)?.[1]
      : undefined;

  const projectColumnLabel = () =>
    read(read(read(toolbarProps.current, 'columns'), 'platform.app'), 'label');

  it('names the menu heading after the resource short name', async () => {
    projectSettings.set('platform.name', 'engWEBUS');
    projectSettings.set('platform.isPublished', true);

    await renderTab(makeProps('', { isReadOnly: true }));

    expect(projectColumnLabel()).toBe('engWEBUS');
  });

  it('keeps the original menu heading for a project', async () => {
    projectSettings.set('platform.name', 'engWEBUS');
    projectSettings.set('platform.isPublished', false);

    await renderTab(makeProps('', { isReadOnly: true }));

    expect(projectColumnLabel()).toBe('Project');
  });
});

describe('Scripture editor when its latest edits cannot be saved', () => {
  const EDITS_LOST_KEY = '%webView_platformScriptureEditor_error_editsLost_format%';
  const EDITS_REPLACED_KEY = '%webView_platformScriptureEditor_error_editsReplacedByUpdate_format%';
  /** Longer than the editor's save debounce, so a pending save has fired after it. */
  const LONGER_THAN_SAVE_DEBOUNCE_MS = 800;

  // The save debounce and the ownership window are timer and clock driven; faking them runs a
  // debounce out without waiting for it. Promises and microtasks stay real.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Runs the clock past the save debounce, so a pending save has fired. */
  async function waitForSaveDebounce() {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LONGER_THAN_SAVE_DEBOUNCE_MS);
    });
  }

  function chapterText(chapterNum: number, text: string) {
    return {
      type: 'USJ',
      version: '3.1',
      content: [
        { type: 'book', marker: 'id', code: 'GEN' },
        { type: 'chapter', marker: 'c', number: `${chapterNum}` },
        { type: 'para', marker: 'p', content: [{ type: 'verse', marker: 'v', number: '1' }, text] },
      ],
    };
  }

  /** The text of verse 1 in a chapter built by {@link chapterText}. */
  function verseText(usj: unknown) {
    return JSON.stringify(usj ?? '').match(/"number":"1"\},"([^"]*)"/)?.[1];
  }

  /**
   * Opens GEN 1 in an unfocused editor whose saves stay in flight until the test finishes them.
   * `delivered` holds each chapter the backend has delivered; while the selected chapter is not
   * there yet, the subscription goes on delivering the last chapter it had, as the real data hook
   * does while the next one loads.
   */
  async function setUp(state: Record<string, unknown> = {}) {
    mockUseLocalizedStrings.mockImplementation(
      localizeWith({
        ...TRANSLATIONS,
        [EDITS_LOST_KEY]: 'Not saved: {book} {chapter}',
        [EDITS_REPLACED_KEY]: 'Changed outside: {book} {chapter}',
      }),
    );
    vi.mocked(logger.warn).mockClear();
    vi.mocked(logger.debug).mockClear();

    const scrRef = { book: 'GEN', chapterNum: 1, verseNum: 1, versificationStr: 'English' };
    const delivered = new Map<number, unknown>([[1, chapterText(1, 'In the beginning')]]);
    let lastDelivered = delivered.get(1);
    chapterUsjFor.current = (chapterNum) => {
      const usj = delivered.get(chapterNum);
      if (usj === undefined) return [lastDelivered, true];
      lastDelivered = usj;
      return [usj, false];
    };

    const saves: {
      chapterNum: number;
      usj: unknown;
      finish: (result: boolean) => void;
      reject: (error: Error) => void;
    }[] = [];
    chapterUsjSave.current = (chapterNum, usj) =>
      new Promise<boolean>((resolve, reject) => {
        saves.push({ chapterNum, usj, finish: resolve, reject });
      });

    let editorUsj: unknown;
    let isEditorFocused = false;
    editorHandle.current = new Proxy(
      {},
      {
        get: (_target, property) => {
          if (property === 'getUsj') return () => editorUsj;
          if (property === 'setUsj')
            return (usj: unknown) => {
              editorUsj = usj;
            };
          if (property === 'isFocused') return () => isEditorFocused;
          return vi.fn();
        },
      },
    );

    const props = makeProps('', { isReadOnly: false, ...state });
    vi.mocked(props.useWebViewScrollGroupScrRef).mockImplementation(() => [
      { ...scrRef },
      vi.fn(),
      undefined,
      vi.fn(),
      undefined,
    ]);
    const EditorWebView = getEditorWebView();
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(<EditorWebView {...props} />);
    });
    const rerender = async () => {
      await act(async () => {
        result?.rerender(<EditorWebView {...props} />);
      });
    };

    /** The user's edit, as the editor reports it: `usj` is the whole document it now holds. */
    const edit = (usj: unknown) => {
      act(() => {
        editorUsj = usj;
        // The stubbed editor hands its props through; `onUsjChange` is the web view's handler.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        const onUsjChange = editorProps.current?.onUsjChange as (
          usj: unknown,
          ops: unknown[],
          source: string,
        ) => void;
        onUsjChange(editorUsj, [], 'local');
      });
    };

    return {
      saves,
      delivered,
      unmount: () => result?.unmount(),
      /** The user's edit to verse 1 of GEN 1, as the editor reports it. */
      type: (text: string) => edit(chapterText(1, text)),
      edit,
      /** What the editor holds now, including anything the web view put back into it. */
      editorUsj: () => editorUsj,
      blurWindow: () => {
        act(() => {
          window.dispatchEvent(new Event('blur'));
        });
      },
      /** Gives the editor focus, so it claims the chapter while the user types in it. */
      focus: () => {
        isEditorFocused = true;
      },
      /** Takes focus away from the editor, as focus moving to another control does. */
      unfocus: () => {
        isEditorFocused = false;
      },
      goToChapter: async (chapterNum: number) => {
        scrRef.chapterNum = chapterNum;
        await rerender();
      },
      deliver: async (chapterNum: number, usj: unknown) => {
        delivered.set(chapterNum, usj);
        await rerender();
      },
      /** Lets a save in flight come back, and the editor act on its result. */
      finishSave: async (index: number) => {
        await act(async () => {
          saves[index].finish(true);
        });
      },
      /** Lets a save in flight come back refused by the backend with `message`. */
      rejectSave: async (index: number, message: string) => {
        await act(async () => {
          saves[index].reject(new Error(message));
        });
      },
    };
  }

  /** The notifications sent that tell the user their latest edits were not saved. */
  function lostEditsNotices() {
    return notificationsSend.mock.calls
      .map((call: unknown[]) => call[0])
      .filter(
        (notice) =>
          notice instanceof Object &&
          'message' in notice &&
          typeof notice.message === 'string' &&
          /^(Not saved|Changed outside):/.test(notice.message),
      );
  }

  function lostEditsWarnings() {
    return vi
      .mocked(logger.warn)
      .mock.calls.filter(([message]) =>
        String(message).includes('before its latest edits were saved'),
      );
  }

  /** Types in GEN 1 and sends it, then types more, which is held back behind that save. */
  async function holdBackEditsBehindARunningSave(editor: Awaited<ReturnType<typeof setUp>>) {
    editor.type('In the beginning God');
    editor.blurWindow();
    editor.type('In the beginning God created');
    editor.blurWindow();
    // Positive controls: one save is in flight, and the second was held back behind it.
    expect(editor.saves).toHaveLength(1);
    expect(vi.mocked(logger.debug)).toHaveBeenCalledWith(
      expect.stringContaining('waiting for the save of GEN|1|'),
    );
  }

  it('says nothing about a held-back save while the editor stays on the chapter, and sends it once the running save comes back', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);

    await editor.finishSave(0);
    // The running save's update: what it sent, back from the backend.
    await editor.deliver(1, chapterText(1, 'In the beginning God'));

    expect(editor.saves).toHaveLength(2);
    expect(verseText(editor.saves[1].usj)).toBe('In the beginning God created');
    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('reports nothing on leaving the chapter once the held-back edits have been sent', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);
    await editor.finishSave(0);
    await editor.deliver(1, chapterText(1, 'In the beginning God'));
    expect(editor.saves).toHaveLength(2);

    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));

    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('warns and notifies once, naming the chapter, when the editor leaves it with edits held back', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);

    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    editor.unmount();

    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([
      expect.objectContaining({ message: 'Not saved: GEN 1', webViewId: 'editor-web-view-id' }),
    ]);
  });

  it('notifies once, outside the closing editor, when the page goes away with edits held back', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);

    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    // The page's teardown unmounts the editor after `pagehide`; that must not report again.
    editor.unmount();

    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([
      expect.objectContaining({ message: 'Not saved: GEN 1', webViewId: undefined }),
    ]);
  });

  it('notifies once when the editor closes without the page going away while an edit still waits behind a running save', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');
    editor.blurWindow();
    // Not flushed: this edit is still waiting for the save debounce when the editor closes.
    editor.type('In the beginning God created');
    // Positive control: only the first save has been sent.
    expect(editor.saves).toHaveLength(1);

    editor.unmount();

    expect(editor.saves).toHaveLength(1);
    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([expect.objectContaining({ message: 'Not saved: GEN 1' })]);
  });

  it('sends waiting edits as soon as focus leaves the editor for another control in its web view', async () => {
    const editor = await setUp();
    const editorElement = screen.getByTestId('editorial');
    const outside = document.createElement('button');
    document.body.append(outside);
    try {
      editor.type('In the beginning God');

      // Control: focus moving within the editor's own area sends nothing yet.
      fireEvent.focusOut(editorElement, { relatedTarget: editorElement.parentElement });
      expect(editor.saves).toHaveLength(0);

      fireEvent.focusOut(editorElement, { relatedTarget: outside });

      expect(editor.saves).toHaveLength(1);
      expect(verseText(editor.saves[0].usj)).toBe('In the beginning God');
    } finally {
      outside.remove();
    }
  });

  // The debug line is how a support log shows that leaving the editor sent its edits, so it is
  // written exactly when a save went out.
  it('logs the waiting save sent when the window loses focus, and nothing when none was waiting', async () => {
    const editor = await setUp();
    const flushedLine = expect.stringContaining("Flushed the editor's waiting save");

    // Control: nothing was typed, so nothing is sent or logged.
    editor.blurWindow();
    expect(editor.saves).toHaveLength(0);
    expect(vi.mocked(logger.debug)).not.toHaveBeenCalledWith(flushedLine);

    editor.type('In the beginning God');
    editor.blurWindow();

    expect(editor.saves).toHaveLength(1);
    expect(vi.mocked(logger.debug)).toHaveBeenCalledWith(
      "Flushed the editor's waiting save: the window lost focus",
    );
  });

  // Why this save must not count as typing: `isUserEditing` in `saveUsjToPdpIfUpdated`.
  it('corrects a mistyped chapter number and says so when focus leaves the editor right after it', async () => {
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const editor = await setUp();
    const editorElement = screen.getByTestId('editorial');
    const outside = document.createElement('button');
    document.body.append(outside);
    try {
      editor.focus();
      // `\c 1` retyped as `\c 15`; the rest is what the backend already has.
      editor.edit(chapterText(15, 'In the beginning'));
      editor.unfocus();

      fireEvent.focusOut(editorElement, { relatedTarget: outside });

      expect(vi.mocked(logger.debug)).toHaveBeenCalledWith(
        "Flushed the editor's waiting save: focus left the editor",
      );
      expect(editor.editorUsj()).toEqual(chapterText(1, 'In the beginning'));
      expect(notificationsSend).toHaveBeenCalledWith(
        expect.objectContaining({
          notificationId: expect.stringContaining('chapter-marker-corrected'),
        }),
      );
    } finally {
      outside.remove();
      hasFocus.mockRestore();
    }
  });

  // A click into a footnotes-pane row: the editor's `focusout` comes before the pane's `focusin`, so
  // the save it sends runs while neither has focus. The number mistyped in the editor is corrected
  // then, before the user types in the row. It pins the correction only: the editor can still take
  // focus back from the row (TODO(PT-5122)), so a fix for that extends this test.
  it('corrects a mistyped chapter number when focus moves from the editor into the footnotes pane', async () => {
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const editor = await setUp({ footnotesPaneVisible: true });
    const editorElement = screen.getByTestId('editorial');
    const pane = document.querySelector<HTMLElement>('[data-footnotes-pane]');
    try {
      if (!pane) throw new Error('The footnotes pane did not render');
      editor.focus();
      editor.edit(chapterText(15, 'In the beginning'));
      editor.unfocus();

      fireEvent.focusOut(editorElement, { relatedTarget: pane });
      fireEvent.focusIn(pane);

      expect(editor.editorUsj()).toEqual(chapterText(1, 'In the beginning'));
      expect(notificationsSend).toHaveBeenCalledWith(
        expect.objectContaining({
          notificationId: expect.stringContaining('chapter-marker-corrected'),
        }),
      );
    } finally {
      hasFocus.mockRestore();
    }
  });

  // A save can run mid-typing: when a running save's update comes back, the editor sends whatever
  // it holds by then. Typing in a footnotes-pane row is typing in this document too, so a
  // chapter-marker correction must not replace the document under the row being edited.
  it('leaves a mistyped chapter number on screen while the user is typing in the footnotes pane', async () => {
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const editor = await setUp({ footnotesPaneVisible: true });
    const pane = document.querySelector<HTMLElement>('[data-footnotes-pane]');
    try {
      if (!pane) throw new Error('The footnotes pane did not render');
      editor.type('In the beginning God');
      editor.blurWindow();
      // Positive control: a save is in flight, so the next one waits for its update.
      expect(editor.saves).toHaveLength(1);

      fireEvent.focusIn(pane);
      editor.edit(chapterText(15, 'In the beginning God created'));
      await editor.finishSave(0);
      await editor.deliver(1, chapterText(1, 'In the beginning God'));

      // Positive control: the update did send what the editor held, corrected.
      expect(editor.saves).toHaveLength(2);
      expect(editor.saves[1].usj).toEqual(chapterText(1, 'In the beginning God created'));
      expect(editor.editorUsj()).toEqual(chapterText(15, 'In the beginning God created'));
      expect(vi.mocked(logger.debug)).toHaveBeenCalledWith(
        expect.stringContaining('the user is still editing'),
      );
    } finally {
      hasFocus.mockRestore();
    }
  });

  // The same, typing in the editor itself: the editor's own focus is what says the keys still
  // come here.
  it('leaves a mistyped chapter number on screen while the user is typing in the editor', async () => {
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    const editor = await setUp();
    try {
      editor.type('In the beginning God');
      editor.blurWindow();
      // Positive control: a save is in flight, so the next one waits for its update.
      expect(editor.saves).toHaveLength(1);

      editor.focus();
      editor.edit(chapterText(15, 'In the beginning God created'));
      await editor.finishSave(0);
      await editor.deliver(1, chapterText(1, 'In the beginning God'));

      // Positive control: the update did send what the editor held, corrected.
      expect(editor.saves).toHaveLength(2);
      expect(editor.saves[1].usj).toEqual(chapterText(1, 'In the beginning God created'));
      expect(editor.editorUsj()).toEqual(chapterText(15, 'In the beginning God created'));
    } finally {
      hasFocus.mockRestore();
    }
  });

  it('sends waiting edits as soon as focus moves from the editor to another part of its container, such as the footnotes pane', async () => {
    const editor = await setUp();
    const editorElement = screen.getByTestId('editorial');
    const editorArea = editorElement.closest('.editor-container');
    const pane = document.createElement('button');
    editorArea?.after(pane);
    try {
      // Positive control: the pane sits in the same container as the editor but outside its area.
      expect(editorArea?.parentElement?.contains(pane)).toBe(true);
      expect(editorArea?.contains(pane)).toBe(false);
      editor.type('In the beginning God');

      fireEvent.focusOut(editorElement, { relatedTarget: pane });

      expect(editor.saves).toHaveLength(1);
      expect(verseText(editor.saves[0].usj)).toBe('In the beginning God');
    } finally {
      pane.remove();
    }
  });

  it('sends waiting edits as soon as focus leaves the footnotes pane', async () => {
    const editor = await setUp({ footnotesPaneVisible: true });
    const pane = document.querySelector<HTMLElement>('[data-footnotes-pane]');
    const paneButton = pane?.querySelector('button');
    const outside = document.createElement('button');
    document.body.append(outside);
    try {
      if (!pane || !paneButton) throw new Error('The footnotes pane did not render');
      fireEvent.focusIn(pane);
      editor.type('In the beginning God');

      // Control: focus moving within the pane sends nothing yet.
      fireEvent.focusOut(pane, { relatedTarget: paneButton });
      expect(editor.saves).toHaveLength(0);

      fireEvent.focusOut(pane, { relatedTarget: outside });

      expect(editor.saves).toHaveLength(1);
      expect(verseText(editor.saves[0].usj)).toBe('In the beginning God');
    } finally {
      outside.remove();
    }
  });

  it('throws waiting edits away, saying the chapter was changed outside, when an update arrives without the claim', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');

    // An unfocused editor has no claim, so this change made outside it replaces the editor.
    await editor.deliver(1, chapterText(1, 'In the beginning, Find replaced this'));
    await waitForSaveDebounce();

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsNotices()).toEqual([
      expect.objectContaining({ message: 'Changed outside: GEN 1' }),
    ]);
  });

  it('says nothing when the user types and then types back the original text before the save fires, and an update arrives without the claim', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');
    editor.type('In the beginning');

    await editor.deliver(1, chapterText(1, 'In the beginning, Find replaced this'));
    await waitForSaveDebounce();

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('says nothing when an update arrives without the claim that already holds exactly what the user typed', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');

    await editor.deliver(1, chapterText(1, 'In the beginning God'));
    await waitForSaveDebounce();

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  // The editor holds off typing, pasting and the like while the next chapter loads, but an edit
  // that does not come through its own keyboard, such as one from the footnotes pane, still lands.
  it('reports an edit that reaches the chapter being left while the next one loads', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');

    await waitForSaveDebounce();
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsNotices()).toEqual([
      expect.objectContaining({ message: 'Not saved: GEN 1', severity: 'error', duration: 0 }),
    ]);
  });

  it('reports once when edits keep reaching the chapter being left, each save refused', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');
    await waitForSaveDebounce();
    // Positive control: the first save was refused, and is not reported while the editor still
    // shows the chapter.
    expect(vi.mocked(logger.debug)).toHaveBeenCalledWith(
      expect.stringContaining('the editor has not loaded that chapter yet'),
    );
    expect(lostEditsNotices()).toHaveLength(0);
    editor.type('In the beginning God created');
    await waitForSaveDebounce();
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([expect.objectContaining({ message: 'Not saved: GEN 1' })]);
  });

  it('reports once when an edit is still waiting to save as the next chapter arrives after a refused one', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');
    await waitForSaveDebounce();
    expect(vi.mocked(logger.debug)).toHaveBeenCalledWith(
      expect.stringContaining('the editor has not loaded that chapter yet'),
    );
    editor.type('In the beginning God created');
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    await waitForSaveDebounce();

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([expect.objectContaining({ message: 'Not saved: GEN 1' })]);
  });

  it('reports an edit still waiting to save when the next chapter arrives, naming the chapter being left', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    await waitForSaveDebounce();

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([expect.objectContaining({ message: 'Not saved: GEN 1' })]);
  });

  it('reports nothing on leaving the chapter after a save that carries what the running save sends', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');
    editor.blurWindow();
    expect(editor.saves).toHaveLength(1);
    // The editor still holds exactly what the running save sends: the save it triggers holds
    // nothing back.
    editor.type('In the beginning God');
    editor.blurWindow();
    expect(editor.saves).toHaveLength(1);

    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    editor.unmount();

    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('reports nothing on leaving the chapter when a focused editor gets an earlier save back while a later one runs, and both reach the backend', async () => {
    const editor = await setUp();
    editor.focus();
    editor.type('In the beginning God');
    await waitForSaveDebounce();
    await editor.finishSave(0);
    editor.type('In the beginning God created');
    await waitForSaveDebounce();
    expect(editor.saves).toHaveLength(2);

    // The first save's update arrives while the second save is still running.
    await editor.deliver(1, chapterText(1, 'In the beginning God'));
    await editor.finishSave(1);
    await editor.deliver(1, chapterText(1, 'In the beginning God created'));
    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    editor.unmount();

    expect(editor.saves.map((save) => verseText(save.usj))).toEqual([
      'In the beginning God',
      'In the beginning God created',
    ]);
    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('reports nothing when the user leaves the chapter with edits held back and comes back before the next chapter loads', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);

    await editor.goToChapter(2);
    await editor.goToChapter(1);
    await editor.finishSave(0);
    await editor.deliver(1, chapterText(1, 'In the beginning God'));
    await editor.finishSave(1);

    expect(editor.saves.map((save) => verseText(save.usj))).toEqual([
      'In the beginning God',
      'In the beginning God created',
    ]);
    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('takes its own save back from the backend when the user returns to the chapter before that save lands', async () => {
    const editor = await setUp();
    editor.focus();
    editor.type('In the beginning God');
    // Leaving sends the waiting save, which is still running when the user comes back.
    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    await editor.goToChapter(1);
    expect(editor.saves).toHaveLength(1);

    await editor.finishSave(0);
    await editor.deliver(1, chapterText(1, 'In the beginning God'));

    // The editor came back holding the chapter from before that save, with no edit of its own since,
    // so it must not push that older copy over the save.
    expect(editor.saves.map((save) => verseText(save.usj))).toEqual(['In the beginning God']);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('reports nothing on leaving the chapter after the editor returns to what the running save sends', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');
    editor.blurWindow();
    editor.type('In the beginning God created');
    editor.blurWindow();
    // Positive control: the newer content was held back.
    expect(vi.mocked(logger.debug)).toHaveBeenCalledWith(
      expect.stringContaining('waiting for the save of GEN|1|'),
    );
    editor.type('In the beginning God');
    editor.blurWindow();

    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    editor.unmount();

    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('reports an edit undone back to the chapter the running save started from when the editor leaves before that save comes back', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');
    editor.blurWindow();
    expect(editor.saves).toHaveLength(1);
    // Undone back to what the backend held before the running save, which is not what it sends.
    editor.type('In the beginning');
    editor.blurWindow();

    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    editor.unmount();

    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([expect.objectContaining({ message: 'Not saved: GEN 1' })]);
  });

  it('sends an edit undone back to the chapter the running save started from once that save comes back', async () => {
    const editor = await setUp();
    editor.type('In the beginning God');
    editor.blurWindow();
    editor.type('In the beginning');
    editor.blurWindow();

    await editor.finishSave(0);
    await editor.deliver(1, chapterText(1, 'In the beginning God'));

    expect(editor.saves).toHaveLength(2);
    expect(verseText(editor.saves[1].usj)).toBe('In the beginning');
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('gives held edits replaced by an incoming update the plain not-saved notice', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);
    await editor.finishSave(0);

    // The running save's update comes back different from what it sent, replacing the held edits.
    await editor.deliver(1, chapterText(1, 'In the beginning, reformatted'));
    await waitForSaveDebounce();

    expect(lostEditsNotices()).toEqual([
      expect.objectContaining({ message: 'Not saved: GEN 1', duration: 0 }),
    ]);
  });

  it('reports nothing when the editor is back to what the running save sent as that save comes back reformatted', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);
    // Undone back to what the running save sent, before the save this schedules fires.
    editor.type('In the beginning God');
    await editor.finishSave(0);

    await editor.deliver(1, chapterText(1, 'In the beginning God, reformatted'));
    await waitForSaveDebounce();

    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('reports nothing more on leaving the chapter once a refused save has put the stored chapter back over the held edits', async () => {
    const editor = await setUp();
    await holdBackEditsBehindARunningSave(editor);

    // The backend refuses the running save for a reason that reverts the editor, which takes the
    // held edits back too; the failure notice is the user's word that the edit was not saved.
    await editor.rejectSave(0, 'Permissions exception for projectId PROJECT1');
    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    editor.unmount();

    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('reports once, naming the chapter first left, when the user moves on again before the next chapter loads', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');
    // Still within the save debounce: the move on flushes the waiting save, which is refused.
    await editor.goToChapter(3);
    await waitForSaveDebounce();
    await editor.deliver(3, chapterText(3, 'And the earth'));
    await waitForSaveDebounce();

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([expect.objectContaining({ message: 'Not saved: GEN 1' })]);
  });

  it('reports once when another edit reaching the chapter being left is refused after the user moves on again', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');
    await waitForSaveDebounce();
    await editor.goToChapter(3);
    editor.type('In the beginning God created');
    await waitForSaveDebounce();
    await editor.deliver(3, chapterText(3, 'And the earth'));

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsWarnings()).toHaveLength(1);
    expect(lostEditsNotices()).toEqual([expect.objectContaining({ message: 'Not saved: GEN 1' })]);
  });

  it('reports nothing when the user comes back to the chapter being left before the next one loads, and its refused edit is sent', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');
    await waitForSaveDebounce();
    expect(editor.saves).toHaveLength(0);

    await editor.goToChapter(1);
    editor.type('In the beginning God created');
    await waitForSaveDebounce();
    await editor.goToChapter(2);
    await editor.deliver(2, chapterText(2, 'Thus the heavens'));
    editor.unmount();

    expect(editor.saves.map((save) => verseText(save.usj))).toEqual([
      'In the beginning God created',
    ]);
    expect(lostEditsWarnings()).toHaveLength(0);
    expect(lostEditsNotices()).toHaveLength(0);
  });

  it('sends the notice outside the closing editor when the page goes away while the next chapter loads', async () => {
    const editor = await setUp();
    await editor.goToChapter(2);
    editor.type('In the beginning God');

    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    editor.unmount();

    expect(editor.saves).toHaveLength(0);
    expect(lostEditsNotices()).toEqual([
      expect.objectContaining({ message: 'Not saved: GEN 1', webViewId: undefined }),
    ]);
  });
});

describe('Scripture editor when editing is paused while the user types in a footnotes-pane row', () => {
  const SYNC_BLOCKED_KEY = '%webView_platformScriptureEditor_error_syncEditBlocked_2%';
  const EDITS_REPLACED_KEY = '%webView_platformScriptureEditor_error_editsReplacedByUpdate_format%';
  const STORED_NOTE = 'A note';

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    mockUseLocalizedStrings.mockImplementation(
      localizeWith({
        ...TRANSLATIONS,
        [SYNC_BLOCKED_KEY]: 'Editing is paused',
        [EDITS_REPLACED_KEY]: 'Changed outside',
      }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function chapterWithNote(noteText: string, verseText = 'In the beginning') {
    return {
      type: 'USJ',
      version: '3.1',
      content: [
        { type: 'book', marker: 'id', code: 'GEN' },
        { type: 'chapter', marker: 'c', number: '1' },
        {
          type: 'para',
          marker: 'p',
          content: [
            { type: 'verse', marker: 'v', number: '1' },
            verseText,
            { type: 'note', marker: 'f', caller: '+', content: [noteText] },
          ],
        },
      ],
    };
  }

  /**
   * Opens GEN 1 with its one footnote open in the footnotes pane's row editor. The backend accepts
   * each save unless `refuseSaves` is set.
   */
  async function setUpWithRowOpen() {
    const attempts: unknown[] = [];
    const backend = { stored: chapterWithNote('An earlier note'), refuseSaves: false, attempts };
    chapterUsjFor.current = () => [backend.stored, false];
    chapterUsjSave.current = async (_chapterNum, usj) => {
      backend.attempts.push(usj);
      if (backend.refuseSaves) throw new Error('Cannot write to project (SR_EDIT_BLOCKED)');
      return true;
    };

    // Like the real editor, each change to a note gives it a new key and is reported through the
    // `onUsjChange` of the latest render, if it has one.
    let editorUsj: unknown;
    let noteText = STORED_NOTE;
    let keyNumber = 1;
    const noteKey = () => `note-${keyNumber}`;
    const replaceEmbedUpdate = (key: string, ops: ReturnType<typeof noteOpWith>[]) => {
      if (key !== noteKey()) return;
      noteText = ops[0].insert.note.contents.ops[0].insert;
      keyNumber += 1;
      editorUsj = chapterWithNote(noteText);
      // The stubbed editor hands its props through; `onUsjChange` is the web view's handler.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const onUsjChange = editorProps.current?.onUsjChange as
        | ((usj: unknown, ops: unknown[], source: string, insertedNodeKey: string) => void)
        | undefined;
      onUsjChange?.(editorUsj, [{ retain: 1 }, ops[0], { delete: 1 }], 'remote', noteKey());
    };
    const editorMethods: Record<string, (...args: never[]) => unknown> = {
      getUsj: () => editorUsj,
      setUsj: (usj: unknown) => {
        editorUsj = usj;
      },
      isFocused: () => false,
      getNoteKey: () => noteKey(),
      getNoteIndex: (key: string) => (key === noteKey() ? 0 : undefined),
      getNoteOps: (keyOrIndex: string | number) =>
        keyOrIndex === 0 || keyOrIndex === noteKey() ? [noteOpWith(noteText)] : undefined,
      getElementByKey: () => undefined,
      replaceEmbedUpdate,
    };
    editorHandle.current = new Proxy(
      {},
      { get: (_target, property) => editorMethods[String(property)] ?? vi.fn() },
    );

    const state: Record<string, unknown> = { isReadOnly: false, footnotesPaneVisible: true };
    const EditorWebView = getEditorWebView();
    const props = makeProps('', state);
    let result: ReturnType<typeof render> | undefined;
    await act(async () => {
      result = render(<EditorWebView {...props} />);
    });
    const rerender = async () => {
      await act(async () => {
        result?.rerender(<EditorWebView {...props} />);
      });
    };
    // The chapter there at the first render counts as already in the editor, so the stubbed editor is
    // handed its document by the next delivery.
    const deliver = async (usj: ReturnType<typeof chapterWithNote>) => {
      backend.stored = usj;
      await rerender();
    };
    await deliver(chapterWithNote(STORED_NOTE));
    await act(async () => {
      fireEvent.click(screen.getByRole('option'));
    });
    // Positive control: the row is open for editing.
    expect(screen.getByTestId('note-row-editor')).toBeInTheDocument();

    const wait = async (ms: number) => {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    };

    return {
      backend,
      editorUsj: () => editorUsj,
      pauseEditing: async () => {
        state.isSyncBlocked = true;
        await rerender();
      },
      deliver,
      /** An edit the row editor puts into the chapter itself, once typing has paused. */
      putRowEditIntoChapter: (text: string) => replaceEmbedUpdate(noteKey(), [noteOpWith(text)]),
      wait,
      waitForSaveDebounce: () => wait(800),
    };
  }

  function noticeMessages() {
    return notificationsSend.mock.calls.map(([notice]: unknown[]) =>
      notice instanceof Object && 'message' in notice ? notice.message : undefined,
    );
  }

  it('sends what the row still holds, and says it was not saved when the backend refuses it', async () => {
    const editor = await setUpWithRowOpen();
    editor.backend.refuseSaves = true;
    pendingRowEdit.current = 'A note, and more';

    await editor.pauseEditing();
    await editor.waitForSaveDebounce();

    // Positive control: the pause ended the row's editing session.
    expect(screen.queryByTestId('note-row-editor')).not.toBeInTheDocument();
    expect(editor.backend.attempts).toEqual([chapterWithNote('A note, and more')]);
    expect(noticeMessages()).toEqual(['Editing is paused']);
    // A refused edit does not stay on screen as if it were stored.
    expect(editor.editorUsj()).toEqual(chapterWithNote(STORED_NOTE));
    // With the session over, a read-only editor reports no changes again.
    expect(editorProps.current?.onUsjChange).toBeUndefined();
  });

  // The usual case: closing the session takes the focus out of the row, and that sends the save.
  it('sends what the row still holds at once when the user is in the row', async () => {
    const editor = await setUpWithRowOpen();
    editor.backend.refuseSaves = true;
    act(() => screen.getByTestId('note-row-editor').focus());
    expect(screen.getByTestId('note-row-editor')).toHaveFocus();
    pendingRowEdit.current = 'A note, and more';

    await editor.pauseEditing();

    // No time has passed, so this is not the save that waits for typing to rest.
    expect(editor.backend.attempts).toEqual([chapterWithNote('A note, and more')]);
    expect(noticeMessages()).toEqual(['Editing is paused']);

    await editor.waitForSaveDebounce();
    expect(editor.backend.attempts).toHaveLength(1);
    expect(noticeMessages()).toHaveLength(1);
    expect(editorProps.current?.onUsjChange).toBeUndefined();
  });

  it('says an edit already put into the chapter, its save still waiting, was not saved', async () => {
    const editor = await setUpWithRowOpen();
    editor.backend.refuseSaves = true;
    act(() => editor.putRowEditIntoChapter('A note, and more'));
    // Inside the gap between the edit reaching the chapter and its save going out.
    await editor.wait(200);
    expect(editor.backend.attempts).toHaveLength(0);

    await editor.pauseEditing();
    await editor.waitForSaveDebounce();

    expect(editor.backend.attempts).toEqual([chapterWithNote('A note, and more')]);
    expect(noticeMessages()).toEqual(['Editing is paused']);
  });

  it('saves what the row still holds when the backend still accepts it', async () => {
    const editor = await setUpWithRowOpen();
    pendingRowEdit.current = 'A note, and more';

    await editor.pauseEditing();
    await editor.waitForSaveDebounce();

    expect(editor.backend.attempts).toEqual([chapterWithNote('A note, and more')]);
    expect(noticeMessages()).toHaveLength(0);
  });

  it('says what the row still held was not saved when the merged chapter arrives first', async () => {
    const editor = await setUpWithRowOpen();
    pendingRowEdit.current = 'A note, and more';

    await editor.pauseEditing();
    await editor.deliver(chapterWithNote(STORED_NOTE, 'In the beginning, merged'));
    await editor.waitForSaveDebounce();

    expect(editor.backend.attempts).toHaveLength(0);
    expect(noticeMessages()).toEqual(['Changed outside']);
  });

  it('sends nothing and says nothing when the row holds nothing new', async () => {
    const editor = await setUpWithRowOpen();

    await editor.pauseEditing();
    await editor.waitForSaveDebounce();

    expect(screen.queryByTestId('note-row-editor')).not.toBeInTheDocument();
    expect(editor.backend.attempts).toHaveLength(0);
    expect(noticeMessages()).toHaveLength(0);
  });
});
