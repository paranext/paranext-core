// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { WebViewProps } from '@papi/core';
import { logger } from '@papi/frontend';
import { newPlatformError, RESOURCE_EXHAUSTED } from 'platform-bible-utils';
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
  mockShowContextMenu,
  mockDismissContextMenu,
  mockSendCommand,
  editorialOptions,
  mockLoggerDebug,
  rowEditorHandle,
  toolbarSelectHandler,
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
    /** Stands in for `papi.overlays.showContextMenu`. */
    mockShowContextMenu: vi.fn(),
    /** Stands in for `papi.overlays.dismissContextMenu`. */
    mockDismissContextMenu: vi.fn(),
    /** Stands in for `papi.commands.sendCommand`. */
    mockSendCommand: vi.fn(),
    /** The `options` the stubbed editor was last rendered with. */
    editorialOptions: { current: undefined as unknown },
    /** Stands in for `logger.debug`. */
    mockLoggerDebug: vi.fn(),
    /**
     * What the footnotes pane's row editor's inner editor exposes through its ref; the main
     * editor's handle when unset. The row editor is the stubbed editor instance given no selection
     * handler.
     */
    rowEditorHandle: { current: undefined as unknown },
    /** The `onSelectProjectMenuItem` the toolbar was last rendered with. */
    toolbarSelectHandler: { current: undefined as unknown },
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
        if (property === 'overlays') {
          return new Proxy(
            {},
            {
              get: (_overlays, method) => {
                if (method === 'showContextMenu') return mockShowContextMenu;
                if (method === 'dismissContextMenu') return mockDismissContextMenu;
                return service;
              },
            },
          );
        }
        if (property === 'commands') {
          return new Proxy(
            {},
            { get: (_commands, method) => (method === 'sendCommand' ? mockSendCommand : service) },
          );
        }
        return service;
      },
    },
  );
  return {
    default: papi,
    logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: mockLoggerDebug },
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

vi.mock('platform-bible-react', async (importOriginal) => {
  const original = await importOriginal<typeof import('platform-bible-react')>();
  return {
    ...original,
    // The real hook builds an IntersectionObserver, which jsdom does not implement.
    useViewVisibility: () => true,
    // Wraps the real toolbar so a test can read the menu it was handed.
    TabToolbar: ({ projectMenuData, ...props }: Record<string, unknown>) => {
      toolbarProps.current = projectMenuData;
      toolbarSelectHandler.current = props.onSelectProjectMenuItem;
      return <original.TabToolbar projectMenuData={projectMenuData} {...props} />;
    },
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
      editorialOptions.current = props.options;
      React.useImperativeHandle(ref, () =>
        props.onSelectionChange === undefined && rowEditorHandle.current
          ? rowEditorHandle.current
          : editorHandle.current,
      );
      // The real editor wraps its content-editable in `.editor-container`; the web view scopes its
      // focus handling to that element.
      return (
        <div className="editor-container">
          <div data-testid="editorial" tabIndex={-1}>
            <div className="editor-input" data-testid="editor-input" />
          </div>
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
  mockUseProjectData.mockClear();
  mockNotifyEditActionBlocked.mockClear();
  chapterUsjValue.current = undefined;
  chapterUsjFor.current = undefined;
  chapterUsjSave.current = undefined;
  chapterSetters.clear();
  notificationsSend.mockClear();
  editorProps.current = undefined;
  editorHandle.current = undefined;
  rowEditorHandle.current = undefined;
  toolbarSelectHandler.current = undefined;
  captureSelectionHandler.mockClear();
  mockContextKeysSet.mockClear();
  editorialOptions.current = undefined;
  mockShowContextMenu.mockReset();
  mockShowContextMenu.mockResolvedValue(undefined);
  mockDismissContextMenu.mockReset();
  mockDismissContextMenu.mockResolvedValue(undefined);
  mockSendCommand.mockReset();
  mockSendCommand.mockResolvedValue(undefined);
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
  vi.useRealTimers();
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

describe('Scripture editor right-click menu', () => {
  const WEB_VIEW_ID = 'editor-web-view-id';
  const COPY = 'platformScriptureEditor.copySelection';
  const ALLOW_INVISIBLE_KEY = 'platformScripture.allowInvisibleCharacters';

  const chapterWithFootnote = {
    ...chapterWithText,
    content: [
      ...chapterWithText.content.slice(0, 2),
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

  type TabOptions = {
    state?: Record<string, unknown>;
    book?: string;
    chapterNum?: number;
    projectId?: string | undefined;
    /** Leaves the chapter undelivered, so the web view shows its loading spinner. */
    isChapterLoading?: boolean;
  };

  const renderEditor = async (initial: TabOptions = {}) => {
    if (!initial.isChapterLoading) chapterUsjValue.current ??= chapterWithText;
    const EditorWebView = getEditorWebView();
    const elementFor = (tab: TabOptions) => {
      const { state = {}, book = 'GEN', chapterNum = 1 } = tab;
      const props = makeProps('', { isReadOnly: false, ...state }, book, chapterNum);
      return (
        <EditorWebView {...props} projectId={'projectId' in tab ? tab.projectId : PROJECT_ID} />
      );
    };
    let result: ReturnType<typeof render> | undefined;
    let current = initial;
    await act(async () => {
      result = render(elementFor(initial));
    });
    return {
      rerender: (change: TabOptions) =>
        act(async () => {
          current = { ...current, ...change };
          result?.rerender(elementFor(current));
        }),
    };
  };

  const rightClick = (target: Element) =>
    act(async () => {
      fireEvent.contextMenu(target, { button: 2, clientX: 10, clientY: 20 });
    });

  /** The editor stub's selection when focus has to create one, as Lexical's `focus()` does. */
  const END_OF_CHAPTER = { start: { jsonPath: '$.content[2]', offset: 99 } };

  /**
   * What the stubbed editor exposes: the named methods record their call into `calls`, and any
   * other method the web view reaches for does nothing. `setLiveSelection` changes what the editor
   * reports as its selection; with `emulateLexicalFocus`, `focus()` puts the caret at the end of
   * the chapter when there is no selection, as the real editor's does.
   */
  const stubEditor = (
    overrides: Record<string, unknown> = {},
    { emulateLexicalFocus = false } = {},
  ) => {
    const calls: string[] = [];
    const getMarkerMenuContext = vi.fn();
    const insertMarker = vi.fn();
    let liveSelection: unknown;
    const record = (name: string) =>
      vi.fn(() => {
        calls.push(name);
      });
    const known: Record<string, unknown> = {
      focus: vi.fn(() => {
        calls.push('focus');
        if (emulateLexicalFocus) liveSelection ??= END_OF_CHAPTER;
      }),
      copy: record('copy'),
      cut: record('cut'),
      paste: record('paste'),
      pastePlainText: record('pastePlainText'),
      isFocused: () => true,
      getSelection: () => liveSelection,
      setSelection: vi.fn((selection: unknown) => {
        calls.push('setSelection');
        liveSelection = selection;
      }),
      getSelectedParaMarker: () => undefined,
      getMarkerMenuContext,
      insertMarker,
      ...overrides,
    };
    editorHandle.current = new Proxy(known, {
      get: (target, property) => {
        if (typeof property !== 'string' || property === 'then') return undefined;
        if (!(property in target)) target[property] = vi.fn();
        return target[property];
      },
    });
    return {
      calls,
      getMarkerMenuContext,
      insertMarker,
      setLiveSelection: (selection: unknown) => {
        liveSelection = selection;
      },
    };
  };

  /** An element inside the main editor's wrapper in every state it shows (the hidden workaround). */
  const wrapperContent = () => {
    const hidden = document.querySelector('button.tw\\:hidden');
    expect(hidden?.parentElement).toBeTruthy();
    return hidden?.parentElement ?? document.body;
  };

  it('stops the editor from showing its own right-click menu', async () => {
    await renderEditor();

    const options = editorialOptions.current;
    expect(options).toMatchObject({ hasBuiltInContextMenu: false });
    expect(options).not.toHaveProperty('contextMenu');
  });

  it('opens the platform menu at the click without running the pick, with the main editor key', async () => {
    stubEditor();
    await renderEditor();

    await rightClick(screen.getByTestId('editorial'));

    expect(mockShowContextMenu).toHaveBeenCalledExactlyOnceWith(
      'platformScriptureEditor.react',
      WEB_VIEW_ID,
      {
        position: { x: 10, y: 20 },
        shouldRunCommand: false,
        contextKeys: {
          'platformScriptureEditor.contextMenu.hasSelection': false,
          'platformScriptureEditor.contextMenu.isMainEditor': true,
        },
      },
    );
  });

  it('reports a selected paragraph marker as a selection', async () => {
    stubEditor({ getSelectedParaMarker: () => ({ marker: 'p' }) });
    await renderEditor();

    await rightClick(screen.getByTestId('editorial'));

    expect(mockShowContextMenu.mock.lastCall?.[2]).toMatchObject({
      contextKeys: { 'platformScriptureEditor.contextMenu.hasSelection': true },
    });
  });

  describe('states that show the text', () => {
    // The menu's own `when` and `enabledWhen` decide its items, so the request is made in each.
    it.each([
      ['read-only', { state: { isReadOnly: true } }],
      ['Preview', { state: { viewType: 'formatted' } }],
    ])('opens the menu in a %s tab', async (_name, tab) => {
      appSettings.set('platform.interfaceMode', 'power');
      stubEditor();
      await renderEditor(tab);

      await rightClick(screen.getByTestId('editorial'));

      expect(mockShowContextMenu).toHaveBeenCalledTimes(1);
    });

    it('opens the menu for a resource', async () => {
      projectSettings.set('platform.isPublished', true);
      stubEditor();
      await renderEditor({ state: { isReadOnly: true } });

      await rightClick(screen.getByTestId('editorial'));

      expect(mockShowContextMenu).toHaveBeenCalledTimes(1);
    });
  });

  describe('states that do not show the text', () => {
    // Every state the wrapper holds besides the text. The panel shown without a project cannot be
    // mounted by this harness (it reads services the mock does not stand in for).
    const expectNoRequestOn = async (target: Element | null) => {
      expect(target).toBeInTheDocument();
      if (target) await rightClick(target);
      expect(mockShowContextMenu).not.toHaveBeenCalled();
    };

    it('serves the same spot when the text is shown (positive control)', async () => {
      stubEditor();
      await renderEditor();

      await rightClick(wrapperContent());

      expect(mockShowContextMenu).toHaveBeenCalledTimes(1);
    });

    it('opens no menu on the spinner shown while the chapter loads', async () => {
      // The default chapter is the loading placeholder, so the editor is not mounted yet.
      await renderEditor({ isChapterLoading: true });
      expect(screen.queryByTestId('editorial')).not.toBeInTheDocument();

      await expectNoRequestOn(document.querySelector('svg.tw\\:animate-spin'));
    });

    it('opens no menu while the next chapter loads behind the chapter being left', async () => {
      // The chapter being left stays on screen while the next one loads, as the real hook keeps
      // its last value; the right-click menu must not offer its items for that text.
      const chapterOne = chapterWithText;
      chapterUsjFor.current = (chapterNum) =>
        chapterNum === 1 ? [chapterOne, false] : [chapterOne, true];
      stubEditor();
      const tab = await renderEditor();
      // Positive control: the same text is served before the switch.
      await rightClick(screen.getByTestId('editorial'));
      expect(mockShowContextMenu).toHaveBeenCalledTimes(1);
      mockShowContextMenu.mockClear();

      await tab.rerender({ chapterNum: 2 });
      expect(screen.getByTestId('editorial')).toBeInTheDocument();

      await rightClick(screen.getByTestId('editorial'));
      expect(mockShowContextMenu).not.toHaveBeenCalled();
    });

    it('opens no menu on the banner shown while a setting cannot be read', async () => {
      projectSettings.set(ALLOW_INVISIBLE_KEY, newPlatformError('project unavailable'));
      await renderEditor();
      expect(screen.queryByTestId('editorial')).not.toBeInTheDocument();

      await expectNoRequestOn(screen.getByRole('status'));
    });

    it('opens no menu on the empty-chapter view of a Simple-mode tab', async () => {
      chapterUsjValue.current = {
        ...chapterWithText,
        content: chapterWithText.content.slice(0, 1),
      };
      stubEditor();
      await renderEditor();
      // Positive control: the editor tree is mounted, only hidden behind the empty-chapter view.
      expect(screen.getByTestId('editorial')).toBeInTheDocument();

      await expectNoRequestOn(wrapperContent());
    });

    it('opens the menu on a blank chapter in Power mode, which shows the empty editor', async () => {
      appSettings.set('platform.interfaceMode', 'power');
      chapterUsjValue.current = {
        ...chapterWithText,
        content: chapterWithText.content.slice(0, 1),
      };
      stubEditor();
      await renderEditor();

      await rightClick(wrapperContent());

      expect(mockShowContextMenu).toHaveBeenCalledTimes(1);
    });
  });

  it('opens no menu for a right-click on a header alert', async () => {
    stubEditor();
    await renderEditor({
      state: { decorations: { headers: { 'header-1': { title: '%header_title%' } } } },
    });
    // Positive control: the editor itself is served, so the silence below is not vacuous.
    await rightClick(screen.getByTestId('editorial'));
    expect(mockShowContextMenu).toHaveBeenCalledTimes(1);
    mockShowContextMenu.mockClear();

    const alert = screen.queryByRole('alert');
    expect(alert).toBeInTheDocument();
    if (alert) await rightClick(alert);

    expect(mockShowContextMenu).not.toHaveBeenCalled();
  });

  it('opens no menu for a right-click in the footnotes pane', async () => {
    stubEditor();
    chapterUsjValue.current = chapterWithFootnote;
    await renderEditor({ state: { footnotesPaneVisible: true } });
    // Positive control: the editor itself is served.
    await rightClick(screen.getByTestId('editorial'));
    expect(mockShowContextMenu).toHaveBeenCalledTimes(1);
    mockShowContextMenu.mockClear();

    await rightClick(screen.getAllByRole('option')[0]);

    expect(mockShowContextMenu).not.toHaveBeenCalled();
  });

  describe('a picked clipboard command', () => {
    const SELECTED = { start: { jsonPath: '$.content[2].content[1]', offset: 2 } };

    /** Mounts, captures the caret as focus leaves the editor, then lets the blur drop it. */
    const mountWithCapturedCaret = async (dropSelection: boolean) => {
      const stub = stubEditor({}, { emulateLexicalFocus: true });
      await renderEditor();
      stub.setLiveSelection(SELECTED);
      fireEvent.focusOut(screen.getByTestId('editor-input'));
      if (dropSelection) stub.setLiveSelection(undefined);
      stub.calls.length = 0;
      return stub;
    };

    it('puts back the caret the menu dropped, then focuses, then copies', async () => {
      mockShowContextMenu.mockResolvedValue(COPY);
      const { calls } = await mountWithCapturedCaret(true);

      await rightClick(screen.getByTestId('editorial'));

      expect(calls.slice(0, 3)).toEqual(['setSelection', 'focus', 'copy']);
    });

    it('puts back the caret before Paste as plain text lands', async () => {
      mockShowContextMenu.mockResolvedValue('platformScriptureEditor.pasteAsPlainTextAtSelection');
      const { calls } = await mountWithCapturedCaret(true);

      await rightClick(screen.getByTestId('editorial'));

      expect(calls.slice(0, 3)).toEqual(['setSelection', 'focus', 'pastePlainText']);
    });

    it('restores nothing when the editor still has its selection', async () => {
      mockShowContextMenu.mockResolvedValue(COPY);
      const { calls } = await mountWithCapturedCaret(false);

      await rightClick(screen.getByTestId('editorial'));

      expect(calls.slice(0, 2)).toEqual(['focus', 'copy']);
      expect(calls).not.toContain('setSelection');
    });

    /**
     * Runs the refocus the action schedules for the next frame at once, and records the frame's own
     * `window.focus()`, which focuses the tab without touching the selection.
     */
    const watchFocus = (calls: string[]) => {
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        callback(0);
        return 0;
      });
      vi.stubGlobal(
        'focus',
        vi.fn(() => {
          calls.push('frameFocus');
        }),
      );
    };

    it('never focuses the editor when it has no selection to land on, only the frame', async () => {
      // No caret was ever captured, so the restore has nothing to put back, and the editor's
      // focus() would place a caret at the end of the chapter and move the reference there.
      mockShowContextMenu.mockResolvedValue(COPY);
      const { calls, setLiveSelection } = stubEditor({}, { emulateLexicalFocus: true });
      await renderEditor();
      // Mounting focuses the editor once, which gives the stand-in a selection; drop it.
      setLiveSelection(undefined);
      calls.length = 0;
      watchFocus(calls);

      await rightClick(screen.getByTestId('editorial'));

      expect(calls).toContain('copy');
      expect(calls).not.toContain('focus');
      expect(calls[0]).toBe('frameFocus');
    });

    it('never focuses a read-only editor around a Copy, only the frame', async () => {
      // A read-only editor's text cannot take focus, and its focus() re-reads the browser
      // selection, which the copy itself leaves at the end of the chapter.
      mockShowContextMenu.mockResolvedValue(COPY);
      const stub = stubEditor({}, { emulateLexicalFocus: true });
      await renderEditor({ state: { isReadOnly: true } });
      stub.setLiveSelection(SELECTED);
      stub.calls.length = 0;
      watchFocus(stub.calls);

      await rightClick(screen.getByTestId('editorial'));

      expect(stub.calls).toEqual(['frameFocus', 'copy', 'frameFocus']);
    });

    it('leaves the browser selection where it was after a Copy that moved it', async () => {
      // The editor's copy selects a hidden element it appends at the end of the document and
      // leaves the browser selection there; a read-only editor then takes that as its selection.
      mockShowContextMenu.mockResolvedValue(COPY);
      stubEditor({
        copy: () => {
          const input = screen.getByTestId('editor-input');
          const hidden = document.createElement('span');
          hidden.textContent = '#';
          input.append(hidden);
          window.getSelection()?.selectAllChildren(hidden);
          hidden.remove();
        },
      });
      await renderEditor({ state: { isReadOnly: true } });
      const input = screen.getByTestId('editor-input');
      input.textContent = 'grace and truth';
      const text = input.firstChild;
      if (!text) throw new Error('missing text node');
      window.getSelection()?.setBaseAndExtent(text, 0, text, 5);

      await rightClick(input);

      expect(window.getSelection()?.toString()).toBe('grace');
    });

    it('focuses an editable editor holding a selection before and after the Copy (control)', async () => {
      mockShowContextMenu.mockResolvedValue(COPY);
      const stub = stubEditor({}, { emulateLexicalFocus: true });
      await renderEditor();
      stub.setLiveSelection(SELECTED);
      stub.calls.length = 0;
      watchFocus(stub.calls);

      await rightClick(screen.getByTestId('editorial'));

      expect(stub.calls).toEqual(['focus', 'copy', 'focus']);
    });
  });

  it('opens Find with the arguments Ctrl+F sends, from the selection', async () => {
    stubEditor();
    mockShowContextMenu.mockResolvedValue('platformScripture.openFind');
    await renderEditor();
    const input = screen.getByTestId('editor-input');
    input.textContent = 'grace ';
    window.getSelection()?.selectAllChildren(input);

    await rightClick(input);

    expect(mockShowContextMenu.mock.lastCall?.[2]).toMatchObject({
      contextKeys: { 'platformScriptureEditor.contextMenu.hasSelection': true },
    });
    expect(mockSendCommand).toHaveBeenCalledExactlyOnceWith(
      'platformScripture.openFind',
      WEB_VIEW_ID,
      'grace',
      PROJECT_ID,
    );
  });

  it('respells the editor’s no-break space stand-in the project’s way for Find', async () => {
    // Standard view with invisible characters allowed holds a no-break space as U+001A.
    appSettings.set('platform.interfaceMode', 'power');
    projectSettings.set(ALLOW_INVISIBLE_KEY, true);
    stubEditor();
    mockShowContextMenu.mockResolvedValue('platformScripture.openFind');
    await renderEditor({ state: { viewType: 'standard' } });
    const input = screen.getByTestId('editor-input');
    input.textContent = 'Mr.\u001AAbraham';
    window.getSelection()?.selectAllChildren(input);

    await rightClick(input);

    expect(mockSendCommand).toHaveBeenCalledExactlyOnceWith(
      'platformScripture.openFind',
      WEB_VIEW_ID,
      'Mr.\u00A0Abraham',
      PROJECT_ID,
    );
  });

  describe('a menu that shows no pick', () => {
    beforeEach(() => mockLoggerDebug.mockReset());

    it('logs a request the platform rejected, with its code, naming the web view', async () => {
      stubEditor();
      mockShowContextMenu.mockRejectedValue(
        newPlatformError('Overlay request dropped by debounce cooldown', RESOURCE_EXHAUSTED),
      );
      await renderEditor();

      await rightClick(screen.getByTestId('editorial'));

      expect(mockLoggerDebug).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(`${WEB_VIEW_ID}.*${RESOURCE_EXHAUSTED}.*debounce`)),
      );
    });

    it('logs a menu that closed without a pick, naming the web view', async () => {
      stubEditor();
      mockShowContextMenu.mockResolvedValue(undefined);
      await renderEditor();

      await rightClick(screen.getByTestId('editorial'));

      expect(mockLoggerDebug).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(`${WEB_VIEW_ID} was requested.*main editor: true`)),
      );
      expect(mockLoggerDebug).toHaveBeenCalledWith(
        expect.stringMatching(new RegExp(`${WEB_VIEW_ID}.*without a pick`)),
      );
    });
  });

  it('sends any other picked command with the web view id', async () => {
    stubEditor();
    mockShowContextMenu.mockResolvedValue('platformScriptureEditor.insertFootnoteAtSelection');
    await renderEditor();

    await rightClick(screen.getByTestId('editorial'));

    expect(mockSendCommand).toHaveBeenCalledExactlyOnceWith(
      'platformScriptureEditor.insertFootnoteAtSelection',
      WEB_VIEW_ID,
    );
  });

  describe('the keys the editor acts on', () => {
    // Standard view's palettes exist in Power mode only.
    beforeEach(() => appSettings.set('platform.interfaceMode', 'power'));

    /** Right-clicks with a menu that never answers: the request stays pending for good. */
    const openPendingMenu = async () => {
      mockShowContextMenu.mockReturnValue(new Promise(() => {}));
      await rightClick(screen.getByTestId('editorial'));
    };

    const press = async (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
      await act(async () => {
        window.dispatchEvent(event);
      });
      return event;
    };

    const KEYS = [
      ['Enter', { key: 'Enter' }, 'getMarkerMenuContext', false],
      ['backslash', { key: '\\' }, 'getMarkerMenuContext', false],
      ['Ctrl+T', { key: 't', ctrlKey: true }, 'insertMarker', true],
    ] as const;

    describe.each(KEYS)('%s', (_name, init, effect, isConsumedWhenActing) => {
      const setup = async () => {
        const stub = stubEditor();
        await renderEditor({ state: { viewType: 'standard' } });
        return { acted: () => stub[effect].mock.calls.length > 0 };
      };

      it('acts while a menu request is still open', async () => {
        const { acted } = await setup();
        await openPendingMenu();

        const event = await press(init);

        expect(acted()).toBe(true);
        // Acting is the editor's own handling: Enter and the backslash only pass through here (no
        // context to open a palette on), the note chord consumes its key.
        expect(event.defaultPrevented).toBe(isConsumedWhenActing);
      });

      it('acts when no menu was opened', async () => {
        const { acted } = await setup();

        await press(init);

        expect(acted()).toBe(true);
      });
    });
  });

  describe('a menu left open', () => {
    const openPendingMenu = async () => {
      mockShowContextMenu.mockReturnValue(new Promise(() => {}));
      await rightClick(screen.getByTestId('editorial'));
      expect(mockDismissContextMenu).not.toHaveBeenCalled();
    };

    it('closes when the chapter changes', async () => {
      stubEditor();
      const { rerender } = await renderEditor();
      await openPendingMenu();

      await rerender({ chapterNum: 2 });

      expect(mockDismissContextMenu).toHaveBeenCalledWith(WEB_VIEW_ID);
    });

    it('closes when the book changes and the chapter number stays', async () => {
      stubEditor();
      const { rerender } = await renderEditor();
      await openPendingMenu();

      await rerender({ book: 'EXO' });

      expect(mockDismissContextMenu).toHaveBeenCalledWith(WEB_VIEW_ID);
    });

    it('closes when the Scripture view type changes', async () => {
      appSettings.set('platform.interfaceMode', 'power');
      stubEditor();
      const { rerender } = await renderEditor({ state: { viewType: 'standard' } });
      await openPendingMenu();

      await rerender({ state: { viewType: 'formatted' } });

      expect(mockDismissContextMenu).toHaveBeenCalledWith(WEB_VIEW_ID);
    });

    it('closes when the project changes', async () => {
      stubEditor();
      const { rerender } = await renderEditor({ projectId: PROJECT_ID });
      await openPendingMenu();

      await rerender({ projectId: 'PROJECT2' });

      expect(mockDismissContextMenu).toHaveBeenCalledWith(WEB_VIEW_ID);
    });
  });

  describe('with the footnotes pane’s row editor open', () => {
    const NOTE_OP = {
      insert: { note: { style: 'f', caller: '+', contents: [{ text: 'A footnote text' }] } },
    };

    /** Clicks the note's caller in the main text, as the editor reports it to the web view. */
    const clickNoteCaller = () => {
      const options = editorialOptions.current;
      const nodes = typeof options === 'object' && options && 'nodes' in options && options.nodes;
      const onClick =
        typeof nodes === 'object' && nodes && 'noteCallerOnClick' in nodes
          ? nodes.noteCallerOnClick
          : undefined;
      if (typeof onClick !== 'function') throw new Error('The editor was given no caller handler');
      return act(async () => {
        Reflect.apply(onClick, nodes, [
          new Event('click'),
          'note-key',
          true,
          () => '+',
          vi.fn(),
          () => [NOTE_OP],
          () => 0,
        ]);
      });
    };

    /** The main editor stub of the last {@link openRowEditor}, to read what reached the main text. */
    let openedMainEditor: ReturnType<typeof stubEditor> | undefined;

    const openRowEditor = async () => {
      openedMainEditor = stubEditor();
      chapterUsjValue.current = chapterWithFootnote;
      appSettings.set('platform.interfaceMode', 'power');
      await renderEditor({ state: { footnotesPaneVisible: true, viewType: 'standard' } });
      await clickNoteCaller();
      // The row editor is a second editor in the pane; the main text is the first.
      expect(screen.getAllByTestId('editor-input')).toHaveLength(2);
      return screen.getAllByTestId('editor-input');
    };

    it('serves one right-click in the row editor once, as a note editor, not as the main text', async () => {
      const [, rowInput] = await openRowEditor();

      await rightClick(rowInput);

      expect(mockShowContextMenu).toHaveBeenCalledExactlyOnceWith(
        'platformScriptureEditor.react',
        WEB_VIEW_ID,
        expect.objectContaining({
          contextKeys: expect.objectContaining({
            'platformScriptureEditor.contextMenu.isMainEditor': false,
          }),
        }),
      );
    });

    it('serves one right-click in the main text once, as the main text', async () => {
      const [mainInput] = await openRowEditor();

      await rightClick(mainInput);

      expect(mockShowContextMenu).toHaveBeenCalledExactlyOnceWith(
        'platformScriptureEditor.react',
        WEB_VIEW_ID,
        expect.objectContaining({
          contextKeys: expect.objectContaining({
            'platformScriptureEditor.contextMenu.isMainEditor': true,
          }),
        }),
      );
    });

    describe('top-menu Copy follows a selection in the footnotes pane', () => {
      const CUT = 'platformScriptureEditor.cutSelection';
      const PASTE = 'platformScriptureEditor.pasteAtSelection';
      const HAS_SELECTION = `platformScriptureEditor.webView.${WEB_VIEW_ID}.hasSelection`;

      /** What reached the main editor's clipboard methods (its focus calls are not the concern). */
      const clipboardCallsOn = (editor: { calls: string[] }) =>
        editor.calls.filter((name) => ['cut', 'copy', 'paste', 'pastePlainText'].includes(name));

      const lastPublished = (key: string) =>
        mockContextKeysSet.mock.calls.findLast(([name]) => name === key)?.[1];

      /** Stands in for the row editor's inner editor, recording into `rowCalls`. */
      const stubRowEditor = () => {
        const rowCalls: string[] = [];
        const record = (name: string) =>
          vi.fn(() => {
            rowCalls.push(name);
          });
        const known: Record<string, unknown> = {
          focus: record('focus'),
          copy: record('copy'),
          cut: record('cut'),
          paste: record('paste'),
          pastePlainText: record('pastePlainText'),
          getSelection: () => ({ start: selectionStart }),
          setSelection: vi.fn(),
          getSelectedParaMarker: () => undefined,
        };
        rowEditorHandle.current = new Proxy(known, {
          get: (target, property) => {
            if (typeof property !== 'string' || property === 'then') return undefined;
            if (!(property in target)) target[property] = vi.fn();
            return target[property];
          },
        });
        return rowCalls;
      };

      /** Opens the row editor with both editors recording their calls. */
      const openRowEditorRecording = async () => {
        const rowCalls = stubRowEditor();
        const inputs = await openRowEditor();
        const main = openedMainEditor;
        if (!main) throw new Error('The main editor was not stubbed');
        return { rowCalls, main, mainInput: inputs[0], rowInput: inputs[1] };
      };

      /**
       * Selects the text of `node` in the document, as the user would, and lets the web view see
       * it.
       */
      const selectIn = async (node: Element, { collapsed = false } = {}) => {
        if (!node.textContent) node.textContent = 'some text';
        const range = document.createRange();
        range.selectNodeContents(node);
        if (collapsed) range.collapse(true);
        const selection = document.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        await act(async () => {
          document.dispatchEvent(new Event('selectionchange'));
        });
      };

      const runTopMenu = (command: string) =>
        act(async () => {
          const handler = toolbarSelectHandler.current;
          if (typeof handler !== 'function') throw new Error('The toolbar has no select handler');
          handler({ command });
        });

      const reportMainSelection = (selection: unknown) =>
        act(async () => {
          const handler = captureSelectionHandler.mock.lastCall?.[0];
          if (typeof handler === 'function') await handler(selection);
        });

      let execCommand: ReturnType<typeof vi.fn>;
      beforeEach(() => {
        execCommand = vi.fn(() => true);
        Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true });
      });
      afterEach(() => {
        Reflect.deleteProperty(document, 'execCommand');
        document.getSelection()?.removeAllRanges();
      });

      /** The pane with its one footnote as a read-only row; no row session open. */
      const renderWithReadOnlyRow = async () => {
        const main = stubEditor();
        chapterUsjValue.current = chapterWithFootnote;
        appSettings.set('platform.interfaceMode', 'power');
        const tab = await renderEditor({
          state: { footnotesPaneVisible: true, viewType: 'standard' },
        });
        const [row] = screen.getAllByRole('option');
        return { main, row, rerender: tab.rerender };
      };

      it('sends the commands to the main text until the user selects in a footnote', async () => {
        const { main } = await renderWithReadOnlyRow();
        main.setLiveSelection(selectionRange);

        await runTopMenu(CUT);
        await runTopMenu(COPY);
        await runTopMenu(PASTE);

        expect(main.calls).toEqual(expect.arrayContaining(['cut', 'copy', 'paste']));
        expect(execCommand).not.toHaveBeenCalled();
      });

      it('copies a selection in a read-only row through the browser and never touches the main editor', async () => {
        const { main, row } = await renderWithReadOnlyRow();
        main.setLiveSelection(selectionRange);

        await selectIn(row);
        expect(lastPublished(HAS_SELECTION)).toBe(true);
        await runTopMenu(COPY);

        expect(execCommand).toHaveBeenCalledExactlyOnceWith('copy');
        expect(clipboardCallsOn(main)).toEqual([]);
        expect(mockNotifyEditActionBlocked).not.toHaveBeenCalled();
      });

      it('leaves Cut and Paste on the main text whatever the target is', async () => {
        const { main, row } = await renderWithReadOnlyRow();
        main.setLiveSelection(selectionRange);
        await selectIn(row);

        await runTopMenu(CUT);
        await runTopMenu(PASTE);

        expect(clipboardCallsOn(main)).toEqual(['cut', 'paste']);
        expect(execCommand).not.toHaveBeenCalled();
      });

      it('publishes the target selection: the main text range stops counting once the user is in a footnote', async () => {
        const { row } = await renderWithReadOnlyRow();
        await reportMainSelection(selectionRange);
        expect(lastPublished(HAS_SELECTION)).toBe(true);

        await selectIn(row, { collapsed: true });
        expect(lastPublished(HAS_SELECTION)).toBe(false);

        await selectIn(row);
        expect(lastPublished(HAS_SELECTION)).toBe(true);
      });

      it('does nothing for Copy, and shows no notice, when the footnotes hold only a caret', async () => {
        const { main, row } = await renderWithReadOnlyRow();
        main.setLiveSelection(selectionRange);

        await selectIn(row, { collapsed: true });
        await runTopMenu(COPY);

        expect(execCommand).not.toHaveBeenCalled();
        expect(mockNotifyEditActionBlocked).not.toHaveBeenCalled();
        expect(clipboardCallsOn(main)).toEqual([]);
      });

      it('copies text selected inside the open row editor through the browser, not through either editor', async () => {
        const { rowCalls, main, rowInput } = await openRowEditorRecording();
        main.setLiveSelection(selectionRange);

        await selectIn(rowInput);
        expect(lastPublished(HAS_SELECTION)).toBe(true);
        await runTopMenu(COPY);

        expect(execCommand).toHaveBeenCalledExactlyOnceWith('copy');
        expect(rowCalls.filter((name) => name !== 'focus')).toEqual([]);
        expect(clipboardCallsOn(main)).toEqual([]);
      });

      it('copies a selection in a read-only row while another row is being edited, with the selection still in the rows', async () => {
        const rowCalls = stubRowEditor();
        const main = stubEditor();
        openedMainEditor = main;
        chapterUsjValue.current = {
          ...chapterWithText,
          content: [
            ...chapterWithText.content.slice(0, 2),
            {
              type: 'para',
              marker: 'p',
              content: [
                { type: 'verse', marker: 'v', number: '1' },
                'a~b',
                { type: 'note', marker: 'f', caller: '+', content: ['A footnote text'] },
                { type: 'note', marker: 'f', caller: '-', content: ['Second footnote text'] },
              ],
            },
          ],
        };
        appSettings.set('platform.interfaceMode', 'power');
        await renderEditor({ state: { footnotesPaneVisible: true, viewType: 'standard' } });
        await clickNoteCaller();
        // The first note is in the row editor; the second stays a read-only row.
        expect(screen.getAllByTestId('editor-input')).toHaveLength(2);
        const otherRow = screen
          .getAllByRole('option')
          .find((option) => option.textContent?.includes('Second footnote text'));
        if (!otherRow) throw new Error('The second footnote has no read-only row');
        const rows = document.querySelector('[data-footnotes-rows]');
        let selectionWasInRows: boolean | undefined;
        execCommand.mockImplementation(() => {
          const anchor = document.getSelection()?.anchorNode;
          selectionWasInRows = !!anchor && !!rows?.contains(anchor);
          return true;
        });
        main.setLiveSelection(selectionRange);

        await selectIn(otherRow);
        await runTopMenu(COPY);

        expect(execCommand).toHaveBeenCalledExactlyOnceWith('copy');
        expect(selectionWasInRows).toBe(true);
        expect(rowCalls.filter((name) => name !== 'focus')).toEqual([]);
        expect(clipboardCallsOn(main)).toEqual([]);
      });

      it('keeps the target when the selection moves somewhere that is neither editor: the selection key goes false and Copy does nothing rather than copying from the main text', async () => {
        const { main, row } = await renderWithReadOnlyRow();
        main.setLiveSelection(selectionRange);
        await selectIn(row);

        const outside = document.createElement('button');
        outside.textContent = 'toolbar';
        document.body.append(outside);
        await selectIn(outside);
        outside.remove();

        // The selection left the rows, so the pane has none to copy, and the target stays put.
        expect(lastPublished(HAS_SELECTION)).toBe(false);
        await runTopMenu(COPY);
        expect(execCommand).not.toHaveBeenCalled();
        expect(clipboardCallsOn(main)).toEqual([]);
      });

      it('moves the target back to the main text when the user selects there', async () => {
        const { main, row } = await renderWithReadOnlyRow();
        const mainInput = screen.getAllByTestId('editor-input')[0];
        await selectIn(row);
        await selectIn(mainInput);

        await runTopMenu(COPY);

        expect(main.calls).toContain('copy');
        expect(execCommand).not.toHaveBeenCalled();
      });

      it('is not moved by the main editor reporting a selection while the user is in a footnote', async () => {
        const { main, row } = await renderWithReadOnlyRow();
        // A caret in the row: the footnote selection is not a range.
        await selectIn(row, { collapsed: true });
        expect(lastPublished(HAS_SELECTION)).toBe(false);

        await reportMainSelection(selectionRange);

        // The report is the main text's own business: it neither sets the key nor moves the target.
        expect(lastPublished(HAS_SELECTION)).toBe(false);
        await runTopMenu(COPY);
        expect(clipboardCallsOn(main)).toEqual([]);
        expect(execCommand).not.toHaveBeenCalled();
      });

      it('returns to the main text when the pane is hidden with the target on the footnotes', async () => {
        const { main, row, rerender } = await renderWithReadOnlyRow();
        main.setLiveSelection(selectionRange);
        await reportMainSelection(selectionRange);
        await selectIn(row, { collapsed: true });
        expect(lastPublished(HAS_SELECTION)).toBe(false);

        await rerender({ state: { footnotesPaneVisible: false, viewType: 'standard' } });

        expect(screen.queryAllByRole('option')).toHaveLength(0);
        expect(lastPublished(HAS_SELECTION)).toBe(true);
        await runTopMenu(COPY);
        expect(main.calls).toContain('copy');
        expect(execCommand).not.toHaveBeenCalled();
      });

      it('returns to the main text when the pane stops rendering while its toggle stays on', async () => {
        const { row, rerender } = await renderWithReadOnlyRow();
        await reportMainSelection(selectionRange);
        await selectIn(row, { collapsed: true });
        expect(lastPublished(HAS_SELECTION)).toBe(false);

        // The chapter subscription delivers no text, so the pane is not rendered although it is
        // still switched on. Same project, book and chapter, so nothing resets the target: only the
        // recheck on the pane's rendered state can return it to the main text, whose selection is
        // a range.
        // The data provider's "no value" for this data type
        // eslint-disable-next-line no-null/no-null
        chapterUsjValue.current = null;
        await rerender({ state: { footnotesPaneVisible: true, viewType: 'standard' } });

        expect(screen.queryAllByRole('option')).toHaveLength(0);
        expect(lastPublished(HAS_SELECTION)).toBe(true);
      });

      it('goes back to the main text after the chapter changes', async () => {
        const { main, row, rerender } = await renderWithReadOnlyRow();
        main.setLiveSelection(selectionRange);
        await selectIn(row);
        expect(execCommand).not.toHaveBeenCalled();

        await rerender({ chapterNum: 2 });

        await runTopMenu(COPY);
        expect(main.calls).toContain('copy');
        expect(execCommand).not.toHaveBeenCalled();
      });
    });
  });
});
