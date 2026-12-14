/**
 * The Print and export bet's Export to PDF dialog, in three steps shown in its header: what to
 * export, settings beside a PDF preview, then open, save or print the result. Nothing is really
 * printed or saved: the last step reports what it would have done.
 */
import {
  Badge,
  Button,
  Checkbox,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Label,
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'platform-bible-react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  FileText,
  FolderOpen,
  Printer,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { COMBINED_BOOK, COMBINED_BOOK_NAME } from '../combined-text.data';
import { useCombinedEditor } from '../combined-editor.context';
import {
  type ChapterVerse,
  DEFAULT_VALUES,
  describeRange,
  INITIAL_CONFIGURATIONS,
  parseRange,
  PREVIEW_TABS,
  PRINT_PROJECT_SHORT_NAME,
  PRINT_SETTING_TABS,
  PRINT_SETTINGS,
  PROJECT_REFERENCE_FORMAT,
  type PrintSetting,
  type SettingValue,
  type SettingValues,
  versesOfRange,
  type ViewLevel,
  viewLevelName,
  VIEW_LEVELS,
} from './print-export-settings.data';

const PROJECT = PRINT_PROJECT_SHORT_NAME;

const STRINGS = {
  title: `Export or print › PDF · ${PROJECT}`,
  description:
    'Choose what to export, adjust the settings beside a preview, then open, save or print the PDF.',
  steps: ['What to export', 'Settings and preview', 'Open, save or print'] as const,
  stepsLabel: 'Steps',
  stepLabel: (step: number, name: string) => `Step ${step}: ${name}`,
  viewLevel: 'View level',
  close: 'Close',
  books: 'Book(s)',
  severalBooks: 'Several books…',
  allBooks: 'All books',
  range: 'Range',
  wholeBook: 'Whole book',
  rangeHintBefore: `Leave empty for the whole book, or type chapters or verses the way ${PROJECT} writes them, for example `,
  rangeHintOr: ' or ',
  rangeHintAfter: ". Uses this project's Scripture reference settings.",
  willExport: (what: string) => `Will export: ${what}`,
  giveFeedback: 'Give feedback',
  drawnOnly: 'Drawn only in this sketch',
  fixRangeFirst: (problem: string) => `Fix the range first: ${problem}`,
  createPdfFirst: 'Create a PDF first',
  cancel: 'Cancel',
  next: 'Next',
  back: 'Back',
  createPdf: 'Create PDF',
  updatePdf: 'Update PDF',
  backToSettings: 'Back to settings',
  configuration: 'Configuration',
  save: 'Save',
  nothingToSave: 'No changes to save',
  saveAs: 'Save as…',
  moreSaveOptions: 'More save options',
  moreConfigurationTools: 'More configuration tools',
  configurationTools: [
    'Reset',
    'Delete…',
    'Lock…',
    'Import settings…',
    'Copy configuration to other projects…',
  ],
  newConfigurationName: 'New configuration name',
  newConfigurationPlaceholder: 'Name, such as Workshop',
  unsavedChanges: 'Unsaved changes',
  saved: (name: string) => `Saved ${name}`,
  savedAs: (name: string) => `Saved as ${name}`,
  loaded: (name: string) => `Loaded ${name}`,
  more: 'More',
  searchSettings: 'Search settings',
  searchEmpty: 'Type a word, such as margin or font.',
  searchNoMatch: (query: string) => `No setting matches “${query}”.`,
  searchMore: (count: number) => `${count} more: type more of the name.`,
  levelBadge: (name: string) => `${name} level`,
  changedWithoutLeaving: (name: string) => `Changed here, without leaving ${name}.`,
  moreAtHigherLevels: (count: number) =>
    `${count} more setting${count === 1 ? '' : 's'} on this tab at higher view levels. Search finds them.`,
  drawnOnlyTab: "Settings on this tab are drawn only; in this sketch they don't change the PDF.",
  noPdfMade: 'No PDF made.',
  chooseFont:
    'Choose a font for Body text (regular) on the Fonts+script tab, then click Create PDF again.',
  previewEmpty: 'The PDF shows here after you click Create PDF.',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  onFirstPage: 'This is the first page',
  onLastPage: 'This is the last page',
  pageOf: (page: number, count: number) => `Page ${page} of ${count}`,
  previewNote: "The project's draft text; verses not drafted yet print as their numbers only.",
  pdfCreated: 'PDF created',
  keptIn: 'Also kept in Documents\\Paratext exports. It never overwrites an earlier PDF.',
  actions: {
    open: ['Open PDF', 'In your PDF program'],
    folder: ['Open folder', 'Paratext exports'],
    copy: ['Save a copy…', 'To a folder you choose'],
    print: ['Print…', 'Opens the PDF to print'],
  },
  opened: {
    open: 'Opened in your PDF program (sketch).',
    folder: 'Opened Documents\\Paratext exports (sketch).',
    print: 'Opened the PDF in its own program to print (sketch).',
  },
  saveCopyTo: 'Save a copy to',
  saveCopy: 'Save copy',
  copySaved: (path: string) => `Copy saved to ${path}`,
} as const;

type Step = 1 | 2 | 3;
type ResultAction = keyof typeof STRINGS.actions;

/** The settings a PDF was made with: changing a setting afterwards leaves it as it was. */
type CreatedPdf = {
  start: ChapterVerse;
  end: ChapterVerse;
  size: string;
  fontSize: number;
  columns: boolean;
  rule: boolean;
  side: number;
  font: string;
  file: string;
};

function numberOr(value: SettingValue, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function pageRatio(size: string): number {
  if (size.includes('A4')) return 297 / 210;
  if (size.includes('Letter')) return 11 / 8.5;
  return 210 / 148;
}

/** Width of the preview's paper, in pixels; its height follows the page size. */
function paperWidth(ratio: number): number {
  return Math.round(Math.min(280, 350 / ratio));
}

/** The preview's type size for the PDF's base font size. */
function previewFontPixels(fontSize: number): number {
  return (9 * fontSize) / 11;
}

type PreviewVerse = ChapterVerse & { text: string };

/**
 * Splits the PDF's verses into pages by a rough estimate of how many characters fit on the
 * preview's paper, so the page count follows page size, font size and margins.
 */
function paginate(pdf: CreatedPdf, verses: readonly PreviewVerse[]): PreviewVerse[][] {
  const ratio = pageRatio(pdf.size);
  const width = paperWidth(ratio) - 2 * (6 + pdf.side / 2);
  const height = paperWidth(ratio) * ratio - 32;
  const font = previewFontPixels(pdf.fontSize);
  const charactersPerLine = Math.max(10, width / (0.47 * font));
  const lines = Math.max(4, height / (1.35 * font));
  const budget = charactersPerLine * lines * 0.8;
  const pages: PreviewVerse[][] = [[]];
  let used = 3 * charactersPerLine;
  verses.forEach((verse) => {
    const cost =
      verse.text.length +
      4 +
      (verse.verse === 1 || verse === verses[0] ? 2 * charactersPerLine : 0);
    if (used + cost > budget && pages[pages.length - 1].length > 0) {
      pages.push([]);
      used = 0;
    }
    pages[pages.length - 1].push(verse);
    used += cost;
  });
  return pages;
}

function fileStamp(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
}

/**
 * One setting's control: a checkbox, a radio button, a list, a number or text field, or a button
 * that is drawn only.
 */
function SettingControl({
  setting,
  value,
  idPrefix,
  isFlashing = false,
  onChange,
}: {
  setting: PrintSetting;
  value: SettingValue;
  idPrefix: string;
  isFlashing?: boolean;
  onChange: (value: SettingValue) => void;
}) {
  const id = `${idPrefix}-${setting.id}`;
  const rowClassName = cn(
    'tw:my-1.5 tw:items-center tw:gap-x-3 tw:gap-y-1.5 tw:rounded-sm tw:text-sm tw:transition-colors tw:duration-1000',
    isFlashing && 'tw:bg-accent',
  );
  if (setting.type === 'button')
    return (
      <Button
        variant="outline"
        size="sm"
        className="tw:cursor-default tw:opacity-75"
        title={STRINGS.drawnOnly}
      >
        {setting.label}
      </Button>
    );
  if (setting.type === 'checkbox')
    return (
      <div className={cn(rowClassName, 'tw:flex')}>
        <Checkbox
          id={id}
          checked={value === true}
          onCheckedChange={(checked) => onChange(checked === true)}
        />
        <Label htmlFor={id} className="tw:font-normal">
          {setting.label}
        </Label>
      </div>
    );
  if (setting.type === 'radio')
    return (
      <RadioGroup
        className={cn(rowClassName, 'tw:flex')}
        value={value === true ? setting.id : ''}
        onValueChange={() => onChange(true)}
      >
        <RadioGroupItem id={id} value={setting.id} />
        <Label htmlFor={id} className="tw:font-normal">
          {setting.label}
        </Label>
      </RadioGroup>
    );
  let field: ReactNode;
  if (setting.type === 'select')
    field = (
      <Select value={typeof value === 'string' ? value : ''} onValueChange={onChange}>
        <SelectTrigger id={id} size="sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {setting.options?.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  else
    field = (
      <Input
        id={id}
        type={setting.type === 'number' ? 'number' : 'text'}
        className={cn('tw:h-8', setting.type === 'number' ? 'tw:w-24' : 'tw:w-40')}
        value={value === undefined || typeof value === 'boolean' ? '' : value}
        onChange={(event) => {
          const typed = event.target.value;
          if (setting.type !== 'number') onChange(typed);
          else onChange(typed === '' ? undefined : Number(typed));
        }}
      />
    );
  return (
    <div className={cn(rowClassName, 'tw:grid tw:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]')}>
      <Label htmlFor={id} className="tw:font-normal">
        {setting.label}
      </Label>
      {field}
    </div>
  );
}

/** Search for a setting by name, in the tab row; a result can be changed where it is found. */
function SettingsSearch({
  level,
  values,
  onChange,
}: {
  level: ViewLevel;
  values: SettingValues;
  onChange: (setting: PrintSetting, value: SettingValue, isFromSearch: boolean) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [areResultsShown, setAreResultsShown] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      const { target } = event;
      if (!(target instanceof Element)) return;
      if (containerRef.current?.contains(target)) return;
      // A list opened from a result renders in a portal outside the search.
      if (target.closest('[data-radix-popper-content-wrapper]')) return;
      setAreResultsShown(false);
      setSelectedId(undefined);
      if (!query) setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen, query]);

  const trimmed = query.trim().toLowerCase();
  const matches = trimmed
    ? PRINT_SETTINGS.filter((setting) =>
        `${setting.label} ${setting.group} ${setting.tab}`.toLowerCase().includes(trimmed),
      )
    : [];
  const shown = matches.slice(0, 8);

  if (!isOpen)
    return (
      <Button
        variant="outline"
        size="sm"
        className="tw:mb-1 tw:text-muted-foreground"
        aria-label={STRINGS.searchSettings}
        onClick={() => {
          setIsOpen(true);
          setAreResultsShown(true);
        }}
      >
        <Search />
        <span className="tw:@max-[380px]/pane:hidden">{STRINGS.searchSettings}</span>
      </Button>
    );

  let results: ReactNode;
  if (!trimmed)
    results = <p className="tw:p-2 tw:text-sm tw:text-muted-foreground">{STRINGS.searchEmpty}</p>;
  else if (shown.length === 0)
    results = (
      <p className="tw:p-2 tw:text-sm tw:text-muted-foreground">{STRINGS.searchNoMatch(query)}</p>
    );
  else
    results = (
      <>
        {shown.map((setting) => {
          const isHidden = setting.level > level;
          const isSelected = selectedId === setting.id;
          return (
            <div
              key={setting.id}
              role="button"
              tabIndex={0}
              className={cn(
                'tw:cursor-pointer tw:rounded-md tw:px-2 tw:py-1.5 tw:hover:bg-muted',
                isSelected && 'tw:bg-muted',
              )}
              onClick={(event) => {
                if (event.target instanceof Element && event.target.closest('[data-edit]')) return;
                setSelectedId(isSelected ? undefined : setting.id);
              }}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setSelectedId(isSelected ? undefined : setting.id);
                }
              }}
            >
              <div className="tw:text-sm">
                {setting.label}
                {isHidden && (
                  <Badge variant="outline" className="tw:ms-1.5 tw:text-[11px] tw:font-normal">
                    {STRINGS.levelBadge(viewLevelName(setting.level))}
                  </Badge>
                )}
              </div>
              <div className="tw:text-xs tw:text-muted-foreground">
                {setting.tab} › {setting.group} › {setting.label}
              </div>
              {isSelected && (
                <div data-edit className="tw:mt-1.5 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                  <SettingControl
                    setting={setting}
                    value={values[setting.id]}
                    idPrefix="search"
                    onChange={(value) => onChange(setting, value, true)}
                  />
                  {isHidden && (
                    <span className="tw:text-xs tw:text-muted-foreground">
                      {STRINGS.changedWithoutLeaving(viewLevelName(level))}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {matches.length > shown.length && (
          <p className="tw:p-2 tw:text-sm tw:text-muted-foreground">
            {STRINGS.searchMore(matches.length - shown.length)}
          </p>
        )}
      </>
    );

  return (
    <div ref={containerRef} className="tw:relative tw:pb-1">
      <Input
        type="search"
        // Opened by a click on the search button, so the field should take the typing at once.
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        className="tw:h-8 tw:w-56"
        placeholder={STRINGS.searchSettings}
        aria-label={STRINGS.searchSettings}
        value={query}
        onFocus={() => setAreResultsShown(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setSelectedId(undefined);
          setAreResultsShown(true);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          // Escape closes the search, not the dialog.
          event.stopPropagation();
          event.preventDefault();
          if (!query) setIsOpen(false);
          else setAreResultsShown(false);
        }}
      />
      {areResultsShown && (
        <div className="tw:absolute tw:end-0 tw:top-full tw:w-[min(380px,80vw)] tw:rounded-lg tw:border tw:bg-popover tw:p-1.5 tw:text-popover-foreground tw:shadow-lg">
          {results}
        </div>
      )}
    </div>
  );
}

/** The settings tabs that fit in the row; the rest go behind a More menu. */
function useTabOverflow(tabNames: readonly string[], isShown: boolean) {
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const rowRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const measureRef = useRef<HTMLDivElement>(null);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const searchRef = useRef<HTMLDivElement>(null);
  const [rowWidth, setRowWidth] = useState(0);
  const [searchWidth, setSearchWidth] = useState(0);
  const [tabWidths, setTabWidths] = useState<readonly number[]>([]);
  const tabKey = tabNames.join('|');

  useLayoutEffect(() => {
    const measured = Array.from(measureRef.current?.children ?? []).map((child) =>
      child instanceof HTMLElement ? child.offsetWidth : 0,
    );
    setTabWidths(measured);
  }, [tabKey, isShown]);

  useEffect(() => {
    const row = rowRef.current;
    const search = searchRef.current;
    if (!row || !search) return undefined;
    const observer = new ResizeObserver(() => {
      setRowWidth(row.clientWidth);
      setSearchWidth(search.offsetWidth);
    });
    observer.observe(row);
    observer.observe(search);
    return () => observer.disconnect();
  }, [isShown]);

  // Measured while the dialog lays out; until then, and at no width at all, every tab shows.
  let fitting = tabNames.length;
  if (
    rowWidth > 0 &&
    tabWidths.length === tabNames.length &&
    tabWidths.every((width) => width > 0)
  ) {
    const total = tabWidths.reduce((sum, width) => sum + width, 0);
    const available = rowWidth - searchWidth - 12;
    if (total > available) {
      const moreWidth = 90;
      let used = 0;
      fitting = tabWidths.findIndex((width) => {
        used += width;
        return used > available - moreWidth;
      });
      if (fitting < 0) fitting = tabNames.length;
    }
  }
  return { rowRef, measureRef, searchRef, fitting };
}

function tabButtonClassName(isSelected: boolean): string {
  return cn(
    'tw:shrink-0 tw:whitespace-nowrap tw:border-b-2 tw:px-2.5 tw:py-1.5 tw:text-sm',
    isSelected
      ? 'tw:border-primary tw:font-medium tw:text-foreground'
      : 'tw:border-transparent tw:text-muted-foreground tw:hover:text-foreground',
  );
}

type ConfigurationRowProps = {
  configurationNames: readonly string[];
  configuration: string;
  isDirty: boolean;
  onLoad: (name: string) => void;
  onSave: () => void;
  onSaveAs: (name: string) => void;
  onReset: () => void;
};

/** Load and save in one group: the configuration list, then Save, Save as… and the … tools. */
function ConfigurationRow({
  configurationNames,
  configuration,
  isDirty,
  onLoad,
  onSave,
  onSaveAs,
  onReset,
}: ConfigurationRowProps) {
  const [isSavingAs, setIsSavingAs] = useState(false);
  const [newName, setNewName] = useState('');
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const newNameRef = useRef<HTMLInputElement>(null);
  const saveButton = (className?: string) => (
    <span className="tw:inline-flex" title={isDirty ? undefined : STRINGS.nothingToSave}>
      <Button
        variant="outline"
        size="sm"
        className={className}
        disabled={!isDirty}
        onClick={onSave}
        aria-label={isDirty ? `${STRINGS.save} (${STRINGS.unsavedChanges})` : STRINGS.save}
      >
        {STRINGS.save}
        {isDirty && <span className="tw:size-[7px] tw:rounded-full tw:bg-amber-600" aria-hidden />}
      </Button>
    </span>
  );
  const startSaveAs = () => {
    setNewName('');
    setIsSavingAs(true);
  };
  const finishSaveAs = () => {
    const name = newName.trim();
    if (!name) {
      newNameRef.current?.focus();
      return;
    }
    onSaveAs(name);
    setIsSavingAs(false);
  };
  return (
    <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5 tw:rounded-lg tw:border tw:bg-muted/50 tw:px-2.5 tw:py-2">
      <span className="tw:me-0.5 tw:text-sm tw:text-muted-foreground tw:@max-[380px]/pane:hidden">
        {STRINGS.configuration}
      </span>
      <Select value={configuration} onValueChange={onLoad}>
        <SelectTrigger size="sm" className="tw:w-36" aria-label={STRINGS.configuration}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {configurationNames.map((name) => (
            <SelectItem key={name} value={name}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="tw:inline-flex tw:gap-1.5 tw:@max-[470px]/pane:hidden">
        {saveButton()}
        <Button variant="outline" size="sm" onClick={startSaveAs}>
          {STRINGS.saveAs}
        </Button>
      </span>
      <span className="tw:hidden tw:@max-[470px]/pane:inline-flex">
        {saveButton('tw:rounded-e-none')}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="tw:rounded-s-none tw:border-s-0 tw:px-2"
              aria-label={STRINGS.moreSaveOptions}
            >
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={startSaveAs}>{STRINGS.saveAs}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" aria-label={STRINGS.moreConfigurationTools}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {STRINGS.configurationTools.map((tool, index) => (
            <DropdownMenuItem key={tool} onSelect={index === 0 ? onReset : undefined}>
              {tool}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {isSavingAs && (
        <div className="tw:flex tw:w-full tw:flex-wrap tw:items-center tw:gap-1.5">
          <Input
            ref={newNameRef}
            // Opened by Save as…, so the field should take the typing at once.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            className="tw:h-8 tw:flex-[1_1_10rem]"
            aria-label={STRINGS.newConfigurationName}
            placeholder={STRINGS.newConfigurationPlaceholder}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') finishSaveAs();
            }}
          />
          <Button size="sm" onClick={finishSaveAs}>
            {STRINGS.save}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsSavingAs(false)}>
            {STRINGS.cancel}
          </Button>
        </div>
      )}
    </div>
  );
}

/** The PDF's preview: its pages, drawn from the project's text with the settings it was made with. */
function PdfPreview({ pdf, error }: { pdf: CreatedPdf | undefined; error: string | undefined }) {
  const { verses } = useCombinedEditor();
  const [page, setPage] = useState(1);
  const pages = useMemo(() => {
    if (!pdf) return [];
    const previewVerses = versesOfRange(pdf.start, pdf.end).map((reference) => ({
      ...reference,
      text: reference.chapter === 1 ? (verses[reference.verse - 1] ?? '') : '',
    }));
    return paginate(pdf, previewVerses);
  }, [pdf, verses]);
  useEffect(() => setPage(1), [pdf]);

  if (error)
    return (
      <div className="tw:flex tw:flex-col tw:bg-muted/50 tw:p-4">
        <div className="tw:rounded-lg tw:border tw:border-destructive tw:bg-background tw:p-3 tw:text-sm">
          <b>{STRINGS.noPdfMade}</b> {error}
        </div>
      </div>
    );
  if (!pdf)
    return (
      <div className="tw:flex tw:flex-col tw:bg-muted/50 tw:p-4">
        <div className="tw:grid tw:flex-1 tw:place-items-center tw:rounded-lg tw:border tw:border-dashed tw:p-5 tw:text-center tw:text-sm tw:text-muted-foreground">
          {STRINGS.previewEmpty}
        </div>
      </div>
    );

  const ratio = pageRatio(pdf.size);
  const width = paperWidth(ratio);
  const current = pages[Math.min(page, pages.length) - 1] ?? [];
  return (
    <div className="tw:flex tw:min-h-0 tw:flex-col tw:gap-2 tw:bg-muted/50 tw:px-4 tw:py-3">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5 tw:text-sm">
        <span className="tw:inline-flex" title={page < 2 ? STRINGS.onFirstPage : undefined}>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={STRINGS.previousPage}
            disabled={page < 2}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
        </span>
        <span>{STRINGS.pageOf(page, pages.length)}</span>
        <span
          className="tw:inline-flex"
          title={page >= pages.length ? STRINGS.onLastPage : undefined}
        >
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={STRINGS.nextPage}
            disabled={page >= pages.length}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </span>
        <span className="tw:ms-auto tw:text-xs tw:text-muted-foreground">
          {pdf.size} · {pdf.font}
        </span>
      </div>
      <div className="tw:flex tw:min-h-0 tw:flex-1 tw:justify-center">
        <div
          className="tw:overflow-hidden tw:bg-white tw:text-[#111] tw:shadow-md"
          style={{
            width,
            maxWidth: '100%',
            aspectRatio: `1 / ${ratio}`,
            maxHeight: '100%',
            paddingBlock: 16,
            paddingInline: 6 + pdf.side / 2,
            fontFamily: `'${pdf.font}', Georgia, serif`,
            fontSize: previewFontPixels(pdf.fontSize),
            lineHeight: 1.35,
            columnCount: pdf.columns ? 2 : 1,
            columnGap: 10,
            columnRule: pdf.rule && pdf.columns ? '1px solid #444' : undefined,
          }}
        >
          {page === 1 && (
            <h4 className="tw:mb-1.5 tw:text-center tw:text-[13px] tw:font-semibold tw:[column-span:all]">
              {COMBINED_BOOK_NAME}
            </h4>
          )}
          {current.map((verse, index) => (
            <span key={`${verse.chapter}:${verse.verse}`}>
              {(verse.verse === 1 || (page === 1 && index === 0)) && (
                <span className="tw:float-left tw:me-[3px] tw:text-[16px] tw:leading-none tw:font-bold">
                  {verse.chapter}
                </span>
              )}
              <sup className="tw:text-[6px] tw:text-[#555]">{verse.verse}</sup>
              {verse.text}{' '}
            </span>
          ))}
        </div>
      </div>
      <p className="tw:m-0 tw:text-center tw:text-xs tw:text-muted-foreground">
        {STRINGS.previewNote}
      </p>
    </div>
  );
}

/** The Export to PDF dialog, opened from the main menu. */
export function ExportPdfDialog({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const [step, setStep] = useState<Step>(1);
  const [range, setRange] = useState('');
  const [level, setLevel] = useState<ViewLevel>(2);
  const [tab, setTab] = useState('Layout');
  const [configurations, setConfigurations] = useState(INITIAL_CONFIGURATIONS);
  const [configuration, setConfiguration] = useState('Default');
  const [values, setValues] = useState<SettingValues>(INITIAL_CONFIGURATIONS.Default);
  const [isDirty, setIsDirty] = useState(false);
  const [pdf, setPdf] = useState<CreatedPdf>();
  const [isStale, setIsStale] = useState(false);
  const [error, setError] = useState<string>();
  const [flashId, setFlashId] = useState<string>();
  const [banner, setBanner] = useState<string>();
  const [isBannerShown, setIsBannerShown] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [copyPath, setCopyPath] = useState('');
  const [status, setStatus] = useState<string>();

  // Each time the dialog opens it starts at step 1, keeping the range, level and settings.
  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setPdf(undefined);
    setError(undefined);
    setIsCopying(false);
    setStatus(undefined);
  }, [isOpen]);

  const showBanner = useCallback((message: string) => {
    setBanner(message);
    setIsBannerShown(true);
  }, []);
  useEffect(() => {
    if (!isBannerShown) return undefined;
    const timer = setTimeout(() => setIsBannerShown(false), 3200);
    return () => clearTimeout(timer);
  }, [isBannerShown, banner]);
  useEffect(() => {
    if (!flashId) return undefined;
    const timer = setTimeout(() => setFlashId(undefined), 1600);
    return () => clearTimeout(timer);
  }, [flashId]);

  const parsed = parseRange(range);
  const changeValues = (next: SettingValues) => {
    setValues(next);
    setIsDirty(true);
    if (pdf) setIsStale(true);
  };
  const changeSetting = (setting: PrintSetting, value: SettingValue, isFromSearch = false) => {
    const next: Record<string, SettingValue> = { ...values };
    // A radio button clears the others in its group.
    if (setting.type === 'radio')
      PRINT_SETTINGS.filter(
        (other) =>
          other.type === 'radio' && other.tab === setting.tab && other.group === setting.group,
      ).forEach((other) => {
        next[other.id] = false;
      });
    next[setting.id] = value;
    changeValues(next);
    if (isFromSearch) setFlashId(setting.id);
  };
  const loadConfiguration = (name: string) => {
    setConfiguration(name);
    setValues(configurations[name] ?? DEFAULT_VALUES);
    setIsDirty(false);
    if (pdf) setIsStale(true);
    showBanner(STRINGS.loaded(name));
  };
  const saveConfiguration = () => {
    setConfigurations((current) => ({ ...current, [configuration]: values }));
    setIsDirty(false);
    showBanner(STRINGS.saved(configuration));
  };
  const saveConfigurationAs = (name: string) => {
    setConfigurations((current) => ({ ...current, [name]: values }));
    setConfiguration(name);
    setIsDirty(false);
    showBanner(STRINGS.savedAs(name));
  };
  // The PDF uses the settings as they are; it does not save the configuration.
  const createPdf = () => {
    if (!parsed.isValid) return;
    const font = typeof values.font === 'string' ? values.font : '';
    if (!font) {
      setError(STRINGS.chooseFont);
      return;
    }
    setError(undefined);
    const rangePart = range.trim() ? `_${parsed.text.replace(/[:.–-]/g, '_')}` : '';
    setPdf({
      start: parsed.start,
      end: parsed.end,
      size: typeof values.size === 'string' ? values.size : String(DEFAULT_VALUES.size),
      fontSize: numberOr(values.fontSize, 11),
      columns: values.columns === true,
      rule: values.rule === true,
      side: numberOr(values.side, 10),
      font,
      file: `${PROJECT}_${configuration}_${COMBINED_BOOK}${rangePart}_${fileStamp(new Date())}.pdf`,
    });
    setIsStale(false);
  };
  const goToStep = (next: Step) => {
    setStep(next);
    setIsCopying(false);
    setStatus(undefined);
  };

  const canReach: Record<Step, boolean> = { 1: true, 2: parsed.isValid, 3: !!pdf };
  const rangeProblem = parsed.isValid ? undefined : STRINGS.fixRangeFirst(parsed.text);
  const unreachableReason: Record<Step, string | undefined> = {
    1: undefined,
    2: rangeProblem,
    3: pdf ? undefined : STRINGS.createPdfFirst,
  };

  const visibleTabs = PRINT_SETTING_TABS.filter((entry) => entry.level <= level);
  const currentTab = visibleTabs.find((entry) => entry.name === tab) ?? visibleTabs[0];
  const tabNames = visibleTabs.map((entry) => entry.name);
  const { rowRef, measureRef, searchRef, fitting } = useTabOverflow(tabNames, isOpen && step === 2);
  const overflowTabs = visibleTabs.slice(fitting);
  const isCurrentTabOverflowed = overflowTabs.some((entry) => entry.name === currentTab.name);

  const groups = currentTab.groups
    .filter((group) => group.level <= level)
    .map((group) => ({
      ...group,
      settings: group.settings.filter((setting) => setting.level <= level),
    }))
    .filter((group) => group.settings.length > 0);
  const hiddenCount = currentTab.groups.reduce(
    (count, group) =>
      count +
      group.settings.filter((setting) => setting.level > level && setting.type !== 'button').length,
    0,
  );

  const stepper = (
    <nav
      aria-label={STRINGS.stepsLabel}
      className="tw:flex tw:flex-1 tw:flex-nowrap tw:items-center tw:justify-center tw:gap-0.5 tw:text-sm tw:@max-[860px]/dialog:justify-start"
    >
      {STRINGS.steps.map((name, index) => {
        // Index 0..2 are steps 1..3.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        const number = (index + 1) as Step;
        const isCurrent = step === number;
        return (
          <span key={name} className="tw:inline-flex tw:items-center tw:gap-0.5">
            {index > 0 && (
              <span className="tw:text-border" aria-hidden>
                ›
              </span>
            )}
            <span
              className="tw:inline-flex"
              title={canReach[number] ? undefined : unreachableReason[number]}
            >
              <button
                type="button"
                disabled={!canReach[number]}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={STRINGS.stepLabel(number, name)}
                onClick={() => goToStep(number)}
                className={cn(
                  'tw:inline-flex tw:items-center tw:gap-1.5 tw:rounded-full tw:px-2.5 tw:py-1 tw:whitespace-nowrap tw:disabled:cursor-not-allowed tw:disabled:opacity-50',
                  isCurrent
                    ? 'tw:bg-accent tw:font-semibold tw:text-foreground'
                    : 'tw:text-muted-foreground',
                )}
              >
                <b
                  className={cn(
                    'tw:inline-grid tw:size-5 tw:place-items-center tw:rounded-full tw:border-[1.5px] tw:border-current tw:text-[11px]',
                    isCurrent && 'tw:border-primary tw:bg-primary tw:text-primary-foreground',
                  )}
                >
                  {number}
                </b>
                <span className={cn(!isCurrent && 'tw:@max-[960px]/dialog:hidden')}>{name}</span>
              </button>
            </span>
          </span>
        );
      })}
    </nav>
  );

  let body: ReactNode;
  let footer: ReactNode;
  const feedback = (
    <Button
      variant="link"
      className="tw:me-auto tw:h-auto tw:p-0 tw:text-sm"
      title={STRINGS.drawnOnly}
    >
      {STRINGS.giveFeedback}
    </Button>
  );
  if (step === 1) {
    const [example1, example2] = PROJECT_REFERENCE_FORMAT.examples;
    body = (
      <div className="tw:grid tw:max-w-[640px] tw:gap-5 tw:px-6 tw:py-5">
        <div className="tw:grid tw:gap-1">
          <Label htmlFor="print-export-book">{STRINGS.books}</Label>
          <Select value={COMBINED_BOOK}>
            <SelectTrigger id="print-export-book" className="tw:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={COMBINED_BOOK}>{COMBINED_BOOK_NAME}</SelectItem>
              {/* Each span carries its item's reason, as a disabled item gets no pointer events. */}
              <span className="tw:block" title={STRINGS.drawnOnly}>
                <SelectItem value="several" disabled>
                  {STRINGS.severalBooks}
                </SelectItem>
              </span>
              <span className="tw:block" title={STRINGS.drawnOnly}>
                <SelectItem value="all" disabled>
                  {STRINGS.allBooks}
                </SelectItem>
              </span>
            </SelectContent>
          </Select>
        </div>
        <div className="tw:grid tw:gap-1">
          <Label htmlFor="print-export-range">{STRINGS.range}</Label>
          <Input
            id="print-export-range"
            autoComplete="off"
            placeholder={STRINGS.wholeBook}
            aria-describedby="print-export-range-hint print-export-range-read"
            value={range}
            onChange={(event) => {
              setRange(event.target.value);
              if (pdf) setIsStale(true);
            }}
          />
          <span id="print-export-range-hint" className="tw:text-sm tw:text-muted-foreground">
            {STRINGS.rangeHintBefore}
            <code className="tw:rounded tw:border tw:bg-muted tw:px-1">{example1}</code>
            {STRINGS.rangeHintOr}
            <code className="tw:rounded tw:border tw:bg-muted tw:px-1">{example2}</code>
            {STRINGS.rangeHintAfter}
          </span>
          <span
            id="print-export-range-read"
            aria-live="polite"
            className={cn(
              'tw:text-sm',
              parsed.isValid ? 'tw:text-green-700' : 'tw:text-destructive',
            )}
          >
            {parsed.isValid ? STRINGS.willExport(describeRange(range, parsed)) : parsed.text}
          </span>
        </div>
      </div>
    );
    footer = (
      <>
        {feedback}
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          {STRINGS.cancel}
        </Button>
        <span className="tw:inline-flex" title={rangeProblem}>
          <Button disabled={!parsed.isValid} onClick={() => goToStep(2)}>
            {STRINGS.next}
          </Button>
        </span>
      </>
    );
  } else if (step === 2) {
    body = (
      <div className="tw:grid tw:h-full tw:min-h-[440px] tw:grid-cols-1 tw:grid-rows-[minmax(0,1.25fr)_minmax(0,1fr)] tw:@[820px]/body:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] tw:@[820px]/body:grid-rows-1">
        <div className="tw:@container/pane tw:flex tw:min-h-0 tw:flex-col tw:gap-2.5 tw:overflow-hidden tw:border-b tw:px-4 tw:py-3 tw:@[820px]/body:border-e tw:@[820px]/body:border-b-0">
          <ConfigurationRow
            configurationNames={Object.keys(configurations)}
            configuration={configuration}
            isDirty={isDirty}
            onLoad={loadConfiguration}
            onSave={saveConfiguration}
            onSaveAs={saveConfigurationAs}
            onReset={() => changeValues(DEFAULT_VALUES)}
          />
          <div className="tw:relative">
            {/* Off-screen copy of the tabs, to measure which fit in the row. */}
            <div
              ref={measureRef}
              aria-hidden
              className="tw:invisible tw:absolute tw:flex tw:h-0 tw:overflow-hidden"
            >
              {visibleTabs.map((entry) => (
                <span key={entry.name} className={tabButtonClassName(true)}>
                  {entry.name}
                </span>
              ))}
            </div>
            <div
              ref={rowRef}
              className="tw:flex tw:flex-nowrap tw:items-end tw:gap-0.5 tw:border-b"
            >
              <div role="tablist" className="tw:flex tw:flex-nowrap tw:items-end tw:gap-0.5">
                {visibleTabs.slice(0, fitting).map((entry) => (
                  <button
                    key={entry.name}
                    type="button"
                    role="tab"
                    aria-selected={entry.name === currentTab.name}
                    className={tabButtonClassName(entry.name === currentTab.name)}
                    onClick={() => setTab(entry.name)}
                  >
                    {entry.name}
                  </button>
                ))}
                {overflowTabs.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isCurrentTabOverflowed}
                        className={cn(
                          tabButtonClassName(isCurrentTabOverflowed),
                          'tw:inline-flex tw:items-center tw:gap-1',
                        )}
                      >
                        {isCurrentTabOverflowed ? currentTab.name : STRINGS.more}
                        <ChevronDown className="tw:size-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      {overflowTabs.map((entry) => (
                        <DropdownMenuItem key={entry.name} onSelect={() => setTab(entry.name)}>
                          <Check className={cn(entry.name !== currentTab.name && 'tw:invisible')} />
                          {entry.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <div ref={searchRef} className="tw:ms-auto tw:shrink-0">
                <SettingsSearch level={level} values={values} onChange={changeSetting} />
              </div>
            </div>
          </div>
          <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-2.5 tw:overflow-auto tw:pe-1">
            {groups.map((group) => {
              const controls = group.settings.filter((setting) => setting.type !== 'button');
              const buttons = group.settings.filter((setting) => setting.type === 'button');
              return (
                <section key={group.name} className="tw:rounded-lg tw:border tw:px-3 tw:py-2.5">
                  <h3 className="tw:mb-2 tw:text-[13px] tw:font-semibold tw:text-muted-foreground">
                    {group.name}
                  </h3>
                  {controls.map((setting) => (
                    <SettingControl
                      key={setting.id}
                      setting={setting}
                      value={values[setting.id]}
                      idPrefix="pane"
                      isFlashing={flashId === setting.id}
                      onChange={(value) => changeSetting(setting, value)}
                    />
                  ))}
                  {buttons.length > 0 && (
                    <div className="tw:mt-1.5 tw:flex tw:flex-wrap tw:gap-1.5">
                      {buttons.map((setting) => (
                        <SettingControl
                          key={setting.id}
                          setting={setting}
                          value={undefined}
                          idPrefix="pane"
                          onChange={() => {}}
                        />
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
            {hiddenCount > 0 && (
              <p className="tw:text-sm tw:text-muted-foreground">
                {STRINGS.moreAtHigherLevels(hiddenCount)}
              </p>
            )}
            {!PREVIEW_TABS.includes(currentTab.name) && (
              <p className="tw:text-sm tw:text-muted-foreground">{STRINGS.drawnOnlyTab}</p>
            )}
          </div>
        </div>
        <PdfPreview pdf={pdf} error={error} />
      </div>
    );
    const needsCreating = !pdf || isStale;
    footer = (
      <>
        {feedback}
        <Button variant="outline" onClick={() => goToStep(1)}>
          {STRINGS.back}
        </Button>
        <Button variant={needsCreating ? 'default' : 'outline'} onClick={createPdf}>
          {pdf ? STRINGS.updatePdf : STRINGS.createPdf}
        </Button>
        {pdf && (
          <Button variant={needsCreating ? 'outline' : 'default'} onClick={() => goToStep(3)}>
            {STRINGS.next}
          </Button>
        )}
      </>
    );
  } else {
    const actionIcons: Record<ResultAction, ReactNode> = {
      open: <FileText />,
      folder: <FolderOpen />,
      copy: <Save />,
      print: <Printer />,
    };
    const actions: readonly ResultAction[] = ['open', 'folder', 'copy', 'print'];
    body = (
      <div className="tw:grid tw:max-w-[720px] tw:gap-4 tw:px-6 tw:py-7">
        <div className="tw:flex tw:items-center tw:gap-3">
          <span
            className="tw:grid tw:size-9 tw:flex-none tw:place-items-center tw:rounded-full tw:bg-accent tw:text-green-700"
            aria-hidden
          >
            <Check />
          </span>
          <div>
            <p className="tw:m-0 tw:font-semibold">{STRINGS.pdfCreated}</p>
            <p className="tw:m-0 tw:font-mono tw:text-sm tw:break-all">{pdf?.file}</p>
            <p className="tw:m-0 tw:text-sm tw:text-muted-foreground">{STRINGS.keptIn}</p>
          </div>
        </div>
        <div className="tw:grid tw:grid-cols-[repeat(auto-fit,minmax(150px,1fr))] tw:gap-2.5">
          {actions.map((action) => (
            <button
              key={action}
              type="button"
              className="tw:grid tw:min-h-16 tw:gap-0.5 tw:rounded-lg tw:border tw:bg-background tw:p-3 tw:text-start tw:hover:border-primary"
              onClick={() => {
                setStatus(undefined);
                if (action === 'copy') {
                  setCopyPath(`C:\\Users\\Translator\\Documents\\${pdf?.file ?? ''}`);
                  setIsCopying(true);
                } else setStatus(STRINGS.opened[action]);
              }}
            >
              <b className="tw:inline-flex tw:items-center tw:gap-1.5 tw:font-semibold tw:[&_svg]:size-4">
                {actionIcons[action]}
                {STRINGS.actions[action][0]}
              </b>
              <span className="tw:text-sm tw:text-muted-foreground">
                {STRINGS.actions[action][1]}
              </span>
            </button>
          ))}
        </div>
        {isCopying && (
          <div className="tw:grid tw:gap-1.5 tw:rounded-lg tw:border tw:p-3">
            <Label htmlFor="print-export-copy-path">{STRINGS.saveCopyTo}</Label>
            <Input
              id="print-export-copy-path"
              value={copyPath}
              onChange={(event) => setCopyPath(event.target.value)}
            />
            <div className="tw:flex tw:justify-end tw:gap-2">
              <Button variant="outline" onClick={() => setIsCopying(false)}>
                {STRINGS.cancel}
              </Button>
              <Button
                onClick={() => {
                  setIsCopying(false);
                  setStatus(STRINGS.copySaved(copyPath));
                }}
              >
                {STRINGS.saveCopy}
              </Button>
            </div>
          </div>
        )}
        {status && (
          <p role="status" className="tw:m-0 tw:text-sm tw:text-green-700">
            {status}
          </p>
        )}
      </div>
    );
    footer = (
      <>
        {feedback}
        <Button variant="outline" onClick={() => goToStep(2)}>
          {STRINGS.backToSettings}
        </Button>
        <Button onClick={() => onOpenChange(false)}>{STRINGS.close}</Button>
      </>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="tw:@container/dialog tw:flex tw:h-[85vh] tw:max-h-[85vh] tw:w-[min(1080px,calc(100vw-2rem))] tw:max-w-none tw:flex-col tw:gap-0 tw:p-0 tw:sm:max-w-none"
      >
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'tw:pointer-events-none tw:absolute tw:top-14 tw:left-1/2 tw:-translate-x-1/2 tw:rounded-lg tw:bg-foreground tw:px-4 tw:py-1.5 tw:text-sm tw:whitespace-nowrap tw:text-background tw:shadow-lg tw:transition-all tw:duration-300',
            isBannerShown ? 'tw:translate-y-0 tw:opacity-100' : 'tw:-translate-y-2 tw:opacity-0',
          )}
        >
          {banner && (
            <span className="tw:inline-flex tw:items-center tw:gap-1.5">
              <Check className="tw:size-4" />
              {banner}
            </span>
          )}
        </div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1.5 tw:border-b tw:px-3.5 tw:py-2 tw:@max-[860px]/dialog:flex-nowrap">
          <DialogTitle className="tw:text-base tw:font-semibold tw:whitespace-nowrap tw:@max-[860px]/dialog:sr-only">
            {STRINGS.title}
          </DialogTitle>
          <DialogDescription className="tw:sr-only">{STRINGS.description}</DialogDescription>
          {stepper}
          <label className="tw:inline-flex tw:items-center tw:gap-1.5 tw:text-sm tw:text-muted-foreground">
            <span className="tw:@max-[600px]/dialog:hidden">{STRINGS.viewLevel}</span>
            <Select
              value={String(level)}
              onValueChange={(value) => {
                const next = VIEW_LEVELS.find((entry) => String(entry.level) === value);
                if (next) setLevel(next.level);
              }}
            >
              <SelectTrigger size="sm" className="tw:w-28" aria-label={STRINGS.viewLevel}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VIEW_LEVELS.map((entry) => (
                  <SelectItem key={entry.level} value={String(entry.level)}>
                    {entry.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={STRINGS.close}
            onClick={() => onOpenChange(false)}
          >
            <X />
          </Button>
        </div>
        <div className="tw:@container/body tw:min-h-0 tw:flex-1 tw:overflow-auto">{body}</div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-end tw:gap-2 tw:border-t tw:px-3.5 tw:py-2.5">
          {footer}
        </div>
      </DialogContent>
    </Dialog>
  );
}
