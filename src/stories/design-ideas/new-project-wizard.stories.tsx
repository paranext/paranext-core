/*
 * Design-ideas story: making a new project as a six-step wizard in one dialog — the language the
 * project is translated into, which books it covers, the text it is translated from (its Vorlage),
 * the kind of project, its name and short name, and whether to register it online. Each step asks
 * one question; Next stays disabled until it is answered. The last step shows every answer and
 * creates the project.
 *
 * Nothing is created: "Create project" only shows the finished state, and registering only says
 * what would happen.
 */

import type { Meta, StoryObj } from '@storybook/react-webpack5';
import { Canon } from '@sillsdev/scripture';
import { BookOpen, Check, CircleCheck, Globe, GlobeOff, TriangleAlert } from 'lucide-react';
import {
  Badge,
  Button,
  cn,
  Command,
  CommandEmpty,
  CommandGroup,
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
  RadioGroup,
  RadioGroupItem,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { ParatextProjectLogo } from './paratext-project-logo.component';

const STRINGS = {
  dialogTitle: 'New project',
  stepIndicator: 'Step {number} of {count}',
  back: 'Back',
  next: 'Next',
  cancel: 'Cancel',
  create: 'Create project',
  open: 'Open project',
  close: 'Close',
  createdTitle: '{shortName} is ready',
  createdBody: 'The project is on this computer and open for translating.',
  createdRegistered: 'Registration was sent. You can sync with your team once it is approved.',
  createdNotRegistered: 'You can register it later from the project menu.',
  restart: 'Start again',

  languageHeading: 'Which language will you translate into?',
  languageSearch: 'Search by language name or code',
  languageEmpty: 'No language matches. Try its code, like "hke".',
  rightToLeft: 'Right to left',

  scopeHeading: 'Which books will you translate?',
  scopeDescription:
    'Selected books define the project scope of 100% completion for progress tracking.',
  scopeBible: 'Whole Bible',
  scopeBibleWithDeuterocanon: 'Bible with Deuterocanon',
  scopeNewTestament: 'New Testament',
  scopeOldTestament: 'Old Testament',
  scopeDeuterocanon: 'Deuterocanon',
  scopeSelect: 'Select',
  scopeBooksCount: '{count} books selected',
  scopeOneBook: '1 book selected',
  scopeNoBooks: 'No books yet',

  sourceHeading: 'Which text are you translating from?',
  sourceSearch: 'Search texts on this computer',
  sourceEmpty: 'No text matches.',
  sourceResources: 'Resources',
  sourceOriginalLanguages: 'Greek and Hebrew',
  sourceProjects: 'Your projects',
  sourceNone: 'No source text',
  versificationLabel: 'Verse numbering',
  versificationPlaceholder: 'Pick the verse numbering',
  versificationFromSources: 'Your source texts',
  versificationOther: 'Other',
  versificationUsedBy: '{name} — {shortNames}',
  versificationHintFirst: 'From {shortName}, the first text you picked.',
  versificationHintNone: 'Without a source text, pick the verse numbering yourself.',
  coverageAll: 'All {count} books',
  coveragePart: '{count} of {total} books',
  coverageNone: 'None of your books',
  coverageFrom: '{count} books from {shortName}',
  coverageNothingNew: '{shortNames} adds no books',
  coverageNothingNewMany: '{shortNames} add no books',
  sourceClear: 'Clear',
  coverageComplete: 'All {count} books are covered.',
  coverageMissing: '{count} books are still missing: {books}. Pick another text that has them.',
  coverageMissingMore: '{books} and {count} more',

  typeHeading: 'What kind of project is it?',
  typeNeedsProject: 'Needs one of your projects as its source. {source} is a resource.',
  typeNeedsAnySource: 'Needs one of your projects as its source.',

  nameHeading: 'What is the project called?',
  fullName: 'Full name',
  fullNameHint: 'Shown in the project lists and on the registry.',
  shortName: 'Short name',
  shortNameHint: '3 to 8 letters or digits. It cannot be changed later.',
  shortNameTooShort: 'Use at least 3 letters or digits.',
  shortNameInvalid: 'Use only letters, digits and _.',
  shortNameTaken: '{shortName} is already a project or resource on this computer.',

  registerHeading: 'Register the project online?',
  registerLink: 'Register on the Paratext Registry',
  registerDescription:
    'Your team can sync the project with Send/Receive once its registration is approved. You can also register later from the project menu.',
  registerSent: 'Registration sent. It waits for approval.',
  registerOffline: 'You are offline. Register it later from the project menu.',
  summaryLanguage: 'Language',
  summaryScope: 'Books',
  summarySource: 'Source text',
  summaryType: 'Project type',
  summaryVersification: 'Verse numbering',
  summaryRegister: 'Register online',
  summaryName: 'Name',

  registrationTitle: 'Register {shortName} online',
  registrationSite: 'registry.paratext.org',
  registrationProject: 'Project',
  registrationCountry: 'Country where the language is spoken',
  registrationOrganization: 'Sponsoring organization',
  registrationOrganizationHint: 'The organization that oversees the translation.',
  registrationVisibility: 'Who can find the project on the registry?',
  registrationVisibilityTeam: 'Only the project team',
  registrationVisibilityTeamDetail: 'Members you add can sync it. Nobody else sees it.',
  registrationVisibilityOrganization: 'Your organization',
  registrationVisibilityOrganizationDetail: 'Paratext users in the sponsoring organization see it.',
  registrationVisibilityPublic: 'Everyone',
  registrationVisibilityPublicDetail: 'Listed for all Paratext users, so others can ask to join.',
  registrationLater: 'Register later',
  registrationSubmit: 'Submit registration',
};

/** `template` with each `{key}` replaced by `values[key]`. */
function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

// #region data

type Language = {
  code: string;
  name: string;
  region: string;
  isRightToLeft?: boolean;
};

const LANGUAGES: Language[] = [
  { code: 'hke', name: 'Hunde', region: 'DR Congo' },
  { code: 'kin', name: 'Kinyarwanda', region: 'Rwanda' },
  { code: 'swh', name: 'Swahili', region: 'Tanzania' },
  { code: 'lin', name: 'Lingala', region: 'DR Congo' },
  { code: 'hau', name: 'Hausa', region: 'Nigeria' },
  { code: 'nya', name: 'Nyanja', region: 'Malawi' },
  { code: 'tpi', name: 'Tok Pisin', region: 'Papua New Guinea' },
  { code: 'quz', name: 'Quechua, Cusco', region: 'Peru' },
  { code: 'nno', name: 'Norwegian Nynorsk', region: 'Norway' },
  { code: 'deu', name: 'German', region: 'Germany' },
  { code: 'rus', name: 'Russian', region: 'Russia' },
  { code: 'lvs', name: 'Latvian', region: 'Latvia' },
  { code: 'apc', name: 'Levantine Arabic', region: 'Syria', isRightToLeft: true },
];

/** The 66 books of the Protestant canon, Genesis to Revelation. */
const CANON_BOOK_IDS = Canon.allBookIds.slice(0, Canon.allBookIds.indexOf('REV') + 1);
const OLD_TESTAMENT_IDS = CANON_BOOK_IDS.filter((id) => Canon.isBookOT(id));
const NEW_TESTAMENT_IDS = CANON_BOOK_IDS.filter((id) => Canon.isBookNT(id));
/** The deuterocanonical books Bibles commonly include, Tobit to Psalm 151. */
const DEUTEROCANON_IDS = Canon.allBookIds.slice(
  Canon.allBookIds.indexOf('TOB'),
  Canon.allBookIds.indexOf('PS2') + 1,
);
/** Every book the grid offers, in canon order. */
const ALL_BOOK_IDS = [...CANON_BOOK_IDS, ...DEUTEROCANON_IDS];

/** The quick selections above the book grid, each naming a set of books. */
const BOOK_SETS: { label: string; ids: string[] }[] = [
  { label: STRINGS.scopeNewTestament, ids: NEW_TESTAMENT_IDS },
  { label: STRINGS.scopeOldTestament, ids: OLD_TESTAMENT_IDS },
  { label: STRINGS.scopeBible, ids: CANON_BOOK_IDS },
  { label: STRINGS.scopeBibleWithDeuterocanon, ids: ALL_BOOK_IDS },
];

/** The book grid's groups, each under its name. */
const TESTAMENTS: [heading: string, ids: string[]][] = [
  [STRINGS.scopeOldTestament, OLD_TESTAMENT_IDS],
  [STRINGS.scopeNewTestament, NEW_TESTAMENT_IDS],
  [STRINGS.scopeDeuterocanon, DEUTEROCANON_IDS],
];

/** Whether `books` is exactly `ids`, both in canon order. */
function isSameBooks(books: string[], ids: string[]): boolean {
  return books.length === ids.length && books.every((id, index) => id === ids[index]);
}

/** Paratext's verse numbering schemes. */
const VERSIFICATIONS = [
  'English',
  'Original',
  'Septuagint',
  'Vulgate',
  'Russian Orthodox',
  'Russian Protestant',
] as const;
type Versification = (typeof VERSIFICATIONS)[number];

type SourceText = {
  id: string;
  shortName: string;
  fullName: string;
  /** The verse numbering the text follows, which a project based on it starts with. */
  versification: Versification;
  /** The books the text has. */
  books: string[];
  /** A Greek or Hebrew text, listed apart from the translations. */
  originalLanguage?: 'Greek' | 'Hebrew';
  isProject?: boolean;
};

const BIBLE = CANON_BOOK_IDS;
const BIBLE_WITH_DEUTEROCANON = ALL_BOOK_IDS;

const SOURCE_TEXTS: SourceText[] = [
  {
    id: 'r-esv',
    shortName: 'ESV',
    fullName: 'English Standard Version',
    versification: 'English',
    books: BIBLE,
  },
  {
    id: 'r-gnt',
    shortName: 'GNT',
    fullName: 'Good News Translation with Deuterocanonicals',
    versification: 'English',
    books: BIBLE_WITH_DEUTEROCANON,
  },
  {
    id: 'r-web',
    shortName: 'WEB',
    fullName: 'World English Bible',
    versification: 'English',
    books: BIBLE_WITH_DEUTEROCANON,
  },
  {
    id: 'r-kjv',
    shortName: 'KJV',
    fullName: 'King James Version',
    versification: 'English',
    books: BIBLE,
  },
  {
    id: 'r-lu17',
    shortName: 'LU17',
    fullName: 'Lutherbibel 2017',
    versification: 'English',
    books: BIBLE_WITH_DEUTEROCANON,
  },
  {
    id: 'r-rst',
    shortName: 'RST',
    fullName: 'Russian Synodal Translation',
    versification: 'Russian Orthodox',
    books: BIBLE,
  },
  {
    id: 'r-lb65',
    shortName: 'LB65',
    fullName: 'Bībele 1965 (Latvian)',
    versification: 'English',
    books: BIBLE,
  },
  {
    id: 'r-lsg',
    shortName: 'LSG',
    fullName: 'Louis Segond 1910',
    versification: 'English',
    books: BIBLE,
  },
  {
    id: 'r-rvr',
    shortName: 'RVR60',
    fullName: 'Reina-Valera 1960',
    versification: 'English',
    books: BIBLE,
  },
  {
    id: 'r-snt',
    shortName: 'SNT',
    fullName: 'Swahili Union Version',
    versification: 'English',
    books: BIBLE,
  },
  {
    id: 'r-bhs',
    shortName: 'BHS',
    fullName: 'Biblia Hebraica Stuttgartensia',
    versification: 'Original',
    books: OLD_TESTAMENT_IDS,
    originalLanguage: 'Hebrew',
  },
  {
    id: 'r-wlc',
    shortName: 'WLC',
    fullName: 'Westminster Leningrad Codex',
    versification: 'Original',
    books: OLD_TESTAMENT_IDS,
    originalLanguage: 'Hebrew',
  },
  {
    id: 'r-lxx',
    shortName: 'LXX',
    fullName: 'Septuaginta (Rahlfs-Hanhart)',
    versification: 'Septuagint',
    books: [...OLD_TESTAMENT_IDS, ...DEUTEROCANON_IDS],
    originalLanguage: 'Greek',
  },
  {
    id: 'r-na28',
    shortName: 'NA28',
    fullName: 'Nestle-Aland Novum Testamentum Graece, 28th edition',
    versification: 'Original',
    books: NEW_TESTAMENT_IDS,
    originalLanguage: 'Greek',
  },
  {
    id: 'r-ubs5',
    shortName: 'UBS5',
    fullName: 'UBS Greek New Testament, 5th edition',
    versification: 'Original',
    books: NEW_TESTAMENT_IDS,
    originalLanguage: 'Greek',
  },
  {
    id: 'r-sbl',
    shortName: 'SBLGNT',
    fullName: 'SBL Greek New Testament',
    versification: 'Original',
    books: NEW_TESTAMENT_IDS,
    originalLanguage: 'Greek',
  },
  {
    id: 'r-tr',
    shortName: 'TR1894',
    fullName: 'Textus Receptus (Scrivener 1894)',
    versification: 'English',
    books: NEW_TESTAMENT_IDS,
    originalLanguage: 'Greek',
  },
  {
    id: 'p-hnf',
    shortName: 'HNF',
    fullName: 'Hunde New Testament',
    versification: 'English',
    books: ['MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', 'GAL', 'EPH', 'PHP', 'JAS'],
    isProject: true,
  },
  {
    id: 'p-nnb',
    shortName: 'NNB',
    fullName: 'New Norwegian Bible — Working Draft',
    versification: 'English',
    books: BIBLE,
    isProject: true,
  },
  {
    id: 'p-tpts',
    shortName: 'TPTS',
    fullName: 'Tok Pisin Translation Study',
    versification: 'English',
    books: NEW_TESTAMENT_IDS,
    isProject: true,
  },
];

/** The books of `books` that none of `sources` has. */
function missingBooks(books: string[], sources: SourceText[]): string[] {
  return books.filter((id) => !sources.some((source) => source.books.includes(id)));
}

/** How many of `books` each of `sources` provides: a book comes from the first source that has it. */
function booksPerSource(books: string[], sources: SourceText[]): number[] {
  const counts = sources.map(() => 0);
  books.forEach((id) => {
    const index = sources.findIndex((source) => source.books.includes(id));
    if (index >= 0) counts[index] += 1;
  });
  return counts;
}

type ProjectType = 'standard' | 'backTranslation' | 'daughter' | 'studyBibleAdditions';

const PROJECT_TYPES: {
  value: ProjectType;
  label: string;
  detail: string;
  /** Built on one of the user's projects, so a resource cannot be its source. */
  needsProjectSource?: boolean;
}[] = [
  {
    value: 'standard',
    label: 'Translation',
    detail: 'A new translation of the Scriptures. Most projects are this kind.',
  },
  {
    value: 'backTranslation',
    label: 'Back translation',
    detail: 'Translates one of your projects back into a language your consultant reads.',
    needsProjectSource: true,
  },
  {
    value: 'daughter',
    label: 'Daughter translation',
    detail: 'Adapts one of your projects into a closely related language.',
    needsProjectSource: true,
  },
  {
    value: 'studyBibleAdditions',
    label: 'Study Bible additions',
    detail: 'Notes, introductions and sidebars added to one of your projects.',
    needsProjectSource: true,
  },
];

/** Short names a new project cannot take: the projects and resources already on this computer. */
const TAKEN_SHORT_NAMES = new Set(SOURCE_TEXTS.map((text) => text.shortName.toUpperCase()));

const SHORT_NAME_MAX = 8;

/**
 * A free short name from `fullName`: its initials, or the first letters of a name of fewer than
 * three words, with a digit added when that is taken.
 */
function suggestShortName(fullName: string): string {
  const words = fullName
    .split(/[\s\-—]+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean);
  const initials = words.map((word) => word.charAt(0)).join('');
  const base = (initials.length >= 3 ? initials : words.join('').slice(0, 3))
    .toUpperCase()
    .slice(0, SHORT_NAME_MAX);
  if (!TAKEN_SHORT_NAMES.has(base)) return base;
  for (let suffix = 2; suffix < 100; suffix++) {
    const candidate = `${base.slice(0, SHORT_NAME_MAX - String(suffix).length)}${suffix}`;
    if (!TAKEN_SHORT_NAMES.has(candidate)) return candidate;
  }
  return base;
}

/** Why `shortName` cannot be used, or `undefined` when it can. */
function shortNameProblem(shortName: string): string | undefined {
  if (!/^\w*$/.test(shortName)) return STRINGS.shortNameInvalid;
  if (shortName.length < 3) return STRINGS.shortNameTooShort;
  if (TAKEN_SHORT_NAMES.has(shortName.toUpperCase()))
    return fill(STRINGS.shortNameTaken, { shortName });
  return undefined;
}

// #endregion

// #region steps

const STEPS = ['language', 'scope', 'source', 'type', 'name', 'register'] as const;
/** Each step's name, as the stepper's tooltips show it. */
const STEP_NAMES: Record<(typeof STEPS)[number], string> = {
  language: STRINGS.summaryLanguage,
  scope: STRINGS.summaryScope,
  source: STRINGS.summarySource,
  type: STRINGS.summaryType,
  name: STRINGS.summaryName,
  register: STRINGS.summaryRegister,
};
type Step = (typeof STEPS)[number];

/** Everything the wizard asks for. */
type Answers = {
  languageCode?: string;
  /** The books the project covers, in canon order. */
  books: string[];
  /**
   * The source texts' ids in the order picked; none is allowed. Each book comes from the first text
   * that has it.
   */
  sourceIds: string[];
  /** Until the user picks one, the first source text's; unset with no source text. */
  versification?: Versification;
  /** The user picked the verse numbering, so changing the source texts keeps it. */
  isVersificationEdited: boolean;
  type: ProjectType;
  fullName: string;
  shortName: string;
  /** The user typed the short name, so a changed full name no longer suggests one. */
  isShortNameEdited: boolean;
};

export const EMPTY_ANSWERS: Answers = {
  books: [],
  sourceIds: [],
  isVersificationEdited: false,
  type: 'standard',
  fullName: '',
  shortName: '',
  isShortNameEdited: false,
};

/** A project as far as the last step, for the stories that start there. */
const FILLED_ANSWERS: Answers = {
  languageCode: 'kin',
  books: NEW_TESTAMENT_IDS,
  sourceIds: ['r-gnt'],
  versification: 'English',
  isVersificationEdited: false,
  type: 'standard',
  fullName: 'Kinyarwanda New Testament',
  shortName: 'KNT',
  isShortNameEdited: false,
};

/** The chosen books as a quick selection's name, a list of up to four books, or a count. */
function scopeLabel(books: string[]): string {
  const set = BOOK_SETS.find(({ ids }) => isSameBooks(books, ids));
  if (set) return set.label;
  if (books.length === 0) return STRINGS.scopeNoBooks;
  if (books.length <= 4) return books.map((id) => Canon.bookIdToEnglishName(id)).join(', ');
  return fill(STRINGS.scopeBooksCount, { count: books.length });
}

/** Whether `type` can be built on the chosen source. */
function canUseType(type: ProjectType, source: SourceText | undefined): boolean {
  const option = PROJECT_TYPES.find((projectType) => projectType.value === type);
  return !option?.needsProjectSource || source?.isProject === true;
}

function StepHeading({ children, description }: { children: ReactNode; description?: string }) {
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <h2 className="tw:text-base tw:font-medium">{children}</h2>
      {description && <p className="tw:text-sm tw:text-muted-foreground">{description}</p>}
    </div>
  );
}

/** One choice in a radio list: a bordered row with its label and a line about it. */
export function ChoiceRow({
  value,
  label,
  detail,
  isDisabled = false,
}: {
  value: string;
  label: string;
  detail: string;
  isDisabled?: boolean;
}) {
  const id = `new-project-choice-${value}`;
  return (
    <Label
      htmlFor={id}
      className={cn(
        'tw:flex tw:items-start tw:gap-3 tw:rounded-lg tw:border tw:p-3 tw:font-normal',
        'tw:has-[button[data-state=checked]]:border-primary tw:has-[button[data-state=checked]]:bg-accent/50',
        isDisabled ? 'tw:cursor-not-allowed tw:opacity-60' : 'tw:cursor-pointer',
      )}
    >
      <RadioGroupItem id={id} value={value} disabled={isDisabled} className="tw:mt-0.5" />
      <span className="tw:flex tw:flex-col tw:gap-0.5">
        <span className="tw:font-medium">{label}</span>
        <span className="tw:text-sm tw:text-muted-foreground">{detail}</span>
      </span>
    </Label>
  );
}

function LanguageStep({
  answers,
  onChange,
}: {
  answers: Answers;
  onChange: (next: Partial<Answers>) => void;
}) {
  return (
    <>
      <StepHeading>{STRINGS.languageHeading}</StepHeading>
      <Command className="tw:rounded-lg tw:border">
        <CommandInput placeholder={STRINGS.languageSearch} autoFocus />
        <CommandList className="tw:max-h-64">
          <CommandEmpty>{STRINGS.languageEmpty}</CommandEmpty>
          {LANGUAGES.map((language) => (
            <CommandItem
              key={language.code}
              value={`${language.name} ${language.code} ${language.region}`}
              onSelect={() => onChange({ languageCode: language.code })}
              className="tw:gap-3"
            >
              <Check
                className={cn(
                  'tw:size-4 tw:shrink-0',
                  answers.languageCode !== language.code && 'tw:invisible',
                )}
                aria-hidden
              />
              <span className="tw:flex-1">
                <span className="tw:font-medium">{language.name}</span>
                <span className="tw:text-muted-foreground"> · {language.region}</span>
              </span>
              {language.isRightToLeft && <Badge variant="muted">{STRINGS.rightToLeft}</Badge>}
              <span className="tw:w-10 tw:font-mono tw:text-xs tw:text-muted-foreground">
                {language.code}
              </span>
            </CommandItem>
          ))}
        </CommandList>
      </Command>
    </>
  );
}

export function ScopeStep({
  answers,
  onChange,
}: {
  answers: Answers;
  onChange: (next: Partial<Answers>) => void;
}) {
  const { books } = answers;
  return (
    <>
      <StepHeading description={STRINGS.scopeDescription}>{STRINGS.scopeHeading}</StepHeading>
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
        <span className="tw:text-sm tw:text-muted-foreground">{STRINGS.scopeSelect}</span>
        {/* Each toggles its whole group: on while every book in it is selected. */}
        {TESTAMENTS.map(([heading, ids]) => {
          const isOn = ids.every((id) => books.includes(id));
          return (
            <Button
              key={heading}
              size="sm"
              variant={isOn ? 'default' : 'outline'}
              aria-pressed={isOn}
              onClick={() =>
                onChange({
                  books: isOn
                    ? books.filter((id) => !ids.includes(id))
                    : ALL_BOOK_IDS.filter((id) => books.includes(id) || ids.includes(id)),
                })
              }
            >
              {heading}
            </Button>
          );
        })}
      </div>
      {TESTAMENTS.map(([heading, ids]) => (
        <div key={heading} className="tw:flex tw:flex-col tw:gap-1.5">
          <span className="tw:text-xs tw:font-medium tw:text-muted-foreground">{heading}</span>
          <ToggleGroup
            type="multiple"
            value={books}
            onValueChange={(next) =>
              onChange({ books: ALL_BOOK_IDS.filter((id) => next.includes(id)) })
            }
            className="tw:grid tw:w-full tw:grid-cols-13 tw:gap-1"
          >
            {ids.map((id) => (
              <ToggleGroupItem
                key={id}
                value={id}
                title={Canon.bookIdToEnglishName(id)}
                className="tw:h-7 tw:rounded-md! tw:border tw:px-0 tw:font-mono tw:text-xs tw:data-[state=on]:border-primary tw:data-[state=on]:bg-primary tw:data-[state=on]:text-primary-foreground"
              >
                {id}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      ))}
      <p className="tw:text-sm tw:text-muted-foreground" aria-live="polite">
        {books.length === 1
          ? STRINGS.scopeOneBook
          : fill(STRINGS.scopeBooksCount, { count: books.length })}
      </p>
    </>
  );
}

/** The chosen source texts, in the order picked. */
function chosenSources(sourceIds: string[]): SourceText[] {
  return sourceIds.flatMap((id) => SOURCE_TEXTS.filter((text) => text.id === id));
}

/** How many of the project's books `text` has, as its row says it. */
function coverageLabel(count: number, total: number): string {
  if (count === 0) return STRINGS.coverageNone;
  if (count === total) return fill(STRINGS.coverageAll, { count });
  return fill(STRINGS.coveragePart, { count, total });
}

function SourceStep({
  answers,
  onChange,
}: {
  answers: Answers;
  onChange: (next: Partial<Answers>) => void;
}) {
  const { books, sourceIds } = answers;
  const sources = chosenSources(sourceIds);
  const missing = missingBooks(books, sources);
  const perSource = booksPerSource(books, sources);
  const idleSources = sources.filter((_, index) => perSource[index] === 0);
  const toggle = (id: string) =>
    onChange({
      sourceIds: sourceIds.includes(id)
        ? sourceIds.filter((sourceId) => sourceId !== id)
        : [...sourceIds, id],
    });
  const check = (id: string) => (
    <Check
      className={cn('tw:size-4 tw:shrink-0', !sourceIds.includes(id) && 'tw:invisible')}
      aria-hidden
    />
  );
  const groups: [string, SourceText[]][] = [
    [
      STRINGS.sourceResources,
      SOURCE_TEXTS.filter((text) => !text.isProject && !text.originalLanguage),
    ],
    [STRINGS.sourceOriginalLanguages, SOURCE_TEXTS.filter((text) => text.originalLanguage)],
    [STRINGS.sourceProjects, SOURCE_TEXTS.filter((text) => text.isProject)],
  ];
  return (
    <>
      <StepHeading>{STRINGS.sourceHeading}</StepHeading>
      {/* Takes the room the step leaves, down to a group heading and one text. */}
      <Command className="tw:h-auto tw:min-h-0 tw:flex-1 tw:rounded-lg tw:border">
        <CommandInput placeholder={STRINGS.sourceSearch} autoFocus />
        <CommandList className="tw:max-h-none tw:min-h-[4.5rem] tw:flex-1">
          <CommandEmpty>{STRINGS.sourceEmpty}</CommandEmpty>
          {groups.map(([heading, texts]) => (
            <CommandGroup key={heading} heading={heading}>
              {texts.map((text) => {
                const count = books.filter((id) => text.books.includes(id)).length;
                return (
                  <CommandItem
                    key={text.id}
                    value={`${text.shortName} ${text.fullName}`}
                    // With no books chosen yet, every text can be picked.
                    disabled={books.length > 0 && count === 0 && !sourceIds.includes(text.id)}
                    onSelect={() => toggle(text.id)}
                    className="tw:gap-2.5"
                  >
                    {check(text.id)}
                    {text.isProject ? (
                      <ParatextProjectLogo isEditable size={16} />
                    ) : (
                      <BookOpen className="tw:size-4 tw:shrink-0" aria-hidden />
                    )}
                    <span className="tw:w-16 tw:shrink-0 tw:font-medium">{text.shortName}</span>
                    <span className="tw:min-w-0 tw:flex-1 tw:truncate">{text.fullName}</span>
                    {text.originalLanguage && (
                      <Badge variant="muted" className="tw:shrink-0">
                        {text.originalLanguage}
                      </Badge>
                    )}
                    <span
                      className={cn(
                        'tw:shrink-0 tw:text-xs',
                        count === books.length ? 'tw:text-foreground' : 'tw:text-muted-foreground',
                      )}
                    >
                      {books.length > 0 && coverageLabel(count, books.length)}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
      {sources.length > 0 && (
        <div className="tw:flex tw:flex-col tw:gap-1.5 tw:text-sm" aria-live="polite">
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
            {books.length > 0
              ? sources.map(
                  (source, index) =>
                    perSource[index] > 0 && (
                      <Badge key={source.id} variant="secondary">
                        {fill(STRINGS.coverageFrom, {
                          count: perSource[index],
                          shortName: source.shortName,
                        })}
                      </Badge>
                    ),
                )
              : sources.map((source) => (
                  <Badge key={source.id} variant="secondary">
                    {source.shortName}
                  </Badge>
                ))}
            {books.length > 0 && idleSources.length > 0 && (
              <Badge variant="muted">
                {fill(
                  idleSources.length === 1
                    ? STRINGS.coverageNothingNew
                    : STRINGS.coverageNothingNewMany,
                  { shortNames: idleSources.map((source) => source.shortName).join(', ') },
                )}
              </Badge>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="tw:h-6 tw:px-2"
              onClick={() => onChange({ sourceIds: [] })}
            >
              {STRINGS.sourceClear}
            </Button>
          </div>
          {missing.length > 0 ? (
            <p className="tw:flex tw:items-start tw:gap-2 tw:text-destructive">
              <TriangleAlert className="tw:mt-0.5 tw:size-4 tw:shrink-0" aria-hidden />
              {fill(STRINGS.coverageMissing, {
                count: missing.length,
                books:
                  missing.length > 8
                    ? fill(STRINGS.coverageMissingMore, {
                        books: missing.slice(0, 8).join(', '),
                        count: missing.length - 8,
                      })
                    : missing.join(', '),
              })}
            </p>
          ) : (
            books.length > 0 && (
              <p className="tw:flex tw:items-start tw:gap-2 tw:text-muted-foreground">
                <CircleCheck
                  className="tw:mt-0.5 tw:size-4 tw:shrink-0 tw:text-primary"
                  aria-hidden
                />
                {fill(STRINGS.coverageComplete, { count: books.length })}
              </p>
            )
          )}
        </div>
      )}
      <VersificationPicker answers={answers} sources={sources} onChange={onChange} />
    </>
  );
}

/**
 * The project's verse numbering: the first source text's until the user picks another, from the
 * other source texts or from all of Paratext's schemes.
 */
function VersificationPicker({
  answers,
  sources,
  onChange,
}: {
  answers: Answers;
  sources: SourceText[];
  onChange: (next: Partial<Answers>) => void;
}) {
  const fromSources = VERSIFICATIONS.filter((name) =>
    sources.some((source) => source.versification === name),
  );
  const others = VERSIFICATIONS.filter((name) => !fromSources.includes(name));
  let hint = '';
  if (sources.length === 0) {
    if (!answers.versification) hint = STRINGS.versificationHintNone;
  } else if (!answers.isVersificationEdited)
    hint = fill(STRINGS.versificationHintFirst, { shortName: sources[0].shortName });
  return (
    <div className="tw:flex tw:flex-col tw:gap-1.5">
      <Label htmlFor="new-project-versification">{STRINGS.versificationLabel}</Label>
      <Select
        value={answers.versification ?? ''}
        onValueChange={(versification: Versification) =>
          onChange({ versification, isVersificationEdited: true })
        }
      >
        <SelectTrigger id="new-project-versification" className="tw:w-72">
          <SelectValue placeholder={STRINGS.versificationPlaceholder} />
        </SelectTrigger>
        <SelectContent>
          {fromSources.length > 0 && (
            <SelectGroup>
              <SelectLabel>{STRINGS.versificationFromSources}</SelectLabel>
              {fromSources.map((name) => (
                <SelectItem key={name} value={name}>
                  {fill(STRINGS.versificationUsedBy, {
                    name,
                    shortNames: sources
                      .filter((source) => source.versification === name)
                      .map((source) => source.shortName)
                      .join(', '),
                  })}
                </SelectItem>
              ))}
            </SelectGroup>
          )}
          {fromSources.length > 0 && <SelectSeparator />}
          <SelectGroup>
            {fromSources.length > 0 && <SelectLabel>{STRINGS.versificationOther}</SelectLabel>}
            {others.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {hint && <p className="tw:text-xs tw:text-muted-foreground">{hint}</p>}
    </div>
  );
}

function TypeStep({
  answers,
  source,
  onChange,
}: {
  answers: Answers;
  source: SourceText | undefined;
  onChange: (next: Partial<Answers>) => void;
}) {
  return (
    <>
      <StepHeading>{STRINGS.typeHeading}</StepHeading>
      <RadioGroup
        value={answers.type}
        onValueChange={(type: ProjectType) => onChange({ type })}
        className="tw:flex tw:flex-col tw:gap-2"
      >
        {PROJECT_TYPES.map((option) => {
          const isDisabled = !canUseType(option.value, source);
          let { detail } = option;
          if (isDisabled)
            detail = source
              ? fill(STRINGS.typeNeedsProject, { source: source.shortName })
              : STRINGS.typeNeedsAnySource;
          return (
            <ChoiceRow
              key={option.value}
              value={option.value}
              label={option.label}
              detail={detail}
              isDisabled={isDisabled}
            />
          );
        })}
      </RadioGroup>
    </>
  );
}

function NameStep({
  answers,
  onChange,
}: {
  answers: Answers;
  onChange: (next: Partial<Answers>) => void;
}) {
  const problem = answers.shortName ? shortNameProblem(answers.shortName) : undefined;
  return (
    <>
      <StepHeading>{STRINGS.nameHeading}</StepHeading>
      <div className="tw:flex tw:flex-col tw:gap-1.5">
        <Label htmlFor="new-project-full-name">{STRINGS.fullName}</Label>
        <Input
          id="new-project-full-name"
          autoFocus
          value={answers.fullName}
          onChange={(event) => {
            const fullName = event.target.value;
            onChange(
              answers.isShortNameEdited
                ? { fullName }
                : { fullName, shortName: fullName.trim() ? suggestShortName(fullName) : '' },
            );
          }}
        />
        <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.fullNameHint}</p>
      </div>
      <div className="tw:flex tw:flex-col tw:gap-1.5">
        <Label htmlFor="new-project-short-name">{STRINGS.shortName}</Label>
        <Input
          id="new-project-short-name"
          className="tw:w-40 tw:font-mono tw:uppercase"
          maxLength={SHORT_NAME_MAX}
          value={answers.shortName}
          aria-invalid={problem ? true : undefined}
          aria-describedby="new-project-short-name-hint"
          onChange={(event) =>
            onChange({ shortName: event.target.value.toUpperCase(), isShortNameEdited: true })
          }
        />
        <p
          id="new-project-short-name-hint"
          className={cn('tw:text-xs', problem ? 'tw:text-destructive' : 'tw:text-muted-foreground')}
        >
          {problem ?? STRINGS.shortNameHint}
        </p>
      </div>
    </>
  );
}

/** What a finished step's answer was, for its tooltip in the stepper. */
function stepAnswer(step: Step, answers: Answers, sources: SourceText[]): string {
  switch (step) {
    case 'language': {
      const language = LANGUAGES.find((item) => item.code === answers.languageCode);
      return language ? `${language.name} (${language.code})` : '';
    }
    case 'scope':
      return scopeLabel(answers.books);
    case 'source': {
      const texts =
        sources.length > 0 ? sources.map((text) => text.shortName).join(' + ') : STRINGS.sourceNone;
      return `${texts} · ${STRINGS.versificationLabel}: ${answers.versification ?? ''}`;
    }
    case 'type':
      return PROJECT_TYPES.find((type) => type.value === answers.type)?.label ?? '';
    case 'name':
      return `${answers.shortName} · ${answers.fullName}`;
    default:
      return '';
  }
}

/**
 * The wizard's numbered steps: finished ones show a check mark and go back to that step when
 * clicked; every step names itself on hover, and a finished one also shows its answer.
 */
function StepNav({
  stepIndex,
  answers,
  sources,
  onGoTo,
}: {
  stepIndex: number;
  answers: Answers;
  sources: SourceText[];
  onGoTo: (index: number) => void;
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <ol className="tw:flex tw:items-center">
        {STEPS.map((step, index) => {
          const isDone = index < stepIndex;
          const isCurrent = index === stepIndex;
          const circle = cn(
            'tw:flex tw:h-8 tw:w-8 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:text-sm tw:font-medium',
            isCurrent && 'tw:bg-primary tw:text-primary-foreground',
            isDone &&
              'tw:bg-muted tw:text-muted-foreground tw:hover:bg-accent tw:hover:text-accent-foreground tw:focus-visible:ring-3 tw:focus-visible:ring-ring/50 tw:focus-visible:outline-none',
            !isDone && !isCurrent && 'tw:border tw:border-input tw:text-muted-foreground',
          );
          const content = isDone ? <Check className="tw:h-4 tw:w-4" aria-hidden /> : index + 1;
          return (
            <li key={step} className={cn('tw:flex tw:items-center', index > 0 && 'tw:flex-1')}>
              {index > 0 && <div className="tw:h-px tw:flex-1 tw:bg-border" />}
              <Tooltip>
                <TooltipTrigger asChild>
                  {isDone ? (
                    <button
                      type="button"
                      className={cn(circle, 'tw:cursor-pointer')}
                      aria-label={`${STEP_NAMES[step]}: ${stepAnswer(step, answers, sources)}`}
                      onClick={() => onGoTo(index)}
                    >
                      {content}
                    </button>
                  ) : (
                    <span
                      className={circle}
                      aria-label={STEP_NAMES[step]}
                      aria-current={isCurrent ? 'step' : undefined}
                    >
                      {content}
                    </span>
                  )}
                </TooltipTrigger>
                <TooltipContent className="tw:max-w-72">
                  <div className="tw:flex tw:flex-col tw:gap-0.5">
                    <p className="tw:font-medium">{STEP_NAMES[step]}</p>
                    {isDone && <p>{stepAnswer(step, answers, sources)}</p>}
                  </div>
                </TooltipContent>
              </Tooltip>
            </li>
          );
        })}
      </ol>
    </TooltipProvider>
  );
}

function RegisterStep({
  answers,
  sources,
  isOnline,
  isRegistered,
  onRegister,
}: {
  answers: Answers;
  sources: SourceText[];
  isOnline: boolean;
  /** The registration form was sent. */
  isRegistered: boolean;
  /** Opens the registry's registration form. */
  onRegister: () => void;
}) {
  const language = LANGUAGES.find((item) => item.code === answers.languageCode);
  const summary: [string, string][] = [
    [STRINGS.summaryName, `${answers.shortName} · ${answers.fullName}`],
    [STRINGS.summaryLanguage, language ? `${language.name} (${language.code})` : ''],
    [STRINGS.summaryScope, scopeLabel(answers.books)],
    [
      STRINGS.summarySource,
      sources.length > 0 ? sources.map((text) => text.shortName).join(' + ') : STRINGS.sourceNone,
    ],
    [STRINGS.summaryVersification, answers.versification ?? ''],
    [STRINGS.summaryType, PROJECT_TYPES.find((type) => type.value === answers.type)?.label ?? ''],
  ];
  return (
    <>
      <StepHeading>{STRINGS.registerHeading}</StepHeading>
      <div className="tw:flex tw:items-start tw:gap-3 tw:rounded-lg tw:border tw:p-3">
        {isOnline ? (
          <Globe className="tw:mt-0.5 tw:size-4 tw:shrink-0" aria-hidden />
        ) : (
          <GlobeOff className="tw:mt-0.5 tw:size-4 tw:shrink-0" aria-hidden />
        )}
        <div className="tw:flex tw:flex-1 tw:flex-col tw:items-start tw:gap-1">
          {isOnline && !isRegistered && (
            <Button variant="link" className="tw:h-auto tw:p-0 tw:font-medium" onClick={onRegister}>
              {STRINGS.registerLink}
            </Button>
          )}
          {isRegistered && (
            <p className="tw:flex tw:items-center tw:gap-1.5 tw:font-medium">
              <CircleCheck className="tw:size-4 tw:text-primary" aria-hidden />
              {STRINGS.registerSent}
            </p>
          )}
          {!isRegistered && (
            <p className="tw:text-sm tw:text-muted-foreground">
              {isOnline ? STRINGS.registerDescription : STRINGS.registerOffline}
            </p>
          )}
        </div>
      </div>
      <dl className="tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-4 tw:gap-y-1.5 tw:text-sm">
        {summary.map(([term, value]) => (
          <div key={term} className="tw:contents">
            <dt className="tw:text-muted-foreground">{term}</dt>
            <dd className="tw:min-w-0 tw:truncate">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/**
 * The registry's form for a new project, opened once the project is created: what the project
 * already says, filled in, and the two things only the registry asks for.
 */
function RegistrationDialog({
  answers,
  isOpen,
  onSubmit,
  onLater,
}: {
  answers: Answers;
  isOpen: boolean;
  onSubmit: () => void;
  onLater: () => void;
}) {
  const language = LANGUAGES.find((item) => item.code === answers.languageCode);
  const [country, setCountry] = useState(language?.region ?? '');
  const [organization, setOrganization] = useState('');
  const [visibility, setVisibility] = useState('team');
  useEffect(() => setCountry(language?.region ?? ''), [language]);
  const project: [string, string][] = [
    [STRINGS.summaryName, `${answers.shortName} · ${answers.fullName}`],
    [STRINGS.summaryLanguage, language ? `${language.name} (${language.code})` : ''],
    [STRINGS.summaryScope, scopeLabel(answers.books)],
  ];
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onLater()}>
      <DialogContent className="tw:flex tw:max-h-[90vh] tw:flex-col tw:gap-5 tw:sm:max-w-lg">
        <DialogHeader className="tw:gap-1">
          <DialogTitle>
            {fill(STRINGS.registrationTitle, { shortName: answers.shortName })}
          </DialogTitle>
          <DialogDescription className="tw:flex tw:items-center tw:gap-1.5 tw:text-xs">
            <Globe className="tw:size-3.5" aria-hidden />
            {STRINGS.registrationSite}
          </DialogDescription>
        </DialogHeader>
        <div className="tw:flex tw:flex-col tw:gap-4 tw:overflow-y-auto">
          <dl className="tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-4 tw:gap-y-1.5 tw:rounded-lg tw:bg-muted/50 tw:p-3 tw:text-sm">
            {project.map(([term, value]) => (
              <div key={term} className="tw:contents">
                <dt className="tw:text-muted-foreground">{term}</dt>
                <dd className="tw:min-w-0 tw:truncate">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="tw:flex tw:flex-col tw:gap-1.5">
            <Label htmlFor="registration-country">{STRINGS.registrationCountry}</Label>
            <Input
              id="registration-country"
              value={country}
              onChange={(event) => setCountry(event.target.value)}
            />
          </div>
          <div className="tw:flex tw:flex-col tw:gap-1.5">
            <Label htmlFor="registration-organization">{STRINGS.registrationOrganization}</Label>
            <Input
              id="registration-organization"
              autoFocus
              value={organization}
              onChange={(event) => setOrganization(event.target.value)}
            />
            <p className="tw:text-xs tw:text-muted-foreground">
              {STRINGS.registrationOrganizationHint}
            </p>
          </div>
          <div className="tw:flex tw:flex-col tw:gap-2">
            <Label>{STRINGS.registrationVisibility}</Label>
            <RadioGroup
              value={visibility}
              onValueChange={setVisibility}
              className="tw:flex tw:flex-col tw:gap-2"
            >
              <ChoiceRow
                value="team"
                label={STRINGS.registrationVisibilityTeam}
                detail={STRINGS.registrationVisibilityTeamDetail}
              />
              <ChoiceRow
                value="organization"
                label={STRINGS.registrationVisibilityOrganization}
                detail={STRINGS.registrationVisibilityOrganizationDetail}
              />
              <ChoiceRow
                value="public"
                label={STRINGS.registrationVisibilityPublic}
                detail={STRINGS.registrationVisibilityPublicDetail}
              />
            </RadioGroup>
          </div>
        </div>
        <DialogFooter className="tw:gap-2">
          <Button variant="ghost" onClick={onLater}>
            {STRINGS.registrationLater}
          </Button>
          <Button disabled={!country.trim() || !organization.trim()} onClick={onSubmit}>
            {STRINGS.registrationSubmit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// #endregion

type NewProjectWizardProps = {
  /** The step the dialog opens on. */
  startAt?: Step;
  /** Whether the computer can reach the registry; offline, registering waits for later. */
  isOnline?: boolean;
};

function NewProjectWizard({ startAt = 'language', isOnline = true }: NewProjectWizardProps) {
  const [stepIndex, setStepIndex] = useState(() => STEPS.indexOf(startAt));
  const [answers, setAnswers] = useState<Answers>(() =>
    startAt === 'language' ? EMPTY_ANSWERS : FILLED_ANSWERS,
  );
  const [isCreated, setIsCreated] = useState(false);
  const [registration, setRegistration] = useState<'none' | 'open' | 'submitted'>('none');
  // A story arg change starts the wizard over at the new step.
  useEffect(() => {
    setStepIndex(STEPS.indexOf(startAt));
    setAnswers(startAt === 'language' ? EMPTY_ANSWERS : FILLED_ANSWERS);
    setIsCreated(false);
    setRegistration('none');
  }, [startAt]);

  const step = STEPS[stepIndex];
  const sources = chosenSources(answers.sourceIds);
  // The first source text is the one the project is built on.
  const source = sources.at(0);
  const change = (next: Partial<Answers>) =>
    setAnswers((current) => {
      const updated = { ...current, ...next };
      const updatedSource = chosenSources(updated.sourceIds).at(0);
      // Until the user picks a verse numbering, the first source text's is the project's.
      if (!updated.isVersificationEdited) updated.versification = updatedSource?.versification;
      // A source that cannot carry the chosen kind of project falls back to a translation.
      return canUseType(updated.type, updatedSource) ? updated : { ...updated, type: 'standard' };
    });

  const canProceed = useMemo(() => {
    switch (step) {
      case 'language':
        return answers.languageCode !== undefined;
      case 'source':
        return (
          answers.versification !== undefined &&
          (sources.length === 0 || missingBooks(answers.books, sources).length === 0)
        );
      case 'type':
        return canUseType(answers.type, source);
      case 'name':
        return answers.fullName.trim() !== '' && shortNameProblem(answers.shortName) === undefined;
      default:
        return true;
    }
  }, [step, answers, source, sources]);

  const goNext = () => {
    if (step === 'register') {
      setIsCreated(true);
      return;
    }
    // Entering the name step with no name yet suggests one from the language and the books.
    if (STEPS[stepIndex + 1] === 'name' && !answers.fullName) {
      const language = LANGUAGES.find((item) => item.code === answers.languageCode);
      const set = BOOK_SETS.find(({ ids }) => isSameBooks(answers.books, ids));
      const fullName = `${language?.name ?? ''} ${set?.label ?? ''}`.trim();
      change({ fullName, shortName: suggestShortName(fullName) });
    }
    setStepIndex(stepIndex + 1);
  };

  const restart = () => {
    setStepIndex(0);
    setAnswers(EMPTY_ANSWERS);
    setIsCreated(false);
    setRegistration('none');
  };

  let body: ReactNode;
  if (step === 'language') body = <LanguageStep answers={answers} onChange={change} />;
  else if (step === 'scope') body = <ScopeStep answers={answers} onChange={change} />;
  else if (step === 'source') body = <SourceStep answers={answers} onChange={change} />;
  else if (step === 'type') body = <TypeStep answers={answers} source={source} onChange={change} />;
  else if (step === 'name') body = <NameStep answers={answers} onChange={change} />;
  else
    body = (
      <RegisterStep
        answers={answers}
        sources={sources}
        isOnline={isOnline}
        isRegistered={registration === 'submitted'}
        onRegister={() => setRegistration('open')}
      />
    );

  const isRegistered = registration === 'submitted';

  return (
    <div className="tw:h-screen tw:bg-muted">
      <Dialog open>
        <DialogContent
          // One height, set by the tallest step (the book picker), so stepping through or changing
          // a choice never resizes the dialog: the source list shrinks to fit, and in a short
          // window a step scrolls inside instead.
          className="tw:flex tw:h-[min(43rem,90vh)] tw:flex-col tw:gap-6 tw:sm:max-w-xl"
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()}
          showCloseButton={false}
        >
          <DialogHeader className="tw:flex-row tw:items-center tw:gap-6">
            <DialogTitle className="tw:shrink-0">{STRINGS.dialogTitle}</DialogTitle>
            {/* The stepper shows where the user is; this announces it. */}
            <DialogDescription aria-live="polite" className="tw:sr-only">
              {isCreated
                ? ''
                : fill(STRINGS.stepIndicator, { number: stepIndex + 1, count: STEPS.length })}
            </DialogDescription>
            {!isCreated && (
              <div className="tw:flex-1">
                <StepNav
                  stepIndex={stepIndex}
                  answers={answers}
                  sources={sources}
                  onGoTo={setStepIndex}
                />
              </div>
            )}
          </DialogHeader>

          {isCreated ? (
            <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:items-center tw:justify-center tw:gap-3 tw:text-center">
              <CircleCheck className="tw:size-10 tw:text-primary" aria-hidden />
              <p className="tw:text-base tw:font-medium">
                {fill(STRINGS.createdTitle, { shortName: answers.shortName })}
              </p>
              <p className="tw:max-w-sm tw:text-sm tw:text-muted-foreground">
                {STRINGS.createdBody}{' '}
                {isRegistered ? STRINGS.createdRegistered : STRINGS.createdNotRegistered}
              </p>
            </div>
          ) : (
            <div className="tw:-mx-1 tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-4 tw:overflow-y-auto tw:px-1">
              {body}
            </div>
          )}

          <DialogFooter className="tw:gap-2 tw:sm:justify-between">
            {isCreated ? (
              <>
                <Button variant="ghost" onClick={restart}>
                  {STRINGS.restart}
                </Button>
                <Button onClick={restart}>{STRINGS.open}</Button>
              </>
            ) : (
              <>
                <Button variant="ghost" onClick={restart}>
                  {STRINGS.cancel}
                </Button>
                <div className="tw:flex tw:gap-2">
                  {stepIndex > 0 && (
                    <Button variant="outline" onClick={() => setStepIndex(stepIndex - 1)}>
                      {STRINGS.back}
                    </Button>
                  )}
                  <Button disabled={!canProceed} onClick={goNext}>
                    {step === 'register' ? STRINGS.create : STRINGS.next}
                  </Button>
                </div>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <RegistrationDialog
        answers={answers}
        isOpen={registration === 'open'}
        onSubmit={() => setRegistration('submitted')}
        onLater={() => setRegistration('none')}
      />
    </div>
  );
}

const meta: Meta<typeof NewProjectWizard> = {
  title: 'Design ideas/New project wizard',
  component: NewProjectWizard,
  // Shared with the Combined designs' New project bet; not stories.
  excludeStories: ['EMPTY_ANSWERS', 'ChoiceRow', 'ScopeStep'],
  argTypes: {
    startAt: { control: 'select', options: STEPS },
    isOnline: { control: 'boolean' },
  },
  args: { startAt: 'language', isOnline: true },
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '⚠️ **Prototype only.** A new project in six steps: the language it is translated ' +
          'into, which books it covers (Deuterocanon included), the texts it is translated from, ' +
          'what kind of project it is, its name and short name, and whether to register it ' +
          'online. Each source text shows how many of the chosen books it has; when one does ' +
          'not have them all, pick more until every book is covered. The first sets the verse ' +
          'numbering. The last step’s link opens the registry’s registration form. ' +
          'Back translations, daughter translations and Study Bible ' +
          'additions are built on one of your projects, so they need a project as the source. ' +
          'The short name is suggested from the full name and must not be taken.',
      },
    },
  },
  tags: ['!autodocs'],
};
export default meta;

type Story = StoryObj<typeof NewProjectWizard>;

export const NewProject: Story = { name: 'New project' };

export const LastStep: Story = {
  name: 'Last step',
  args: { startAt: 'register' },
  parameters: {
    docs: {
      description: {
        story: 'A project filled in up to the last step, which lists every answer.',
      },
    },
  },
};

export const Offline: Story = {
  args: { startAt: 'register', isOnline: false },
  parameters: {
    docs: {
      description: {
        story: 'Offline, the project is created on this computer and registered later.',
      },
    },
  },
};
