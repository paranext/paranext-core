declare module 'platform-scripture-editor' {
  import {
    AnnotationRange,
    SelectionRange as PlatformEditorSelectionRange,
    TypedMarkRemovalCause,
  } from '@eten-tech-foundation/platform-editor';
  // Used in TSDocs
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  import type { CheckLocation } from 'platform-scripture';
  // @ts-ignore: TS2307 - Cannot find module '@papi/core' or its corresponding type declarations
  import type { DataProviderDataType, IDataProvider, NetworkableObject } from '@papi/core';
  import type {
    KebabCase,
    LocalizeKey,
    UsfmScrRefVerseLocation,
    UsfmVerseLocation,
    UsjChapterLocation,
    UsjFlatTextChapterLocation,
    UsjVerseRefChapterLocation,
  } from 'platform-bible-utils';
  import { CSSProperties } from 'react';
  import { SerializedVerseRef } from '@sillsdev/scripture';
  import type { CommandNames } from 'papi-shared-types';

  // #region editor WebViewController messages

  /** Tell the editor to select a specific range */
  export type EditorMessageSelectRange = {
    method: 'selectRange';
    /** Goes to this Scripture Reference before setting the selection */
    scrRef: SerializedVerseRef;
    /** Endpoints of the selection. Should start at the same place as the scrRef */
    range: SelectionRange;
  };

  /** Tell the editor to merge these decorations into its existing decorations */
  export type EditorMessageUpdateDecorations = {
    method: 'updateDecorations';
    /** Decorations to add or update */
    decorationsToAdd?: EditorDecorations;
    /** List of IDs of decorations to remove completely */
    decorationsToRemove?: string[];
  };

  /**
   * Tell the editor to toggle between Standard view and Preview. This only has an effect in Power
   * mode; outside Power mode the editor has a single view, so nothing changes.
   */
  export type EditorMessageChangeScriptureView = {
    method: 'changeScriptureView';
  };

  /**
   * Tell the editor to show a specific Scripture view type. A `'standard'` or `'markers'` request
   * resolves to the formatted view (the Simple view) when the interface mode is not Power. In Power
   * mode a `'markers'` request is shown as Standard view.
   *
   * @experimental This message is unstable and may change or disappear without notice
   */
  export type EditorMessageSetScriptureView = {
    method: 'setScriptureView';
    viewType: ScriptureEditorViewType;
  };

  /**
   * Tell the editor to undo its last edit, unless the editor is read-only
   *
   * @experimental This message is unstable and may change or disappear without notice
   */
  export type EditorMessageUndo = {
    method: 'undo';
  };

  /**
   * Tell the editor to redo its last undone edit, unless the editor is read-only
   *
   * @experimental This message is unstable and may change or disappear without notice
   */
  export type EditorMessageRedo = {
    method: 'redo';
  };

  /** Tell the editor to toggle footnotes pane visibility */
  export type EditorMessageToggleFootnotesPaneVisibility = {
    method: 'toggleFootnotesPaneVisibility';
  };

  /** Tell the editor to change (toggle between bottom and side) footnotes pane location */
  export type EditorMessageChangeFootnotesPaneLocation = {
    method: 'changeFootnotesPaneLocation';
  };

  /** Tell the editor to insert a textual note (footnote, endnote, or cross-reference) */
  export type EditorMessageInsertTextualNoteAtSelection = {
    method:
      | 'insertFootnoteAtSelection'
      | 'insertCrossReferenceAtSelection'
      | 'insertEndnoteAtSelection';
  };

  /** Tell the editor to open the comment editor for inserting a new comment at the current verse */
  export type EditorMessageInsertCommentAtSelection = {
    method: 'insertCommentAtSelection';
  };

  /**
   * The action that triggered an annotation interaction.
   *
   * - `'clicked'` - The user clicked on the annotation
   * - {@link TypedMarkRemovalCause} - The annotation was removed for the specified reason
   *
   *   - `removed` - when the annotation is removed programmatically (manual remove action)
   *   - `destroyed` - when the text the annotation was on is completely deleted
   */
  export type AnnotationAction = 'clicked' | TypedMarkRemovalCause;

  /**
   * How `platformScriptureEditor.showResourceInReferencePanel` ended.
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type ShowResourceInReferencePanelResult =
    /** The resource is shown, in the tab with this web view ID */
    | { status: 'shown'; webViewId: string }
    /**
     * The tab could not be shown, or not in time. The user has been told, and the resource should
     * not be opened some other way.
     */
    | { status: 'notShown' }
    /**
     * Neither reference tab is open (outside Simple mode's layout), or the resource is of a kind
     * neither tab lists, which the catalog does not produce today. Open it some other way. With no
     * project open the resource is still shown in its tab — just not saved to any list.
     */
    | { status: 'openElsewhere' };

  /**
   * Handler function for annotation interactions. To handle annotation interactions, register a
   * command with this type and pass the command's name to the editor WebViewController with
   * {@link PlatformScriptureEditorWebViewController.setAnnotation}
   *
   * @param type The type of annotation (e.g., 'translator-comment')
   * @param id The unique identifier of the annotation
   * @param action The action that triggered the interaction
   */
  export type AnnotationActionHandler = (
    type: string,
    id: string,
    action: AnnotationAction,
  ) => Promise<void>;

  /** Tell the editor to set an annotation on the specified range */
  export type EditorMessageSetAnnotation = {
    method: 'setAnnotation';
    /**
     * Target verse ref for the annotation. If this reference is not displayed in the editor, the
     * annotation will not be added
     */
    verseRef: SerializedVerseRef;
    /** The annotation range in editor-usable format */
    annotationRange: AnnotationRange;
    /** The type of annotation (e.g., 'translator-comment') */
    annotationType: string;
    /** Unique identifier for this annotation */
    annotationId: string;
    /**
     * Optional command to execute when the annotation is interacted with. The command will be
     * called with the following parameters:
     *
     * - `type: string` - The type of annotation (e.g., 'translator-comment')
     * - `annotationId: string` - The unique identifier of the annotation
     * - `action: AnnotationAction` - The action that triggered the interaction
     *
     * We expect that the command handler has the function signature of
     * {@link AnnotationActionHandler}
     */
    interactionCommand?: CommandNames;
  };

  /** Tell the editor to run a command on an annotation */
  export type EditorMessageRunAnnotationAction = {
    method: 'runAnnotationAction';
    /** The unique identifier of the annotation */
    annotationId: string;
    /** The action to run on the annotation */
    action: AnnotationAction;
  };

  /**
   * Messages sent to the editor web view
   *
   * @experimental The set of editor messages may expand.
   */
  export type EditorWebViewMessage =
    | EditorMessageSelectRange
    | EditorMessageUpdateDecorations
    | EditorMessageChangeScriptureView
    | EditorMessageSetScriptureView
    | EditorMessageUndo
    | EditorMessageRedo
    | EditorMessageToggleFootnotesPaneVisibility
    | EditorMessageChangeFootnotesPaneLocation
    | EditorMessageInsertTextualNoteAtSelection
    | EditorMessageInsertCommentAtSelection
    | EditorMessageSetAnnotation
    | EditorMessageRunAnnotationAction;

  // #endregion editor WebViewController messages

  // #region Text Collection WebViewController

  /** Asks the Text Collection to reveal one resource's cell. */
  export type TextCollectionMessageRevealResource = {
    method: 'revealResource';
    /** The project whose cell to reveal */
    projectId: string;
  };

  /**
   * Messages sent to the Text Collection web view
   *
   * @experimental The set of Text Collection messages may expand.
   */
  export type TextCollectionWebViewMessage = TextCollectionMessageRevealResource;

  /**
   * Controller for a Text Collection web view (`platformScriptureEditor.scriptureTextGrid`)
   *
   * @experimental The set of Text Collection controller methods may expand.
   */
  export type TextCollectionWebViewController = NetworkableObject<{
    /**
     * Bring `projectId`'s cell into view and outline it until the next pointer press in the grid,
     * key press, or reveal, or until the tab is hidden. Keyboard focus moves to the verse-view row,
     * or to the scroll area holding the text in chapter and aligned views, and the resource is
     * announced to screen readers when the focused element does not name it.
     *
     * The Text Collection holds the request until its tab is shown and its resources have loaded.
     * It drops the request if the tab stays hidden for more than a few seconds or is hidden again
     * before the resources load, so a tab shown later does not jump. It is a no-op when the
     * resource is not shown, and when a single resource is shown in verse or chapter view, which
     * has no cells to choose between.
     *
     * @param projectId The project whose cell to reveal. Matched without regard to case.
     * @returns Resolves once the request is delivered, not once the cell is revealed, and does not
     *   say whether a cell was found. Rejects (or, through a revoked proxy, throws) if the request
     *   cannot be delivered, for example because the web view has closed.
     */
    revealResource(projectId: string): Promise<void>;
  }>;

  // #endregion Text Collection WebViewController

  // #region editor selection tracking

  /**
   * Data emitted when an editor's selection changes. Subscribe to the
   * `platformScriptureEditor.onDidSelectionChange` network event using
   * `papi.network.getNetworkEvent()` to receive these events.
   *
   * @example
   *
   * ```typescript
   * const unsubscribe = papi.network
   *   .getNetworkEvent('platformScriptureEditor.onDidSelectionChange')
   *   .event((data: SelectionChangeEvent) => {
   *     console.log(`Editor ${data.webViewId} selection changed:`, data.selection);
   *   });
   * ```
   */
  export type SelectionChangeEvent = {
    /** The WebView ID of the editor whose selection changed */
    webViewId: string;
    /** The current selection in the editor, or undefined if there is no selection */
    selection: ScriptureRangeUsjVerseRefChapterLocation | undefined;
  };

  // #endregion editor selection tracking

  // #region USFM locations and ranges

  /**
   * @deprecated 4 September 2025. Use `SelectionRange` from '@eten-tech-foundation/platform-editor'
   *   instead.
   */
  export type SelectionRange = PlatformEditorSelectionRange;

  /**
   * Position in Scripture. See {@link CheckLocation} for more information as this is mostly a
   * {@link CheckLocation}.
   *
   * Also added `bookNum` and `chapterNum` to the `jsonPath` result
   *
   * @deprecated 13 November 2025. This type of location is not generic enough to support all
   *   positions we need to be able to represent in USJ space. Use {@link UsjChapterLocation} and
   *   {@link UsfmVerseLocation} instead.
   */
  export type ScriptureLocation = UsjFlatTextChapterLocation | UsfmScrRefVerseLocation;

  /**
   * A pair of Scripture positions that are either in USFM or USJ format
   *
   * Note: some forms of properties in this type are deprecated; see {@link ScriptureLocation} for
   * details.
   */
  export type ScriptureRange = {
    /**
     * Starting point of the range in the document
     *
     * Note: some forms of this type are deprecated and will be removed eventually; see
     * {@link ScriptureLocation} for details.
     */
    start: UsjChapterLocation | UsfmVerseLocation | ScriptureLocation;
    /**
     * Ending point of the range in the document.
     *
     * Note: some forms of this type are deprecated and will be removed eventually; see
     * {@link ScriptureLocation} for details.
     */
    end: UsjChapterLocation | UsfmVerseLocation | ScriptureLocation;
  };

  /**
   * A pair of Scripture positions that are in USJ format specifically using
   * {@link UsjVerseRefChapterLocation}
   */
  export type ScriptureRangeUsjVerseRefChapterLocation = {
    /** Starting point of the Scripture range in the document */
    start: UsjVerseRefChapterLocation;
    /** Ending point of the Scripture range in the document */
    end: UsjVerseRefChapterLocation;
  };

  // #endregion USFM locations and ranges

  // #region editor decorations

  export type EditorContainer = {
    /** Styles applied to the div */
    style: CSSProperties | undefined;
  };

  export type EditorAlert = {
    /** Url of alert icon */
    iconUrl?: string;
    /**
     * Meaningful text explaining the alert icon that will be added as the `alt` text on the `img`
     * tag for accessibility purposes. Should be empty string or `undefined` _only_ for decorative
     * images.
     *
     * Automatically localized if this is a {@link LocalizeKey}.
     */
    iconAltText?: string | LocalizeKey;
    /**
     * Title of the alert. Plain text.
     *
     * Automatically localized if this is a {@link LocalizeKey}.
     */
    title?: string | LocalizeKey;
    /**
     * Description of the alert in Markdown format.
     *
     * Automatically localized if this is a {@link LocalizeKey}.
     */
    descriptionMd?: string | LocalizeKey;
    /**
     * Which [alert
     * variant](https://github.com/paranext/paranext-core/blob/main/lib/platform-bible-react/src/components/shadcn-ui/alert.tsx#L6)
     * you would like to use
     */
    variant?: string;
  };

  /** Configuration that adjusts the display of the editor or adds some display content to the editor */
  export type EditorDecorations = {
    /** Horizontal box at the top of the editor containing a notice to the user */
    headers?: { [headerId: string]: EditorAlert };
    /** Div containing the editor */
    containers?: { [containerId: string]: EditorContainer };
  };

  // #endregion editor decorations

  // #region editor WebView types

  /**
   * Ways Scripture project text can be viewed in the editor. `'formatted'` is the editable Simple
   * view outside Power mode and Preview, which is read-only, in Power mode. `'standard'` is
   * Standard view (Power mode only). `'markers'` is a value saved by earlier versions; it is shown
   * as Standard view in Power mode and as the Simple view otherwise.
   *
   * @experimental The set of view types is expected to grow.
   */
  export type ScriptureEditorViewType = 'formatted' | 'markers' | 'standard';

  /** Options for configuring the editor you are opening */
  export type OpenEditorOptions = {
    /** Decorations to add to the editor */
    decorations: EditorDecorations;
    /**
     * Ways Scripture project text can be viewed in the editor
     *
     * Defaults to 'standard' in Power mode and 'formatted' otherwise.
     *
     * @experimental
     */
    viewType?: ScriptureEditorViewType;
    /**
     * When the footnote pane is shown, where it should be positioned
     *
     * Defaults to 'bottom'.
     */
    footnotesPanePosition?: 'bottom' | 'trailing';
    /**
     * Percentage of the available space that the footnote pane should take up when it is shown.
     * This should be a number between 3 and 97. (0-100 are "legal" values for the components but
     * nonsensical from a UX perspective.)
     *
     * Defaults to 20.
     */
    footnotesPaneSizePercent?: number;
    /**
     * Flag indicating whether the footnote pane should be displayed
     *
     * Defaults to false.
     */
    footnotesPaneVisible?: boolean;
    /**
     * Url of image to show on the title bar of the tab
     *
     * Defaults to the software's standard logo.
     */
    iconUrl?: string;
    /**
     * Name of the tab (or a localizeKey for the name that will automatically be localized) for the
     * WebView.
     *
     * If a localized string is passed in, the following replacement strings will be processed in
     * the localized string:
     *
     * - `{projectName}`: The name of the project opened in the editor (`platform.name` setting), or
     *   its id when the name is unavailable
     * - `{projectId}`: Same as `{projectName}`. Prefer `{projectName}`.
     * - `{editable}`: The localized editable or read-only indicator (in English, `(Editable)` or
     *   `(Read-only)`), or nothing for a resource (the placeholder and the space next to it are
     *   removed).
     */
    title?: string | LocalizeKey;
    /** Tooltip that is shown when hovering over the webview title */
    tooltip?: string;
  };

  export type PlatformScriptureEditorWebViewController = NetworkableObject<{
    /**
     * Set the current selection on the editor, navigating to the range's book and chapter first if
     * the editor is showing another, and scroll the range itself into view: a range already fully
     * on screen stays put; otherwise its first line lands just below the top of the editor. If the
     * editor's tab is hidden, the selection is made at once and the scroll happens when the tab is
     * next shown.
     *
     * The reference the navigation publishes to the editor's scroll group is the range's full verse
     * reference, not just its book and chapter, so other views on the same scroll group land on the
     * same verse.
     *
     * The jump is ABANDONED — with no selection and no scroll — if the editor lands on a chapter
     * other than the one requested before the range's content arrives (e.g. the user navigates away
     * while the jump is still pending); the returned promise still resolves normally. It also falls
     * back to scrolling to the verse, rather than the range, when the selection cannot be applied
     * or its geometry cannot be measured.
     *
     * The returned promise resolves once the request has been sent to the editor, not once the
     * scroll (or the navigation, selection, or fallback it may trigger) has finished.
     */
    selectRange(range: ScriptureRange): Promise<void>;
    /**
     * Toggle the editor between Standard view and Preview. This only has an effect in Power mode;
     * outside Power mode the editor has a single view, so nothing changes.
     */
    changeScriptureView(): Promise<void>;
    /**
     * Show a specific Scripture view type in the editor (`'standard'` and `'markers'` resolve to
     * the formatted view, the Simple view, outside Power mode; in Power mode `'markers'` is shown
     * as Standard view)
     *
     * @experimental This method is unstable and may change or disappear without notice
     */
    setScriptureView(viewType: ScriptureEditorViewType): Promise<void>;
    /**
     * Undo the last edit in the editor. Does nothing but tell the user while the editor is
     * read-only
     *
     * @experimental This method is unstable and may change or disappear without notice
     */
    undo(): Promise<void>;
    /**
     * Redo the last undone edit in the editor. Does nothing but tell the user while the editor is
     * read-only
     *
     * @experimental This method is unstable and may change or disappear without notice
     */
    redo(): Promise<void>;
    /** Toggle the visibility of the footnotes pane in the editor */
    toggleFootnotesPaneVisibility(): Promise<void>;
    /**
     * Move the footnotes pane between the bottom and beside the text, opening it if it is hidden.
     * Resolves to the location the pane moves to
     */
    changeFootnotesPaneLocation(): Promise<'bottom' | 'trailing'>;
    /**
     * Add or update decorations in the editor. New decoration definitions with the same id
     * overwrite existing decorations
     *
     * @param decorationsToAdd Decorations to add or update
     * @param decorationsToRemove List of IDs of decorations to remove completely
     */
    updateDecorations(
      decorationsToAdd: EditorDecorations | undefined,
      decorationsToRemove?: string[],
    ): Promise<void>;
    /** Function to insert a footnote in the editor at the current selection */
    insertFootnoteAtSelection(): Promise<void>;
    /** Function to insert a cross-reference in the editor at the current selection */
    insertCrossReferenceAtSelection(): Promise<void>;
    /** Function to insert an endnote in the editor at the current selection */
    insertEndnoteAtSelection(): Promise<void>;
    /**
     * Function to open the comment editor for inserting a new project comment at the current verse.
     * Checks permissions and fetches assignable users before opening the editor.
     */
    insertCommentAtSelection(): Promise<void>;
    /**
     * Set an annotation on the specified Scripture range. The annotation will be highlighted in the
     * editor.
     *
     * @param range The Scripture range to annotate. If this reference is not displayed in the
     *   editor, the annotation will not be added
     * @param annotationType The type of annotation (e.g., 'translator-comment', 'spelling')
     * @param annotationId Unique identifier for this annotation
     * @param interactionCommand Optional command to execute when the annotation is interacted with.
     *   The command will be called with the following parameters:
     *
     *   - `type: string` - The type of annotation (e.g., 'translator-comment')
     *   - `annotationId: string` - The unique identifier of the annotation
     *   - `action: AnnotationAction` - The action that triggered the interaction
     *
     *   We expect that the command handler has the function signature of
     *   {@link AnnotationActionHandler}
     */
    setAnnotation(
      range: ScriptureRange,
      annotationType: string,
      annotationId: string,
      interactionCommand?: CommandNames,
    ): Promise<void>;
    /**
     * Focus on a specific comment thread. Opens the Comments List web view for this project (or
     * focuses it if already open) and scrolls to the specified thread.
     *
     * @param threadId The ID of the thread to focus on
     */
    focusComment(threadId: string): Promise<void>;
    /**
     * Manually run an action on an annotation.
     *
     * @param annotationId The ID of the annotation to run the action on
     * @param action The action to run on the annotation. Note: running `destroyed` will trigger the
     *   annotation `removed` action because `destroyed` is specifically due to the text being
     *   deleted whereas `removed` is a programmatic removal
     */
    runAnnotationAction(annotationId: string, action: AnnotationAction): Promise<void>;
    /**
     * Get the current selection in the editor.
     *
     * If the editor has already reported a selection, resolves immediately with that value (or
     * `undefined` if the editor reported no selection). If the editor has not yet reported any
     * selection at the time of the call, waits up to 10 seconds for the first selection and
     * resolves with `undefined` if none arrives in that window. Rejects only if the editor's
     * controller is disposed while waiting.
     *
     * @returns The current selection range, or `undefined` if the editor reported no selection
     */
    getSelection(): Promise<ScriptureRangeUsjVerseRefChapterLocation | undefined>;
    /**
     * **INTERNAL - DO NOT USE DIRECTLY.** This method is intended to be called only by the
     * Scripture editor WebView itself to notify the backend of selection changes. External callers
     * should subscribe to the `platformScriptureEditor.onDidSelectionChange` network event or use
     * `getSelection()` instead.
     *
     * @param selection The new selection in Scripture range format, or undefined if there is no
     *   selection
     * @internal
     */
    updateSelectionInternal(
      selection: ScriptureRangeUsjVerseRefChapterLocation | undefined,
    ): Promise<void>;
  }>;

  // #endregion editor WebView types

  // #region annotation style data provider types

  /**
   * CSS-like style properties for annotations. This is a constrained subset of CSS that allows
   * extensions to define custom annotation styles while supporting theme variables.
   *
   * Supports CSS custom properties (e.g., `var(--primary)`) for theme-aware styling.
   *
   * An annotation can paint several elements — a verse number and the text after it, text on both
   * sides of a character style's edge. `border`, `borderRadius`, `padding` and `margin` are drawn
   * as one box across them whatever their value (a `var()`, three or four values, an elliptical
   * radius, `!important`): every element gets the value as written, then loses the leading sides
   * (and corners) unless it is the first element and the trailing sides unless it is the last. Each
   * element's top and bottom follow its own font size and baseline, so over a raised, smaller verse
   * number they sit inside the text's. An annotation that paints one element is drawn as the style
   * reads. A view's own rule that outranks the annotation's class keeps its value: outside Standard
   * view a verse number keeps its own padding and margin, unless the style's value is `!important`.
   * Where annotations of two registered types paint one element, the element shows one value per
   * property: the `!important` one, or else (also when both are) the one of the type registered
   * later. That property's sides follow the same type: the element keeps a side where it is that
   * type's annotation's first or last element, and loses it in the middle. The type is picked
   * property by property, so two types setting different box properties each draw their own there.
   */
  export type AnnotationStyleProperties = {
    /**
     * Background color. Supports CSS color values including theme variables.
     *
     * @example 'yellow'
     *
     * @example 'rgba(255, 255, 0, 0.3)'
     *
     * @example 'var(--accent)'
     */
    backgroundColor?: string;

    /**
     * Border style. Drawn as one box around everything an annotation paints: the top and bottom
     * border on every element, the leading border on the first and the trailing border on the
     * last.
     *
     * @example '1px solid red'
     *
     * @example '2px dashed var(--border)'
     */
    border?: string;

    /**
     * Border radius for rounded corners. Only the outer corners of everything an annotation paints
     * stay rounded: the leading corners of its first element and the trailing corners of its last.
     *
     * @example '4px'
     *
     * @example '0.25rem'
     */
    borderRadius?: string;

    /**
     * Text color. Supports CSS color values including theme variables.
     *
     * @example 'red'
     *
     * @example '#ff0000'
     *
     * @example 'var(--primary)'
     *
     * @example 'var(--destructive)'
     */
    color?: string;

    /**
     * Cursor style when hovering over annotated text.
     *
     * @example 'pointer'
     *
     * @example 'help'
     */
    cursor?: string;

    /**
     * Font style.
     *
     * @example 'italic'
     *
     * @example 'oblique'
     */
    fontStyle?: string;

    /**
     * Font weight (normal, bold, or numeric values 100-900).
     *
     * @example 'bold'
     *
     * @example '600'
     */
    fontWeight?: string | number;

    /**
     * Margin. The top and bottom apply to every element an annotation paints and the horizontal
     * parts only before its first element and after its last.
     *
     * @example '2px'
     *
     * @example '0.25rem 0.5rem'
     */
    margin?: string;

    /**
     * Opacity (0 to 1).
     *
     * @example 0.5
     *
     * @example '0.8'
     */
    opacity?: string | number;

    /**
     * Padding. The top and bottom apply to every element an annotation paints and the horizontal
     * parts only inside the leading side of its first element and the trailing side of its last.
     *
     * @example '2px'
     *
     * @example '0.25rem 0.5rem'
     */
    padding?: string;

    /**
     * Text decoration color. Supports CSS color values including theme variables.
     *
     * @example 'red'
     *
     * @example 'var(--destructive)'
     */
    textDecorationColor?: string;

    /**
     * Text decoration line (underline, overline, line-through, or combinations).
     *
     * @example 'underline'
     *
     * @example 'underline wavy'
     *
     * @example 'line-through'
     */
    textDecorationLine?: string;

    /**
     * Text decoration style (solid, double, dotted, dashed, wavy).
     *
     * @example 'wavy'
     *
     * @example 'dotted'
     */
    textDecorationStyle?: string;

    /**
     * Text decoration thickness.
     *
     * @example '2px'
     *
     * @example '0.1em'
     */
    textDecorationThickness?: string;
  };

  /**
   * A nonce (unique identifier) returned when setting an annotation style, used for deleting that
   * style later.
   */
  export type AnnotationStyleNonce = string;

  /** Data types for the annotation style data provider. */
  export type AnnotationStyleDataProviderDataTypes = {
    /** Complete CSS stylesheet containing all registered annotation styles. */
    AnnotationStylesheet: DataProviderDataType<undefined, string, never>;
  };

  /** Custom methods for the annotation style data provider. */
  export type AnnotationStyleDataProviderMethods = {
    /**
     * Register a new annotation style or update an existing one.
     *
     * Note that if the same `typeName` is used again, it will throw an error. Each annotation style
     * must have a unique `typeName`. To update an existing style, delete it first using its nonce
     * and then register the new style.
     *
     * @example
     *
     * ```typescript
     * const nonce = await annotationStyleDataProvider.registerAnnotationStyle(
     *   'spelling-error',
     *   {
     *     textDecorationLine: 'underline',
     *     textDecorationStyle: 'wavy',
     *     textDecorationColor: 'var(--destructive)',
     *     cursor: 'pointer',
     *   },
     * );
     * ```
     *
     * @param typeName A unique name for the annotation style type. This should be in kebab-case
     *   (lowercase letters and hyphens only) to ensure valid CSS class naming.
     * @param definition The annotation style definition containing style properties
     * @returns A nonce (unique identifier) that can be used to delete this style later
     */
    registerAnnotationStyle<T extends string>(
      typeName: KebabCase<T>,
      definition: AnnotationStyleProperties,
    ): Promise<AnnotationStyleNonce>;

    /**
     * Delete an annotation style using its nonce.
     *
     * @example
     *
     * ```typescript
     * const deleted = await annotationStyleDataProvider?.deleteAnnotationStyle(nonce);
     * if (deleted) {
     *   console.debug('Annotation style successfully deleted');
     * } else {
     *   console.warn('Annotation style not found');
     * }
     * ```
     *
     * @param nonce The nonce returned from registerAnnotationStyle
     * @returns True if the style was successfully deleted, false if the nonce was not found
     */
    deleteAnnotationStyle(nonce: AnnotationStyleNonce): Promise<boolean>;

    /**
     * Provides all registered annotation styles in stylesheet form
     *
     * @example
     *
     * ```typescript
     * const stylesheet = await annotationStyleDataProvider.getAnnotationStylesheet();
     * console.log('Current annotation styles stylesheet:', stylesheet);
     * ```
     *
     * @returns Complete CSS stylesheet containing all registered annotation styles
     */
    getAnnotationStylesheet(): Promise<string>;
  };

  /**
   * Data provider for managing annotation styles. Allows extensions to register custom annotation
   * styles that are converted to CSS stylesheets for use in the editor.
   */
  export type AnnotationStyleDataProvider = IDataProvider<AnnotationStyleDataProviderDataTypes> &
    AnnotationStyleDataProviderMethods;

  // #endregion annotation style data provider types
}

declare module 'papi-shared-types' {
  import type {
    AnnotationStyleDataProvider,
    OpenEditorOptions,
    PlatformScriptureEditorWebViewController,
    SelectionChangeEvent,
    ShowResourceInReferencePanelResult,
    TextCollectionWebViewController,
  } from 'platform-scripture-editor';
  import type { ResourceType } from 'platform-bible-utils';
  // @ts-ignore: TS2307 - Cannot find module '@papi/core' or its corresponding type declarations
  import type { NotificationClickCommandHandler } from '@papi/core';

  export interface NetworkEvents {
    /**
     * Emitted when the selection in a Scripture editor changes. Subscribe using
     * `papi.network.getNetworkEvent('platformScriptureEditor.onDidSelectionChange')`.
     */
    'platformScriptureEditor.onDidSelectionChange': SelectionChangeEvent;
    /**
     * Emitted to tell the reactive resource/model-text panels to apply the current (synced) admin
     * layout for a project — i.e. "re-arm" their in-memory hold. Fired on auto-apply and on the
     * user confirming a buffered layout. Subscribe with
     * `papi.network.getNetworkEvent('platformScriptureEditor.onSharedLayoutApply')`.
     */
    'platformScriptureEditor.onSharedLayoutApply': { projectId: string };
    /**
     * Emitted just before a scripture editor web view is opened or replaced with a new project.
     * `switchId` uniquely identifies this switch and pairs it with the matching
     * `platformScriptureEditor.onDidSwitchProject` event. Subscribe with
     * `papi.network.getNetworkEvent('platformScriptureEditor.onWillSwitchProject')`.
     *
     * @experimental Recently-added switch-pairing plumbing for the workspace-updating overlay; the
     *   payload shape and event name are not yet a settled contract and may change.
     */
    'platformScriptureEditor.onWillSwitchProject': { switchId: string };
    /**
     * Emitted after the scripture editor web view open/replace call resolves. Carries the
     * `switchId` of the `platformScriptureEditor.onWillSwitchProject` event that started the
     * switch. Subscribe with
     * `papi.network.getNetworkEvent('platformScriptureEditor.onDidSwitchProject')`.
     *
     * @experimental Recently-added switch-pairing plumbing for the workspace-updating overlay; the
     *   payload shape and event name are not yet a settled contract and may change.
     */
    'platformScriptureEditor.onDidSwitchProject': { switchId: string };
  }

  export interface SettingTypes {
    /**
     * Feature flag (default `true`) that gates the Scripture Text Grid web view. When `false`, the
     * web view is not registered and cannot be opened or restored.
     */
    'platformScriptureEditor.enableScriptureTextGrid': boolean;
    /**
     * Delay in milliseconds before the editor settles pending marker edits in place while the user
     * is idle, in editable marker modes. The default (`1000`) matches the editor's own built-in
     * idle delay, so an unset setting behaves identically to no setting at all. `0` settles
     * immediately after each edit; `-1` disables the editor's idle settle clock entirely, so
     * pending edits settle only on caret departure, Enter, blur, or when the document is read.
     *
     * Deliberately typed `number`, never `number | undefined`: an undefined-able member widens the
     * whole `SettingTypes` union, silently disabling the compile-time guards that catch a settings
     * mock's implicit-undefined fallthrough for every OTHER setting.
     *
     * @experimental A tuning knob for the Standard view marker-settle cadence; the setting name
     *   and value semantics are not yet a settled contract and may change.
     */
    'platformScriptureEditor.markerSettleDelayMs': number;
    /**
     * Hidden: the resource the Bible texts and Commentaries panels last showed for each project, so
     * each project shows its own after a project switch or a restart. Keyed by the kind of resource
     * the panel lists, then by project id (the empty string for no project open).
     * `selectedResourceId` is what the panel shows; `userPickedResourceId` is the resource the user
     * last chose themselves, which tells it apart from one the panel fell back to.
     *
     * Write it with `platformScriptureEditor.updateResourceSelection`, which merges one project's
     * entry into it, rather than setting it whole.
     */
    'platformScriptureEditor.resourceSelectionByProjectId': Partial<
      Record<
        Extract<ResourceType, 'ScriptureResource' | 'CommentaryResource'>,
        Record<string, { selectedResourceId?: string; userPickedResourceId?: string }>
      >
    >;
  }

  export interface CommandHandlers {
    /**
     * Opens a new editor WebView and returns the WebView id
     *
     * @param projectId Optional project ID of the project/resource to open. If a resource ID (not
     *   editable) is provided, this will properly open the resource viewer. Prompts the user to
     *   select a project if this parameter is not provided.
     * @param options Options for configuring the editor you are opening
     * @param existingTabIdToReplace Optional ID of the tab that should be replaced by the scripture
     *   editor. Honored in `platform.interfaceMode === 'power'`. Ignored in `platform.interfaceMode
     *   === 'simple'` — every open routes to the editor column regardless of which tab the caller
     *   named.
     * @param webViewIdToCloseOnOpen Optional ID of the web view the user opened the project from,
     *   such as Home. Honored in `platform.interfaceMode === 'simple'` only: once the project has
     *   opened, that web view is closed before the "Updating project view" cover lifts, so it is
     *   never seen in front of the project, and the project is recorded as recently opened, which
     *   the closed web view can no longer do. Nothing is closed when the open fails. The close can
     *   tear down the caller before this command answers, so a caller passing its own ID must not
     *   rely on code after the call.
     * @returns WebView id for new editor WebView or `undefined` if the user canceled the dialog
     */
    'platformScriptureEditor.openScriptureEditor': (
      projectId?: string | undefined,
      options?: OpenEditorOptions,
      existingTabIdToReplace?: string,
      webViewIdToCloseOnOpen?: string,
    ) => Promise<string | undefined>;

    /**
     * Opens a new read-only editor WebView and returns the WebView id
     *
     * In Simple mode this opens in the editor column, replacing the project there. To open a
     * resource the user asked for in Simple mode, call
     * `platformScriptureEditor.showResourceInReferencePanel` first, and this only when that answers
     * `openElsewhere`.
     *
     * @param projectId Optional project ID of the project/resource to open. If a project ID
     *   (editable) is provided, this will properly open the Scripture editor. Prompts the user to
     *   select a resource if this parameter is not provided.
     * @param options Options for configuring the editor you are opening
     * @param existingTabIdToReplace Optional ID of the tab that should be replaced by the resource
     *   viewer. Honored in `platform.interfaceMode === 'power'`. Ignored in `platform.interfaceMode
     *   === 'simple'` — every open routes to the editor column regardless of which tab the caller
     *   named.
     * @returns WebView id for new editor WebView or `undefined` if the user canceled the dialog
     */
    'platformScriptureEditor.openResourceViewer': (
      projectId?: string | undefined,
      options?: OpenEditorOptions,
      existingTabIdToReplace?: string,
    ) => Promise<string | undefined>;

    /**
     * Toggles the editor between Standard view and Preview for the given WebView ID. This only has
     * an effect in Power mode; outside Power mode the editor has a single view, so nothing
     * changes.
     *
     * @param webViewId The WebView ID of the scripture editor or resource viewer.
     */
    'platformScriptureEditor.changeView': (webViewId: string | undefined) => Promise<void>;

    /**
     * Shows Standard view in the editor for the given WebView ID. Outside Power mode the editor
     * shows the Simple view instead.
     *
     * @param webViewId The WebView ID of the scripture editor or resource viewer.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platformScriptureEditor.setViewStandard': (webViewId: string | undefined) => Promise<void>;

    /**
     * Shows Preview (the formatted view) in the editor for the given WebView ID. Preview is
     * read-only in Power mode.
     *
     * @param webViewId The WebView ID of the scripture editor or resource viewer.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platformScriptureEditor.setViewPreview': (webViewId: string | undefined) => Promise<void>;

    /**
     * Undoes the last edit in the editor for the given WebView ID. Does nothing but tell the user
     * while the editor is read-only.
     *
     * @param webViewId The WebView ID of the scripture editor or resource viewer.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platformScriptureEditor.undo': (webViewId: string | undefined) => Promise<void>;

    /**
     * Redoes the last undone edit in the editor for the given WebView ID. Does nothing but tell the
     * user while the editor is read-only.
     *
     * @param webViewId The WebView ID of the scripture editor or resource viewer.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platformScriptureEditor.redo': (webViewId: string | undefined) => Promise<void>;

    /**
     * Toggles the visibility of the footnotes pane for the given the WebView ID
     *
     * @param webViewId The WebView ID of the scripture editor or resource viewer.
     */
    'platformScriptureEditor.toggleFootnotes': (webViewId: string | undefined) => Promise<void>;

    /**
     * Moves the footnotes pane between the bottom and beside the text for the given WebView ID,
     * opening it if it is hidden.
     *
     * @param webViewId The WebView ID of the scripture editor or resource viewer.
     */
    'platformScriptureEditor.changeFootnotesPaneLocation': (
      webViewId: string | undefined,
    ) => Promise<void>;

    /**
     * Command to insert a footnote into a given editor web view.
     *
     * `editorWebViewId` is optional in the type but required in practice: with no id, or an id that
     * no longer names an open Scripture editor, the command no-ops silently rather than inserting
     * anywhere. A resolved promise means the request was DELIVERED to the web view, not that a note
     * was inserted — the web view can still refuse the insert (e.g. read-only, no selection), and a
     * refusal is not reported to the caller.
     *
     * @param editorWebViewId The ID of the web view to insert the footnote for
     */
    'platformScriptureEditor.insertFootnoteAtSelection': (
      editorWebViewId?: string | undefined,
    ) => Promise<void>;

    /**
     * Command to insert a cross-reference into a given editor web view. See the
     * `platformScriptureEditor.insertFootnoteAtSelection` command's TSDoc above for the
     * `editorWebViewId` and resolution caveats, which apply identically here.
     *
     * @param editorWebViewId The ID of the web view to insert the cross-reference for
     */
    'platformScriptureEditor.insertCrossReferenceAtSelection': (
      editorWebViewId?: string | undefined,
    ) => Promise<void>;

    /**
     * Command to insert an endnote into a given editor web view. See the
     * `platformScriptureEditor.insertFootnoteAtSelection` command's TSDoc above for the
     * `editorWebViewId` and resolution caveats, which apply identically here.
     *
     * @param editorWebViewId The ID of the web view to insert the endnote for
     */
    'platformScriptureEditor.insertEndnoteAtSelection': (
      editorWebViewId?: string | undefined,
    ) => Promise<void>;

    /**
     * Command to insert a project comment at the current verse in a given editor web view. Opens a
     * comment editor popover for drafting the comment content and optionally assigning to a user.
     * See the `platformScriptureEditor.insertFootnoteAtSelection` command's TSDoc above for the
     * `editorWebViewId` caveat, which applies here too — but resolution does NOT behave
     * identically: this command's controller rethrows when the user lacks permission to create
     * comments, so the returned promise CAN reject, and a sync-blocked comment shows the user a
     * notice rather than failing silently.
     *
     * @param editorWebViewId The ID of the web view to insert the comment for
     */
    'platformScriptureEditor.insertCommentAtSelection': (
      editorWebViewId?: string | undefined,
    ) => Promise<void>;
    /**
     * Dismiss the read-only Preview notification for a given notification ID. The command receives
     * the `notificationId` when the notification's click action is used.
     */
    'platformScriptureEditor.dismissMarkerNotificationForProjectToday': NotificationClickCommandHandler;
    /**
     * Notification "Apply now" handler: applies the buffered shared layout for the project tied to
     * the given notification id, then dismisses the notification.
     */
    'platformScriptureEditor.applySharedLayout': NotificationClickCommandHandler;
    /**
     * Replays the project-switch side effects (S/R sync, admin's shared layout auto-apply,
     * recording recently-opened) for a project whose Scripture Editor tab is already showing
     * correctly. `openScriptureEditor` cannot be used for this: when the target project already
     * matches the active editor tab, its dispatch resolves to `focus-existing` and returns before
     * any of those side effects run. Intended for callers (e.g. Platform.Bible core's Power ->
     * Simple mode switch) that bake `projectId` directly into a layout instead of routing through
     * `openScriptureEditor`.
     *
     * @param projectId The project now showing in the Scripture Editor.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platformScriptureEditor.finalizeProjectSwitch': (projectId: string) => Promise<void>;
    /**
     * After a switch from Simple to Power mode, send/receives the project if it holds local changes
     * to send. Resolves as soon as that work has started, not when it ends; the sync reports its
     * own progress and failures, so this never rejects for them. Syncs nothing if the user chose
     * "Don't sync yet" this session.
     *
     * Intended for Platform.Bible core's Simple -> Power mode switch.
     *
     * @param projectId The project the Simple-mode Scripture Editor was showing.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platformScriptureEditor.syncOnSwitchToPower': (projectId: string) => Promise<void>;
    /**
     * Opens the model text panel WebView for a translation project
     *
     * @param projectId The project ID of the translation project (not the resource). If not
     *   provided, the panel opens in a "no project" state.
     * @returns WebView id for the opened panel, or `undefined` if it could not be opened
     */
    'platformScriptureEditor.openModelText': (projectId?: string) => Promise<string | undefined>;
    /**
     * Opens the Bible Texts or Commentaries resource panel WebView for a project. If a panel of the
     * requested type is already open, reloads it with the new project and brings it to front;
     * otherwise opens a new tab.
     *
     * @param resourceType 'ScriptureResource' for the Bible Texts tab, 'CommentaryResource' for the
     *   Commentaries tab
     * @param projectId The project ID to display resources for. If not provided, the panel opens
     *   with whatever project was previously shown (or no project if it is new).
     * @returns WebView id for the opened panel, or `undefined` if it could not be opened
     */
    'platformScriptureEditor.openResourceText': (
      resourceType: Extract<ResourceType, 'ScriptureResource' | 'CommentaryResource'>,
      projectId?: string,
    ) => Promise<string | undefined>;
    /**
     * Changes the resource the Bible texts or Commentaries panel keeps for one project, in the
     * `platformScriptureEditor.resourceSelectionByProjectId` setting. Every other project's, and
     * the other panel's, is kept. Writes run one at a time in the order they arrive, so two quick
     * changes cannot undo each other.
     *
     * @param resourceType 'ScriptureResource' for the Bible Texts tab, 'CommentaryResource' for the
     *   Commentaries tab
     * @param projectId The project, or `undefined` for a panel with no project open
     * @param update The fields to change; a field left `undefined` keeps its value
     */
    'platformScriptureEditor.updateResourceSelection': (
      resourceType: Extract<ResourceType, 'ScriptureResource' | 'CommentaryResource'>,
      projectId: string | undefined,
      update: { selectedResourceId?: string; userPickedResourceId?: string },
    ) => Promise<void>;
    /**
     * Shows a locally-installed resource in the tab for its kind — Commentaries for commentaries,
     * Bible texts for Bible texts and for resources the catalog does not describe — and brings that
     * tab to the front. Unless the team's list already has it, the resource is added to the current
     * user's personal list for the project the tab shows. It is shown but not added when that
     * cannot be settled safely (the team's list or the resource's catalog entry cannot be read
     * yet). The team's list is never written.
     *
     * Decides within 20 seconds of the request, waiting behind another show included, whether to go
     * ahead: a show that has not got as far as saving by then is dropped, and the user told. One
     * that has started saving runs to completion, however long the save and the tab's reload take.
     *
     * @param resourceProjectId The local project id of the resource to show
     * @returns How the show ended. The command itself never rejects: a rejection means it was not
     *   reached, or PAPI's request timeout (`platform.requestTimeout`) elapsed first — a show that
     *   has started saving can run past it.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platformScriptureEditor.showResourceInReferencePanel': (
      resourceProjectId: string,
    ) => Promise<ShowResourceInReferencePanelResult>;
    /**
     * Brings the Bible texts tab to the front. If it isn't open, opens it for the editor's project.
     * An open tab is raised, never reloaded, so it keeps its state.
     *
     * @param editorWebViewId The scripture editor the request came from
     * @returns The Bible texts web view's ID, or `undefined` if it couldn't be shown
     */
    'platformScriptureEditor.showBibleTextsPanel': (
      editorWebViewId?: string,
    ) => Promise<string | undefined>;
    /**
     * Brings the Commentaries tab to the front. If it isn't open, opens it for the editor's
     * project. An open tab is raised, never reloaded, so it keeps its state.
     *
     * @param editorWebViewId The scripture editor the request came from
     * @returns The Commentaries web view's ID, or `undefined` if it couldn't be shown
     */
    'platformScriptureEditor.showCommentariesPanel': (
      editorWebViewId?: string,
    ) => Promise<string | undefined>;
    /**
     * Brings the Text collection tab to the front. If it isn't open, opens it; if the feature is
     * unavailable (the provider was never registered), opens nothing and shows a warning instead.
     *
     * @param editorWebViewId The scripture editor the request came from (unused)
     * @returns The Text collection web view's ID, or `undefined` if it could not be shown
     */
    'platformScriptureEditor.showTextCollectionPanel': (
      editorWebViewId?: string,
    ) => Promise<string | undefined>;
  }

  export interface DataProviders {
    'platformScriptureEditor.annotationStyle': AnnotationStyleDataProvider;
  }

  export interface WebViewControllers {
    'platformScriptureEditor.react': PlatformScriptureEditorWebViewController;
    'platformScriptureEditor.scriptureTextGrid': TextCollectionWebViewController;
  }
}
