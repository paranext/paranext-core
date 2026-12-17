/**
 * The New project wizard the title bar's main menu opens: four steps in the dialog's header — Name
 * and language, Books, Registration, and an optional Advanced step — then a message that points to
 * the next step, adding the team. Create project stays unavailable until the three required steps
 * are complete, and a line names the steps still missing.
 *
 * Nothing is created and nothing is sent: the Paratext Registry is a stand-in dialog, and the
 * finished project does not open in the window.
 */
import { Check, CircleCheck, Globe } from 'lucide-react';
import {
  Badge,
  Button,
  Checkbox,
  cn,
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  RadioGroup,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  sonner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from 'platform-bible-react';
import { type ReactNode, useEffect, useState } from 'react';
import { ChoiceRow, EMPTY_ANSWERS, ScopeStep } from '../../new-project-wizard.stories';
import { useCombinedEditor } from '../combined-editor.context';

/** The title bar main menu command that opens the wizard. */
export const NEW_PROJECT_COMMAND = 'combinedNewProject.newProject';

const STRINGS = {
  dialogTitle: 'New project',
  close: 'Close',
  cancel: 'Cancel',
  back: 'Back',
  next: 'Next',
  advancedOptional: 'Advanced settings (optional)…',
  create: 'Create project',
  optional: 'Optional',
  incomplete: 'Incomplete step(s): {steps}',
  finishStepFirst: 'Finish {step} and click Next first',
  fullNameFirst: 'Type a full name first.',
  languageFirst: 'Choose a language first.',
  versificationFirst: 'Choose a versification first.',
  projectTypeFirst: 'Choose Standard translation: other types need Paratext 9 for now.',
  booksFirst: 'Select at least one book first.',
  registrationFirst: 'Choose whether to register the project first.',
  finishRegistering: 'Finish registering online first, or choose Create without registering.',
  required: 'Required',

  stepName: 'Name and language',
  stepBooks: 'Books',
  stepRegistration: 'Registration',
  stepAdvanced: 'Advanced',

  fullName: 'Full name',
  fullNamePlaceholder: 'For example, Tok Pisin New Testament',
  shortName: 'Short name',
  shortNameNeverChanges: 'The short name can never be changed once the project has been created.',
  shortNameRule: '3 to 8 letters, digits or underscores.',
  shortNameMissing: 'Type a short name.',
  shortNameCharacters: 'Use only letters without accents, digits and underscores.',
  shortNameLength: 'A short name has 3 to 8 characters.',
  shortNameTaken: 'A project called {shortName} already exists on this computer.',
  language: 'Language',
  languagePlaceholder: 'Type language name or code',
  languageNotFound: 'Language not found',
  languageOnComputer: 'on this computer',
  languageSample: 'Sample list. Languages already used on this computer come first.',
  languageSettings: 'Language settings…',
  languageSettingsToast: 'Language settings (fonts, keyboards, characters) is out of this bet.',
  versification: 'Versification',
  versificationPlaceholder: 'Choose…',
  versificationHelp:
    'If this project will be based on another project, choose the same versification as that project. Otherwise, English is the usual choice.',
  projectType: 'Type of project',
  projectTypeUnavailable: 'Only a standard translation can be made in Paratext 10 for now',
  copyright: 'Copyright',

  booksLabel: 'Books',
  booksRequired: 'At least one book is required.',
  booksHelp:
    'Select the books which you intend to translate. These books will be tracked in Project Progress Charts. You create each book later with Manage books, when you are ready to draft it.',

  registrationLabel: 'Registration',
  registrationChooseOne: 'Choose one.',
  registrationIntro:
    'Registering lets your team share {shortName} through Sync over the internet. You can also create it now and register later in Settings › Registration.',
  registrationTheProject: 'the project',
  registerNow: 'Register online now',
  registerNowDetail:
    "The Paratext Registry opens in your browser, with the project's details filled in. Come back here when you've finished.",
  registerLater: 'Create without registering',
  registerLaterDetail: 'Only you can use the project until it is registered.',
  registerOnline: 'Register online…',
  checkAgain: 'Check again',
  notRegisteredYet: 'Not registered yet. Finish in your browser, then come back.',
  checkedNotYet: 'Checked the Paratext Registry: not registered yet.',
  registered: 'Project successfully registered.',

  advancedIntro:
    'Optional. Most projects keep these defaults; every setting here can be changed later in Settings › {shortName}.',
  stylesheet: 'Stylesheet',
  fileName: 'Typical file name',
  fileNameHelp: "Use Matthew even if your project doesn't include Matthew.",
  usfmVersion: 'USFM version',
  usfmHelp: 'USFM 3.1: use Paratext 9 for now.',
  encoding: 'Encoding',
  encodingHelp: "Encoding '65001' will work for all characters.",
  normalization: 'Normalization',
  whitespace: 'Whitespace and invisible characters',
  whitespaceOption: 'Allow whitespace and invisible characters',
  languageInfo: 'Language information',
  languageInfoOption: 'Share language info with SIL Locale Data Repository',
  noteTags: 'Note tags',
  tagIcon: 'Icon',
  tagName: 'Name',
  tagRestricted: 'Restricted resolve',
  tagDefault: '(default)',
  tagDelete: 'Delete',
  tagAdd: 'Add tag',
  tagNew: 'New tag',

  registryTitle: 'registry.paratext.org (stand-in for the browser)',
  registryHeading: 'Register a new project',
  registryOrganisation: 'Organisation',
  registryOrganisationValue: 'The Word For The World',
  registryType: 'Type',
  registryNote: 'The real Registry asks for more (partners, licence, scope). Stand-in only.',
  registryLeave: 'Close the browser without finishing',
  registrySubmit: 'Submit registration',

  createdTitle: '{shortName} created',
  createdNext:
    'Next: add your team in Settings › {shortName} › Users and permissions, then Sync so they can receive the project.',
  createdNotRegistered:
    "{shortName} isn't registered yet. Register it first: adding users needs a registered project.",
  later: 'Later',
  addUsers: 'Add users',
  openedToast: '{shortName} is open.',
  addUsersToast:
    'Settings › {shortName} › {section} opens here. The Settings tab is not part of this sketch.',
  usersSection: 'Users and permissions',
  registrationSection: 'Registration',
};

/** `template` with each `{key}` replaced by `values[key]`. */
function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

// #region data

type Language = { name: string; code: string; isOnThisComputer?: boolean };

const LANGUAGES: Language[] = [
  { name: 'English', code: 'en', isOnThisComputer: true },
  { name: 'Hunde', code: 'hke', isOnThisComputer: true },
  { name: 'French', code: 'fr', isOnThisComputer: true },
  { name: 'Tok Pisin', code: 'tpi' },
  { name: 'Hausa', code: 'ha' },
  { name: 'Hindi', code: 'hi' },
  { name: 'Kiswahili', code: 'sw' },
  { name: 'Twi', code: 'tw' },
  { name: 'Tolai', code: 'ksd' },
  { name: 'Tok Pisin (Papua New Guinea)', code: 'tpi-PG' },
];

const languageLabel = (language: Language) => `${language.name} (${language.code})`;

const VERSIFICATIONS = [
  'English',
  'Original',
  'Septuagint',
  'Vulgate',
  'Russian Protestant',
  'Russian Orthodox',
];

const STANDARD_TYPE = 'Standard translation';
/** Only a standard translation can be made in Paratext 10 for now. */
const PROJECT_TYPES = [
  STANDARD_TYPE,
  'Back translation (use Paratext 9 for now)',
  'Daughter (use Paratext 9 for now)',
  'Auxiliary (use Paratext 9 for now)',
  'Transliteration (use Paratext 9 for now)',
  'Study Bible Additions (use Paratext 9 for now)',
  'Consultant notes (use Paratext 9 for now)',
];

/** The projects and resources on this computer, as the window's project lists show them. */
const SHORT_NAMES_ON_THIS_COMPUTER = ['HNF', 'NNB', 'MYDRAFT', 'TPTS', 'ESV', 'NIV11'];

const ENCODINGS = ['65001 (UTF-8)', '1252 (Western European)'];
const NORMALIZATIONS = ['Composed characters (NFC)', 'Decomposed characters (NFD)'];

type NoteTag = { id: number; icon: string; name: string; isRestricted: boolean };

type AdvancedSettings = {
  fileName: string;
  encoding: string;
  normalization: string;
  allowsInvisibleCharacters: boolean;
  sharesLanguageInfo: boolean;
  tags: NoteTag[];
};

const DEFAULT_ADVANCED: AdvancedSettings = {
  fileName: '41MAT{S}.SFM',
  encoding: ENCODINGS[0],
  normalization: NORMALIZATIONS[0],
  allowsInvisibleCharacters: false,
  sharesLanguageInfo: false,
  tags: [{ id: 0, icon: '☐', name: 'To Do', isRestricted: false }],
};

type Registration = 'now' | 'later' | undefined;
/** Where online registration stands: not tried, left in the browser unfinished, or done. */
type RegistrationState = 'none' | 'waiting' | 'registered';

type Wizard = {
  step: number;
  /** The furthest step reached; any step up to it can be opened again from the header. */
  reached: number;
  fullName: string;
  shortName: string;
  /** The user typed the short name, so the full name no longer proposes one. */
  isShortNameTyped: boolean;
  language: string;
  versification: string;
  projectType: string;
  copyright: string;
  books: string[];
  registration: Registration;
  registrationState: RegistrationState;
  advanced: AdvancedSettings;
};

const FRESH_WIZARD: Wizard = {
  step: 1,
  reached: 1,
  fullName: '',
  shortName: '',
  isShortNameTyped: false,
  language: '',
  versification: '',
  projectType: STANDARD_TYPE,
  copyright: '',
  books: [],
  registration: undefined,
  registrationState: 'none',
  advanced: DEFAULT_ADVANCED,
};

const STEPS = [STRINGS.stepName, STRINGS.stepBooks, STRINGS.stepRegistration, STRINGS.stepAdvanced];
const ADVANCED_STEP = 4;
const REQUIRED_STEPS = [1, 2, 3];

/** Paratext 9's proposal: the initials of a name of several words, else its first four letters. */
function proposeShortName(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  const base = words.length > 1 ? words.map((word) => word[0]).join('') : (words[0] ?? '');
  return base
    .slice(0, words.length > 1 ? undefined : 4)
    .normalize('NFD')
    .replace(/[^A-Za-z0-9_]/g, '')
    .toUpperCase()
    .slice(0, 8);
}

/** Why `shortName` cannot be used (Paratext 9's rules), or `undefined` when it can. */
function shortNameProblem(shortName: string): string | undefined {
  if (!shortName) return STRINGS.shortNameMissing;
  if (!/^[A-Za-z0-9_]+$/.test(shortName)) return STRINGS.shortNameCharacters;
  if (shortName.length < 3 || shortName.length > 8) return STRINGS.shortNameLength;
  if (SHORT_NAMES_ON_THIS_COMPUTER.some((name) => name.toLowerCase() === shortName.toLowerCase()))
    return fill(STRINGS.shortNameTaken, { shortName });
  return undefined;
}

function isStepComplete(wizard: Wizard, step: number): boolean {
  if (step === 1)
    return (
      wizard.fullName.trim() !== '' &&
      shortNameProblem(wizard.shortName) === undefined &&
      wizard.language !== '' &&
      wizard.versification !== '' &&
      wizard.projectType === STANDARD_TYPE
    );
  if (step === 2) return wizard.books.length > 0;
  if (step === 3)
    return wizard.registration === 'later' || wizard.registrationState === 'registered';
  return true;
}

/** The first thing `step` still needs, as a reason for Next being disabled; `undefined` if none. */
function stepProblem(wizard: Wizard, step: number): string | undefined {
  if (step === 1) {
    if (wizard.fullName.trim() === '') return STRINGS.fullNameFirst;
    const shortName = shortNameProblem(wizard.shortName);
    if (shortName) return shortName;
    if (wizard.language === '') return STRINGS.languageFirst;
    if (wizard.versification === '') return STRINGS.versificationFirst;
    if (wizard.projectType !== STANDARD_TYPE) return STRINGS.projectTypeFirst;
    return undefined;
  }
  if (step === 2) return wizard.books.length > 0 ? undefined : STRINGS.booksFirst;
  if (step === 3) {
    if (wizard.registration === undefined) return STRINGS.registrationFirst;
    if (wizard.registration === 'now' && wizard.registrationState !== 'registered')
      return STRINGS.finishRegistering;
  }
  return undefined;
}

// #endregion

// #region pieces

function RequiredStar() {
  return (
    <span className="tw:font-semibold tw:text-destructive" aria-hidden>
      {' *'}
    </span>
  );
}

/** One labelled field of a step: the label on the left, the control and its notes on the right. */
function FieldRow({
  label,
  htmlFor,
  isRequired = false,
  detail,
  children,
}: {
  label: string;
  htmlFor?: string;
  isRequired?: boolean;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <div className="tw:grid tw:grid-cols-[10.5rem_minmax(0,1fr)] tw:items-start tw:gap-x-4">
      <div className="tw:flex tw:flex-col tw:gap-0.5 tw:pt-2">
        <Label htmlFor={htmlFor}>
          {label}
          {isRequired && <RequiredStar />}
        </Label>
        {detail && <span className="tw:text-xs tw:text-muted-foreground">{detail}</span>}
      </div>
      <div className="tw:flex tw:max-w-sm tw:flex-col tw:gap-1">{children}</div>
    </div>
  );
}

function Help({ children }: { children: ReactNode }) {
  return <span className="tw:text-xs tw:text-muted-foreground">{children}</span>;
}

/** The step list in the dialog's header; in a narrow window only the current step keeps its name. */
function StepButtons({ wizard, onGoTo }: { wizard: Wizard; onGoTo: (step: number) => void }) {
  return (
    <nav aria-label="Steps" className="tw:flex tw:flex-1 tw:flex-wrap tw:justify-center tw:gap-0.5">
      {STEPS.map((name, index) => {
        const step = index + 1;
        const isCurrent = wizard.step === step;
        const isDone = step < ADVANCED_STEP && !isCurrent && isStepComplete(wizard, step);
        // Advanced is optional: it opens once Registration has been reached.
        const isReachable =
          step <= wizard.reached || (step === ADVANCED_STEP && wizard.reached >= 3);
        return (
          <span key={name} className="tw:flex tw:items-center">
            {index > 0 && (
              <span className="tw:px-0.5 tw:text-border" aria-hidden>
                ›
              </span>
            )}
            <span
              className="tw:inline-flex"
              title={
                isReachable
                  ? undefined
                  : fill(STRINGS.finishStepFirst, { step: STEPS[wizard.reached - 1] })
              }
            >
              <button
                type="button"
                disabled={!isReachable}
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => onGoTo(step)}
                className={cn(
                  'tw:inline-flex tw:items-center tw:gap-1.5 tw:rounded-full tw:px-2.5 tw:py-1 tw:text-sm tw:whitespace-nowrap tw:text-muted-foreground',
                  'tw:disabled:cursor-not-allowed tw:disabled:opacity-50',
                  isCurrent && 'tw:bg-accent tw:font-semibold tw:text-foreground',
                  !isCurrent && isReachable && 'tw:hover:bg-muted',
                )}
              >
                <span
                  className={cn(
                    'tw:grid tw:size-5 tw:place-items-center tw:rounded-full tw:border-[1.5px] tw:border-current tw:text-[11px]',
                    isCurrent && 'tw:border-primary tw:bg-primary tw:text-primary-foreground',
                    isDone && 'tw:border-primary tw:text-primary',
                  )}
                >
                  {isDone ? <Check className="tw:size-3" aria-hidden /> : step}
                </span>
                <span className={cn(!isCurrent && 'tw:hidden tw:md:inline')}>{name}</span>
                {step === ADVANCED_STEP && (
                  <Badge variant="outline" className="tw:border-dashed tw:px-1.5 tw:text-[10.5px]">
                    {STRINGS.optional}
                  </Badge>
                )}
              </button>
            </span>
          </span>
        );
      })}
    </nav>
  );
}

/**
 * Click in to see the languages already on this computer, or type two or more letters to search by
 * name or code.
 */
function LanguagePicker({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches =
    search.length >= 2
      ? LANGUAGES.filter(
          (language) =>
            language.name.toLowerCase().includes(search) ||
            language.code.toLowerCase().startsWith(search),
        )
      : LANGUAGES.filter((language) => language.isOnThisComputer);
  return (
    <>
      <Popover
        open={isOpen}
        onOpenChange={(open) => {
          setIsOpen(open);
          if (!open) setQuery('');
        }}
      >
        <PopoverTrigger asChild>
          <Button
            id="new-project-language"
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            aria-required
            className={cn('tw:justify-start tw:font-normal', !value && 'tw:text-muted-foreground')}
          >
            {value || STRINGS.languagePlaceholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="tw:w-(--radix-popover-trigger-width) tw:p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder={STRINGS.languagePlaceholder}
              value={query}
              onValueChange={setQuery}
            />
            <CommandList className="tw:max-h-56">
              <CommandEmpty>{STRINGS.languageNotFound}</CommandEmpty>
              {matches.map((language) => (
                <CommandItem
                  key={language.code}
                  value={language.code}
                  onSelect={() => {
                    onChange(languageLabel(language));
                    setIsOpen(false);
                    setQuery('');
                  }}
                  className="tw:justify-between"
                >
                  <span>
                    {language.name}{' '}
                    <span className="tw:font-mono tw:text-xs tw:text-muted-foreground">
                      ({language.code})
                    </span>
                  </span>
                  {language.isOnThisComputer && (
                    <span className="tw:font-mono tw:text-xs tw:text-muted-foreground">
                      {STRINGS.languageOnComputer}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <Help>{STRINGS.languageSample}</Help>
      <span>
        <Button
          variant="link"
          className="tw:h-auto tw:p-0"
          onClick={() => sonner(STRINGS.languageSettingsToast)}
        >
          {STRINGS.languageSettings}
        </Button>
      </span>
    </>
  );
}

/**
 * A select over plain-text options; `disabledFrom` disables every option from that index on, and
 * `disabledReason` is the tooltip on those options.
 */
function TextSelect({
  id,
  value,
  options,
  placeholder,
  disabledFrom,
  disabledReason,
  onChange,
}: {
  id: string;
  value: string;
  options: readonly string[];
  placeholder?: string;
  disabledFrom?: number;
  disabledReason?: string;
  onChange: (next: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} aria-required={placeholder !== undefined}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option, index) => {
          const isDisabled = disabledFrom !== undefined && index >= disabledFrom;
          // The span carries the reason, as a disabled item gets no pointer events.
          return (
            <span key={option} className="tw:block" title={isDisabled ? disabledReason : undefined}>
              <SelectItem value={option} disabled={isDisabled}>
                {option}
              </SelectItem>
            </span>
          );
        })}
      </SelectContent>
    </Select>
  );
}

// #endregion

// #region steps

type StepProps = { wizard: Wizard; onChange: (next: Partial<Wizard>) => void };

function RequiredKey() {
  return (
    <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
      <span className="tw:font-semibold tw:text-destructive">*</span> {STRINGS.required}
    </p>
  );
}

function NameAndLanguageStep({ wizard, onChange }: StepProps) {
  const problem = wizard.shortName ? shortNameProblem(wizard.shortName) : undefined;
  return (
    <>
      <RequiredKey />
      <FieldRow label={STRINGS.fullName} htmlFor="new-project-full-name" isRequired>
        <Input
          id="new-project-full-name"
          autoFocus
          aria-required
          placeholder={STRINGS.fullNamePlaceholder}
          value={wizard.fullName}
          onChange={(event) => {
            const fullName = event.target.value;
            onChange(
              wizard.isShortNameTyped
                ? { fullName }
                : { fullName, shortName: proposeShortName(fullName) },
            );
          }}
        />
      </FieldRow>
      <FieldRow label={STRINGS.shortName} htmlFor="new-project-short-name" isRequired>
        <Input
          id="new-project-short-name"
          aria-required
          aria-invalid={problem !== undefined}
          maxLength={8}
          value={wizard.shortName}
          onChange={(event) =>
            onChange({ shortName: event.target.value, isShortNameTyped: !!event.target.value })
          }
        />
        {problem && <span className="tw:text-xs tw:text-destructive">{problem}</span>}
        <Help>
          <b>{STRINGS.shortNameNeverChanges}</b> {STRINGS.shortNameRule}
        </Help>
      </FieldRow>
      <FieldRow label={STRINGS.language} htmlFor="new-project-language" isRequired>
        <LanguagePicker value={wizard.language} onChange={(language) => onChange({ language })} />
      </FieldRow>
      <FieldRow label={STRINGS.versification} htmlFor="new-project-versification" isRequired>
        <TextSelect
          id="new-project-versification"
          value={wizard.versification}
          options={VERSIFICATIONS}
          placeholder={STRINGS.versificationPlaceholder}
          onChange={(versification) => onChange({ versification })}
        />
        <Help>{STRINGS.versificationHelp}</Help>
      </FieldRow>
      <FieldRow label={STRINGS.projectType} htmlFor="new-project-type" isRequired>
        <TextSelect
          id="new-project-type"
          value={wizard.projectType}
          options={PROJECT_TYPES}
          disabledFrom={1}
          disabledReason={STRINGS.projectTypeUnavailable}
          onChange={(projectType) => onChange({ projectType })}
        />
      </FieldRow>
      <FieldRow label={STRINGS.copyright} htmlFor="new-project-copyright">
        <Input
          id="new-project-copyright"
          value={wizard.copyright}
          onChange={(event) => onChange({ copyright: event.target.value })}
        />
      </FieldRow>
    </>
  );
}

function BooksStep({ wizard, onChange }: StepProps) {
  return (
    <>
      <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
        <span className="tw:text-sm tw:font-medium tw:text-foreground">
          {STRINGS.booksLabel}
          <RequiredStar />
        </span>{' '}
        {STRINGS.booksRequired}
      </p>
      <Help>{STRINGS.booksHelp}</Help>
      <ScopeStep
        answers={{ ...EMPTY_ANSWERS, books: wizard.books }}
        onChange={(next) => next.books && onChange({ books: next.books })}
      />
    </>
  );
}

function RegistrationStep({
  wizard,
  onChange,
  onRegisterOnline,
}: StepProps & { onRegisterOnline: () => void }) {
  return (
    <>
      <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">
        <span className="tw:text-sm tw:font-medium tw:text-foreground">
          {STRINGS.registrationLabel}
          <RequiredStar />
        </span>{' '}
        {STRINGS.registrationChooseOne}
      </p>
      <p className="tw:m-0 tw:text-sm">
        {fill(STRINGS.registrationIntro, {
          shortName: wizard.shortName || STRINGS.registrationTheProject,
        })}
      </p>
      <RadioGroup
        aria-label={STRINGS.registrationLabel}
        value={wizard.registration ?? ''}
        onValueChange={(value) =>
          onChange({ registration: value === 'now' || value === 'later' ? value : undefined })
        }
        className="tw:flex tw:flex-col tw:gap-2"
      >
        <ChoiceRow value="now" label={STRINGS.registerNow} detail={STRINGS.registerNowDetail} />
        <ChoiceRow
          value="later"
          label={STRINGS.registerLater}
          detail={STRINGS.registerLaterDetail}
        />
      </RadioGroup>
      {wizard.registration === 'now' && (
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2.5">
          {wizard.registrationState === 'registered' ? (
            <span className="tw:flex tw:items-center tw:gap-1.5 tw:text-sm tw:text-primary">
              <Check className="tw:size-4" aria-hidden />
              {STRINGS.registered}
            </span>
          ) : (
            <>
              <Button onClick={onRegisterOnline}>{STRINGS.registerOnline}</Button>
              {wizard.registrationState === 'waiting' && (
                <>
                  <Button variant="outline" onClick={() => sonner(STRINGS.checkedNotYet)}>
                    {STRINGS.checkAgain}
                  </Button>
                  <Help>{STRINGS.notRegisteredYet}</Help>
                </>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

function NoteTagsTable({
  tags,
  onChange,
}: {
  tags: NoteTag[];
  onChange: (next: NoteTag[]) => void;
}) {
  const update = (id: number, next: Partial<NoteTag>) =>
    onChange(tags.map((tag) => (tag.id === id ? { ...tag, ...next } : tag)));
  return (
    <div className="tw:flex tw:flex-col tw:items-start tw:gap-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{STRINGS.tagIcon}</TableHead>
            <TableHead>{STRINGS.tagName}</TableHead>
            <TableHead className="tw:text-center">{STRINGS.tagRestricted}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {tags.map((tag, index) => (
            <TableRow key={tag.id}>
              <TableCell>{tag.icon}</TableCell>
              <TableCell>
                {index === 0 ? (
                  <>
                    {tag.name} <Help>{STRINGS.tagDefault}</Help>
                  </>
                ) : (
                  <Input
                    className="tw:h-8 tw:max-w-44"
                    aria-label={STRINGS.tagName}
                    value={tag.name}
                    onChange={(event) => update(tag.id, { name: event.target.value })}
                  />
                )}
              </TableCell>
              <TableCell className="tw:text-center">
                <Checkbox
                  aria-label={STRINGS.tagRestricted}
                  checked={tag.isRestricted}
                  onCheckedChange={(checked) => update(tag.id, { isRestricted: checked === true })}
                />
              </TableCell>
              <TableCell>
                {index > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="tw:text-destructive"
                    onClick={() => onChange(tags.filter((other) => other.id !== tag.id))}
                  >
                    {STRINGS.tagDelete}
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          onChange([
            ...tags,
            {
              id: Math.max(...tags.map((tag) => tag.id)) + 1,
              icon: '★',
              name: STRINGS.tagNew,
              isRestricted: false,
            },
          ])
        }
      >
        {STRINGS.tagAdd}
      </Button>
    </div>
  );
}

function AdvancedStep({ wizard, onChange }: StepProps) {
  const { advanced } = wizard;
  const change = (next: Partial<AdvancedSettings>) =>
    onChange({ advanced: { ...advanced, ...next } });
  return (
    <>
      <Help>
        {fill(STRINGS.advancedIntro, {
          shortName: wizard.shortName || STRINGS.registrationTheProject,
        })}
      </Help>
      <FieldRow label={STRINGS.stylesheet} htmlFor="new-project-stylesheet">
        <Input id="new-project-stylesheet" value="usfm.sty" readOnly />
      </FieldRow>
      <FieldRow
        label={STRINGS.fileName}
        htmlFor="new-project-file-name"
        detail={STRINGS.fileNameHelp}
      >
        <Input
          id="new-project-file-name"
          value={advanced.fileName}
          onChange={(event) => change({ fileName: event.target.value })}
        />
      </FieldRow>
      <FieldRow label={STRINGS.usfmVersion} htmlFor="new-project-usfm">
        <TextSelect
          id="new-project-usfm"
          value="USFM 3.0"
          options={['USFM 3.0']}
          onChange={() => {}}
        />
        <Help>{STRINGS.usfmHelp}</Help>
      </FieldRow>
      <FieldRow label={STRINGS.encoding} htmlFor="new-project-encoding">
        <TextSelect
          id="new-project-encoding"
          value={advanced.encoding}
          options={ENCODINGS}
          onChange={(encoding) => change({ encoding })}
        />
        <Help>{STRINGS.encodingHelp}</Help>
      </FieldRow>
      <FieldRow label={STRINGS.normalization} htmlFor="new-project-normalization">
        <TextSelect
          id="new-project-normalization"
          value={advanced.normalization}
          options={NORMALIZATIONS}
          onChange={(normalization) => change({ normalization })}
        />
      </FieldRow>
      <FieldRow label={STRINGS.whitespace}>
        <Label className="tw:flex tw:items-center tw:gap-2 tw:pt-2 tw:font-normal">
          <Checkbox
            checked={advanced.allowsInvisibleCharacters}
            onCheckedChange={(checked) => change({ allowsInvisibleCharacters: checked === true })}
          />
          {STRINGS.whitespaceOption}
        </Label>
      </FieldRow>
      <FieldRow label={STRINGS.languageInfo}>
        <Label className="tw:flex tw:items-center tw:gap-2 tw:pt-2 tw:font-normal">
          <Checkbox
            checked={advanced.sharesLanguageInfo}
            onCheckedChange={(checked) => change({ sharesLanguageInfo: checked === true })}
          />
          {STRINGS.languageInfoOption}
        </Label>
      </FieldRow>
      <FieldRow label={STRINGS.noteTags}>
        <NoteTagsTable tags={advanced.tags} onChange={(tags) => change({ tags })} />
      </FieldRow>
    </>
  );
}

// #endregion

/** The Paratext Registry's page, drawn as a dialog in place of the browser. */
function RegistryStandIn({
  wizard,
  isOpen,
  onSubmit,
  onLeave,
}: {
  wizard: Wizard;
  isOpen: boolean;
  onSubmit: () => void;
  onLeave: () => void;
}) {
  const rows: [string, string][] = [
    [STRINGS.fullName, wizard.fullName],
    [STRINGS.shortName, wizard.shortName],
    [STRINGS.language, wizard.language],
    [STRINGS.registryType, wizard.projectType],
    [STRINGS.registryOrganisation, STRINGS.registryOrganisationValue],
  ];
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onLeave()}>
      <DialogContent className="tw:sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="tw:flex tw:items-center tw:gap-1.5 tw:text-sm">
            <Globe className="tw:size-4" aria-hidden />
            {STRINGS.registryTitle}
          </DialogTitle>
          <DialogDescription>{STRINGS.registryHeading}</DialogDescription>
        </DialogHeader>
        <dl className="tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-4 tw:gap-y-1.5 tw:rounded-lg tw:bg-muted/50 tw:p-3 tw:text-sm">
          {rows.map(([term, value]) => (
            <div key={term} className="tw:contents">
              <dt className="tw:text-muted-foreground">{term}</dt>
              <dd className="tw:min-w-0 tw:truncate">{value}</dd>
            </div>
          ))}
        </dl>
        <Help>{STRINGS.registryNote}</Help>
        <DialogFooter className="tw:gap-2">
          <Button variant="outline" onClick={onLeave}>
            {STRINGS.registryLeave}
          </Button>
          <Button onClick={onSubmit}>{STRINGS.registrySubmit}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type CreatedProject = { shortName: string; isRegistered: boolean };

/** The message after Create project: it offers the next step, adding the team, then Sync. */
function CreatedDialog({
  project,
  onClose,
}: {
  project: CreatedProject | undefined;
  onClose: () => void;
}) {
  const shortName = project?.shortName ?? '';
  return (
    <Dialog open={project !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="tw:sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="tw:flex tw:items-center tw:gap-2">
            <CircleCheck className="tw:size-5 tw:text-primary" aria-hidden />
            {fill(STRINGS.createdTitle, { shortName })}
          </DialogTitle>
          <DialogDescription>{fill(STRINGS.createdNext, { shortName })}</DialogDescription>
        </DialogHeader>
        {project && !project.isRegistered && (
          <Help>{fill(STRINGS.createdNotRegistered, { shortName })}</Help>
        )}
        <DialogFooter className="tw:gap-2">
          <Button
            variant="outline"
            onClick={() => {
              sonner(fill(STRINGS.openedToast, { shortName }));
              onClose();
            }}
          >
            {STRINGS.later}
          </Button>
          <Button
            onClick={() => {
              sonner(
                fill(STRINGS.addUsersToast, {
                  shortName,
                  section: project?.isRegistered
                    ? STRINGS.usersSection
                    : STRINGS.registrationSection,
                }),
              );
              onClose();
            }}
          >
            {STRINGS.addUsers}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The bet's overlay: opens the wizard from the main menu and walks it to the created message.
 * `isOpenOnStart` opens the wizard as soon as the window does, as the bet's own story starts.
 */
export function NewProjectOverlay({ isOpenOnStart = false }: { isOpenOnStart?: boolean }) {
  const { onMainMenuCommand } = useCombinedEditor();
  const [wizard, setWizard] = useState<Wizard | undefined>(
    isOpenOnStart ? FRESH_WIZARD : undefined,
  );
  const [isRegistryOpen, setIsRegistryOpen] = useState(false);
  const [created, setCreated] = useState<CreatedProject | undefined>(undefined);

  useEffect(
    () =>
      onMainMenuCommand(NEW_PROJECT_COMMAND, () => {
        setCreated(undefined);
        setWizard(FRESH_WIZARD);
      }),
    [onMainMenuCommand],
  );

  const change = (next: Partial<Wizard>) =>
    setWizard((current) => (current ? { ...current, ...next } : current));
  const goTo = (step: number) =>
    setWizard((current) =>
      current ? { ...current, step, reached: Math.max(current.reached, step) } : current,
    );

  const create = () => {
    if (!wizard) return;
    setCreated({
      shortName: wizard.shortName.toUpperCase(),
      isRegistered: wizard.registration === 'now' && wizard.registrationState === 'registered',
    });
    setWizard(undefined);
  };

  let body: ReactNode;
  let footer: ReactNode;
  let missing: string[] = [];
  if (wizard) {
    const { step } = wizard;
    missing = REQUIRED_STEPS.filter((required) => !isStepComplete(wizard, required)).map(
      (required) => STEPS[required - 1],
    );
    if (step === 1) body = <NameAndLanguageStep wizard={wizard} onChange={change} />;
    else if (step === 2) body = <BooksStep wizard={wizard} onChange={change} />;
    else if (step === 3)
      body = (
        <RegistrationStep
          wizard={wizard}
          onChange={change}
          onRegisterOnline={() => setIsRegistryOpen(true)}
        />
      );
    else body = <AdvancedStep wizard={wizard} onChange={change} />;

    const cancel = (
      <Button variant="ghost" onClick={() => setWizard(undefined)}>
        {STRINGS.cancel}
      </Button>
    );
    const back = step > 1 && (
      <Button variant="outline" onClick={() => goTo(step - 1)}>
        {STRINGS.back}
      </Button>
    );
    const createButton = (
      <span
        className="tw:inline-flex"
        title={
          missing.length > 0 ? fill(STRINGS.incomplete, { steps: missing.join(', ') }) : undefined
        }
      >
        <Button disabled={missing.length > 0} onClick={create}>
          {STRINGS.create}
        </Button>
      </span>
    );
    const nextProblem = stepProblem(wizard, step);
    if (step < 3)
      footer = (
        <>
          {cancel}
          {back}
          <span className="tw:inline-flex" title={nextProblem}>
            <Button disabled={!isStepComplete(wizard, step)} onClick={() => goTo(step + 1)}>
              {STRINGS.next}
            </Button>
          </span>
        </>
      );
    else
      footer = (
        <>
          {cancel}
          {back}
          {step === 3 && (
            <Button variant="outline" onClick={() => goTo(ADVANCED_STEP)}>
              {STRINGS.advancedOptional}
            </Button>
          )}
          {createButton}
        </>
      );
  }

  return (
    <>
      <Dialog open={wizard !== undefined} onOpenChange={(open) => !open && setWizard(undefined)}>
        <DialogContent
          // One height for every step, so stepping through never resizes the dialog.
          className="tw:flex tw:h-[min(44rem,90vh)] tw:flex-col tw:gap-0 tw:p-0 tw:sm:max-w-3xl"
          onInteractOutside={(event) => event.preventDefault()}
        >
          <DialogHeader className="tw:flex-row tw:flex-wrap tw:items-center tw:gap-3 tw:border-b tw:py-2.5 tw:ps-4 tw:pe-12">
            <DialogTitle className="tw:shrink-0">{STRINGS.dialogTitle}</DialogTitle>
            <DialogDescription className="tw:sr-only">
              {wizard ? STEPS[wizard.step - 1] : ''}
            </DialogDescription>
            {wizard && <StepButtons wizard={wizard} onGoTo={goTo} />}
          </DialogHeader>
          <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-4 tw:overflow-y-auto tw:px-5 tw:py-4">
            {body}
          </div>
          <DialogFooter className="tw:m-0 tw:items-center tw:gap-2 tw:border-t tw:px-4 tw:py-2.5">
            <span className="tw:me-auto tw:text-sm tw:text-destructive" aria-live="polite">
              {wizard && wizard.step >= 3 && missing.length > 0
                ? fill(STRINGS.incomplete, { steps: missing.join(', ') })
                : ''}
            </span>
            {footer}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {wizard && (
        <RegistryStandIn
          wizard={wizard}
          isOpen={isRegistryOpen}
          onSubmit={() => {
            setIsRegistryOpen(false);
            change({ registrationState: 'registered' });
            sonner.success(STRINGS.registered);
          }}
          onLeave={() => {
            setIsRegistryOpen(false);
            setWizard((current) =>
              current && current.registrationState !== 'registered'
                ? { ...current, registrationState: 'waiting' }
                : current,
            );
          }}
        />
      )}
      <CreatedDialog project={created} onClose={() => setCreated(undefined)} />
    </>
  );
}
