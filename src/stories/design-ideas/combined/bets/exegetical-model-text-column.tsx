/**
 * The left column with the Source Language Tools: the source text on top, then the two reference
 * texts, Base text and Model text, as the Two Reference Texts sketch has them. The reference texts
 * sit one above the other or side by side, with dividers resizing every part, or every text shown
 * becomes a tab at the top of the column. View options in the top part's ⋮ menu (in the tab row, as
 * tabs) show or hide each text (one always stays), switch the layout and label the texts Base and
 * Model.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  ToggleGroup,
  ToggleGroupItem,
} from 'platform-bible-react';
import { Columns2, EllipsisVertical, PanelTop, Rows2 } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useMemo, useState } from 'react';
import {
  ModelTextPanel,
  ModelTextPanelOptionsContext,
  useModelTextShortName,
} from '../../unified-designs.stories';
import { useCombinedEditor } from '../combined-editor.context';
import { BaseTextPanel, TextLabel } from './exegetical-base-text-panel';
import { sourceChapter } from './exegetical-chapters';
import { BASE_TEXTS } from './exegetical-base-text.data';
import {
  CopyrightDialog,
  CopyrightItem,
  ExegeticalSourceTextPanel,
  type SourceViewOptions,
  SourceViewItems,
  useSourceViewOptions,
} from './exegetical-source-text.component';
import { TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  show: 'Show',
  sourceText: 'Source language text',
  baseText: 'Base text',
  modelText: 'Model text',
  viewOptions: 'View options',
  keepOneText: 'The column must show at least one text: show another text first',
  referenceTexts: 'Base and Model text',
  stacked: 'One above the other',
  sideBySide: 'Side by side',
  asTabs: 'As tabs',
  needsBothReferenceTexts: 'Show both Base text and Model text to arrange them',
  needsTwoTexts: 'Show at least two texts to show them as tabs',
  sourceTab: (language: string) => `Source (${language})`,
  modelTab: 'Model text',
  texts: 'Texts',
  labels: 'Label the texts Base and Model',
  toStacked: 'Show reference texts one above the other',
  toSideBySide: 'Show reference texts side by side',
};

type TextKey = 'source' | 'base' | 'model';
type Shown = Readonly<Record<TextKey, boolean>>;
type ReferenceLayout = 'stacked' | 'sideBySide' | 'tabs';

const TEXT_KEYS: readonly TextKey[] = ['source', 'base', 'model'];

/** Corners and borders for a button of a joined toggle group, by its position in the group. */
function joinedItemClasses(index: number, count: number): string {
  if (index === 0) return 'tw:rounded-e-none!';
  if (index === count - 1) return 'tw:rounded-s-none! tw:border-s-0!';
  return 'tw:rounded-none! tw:border-s-0!';
}

const REFERENCE_LAYOUT_BUTTONS: readonly {
  value: ReferenceLayout;
  label: string;
  Icon: typeof Rows2;
}[] = [
  { value: 'stacked', label: STRINGS.stacked, Icon: Rows2 },
  { value: 'sideBySide', label: STRINGS.sideBySide, Icon: Columns2 },
  { value: 'tabs', label: STRINGS.asTabs, Icon: PanelTop },
];

/**
 * Keeps keys pressed in a toggle group inside a dropdown menu from reaching the menu, whose
 * typeahead and arrow keys would otherwise move focus away from the group. Escape and Tab still
 * reach it, so they close the menu as usual.
 */
function keepKeysInGroup(event: KeyboardEvent) {
  if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
}
const TEXT_NAMES: Readonly<Record<TextKey, string>> = {
  source: STRINGS.sourceText,
  base: STRINGS.baseText,
  model: STRINGS.modelText,
};

/**
 * Whether the column's ⋮ menu is open. The column keeps it, because switching the layout from the
 * menu moves the menu to another row (the tab row, the source text's, a reference text's): the menu
 * there opens already open, so the menu stays open while the user toggles.
 */
export type MenuOpen = { open: boolean; onOpenChange: (open: boolean) => void };

type ColumnOptions = {
  shown: Shown;
  onShownChange: (key: TextKey, isShown: boolean) => void;
  referenceLayout: ReferenceLayout;
  onReferenceLayoutChange: (layout: ReferenceLayout) => void;
  areLabelsShown: boolean;
  onLabelsShownChange: (areShown: boolean) => void;
};

/** The ⋮ menu entries for which texts the column shows; the last text shown cannot be hidden. */
function ColumnShowItems({ shown, onShownChange }: Pick<ColumnOptions, 'shown' | 'onShownChange'>) {
  const shownCount = TEXT_KEYS.filter((key) => shown[key]).length;
  return (
    <>
      <DropdownMenuLabel>{STRINGS.show}</DropdownMenuLabel>
      {/* Each span carries its item's reason while the item is disabled. */}
      {TEXT_KEYS.map((key) => {
        const isLast = shown[key] && shownCount === 1;
        return (
          <span key={key} className="tw:block" title={isLast ? STRINGS.keepOneText : undefined}>
            <DropdownMenuCheckboxItem
              checked={shown[key]}
              disabled={isLast}
              onCheckedChange={(checked) => onShownChange(key, checked === true)}
            >
              {TEXT_NAMES[key]}
            </DropdownMenuCheckboxItem>
          </span>
        );
      })}
      <DropdownMenuSeparator />
    </>
  );
}

/** The ⋮ menu section for how Base text and Model text are shown, after its separator. */
function ReferenceTextItems({
  shown,
  referenceLayout,
  onReferenceLayoutChange,
  areLabelsShown,
  onLabelsShownChange,
}: Omit<ColumnOptions, 'onShownChange'>) {
  const canArrange = shown.base && shown.model;
  const canShowTabs = TEXT_KEYS.filter((key) => shown[key]).length > 1;
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel>{STRINGS.referenceTexts}</DropdownMenuLabel>
      {/* A control, not menu items: choosing a layout leaves the menu open. */}
      <div className="tw:px-2 tw:py-1">
        <ToggleGroup
          onKeyDown={keepKeysInGroup}
          type="single"
          size="sm"
          variant="outline"
          aria-label={STRINGS.referenceTexts}
          className="tw:w-full"
          value={referenceLayout}
          onValueChange={(value) => {
            if (value === 'stacked' || value === 'sideBySide' || value === 'tabs')
              onReferenceLayoutChange(value);
          }}
        >
          {REFERENCE_LAYOUT_BUTTONS.map(({ value, label, Icon }, index) => {
            const disabledReason =
              value === 'tabs'
                ? !canShowTabs && STRINGS.needsTwoTexts
                : !canArrange && STRINGS.needsBothReferenceTexts;
            return (
              // The span carries the tooltip: the option's name, or why it is disabled (a disabled
              // button shows none). Inside its span each button is both first and last child, so
              // the group's joined corners and borders are set here by position.
              <span key={value} title={disabledReason || label} className="tw:flex tw:flex-1">
                <ToggleGroupItem
                  value={value}
                  aria-label={label}
                  disabled={!!disabledReason}
                  className={`tw:w-full ${joinedItemClasses(index, REFERENCE_LAYOUT_BUTTONS.length)} tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
                >
                  <Icon className="tw:size-4" />
                </ToggleGroupItem>
              </span>
            );
          })}
        </ToggleGroup>
      </div>
      <DropdownMenuSeparator />
      <DropdownMenuCheckboxItem
        checked={areLabelsShown}
        onCheckedChange={(checked) => onLabelsShownChange(checked === true)}
      >
        {STRINGS.labels}
      </DropdownMenuCheckboxItem>
    </>
  );
}

/**
 * The column's ⋮ menu, for a reference text's row when the source text above is hidden, or the tab
 * row.
 */
function ColumnMenu({
  sourceOptions,
  onCopyright,
  menuOpen,
  ...options
}: ColumnOptions & {
  /** As tabs: the source text's own entries, between the Show and the Base and Model sections. */
  sourceOptions?: SourceViewOptions;
  /** As tabs: adds Copyright information at the end. */
  onCopyright?: () => void;
  menuOpen: MenuOpen;
}) {
  return (
    <DropdownMenu open={menuOpen.open} onOpenChange={menuOpen.onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-8"
          aria-label={STRINGS.viewOptions}
          title={STRINGS.viewOptions}
        >
          <EllipsisVertical className="tw:size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <ColumnShowItems {...options} />
        {sourceOptions && <SourceViewItems options={sourceOptions} />}
        <ReferenceTextItems {...options} />
        {onCopyright && <CopyrightItem onOpen={onCopyright} />}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The sketch's icon that switches the reference texts between stacked and side by side. */
function LayoutToggle({
  referenceLayout,
  onReferenceLayoutChange,
}: Pick<ColumnOptions, 'referenceLayout' | 'onReferenceLayoutChange'>) {
  const isSideBySide = referenceLayout === 'sideBySide';
  const label = isSideBySide ? STRINGS.toStacked : STRINGS.toSideBySide;
  return (
    <Button
      variant="ghost"
      size="icon"
      className="tw:size-8"
      aria-label={label}
      title={label}
      onClick={() => onReferenceLayoutChange(isSideBySide ? 'stacked' : 'sideBySide')}
    >
      {isSideBySide ? <Rows2 className="tw:size-4" /> : <Columns2 className="tw:size-4" />}
    </Button>
  );
}

export function ExegeticalModelTextColumn() {
  const [shown, setShown] = useState<Shown>({ source: true, base: true, model: true });
  const [referenceLayout, setReferenceLayout] = useState<ReferenceLayout>('tabs');
  const [areLabelsShown, setAreLabelsShown] = useState(true);
  const [isCopyrightOpen, setIsCopyrightOpen] = useState(false);
  const sourceOptions = useSourceViewOptions();
  const { location } = useCombinedEditor();
  const openCopyright = () => setIsCopyrightOpen(true);
  const copyrightDialog = (
    <CopyrightDialog isOpen={isCopyrightOpen} onOpenChange={setIsCopyrightOpen} />
  );
  const [baseTextId, setBaseTextId] = useState(BASE_TEXTS[0].id);
  const modelShortName = useModelTextShortName();
  const [activeTab, setActiveTab] = useState<TextKey>('source');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuOpen: MenuOpen = useMemo(
    () => ({ open: isMenuOpen, onOpenChange: setIsMenuOpen }),
    [isMenuOpen],
  );

  const options: ColumnOptions = useMemo(
    () => ({
      shown,
      onShownChange: (key, isShown) => setShown((current) => ({ ...current, [key]: isShown })),
      referenceLayout,
      onReferenceLayoutChange: setReferenceLayout,
      areLabelsShown,
      onLabelsShownChange: setAreLabelsShown,
    }),
    [shown, referenceLayout, areLabelsShown],
  );
  const shownKeys = TEXT_KEYS.filter((key) => shown[key]);
  const isTabs = referenceLayout === 'tabs' && shownKeys.length > 1;
  const areBothReferenceTextsShown = shown.base && shown.model && !isTabs;
  const isSideBySide = areBothReferenceTextsShown && referenceLayout === 'sideBySide';
  // The ⋮ menu goes in the top part's row; the layout switch, on the first reference text while
  // they are stacked and on the second while side by side, as in the sketch.
  // As tabs, the tab row carries it instead.
  const menuOwner = isTabs ? undefined : shownKeys[0];
  const layoutToggle = areBothReferenceTextsShown ? (
    <LayoutToggle referenceLayout={referenceLayout} onReferenceLayoutChange={setReferenceLayout} />
  ) : undefined;

  const baseRowEnd = (
    <>
      {!isSideBySide && layoutToggle}
      {menuOwner === 'base' && <ColumnMenu {...options} menuOpen={menuOpen} />}
    </>
  );
  const modelTextOptions = useMemo(
    () => ({
      isPickerAlwaysShown: true,
      rowEnd: (
        <div className="tw:flex tw:items-center tw:gap-2">
          {areLabelsShown && <TextLabel kind="model" />}
          {isSideBySide && (
            <LayoutToggle
              referenceLayout={referenceLayout}
              onReferenceLayoutChange={setReferenceLayout}
            />
          )}
          {menuOwner === 'model' && <ColumnMenu {...options} menuOpen={menuOpen} />}
        </div>
      ),
    }),
    [areLabelsShown, isSideBySide, referenceLayout, menuOwner, options, menuOpen],
  );

  const basePanel = (
    <BaseTextPanel
      textId={baseTextId}
      onTextIdChange={setBaseTextId}
      isLabelShown={areLabelsShown}
      rowEnd={baseRowEnd}
    />
  );
  const modelPanel = (
    <ModelTextPanelOptionsContext.Provider value={modelTextOptions}>
      <ModelTextPanel />
    </ModelTextPanelOptionsContext.Provider>
  );

  // The editor's chapter's source language; Hebrew for a chapter with no sample data.
  const sourceLanguageName = sourceChapter(location)?.language === 'grc' ? 'Greek' : 'Hebrew';
  // As tabs, the tab row's ⋮ carries every view option, so the source text has no menu of its own.
  const sourcePanel = (
    <ExegeticalSourceTextPanel
      options={sourceOptions}
      menu={
        isTabs
          ? undefined
          : {
              topItems: <ColumnShowItems {...options} />,
              bottomItems: <ReferenceTextItems {...options} />,
              onCopyright: openCopyright,
              menuOpen,
            }
      }
    />
  );

  if (isTabs) {
    const shownTab = shown[activeTab] ? activeTab : shownKeys[0];
    const baseName = BASE_TEXTS.find((text) => text.id === baseTextId)?.name ?? STRINGS.baseText;
    const tabLabels: Readonly<Record<TextKey, string>> = {
      source: STRINGS.sourceTab(sourceLanguageName),
      base: baseName,
      model: modelShortName ?? STRINGS.modelTab,
    };
    const tabPanels: Readonly<Record<TextKey, ReactNode>> = {
      source: sourcePanel,
      base: basePanel,
      model: modelPanel,
    };
    return (
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <div className="tw:flex tw:h-[42px] tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2">
          <div role="tablist" aria-label={STRINGS.texts} className="tw:flex tw:min-w-0 tw:gap-1">
            {shownKeys.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`exegetical-tab-${key}`}
                aria-selected={key === shownTab}
                aria-controls={`exegetical-tabpanel-${key}`}
                onClick={() => setActiveTab(key)}
                className={`tw:h-8 tw:truncate tw:rounded-md tw:px-2.5 tw:text-sm ${
                  key === shownTab
                    ? 'tw:bg-muted tw:font-medium tw:text-foreground'
                    : 'tw:text-muted-foreground tw:hover:bg-muted/50 tw:hover:text-foreground'
                }`}
              >
                {tabLabels[key]}
              </button>
            ))}
          </div>
          <div className="tw:ms-auto tw:shrink-0">
            <ColumnMenu
              menuOpen={menuOpen}
              {...options}
              // The source text's options and its copyright apply only on its own tab.
              sourceOptions={shownTab === 'source' ? sourceOptions : undefined}
              onCopyright={shownTab === 'source' ? openCopyright : undefined}
            />
          </div>
        </div>
        {/* Every tab stays mounted, so each text keeps its own options while another shows. */}
        {shownKeys.map((key) => (
          <div
            key={key}
            role="tabpanel"
            id={`exegetical-tabpanel-${key}`}
            aria-labelledby={`exegetical-tab-${key}`}
            hidden={key !== shownTab}
            className="tw:min-h-0 tw:flex-1"
          >
            {tabPanels[key]}
          </div>
        ))}
        {copyrightDialog}
      </div>
    );
  }

  const parts = [
    shown.source && (
      <ResizablePanel key="source" id="source-text" defaultSize={50} minSize={15}>
        {sourcePanel}
      </ResizablePanel>
    ),
    isSideBySide && (
      <ResizablePanel key="reference" id="reference-texts" defaultSize={50} minSize={15}>
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel id="base-text" defaultSize={50} minSize={20}>
            {basePanel}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel id="model-text" defaultSize={50} minSize={20}>
            {modelPanel}
          </ResizablePanel>
        </ResizablePanelGroup>
      </ResizablePanel>
    ),
    !isSideBySide && shown.base && (
      <ResizablePanel key="base" id="base-text" defaultSize={25} minSize={10}>
        {basePanel}
      </ResizablePanel>
    ),
    !isSideBySide && shown.model && (
      <ResizablePanel key="model" id="model-text" defaultSize={25} minSize={10}>
        {modelPanel}
      </ResizablePanel>
    ),
  ].filter((part) => part !== false);

  // A new arrangement starts from its default sizes.
  const arrangementKey = `${TEXT_KEYS.filter((key) => shown[key]).join('+')}:${isSideBySide}`;
  return (
    <>
      <ResizablePanelGroup key={arrangementKey} orientation="vertical" className="tw:bg-background">
        {parts.flatMap((part, index) =>
          index === 0 ? [part] : [<ResizableHandle key={`handle-${part.key}`} withHandle />, part],
        )}
      </ResizablePanelGroup>
      {copyrightDialog}
    </>
  );
}
