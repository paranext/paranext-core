/*
 * Design-ideas story: the first-use wizard's registration and sync, as PT-4963 expects them to
 * behave. The wizard is the real `FirstRunShell` in its demo mode, which skips the registration
 * backend; its Identify and Sync steps are this story's.
 *
 * - Identify needs no restart, and never moves on by itself. A registration found in Paratext 9's
 *   settings is shown read-only, with a pencil to change it.
 * - Once setup can reach the server with a valid registration, it finds the user's projects in the
 *   background: one call, which the Sync step waits for without blocking anything else.
 * - A Paratext 9 user can first import projects and resources from Paratext 9 on this computer;
 *   Sync then only brings what was imported up to date.
 * - The Sync step asks which project to open. "Sync and open" gets that project and the texts its
 *   team uses, listed under its name, then the window opens on it as a project switch does. Only
 *   the project's large guides keep downloading after setup, with a toast.
 * - Cancel and Skip for now open the window too: the last step always ends in Paratext.
 */

import type { Decorator, Meta, StoryObj } from '@storybook/react-webpack5';
import {
  BookOpen,
  Check,
  ChevronsUpDown,
  Circle,
  GlobeOff,
  Minus,
  Pencil,
  Square,
  X,
} from 'lucide-react';
import {
  DEFAULT_STEP_COMPONENTS,
  FirstRunShell,
  NUMBERED_STEPS,
} from '@renderer/components/first-run/first-run-shell.component';
import { useLocalizedStrings } from '@renderer/hooks/papi-hooks';
import { usePrimaryInterfaceLanguage } from '@renderer/hooks/use-primary-interface-language.hook';
import type { FirstRunStepProps } from '@renderer/components/first-run/first-run-step-props.model';
import type { FirstRunStep, NumberedStep } from '@renderer/services/first-run.model';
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
  Input,
  Popover,
  PopoverContent,
  PopoverPortalContainerProvider,
  PopoverTrigger,
  Progress,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipPortalContainerProvider,
  TooltipProvider,
  TooltipTrigger,
  WizardStepper,
  Z_INDEX_ABOVE_DOCK,
  Z_INDEX_FIRST_RUN,
} from 'platform-bible-react';
import { formatReplacementString, LocalizeKey, NumberFormat } from 'platform-bible-utils';
import {
  ComponentType,
  type CSSProperties,
  createContext,
  ReactNode,
  RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
// Deep relative (not aliased), as the first-run stories do, so the real wizard steps read the
// webpack-aliased mocks: English strings, a language list, and internet settings.
import { withFirstRunLanguage } from '../../../.storybook/mocks/first-run-language-mock-channel';
import { withInternetSettings } from '../../../.storybook/mocks/internet-settings-mock-channel';
import { getLocalizationMap, getLocalizedStrings } from '../../../.storybook/localization.utils';
import {
  type FirstRunHandoff,
  type RenamedItems,
  UnifiedDesignsApp,
} from './unified-designs.stories';
import { ParatextProjectLogo } from './paratext-project-logo.component';
import { WindowControls, type WindowControlsOs } from '../platform/current-app-window-controls';
import { Paratext9Logo } from './paratext-9-logo.component';

const STRINGS = {
  storyNoteHeading: 'Story only — not in the product',
  windowTitle: 'Paratext 10',
  storyNoteBody: 'Paste these into the registration step. Any other code is not valid.',
  storyNoteImport:
    'This user has Paratext 9 with projects and resources on this computer: the Sync step first offers to copy them.',
  storyNoteName: 'Registration name',
  storyNoteCode: 'Registration code',
  copy: 'Copy',
  copied: 'Copied',
  pickHeading: 'Which project do you want to open first?',
  searchProjects: 'Search your projects…',
  noProjectsFound: 'No projects found on the server',
  selectProject: 'Select project',
  moreFromHome: 'More projects can be synced later',
  noMatchingProjects: 'No projects match your search',
  noMatchingLanguages: 'No languages match your search',
  openWithoutProject: 'Open without a project',
  syncAndOpen: 'Sync and open {name}',
  syncAndOpenNone: 'Sync and open',
  noProjectsFoundBody:
    'Ask an administrator to create a project in Paratext 9 and add you to it. Once they have, do a sync, then get it from Select project > More projects.',
  back: 'Back',
  importHeading: 'Bring your work from Paratext 9',
  importProjects: 'Projects',
  importResources: 'Resources',
  importOnlyHere: 'Only on this computer, not on the server',
  importSkip: 'Skip',
  importCopy: 'Import {count}',
  importCopied: 'Imported',
  selectAll: 'Select all',
  selectRemaining: 'Select remaining',
  everythingImported: 'Everything imported',
  referenceDownloadsLabel: 'New in Paratext 10',
  referenceDownloadsBody:
    'Resources set up as reference material for this project are downloaded automatically, in the background after setup:',
  importCounts: '{projects}, {resources}',
  projectCountOne: '1 project',
  projectCountMany: '{count} projects',
  resourceCountOne: '1 resource',
  resourceCountMany: '{count} resources',
  importingHeading: 'Copying from Paratext 9',
  importingBody: 'Copying {name}…',
  syncingHeading: 'Syncing {name}',
  openingProject: 'Opening {name}…',
  preparingWorkspace: 'Preparing your workspace…',
  findingBody: 'Finding your projects on the server…',
  foundProjects: '{count} projects found on the server, choose one to sync:',
  cancelChange: 'Keep current registration',
  copiedFromParatext9: 'Copied from Paratext 9',
  next: 'Next',
} as const;

/** "2 projects, 4 resources": how many of each are listed, leaving out a kind with none. */
function importCountsText(items: readonly Paratext9Item[]): string {
  const projects = items.filter((item) => item.kind === 'project').length;
  const resources = items.length - projects;
  const parts = [
    ...(projects > 0
      ? [countLabel(projects, STRINGS.projectCountOne, STRINGS.projectCountMany)]
      : []),
    ...(resources > 0
      ? [countLabel(resources, STRINGS.resourceCountOne, STRINGS.resourceCountMany)]
      : []),
  ];
  return parts.length === 2
    ? format(STRINGS.importCounts, { projects: parts[0], resources: parts[1] })
    : (parts[0] ?? '');
}

/** A count with its noun: the singular for one, otherwise the plural with the count. */
function countLabel(count: number, one: string, many: string) {
  return count === 1 ? one : format(many, { count });
}

function format(template: string, values: Record<string, string | number>) {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, String(value)),
    template,
  );
}

type SyncItem = {
  id: string;
  shortName: string;
  fullName: string;
  kind: 'project' | 'resource';
  /** For a resource: the projects whose teams use it. */
  usedBy?: string[];
};

/** The user's 5 most recently updated projects on the server that they can edit, newest first. */
const PROJECTS: readonly SyncItem[] = [
  {
    id: 'nnb',
    shortName: 'NNB',
    fullName: 'New Norwegian Bible — Working Draft',
    kind: 'project',
  },
  {
    id: 'hnf',
    shortName: 'HNF',
    fullName: 'Hunde New Testament',
    kind: 'project',
  },
  {
    id: 'mrsyr',
    shortName: 'MRSYR',
    fullName: 'Marathi Working Draft',
    kind: 'project',
  },
  {
    id: 'lsg-draft',
    shortName: 'LSG-Draft',
    fullName: 'Louis Segond Revision Draft',
    kind: 'project',
  },
  {
    id: 'sw-obt',
    shortName: 'SW-OBT',
    fullName: 'Swahili Old Testament Draft',
    kind: 'project',
  },
];

/** Bible texts, commentaries and related projects the teams of {@link PROJECTS} use. */
const TEAM_RESOURCES: readonly SyncItem[] = [
  {
    id: 'esv',
    shortName: 'ESV',
    fullName: 'English Standard Version',
    kind: 'resource',
    usedBy: ['NNB', 'SW-OBT'],
  },
  {
    id: 'web-a',
    shortName: 'WEB-A',
    fullName: 'World English Bible (audio)',
    kind: 'resource',
    usedBy: ['NNB', 'SW-OBT'],
  },
  {
    id: 'kjv',
    shortName: 'KJV',
    fullName: 'King James Version',
    kind: 'resource',
    usedBy: ['NNB'],
  },
  {
    id: 'ntcomm',
    shortName: 'NTComm',
    fullName: 'New Testament Commentary',
    kind: 'resource',
    usedBy: ['NNB', 'MRSYR'],
  },
  {
    id: 'nnb-bt',
    shortName: 'NNB-BT',
    fullName: 'New Norwegian Bible — Back Translation',
    kind: 'project',
    usedBy: ['NNB'],
  },
];

/** Large guides the teams use: downloaded after setup, not during it. */
const AFTER_SETUP: readonly SyncItem[] = [
  {
    id: 'tnn',
    shortName: 'TNN',
    fullName: 'Translator’s Notes · 74 MB',
    kind: 'resource',
    usedBy: ['HNF', 'MRSYR'],
  },
  {
    id: 'hbkeng',
    shortName: 'HBKENG',
    fullName: 'UBS Handbooks · 55 MB',
    kind: 'resource',
    usedBy: ['NNB'],
  },
];

/**
 * What finding the projects returns, in the order the server lists them. It is one call: the
 * Send/Receive server's `listrepos`, as Paratext 9's InternetSharedRepositorySource.GetRepositories
 * makes it. Each repository carries its short name, project id, base project, project type, tip
 * revision and users with their roles; there is no date, so the list cannot be ordered by when a
 * project last changed. The full names stand in for what Paratext 9 reads with a second call,
 * `listnames`.
 */
const NO_SYNC_ITEMS: readonly SyncItem[] = [];

const SERVER_PROJECTS: readonly SyncItem[] = [
  ...PROJECTS,
  {
    id: 'korbt',
    shortName: 'KOR-BT',
    fullName: 'Korean Back Translation',
    kind: 'project',
  },
  {
    id: 'nvt',
    shortName: 'NVT-PT',
    fullName: 'Nova Versão Portuguese Draft',
    kind: 'project',
  },
  {
    id: 'tbid',
    shortName: 'TB-ID',
    fullName: 'Indonesian Terjemahan Baru Study Draft',
    kind: 'project',
  },
];

/** Each project's and resource's id in the window's catalog (Design ideas/Unified designs). */
const CATALOG_IDS: Readonly<Record<string, string>> = {
  nnb: 'p-nnb',
  hnf: 'p-hnf',
  mrsyr: 'p-mrsyr',
  'lsg-draft': 'p-fr-lsg-draft',
  'sw-obt': 'p-sw-obt',
  korbt: 'p-ko-back',
  nvt: 'p-pt-nvt',
  tbid: 'p-id-tb',
  esv: 'r-esv',
  'web-a': 'r-web-audio',
  kjv: 'r-kjv',
  ntcomm: 'r-nt-comm',
  'nnb-bt': 'p-nnb-bt',
  tnn: 'r-tnn',
  hbkeng: 'r-hbkeng',
};
/** A project's or resource's names, as setup shows them. */
type Named = { id: string; shortName: string; fullName: string };

/** An item's names, with any new ones the window's catalog gives it (by its catalog id). */
function namesWith(renamedItems: RenamedItems, item: Named): Named {
  const renamed = renamedItems[CATALOG_IDS[item.id] ?? ''];
  return renamed
    ? {
        id: item.id,
        shortName: renamed.shortName ?? item.shortName,
        fullName: renamed.fullName ?? item.fullName,
      }
    : item;
}

const catalogIdsOf = (ids: Iterable<string>) =>
  [...ids].flatMap((id) => (CATALOG_IDS[id] ? [CATALOG_IDS[id]] : []));

/** What Sync gets before the window opens: the project, then the texts its team uses. */
/** The resources the project's team uses, with its large guides last. */
function resourcesFor(project: SyncItem): SyncItem[] {
  return [...TEAM_RESOURCES, ...AFTER_SETUP].filter((item) =>
    item.usedBy?.includes(project.shortName),
  );
}

/** A project or resource Paratext 9 has on this computer, which setup can copy. */
type Paratext9Item = {
  id: string;
  shortName: string;
  fullName: string;
  kind: 'project' | 'resource';
  /** A project on this computer alone, which no sync would bring. */
  isOnlyHere?: boolean;
};

/**
 * What Paratext 9 has on this computer. The ids of those Sync also gets match its items, so a
 * copied one only needs bringing up to date.
 */
const PARATEXT_9_ITEMS: readonly Paratext9Item[] = [
  { id: 'hnf', shortName: 'HNF', fullName: 'Hunde New Testament', kind: 'project' },
  { id: 'nnb', shortName: 'NNB', fullName: 'New Norwegian Bible — Working Draft', kind: 'project' },
  { id: 'mrsyr', shortName: 'MRSYR', fullName: 'Marathi Working Draft', kind: 'project' },
  {
    id: 'mydraft',
    shortName: 'MYDRAFT',
    fullName: 'My Personal Draft',
    kind: 'project',
    isOnlyHere: true,
  },
  { id: 'esv', shortName: 'ESV', fullName: 'English Standard Version', kind: 'resource' },
  { id: 'kjv', shortName: 'KJV', fullName: 'King James Version', kind: 'resource' },
  { id: 'ntcomm', shortName: 'NTComm', fullName: 'New Testament Commentary', kind: 'resource' },
  {
    id: 'niv11',
    shortName: 'NIV11',
    fullName: 'New International Version (2011)',
    kind: 'resource',
  },
];

/** How long syncing the project takes at normal speed; its resources download after setup. */
const PROJECT_SYNC_MS = 12000;
/** How long syncing a project copied from Paratext 9 takes: it only brings it up to date. */
const PROJECT_SYNC_COPIED_MS = 3000;

/** How long copying one item from Paratext 9 takes. */
const COPY_MS = 450;

type ImportState = 'offer' | 'copying' | 'done' | 'none';

/** How long the window shows the project opening, as a project switch does. */
const OPENING_MS = 900;
/** The wizard's fade as it closes. */
const FADE_MS = 400;

type Phase = 'wizard' | 'syncing' | 'ready' | 'closing' | 'opening' | 'app';

/** How long Sync takes to learn from the server which projects and resources it gets. */
const FINDING_MS = 2000;

type FetchState = 'idle' | 'fetching' | 'done';

type RowStatus = 'waiting' | 'syncing' | 'done';

function StatusIcon({ status }: { status: RowStatus }) {
  switch (status) {
    case 'syncing':
      return <Spinner className="tw:size-4" aria-hidden />;
    case 'done':
      return <Check className="tw:size-4 tw:text-primary" aria-hidden />;
    default:
      return <Circle className="tw:size-3.5 tw:text-muted-foreground/50" aria-hidden />;
  }
}

function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="tw:flex tw:flex-col tw:gap-1">
      <h3 className="tw:text-xs tw:font-medium tw:tracking-wide tw:text-muted-foreground tw:uppercase">
        {heading}
      </h3>
      {/* Tailwind's reset strips list semantics in Safari; role="list" restores them. */}
      {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
      <ul role="list">{children}</ul>
    </section>
  );
}

type Registration = { name: string; code: string };

/** The one registration code the story takes as valid. Not a real one: nothing is checked. */
const SAMPLE_REGISTRATION: Registration = {
  name: 'Demo Translator',
  code: 'ABCDEF-ABCDEF-ABCDEF-ABCDEF-ABCDEF',
};

/** A well-formed code that is not valid, as the registry finds an unknown one. */
const INVALID_REGISTRATION: Registration = {
  name: 'Demo Translator',
  code: '123456-123456-123456-123456-123456',
};

const NO_REGISTRATION: Registration = { name: '', code: '' };

/** 30 hexadecimal characters in groups of 6, as Paratext registration codes are. */
const REGISTRATION_CODE_FORMAT = /^[0-9A-F]{6}(-[0-9A-F]{6}){4}$/i;

/** Groups what is typed or pasted as a registration code: 30 characters, a dash after every 6. */
function formatRegistrationCode(input: string) {
  const characters = input
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 30);
  return characters.match(/.{1,6}/g)?.join('-') ?? '';
}

/** The code as the registered view shows it: all but its last group hidden. */
function maskRegistrationCode(code: string) {
  return code.replace(/[0-9A-Z](?=.*-)/gi, '•');
}

/** How long typing pauses before the code is checked, and how long checking takes. */
const VALIDATION_DELAY_MS = 300;
const VALIDATION_MS = 800;

/** Who starts the story. */
export type StoryUser =
  | 'prefilled'
  | 'paratext9Import'
  | 'newUser'
  | 'invalidCode'
  | 'noServerProjects';

/**
 * A user with Paratext 9, whose registration setup reads from Paratext 9's settings. Every such
 * user is offered to import what Paratext 9 has on this computer.
 */
function hasParatext9(user: StoryUser) {
  return user === 'paratext9Import';
}

const IDENTIFY_STRINGS = getLocalizedStrings([
  '%firstRun_step_identify_heading%',
  '%firstRun_step_identify_registrationValid%',
  '%firstRun_step_identify_changeRegistration%',
  '%firstRun_step_identify_keepRegistration%',
  '%firstRun_step_identify_validatingCode%',
  '%firstRun_step_identify_registryHelp%',
  '%firstRun_step_identify_registryLink%',
  '%firstRun_button_back%',
  '%paratextRegistration_label_yourRegistration%',
  '%paratextRegistration_label_registrationName%',
  '%paratextRegistration_label_registrationCode%',
  '%paratextRegistration_alert_invalidRegistration%',
  '%paratextRegistration_warning_invalid_registration_length%',
]);

function CopyableValue({ label, value }: { label: string; value: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 1500);
    } catch {
      // Where the clipboard is not allowed, the value stays selectable by hand.
    }
  };
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <span className="tw:text-xs tw:font-medium">{label}</span>
      <div className="tw:flex tw:items-center tw:gap-2">
        <code className="tw:min-w-0 tw:flex-1 tw:rounded tw:bg-background tw:px-2 tw:py-1 tw:font-mono tw:text-xs tw:break-all tw:select-all">
          {value}
        </code>
        <Button size="sm" variant="outline" onClick={copy}>
          {isCopied ? STRINGS.copied : STRINGS.copy}
        </Button>
      </div>
    </div>
  );
}

/** The story's own note beside the wizard: a registration to paste into the Identify step. */
function StoryNote({ user }: { user: StoryUser }) {
  return (
    <aside className="tw:absolute tw:top-4 tw:left-4 tw:flex tw:w-80 tw:flex-col tw:gap-3 tw:rounded-lg tw:border tw:border-dashed tw:border-amber-500 tw:bg-amber-50 tw:p-3 tw:text-amber-950 tw:shadow-sm">
      <div className="tw:flex tw:flex-col tw:gap-0.5">
        <span className="tw:text-xs tw:font-semibold tw:uppercase">{STRINGS.storyNoteHeading}</span>
        <span className="tw:text-xs">
          {user === 'paratext9Import' && STRINGS.storyNoteImport}
          {!hasParatext9(user) && STRINGS.storyNoteBody}
        </span>
      </div>
      <CopyableValue label={STRINGS.storyNoteName} value={SAMPLE_REGISTRATION.name} />
      <CopyableValue label={STRINGS.storyNoteCode} value={SAMPLE_REGISTRATION.code} />
    </aside>
  );
}

type SyncState = 'idle' | 'syncing' | 'ready';

/** What the story's own wizard steps need from the story: the registration and the mock sync. */
type FirstUseSync = {
  /** The projects the server has for this user. */
  serverProjects: readonly SyncItem[];
  /** What the Identify form holds, kept while the user moves between steps. */
  draft: Registration;
  setDraft: (draft: Registration) => void;
  /** The registration saved once it was valid, or found in Paratext 9's settings. */
  savedRegistration: Registration | undefined;
  /** The saved registration is the one read from Paratext 9's settings. */
  isRegistrationFromParatext9: boolean;
  saveRegistration: (registration: Registration) => void;
  startSync: () => void;
  /** Stops the sync and goes back to choosing the project. */
  backFromSync: () => void;
  skipSync: () => void;
  syncState: SyncState;
  /** The project the window opens on, picked in the Sync step. */
  selectedProject: SyncItem;
  selectProject: (id: string) => void;
  /** The user picked the project in the Sync step: none is picked for them. */
  isProjectPicked: boolean;
  /** The team's resources not on this computer yet, which download after setup. */
  backgroundResources: SyncItem[];
  /** How far the project's sync has got, from 0 to 1. */
  syncFraction: number;
  /** The setup and interface language picked in the Language step. */
  languageCode: string;
  setLanguageCode: (code: string) => void;
  /** Finding the user's projects on the server, in the background. */
  fetchState: FetchState;
  startFetch: () => void;
  /**
   * The user has projects and resources in Paratext 9 to copy, so setup has 5 steps: copying is
   * step 4, and step 5 picks which copied project to sync and open.
   */
  isImportFlow: boolean;
  /** The copied projects that are on the server, so they can be synced. */
  importedProjects: SyncItem[];
  /** From step 5 back to copying from Paratext 9. */
  backToImport: () => void;
  /** Copying from Paratext 9: offered first in the Sync step to a user who has it. */
  importState: ImportState;
  importSelectedIds: ReadonlySet<string>;
  toggleImport: (id: string) => void;
  /** Picks every item, or none. */
  selectAllImport: (isSelected: boolean) => void;
  startImport: () => void;
  skipImport: () => void;
  importDoneCount: number;
  copiedIds: ReadonlySet<string>;
  /** An item's names as setup shows them: see `FirstUseExperience`'s `renamedItems`. */
  namesOf: (item: Named) => Named;
};
const FirstUseSyncContext = createContext<FirstUseSync | undefined>(undefined);

function useFirstUseSync() {
  const sync = useContext(FirstUseSyncContext);
  if (!sync) throw new Error('useFirstUseSync needs a FirstUseSyncContext provider');
  return sync;
}

/** The step draws its own footer, as the real ones do, so the wizard's would stack under it. */
function useOwnFooter({ setCanProceed, setManagesOwnFooter }: FirstRunStepProps) {
  useLayoutEffect(() => {
    setCanProceed?.(undefined);
    setManagesOwnFooter?.(true);
  }, [setCanProceed, setManagesOwnFooter]);
}

type ValidationState = 'idle' | 'checking' | 'valid' | 'invalid';

/** How long a code that is not in the registration format waits before the format hint shows. */
const FORMAT_HINT_DELAY_MS = 800;

/**
 * The Identify step without a restart, in the same layout as the other steps for every user. A
 * saved registration, such as one read from Paratext 9's settings, shows read-only; the pencil
 * makes it editable and turns into Cancel. While editing, a code not in the format gets the format
 * hint after a pause, a well-formed code the registry does not know gets an error, and a valid one
 * only a check mark and Next. The step never moves on by itself.
 */
function IdentifyStep(props: FirstRunStepProps) {
  const { onNext, onBack } = props;
  const {
    draft,
    setDraft,
    savedRegistration,
    saveRegistration,
    isRegistrationFromParatext9: isFromParatext9,
    startFetch,
  } = useFirstUseSync();
  useOwnFooter(props);
  // Past the internet step with a valid registration: finding the user's projects starts now.
  useEffect(() => {
    if (savedRegistration) startFetch();
  }, [savedRegistration, startFetch]);
  const [isEditing, setIsEditing] = useState(savedRegistration === undefined);
  const [validation, setValidation] = useState<ValidationState>('idle');
  const [isFormatHintShown, setIsFormatHintShown] = useState(false);
  const isWellFormed = REGISTRATION_CODE_FORMAT.test(draft.code);

  useEffect(() => {
    setIsFormatHintShown(false);
    if (!isEditing || draft.code === '' || isWellFormed) return undefined;
    const timeout = setTimeout(() => setIsFormatHintShown(true), FORMAT_HINT_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [isEditing, draft.code, isWellFormed]);

  useEffect(() => {
    setValidation('idle');
    if (!isEditing || !draft.name.trim() || !REGISTRATION_CODE_FORMAT.test(draft.code))
      return undefined;
    const checking = setTimeout(() => setValidation('checking'), VALIDATION_DELAY_MS);
    const checked = setTimeout(() => {
      const isValid = draft.code === SAMPLE_REGISTRATION.code;
      setValidation(isValid ? 'valid' : 'invalid');
      // A valid registration is enough to start finding the user's projects.
      if (isValid) startFetch();
    }, VALIDATION_DELAY_MS + VALIDATION_MS);
    return () => {
      clearTimeout(checking);
      clearTimeout(checked);
    };
  }, [isEditing, draft, startFetch]);

  const canGoNext = !isEditing || validation === 'valid';
  const goNext = () => {
    if (isEditing) saveRegistration({ name: draft.name.trim(), code: draft.code });
    onNext();
  };
  const toggleEditing = () => {
    if (!savedRegistration) return;
    // Editing starts from the saved registration; Cancel puts it back.
    setDraft(savedRegistration);
    setIsEditing((editing) => !editing);
  };
  const editLabel = isEditing
    ? STRINGS.cancelChange
    : IDENTIFY_STRINGS['%firstRun_step_identify_changeRegistration%'];

  // The trailing slot after each field: the check mark for a valid code, or the check running.
  const fieldStatus = (
    <span className="tw:flex tw:w-4 tw:shrink-0 tw:justify-center" aria-hidden>
      {isEditing && validation === 'valid' && <Check className="tw:size-4 tw:text-primary" />}
      {isEditing && validation === 'checking' && <Spinner className="tw:size-4" />}
    </span>
  );

  return (
    <>
      <div className="tw:flex tw:flex-col tw:gap-4">
        <div className="tw:flex tw:items-center tw:gap-2">
          <h2 className="tw:text-base tw:font-semibold">
            {IDENTIFY_STRINGS['%paratextRegistration_label_yourRegistration%']}
          </h2>
          {isFromParatext9 && !isEditing && (
            <Badge variant="muted">{STRINGS.copiedFromParatext9}</Badge>
          )}
        </div>
        <div className="tw:flex tw:items-start tw:gap-3">
          <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-3">
            <div className="tw:flex tw:flex-col tw:gap-1">
              <label htmlFor="first-use-name" className="tw:text-sm tw:text-muted-foreground">
                {IDENTIFY_STRINGS['%paratextRegistration_label_registrationName%']}
              </label>
              <div className="tw:flex tw:items-center tw:gap-2">
                {isEditing ? (
                  <Input
                    id="first-use-name"
                    className="tw:flex-1"
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  />
                ) : (
                  <p id="first-use-name" className="tw:flex tw:h-8 tw:items-center tw:text-sm">
                    {savedRegistration?.name}
                  </p>
                )}
                {fieldStatus}
              </div>
            </div>
            <div className="tw:flex tw:flex-col tw:gap-1">
              <label htmlFor="first-use-code" className="tw:text-sm tw:text-muted-foreground">
                {IDENTIFY_STRINGS['%paratextRegistration_label_registrationCode%']}
              </label>
              <div className="tw:flex tw:items-center tw:gap-2">
                {isEditing ? (
                  <Input
                    id="first-use-code"
                    className="tw:flex-1 tw:font-mono"
                    placeholder="XXXXXX-XXXXXX-XXXXXX-XXXXXX-XXXXXX"
                    value={draft.code}
                    aria-invalid={validation === 'invalid' || isFormatHintShown}
                    aria-describedby="first-use-code-message"
                    onChange={(event) =>
                      setDraft({ ...draft, code: formatRegistrationCode(event.target.value) })
                    }
                  />
                ) : (
                  <p
                    id="first-use-code"
                    className="tw:flex tw:h-8 tw:items-center tw:font-mono tw:text-sm"
                  >
                    {savedRegistration && maskRegistrationCode(savedRegistration.code)}
                  </p>
                )}
                {fieldStatus}
              </div>
              <p id="first-use-code-message" role="status" className="tw:text-sm">
                {isFormatHintShown && (
                  <span className="tw:text-muted-foreground">
                    {IDENTIFY_STRINGS['%paratextRegistration_warning_invalid_registration_length%']}
                  </span>
                )}
                {validation === 'invalid' && (
                  <span className="tw:text-destructive">
                    {IDENTIFY_STRINGS['%paratextRegistration_alert_invalidRegistration%']}
                  </span>
                )}
              </p>
            </div>
          </div>
          {savedRegistration && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon-lg"
                    className="tw:size-10 tw:shrink-0"
                    aria-label={editLabel}
                    aria-pressed={isEditing}
                    onClick={toggleEditing}
                  >
                    {isEditing ? <X /> : <Pencil />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{editLabel}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        {isEditing && (
          <p className="tw:text-sm tw:text-muted-foreground">
            {IDENTIFY_STRINGS['%firstRun_step_identify_registryHelp%']}{' '}
            <span className="tw:underline">
              {IDENTIFY_STRINGS['%firstRun_step_identify_registryLink%']}
            </span>
          </p>
        )}
      </div>
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          {onBack && (
            <Button variant="outline" onClick={onBack}>
              {STRINGS.back}
            </Button>
          )}
        </div>
        <Button disabled={!canGoNext} onClick={goNext}>
          {STRINGS.next}
        </Button>
      </div>
    </>
  );
}

/** One row of a {@link ChoiceList}. */
type Choice = { id: string; name: string; detail?: string; icon?: ReactNode };

/**
 * The wizard's single-choice list: a search box over a bordered list of rows with a radio each,
 * three and a half rows high so the cut-off row shows it scrolls. The frame keeps its height while
 * a search narrows the list, and says so when nothing matches. The search takes the focus when the
 * list first shows, so typing filters it right away.
 */
/**
 * The project to open first, picked from a dropdown: the button shows the picked project, and its
 * list can be searched by short or full name.
 */
function ProjectDropdown({
  projects,
  selectedId,
  onSelect,
}: {
  projects: readonly SyncItem[];
  /** Until the user picks one, the button asks for a project. */
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const { namesOf } = useFirstUseSync();
  const selected = projects.find((item) => item.id === selectedId);
  const projectLabel = (item: SyncItem) => (
    <>
      <ParatextProjectLogo isEditable size={16} />
      <span className="tw:w-20 tw:shrink-0 tw:text-start tw:font-medium">
        {namesOf(item).shortName}
      </span>
      <span className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-start tw:text-muted-foreground">
        {namesOf(item).fullName}
      </span>
    </>
  );
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        {/* Primary until a project is picked, so the next thing to do stands out. */}
        <Button
          variant={selected ? 'outline' : 'default'}
          role="combobox"
          aria-expanded={isOpen}
          aria-label={STRINGS.pickHeading}
          className="tw:w-full tw:justify-start tw:gap-2.5 tw:font-normal"
        >
          {selected ? (
            projectLabel(selected)
          ) : (
            <span className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-start tw:font-medium">
              {STRINGS.selectProject}
            </span>
          )}
          <ChevronsUpDown className="tw:size-4 tw:shrink-0 tw:opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="tw:w-(--radix-popover-trigger-width) tw:p-0">
        <Command>
          <CommandInput placeholder={STRINGS.searchProjects} />
          <CommandList>
            <CommandEmpty>{STRINGS.noMatchingProjects}</CommandEmpty>
            {projects.map((item) => (
              <CommandItem
                key={item.id}
                value={`${namesOf(item).shortName} ${namesOf(item).fullName}`}
                onSelect={() => {
                  onSelect(item.id);
                  setIsOpen(false);
                }}
                className="tw:gap-2.5"
              >
                {projectLabel(item)}
                <Check
                  className={cn(
                    'tw:size-4 tw:shrink-0',
                    item.id === selected?.id ? 'tw:opacity-100' : 'tw:opacity-0',
                  )}
                  aria-hidden
                />
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function ChoiceList({
  idPrefix,
  label,
  searchPlaceholder,
  noMatches,
  choices,
  selectedId,
  onSelect,
}: {
  idPrefix: string;
  label: string;
  searchPlaceholder: string;
  noMatches: string;
  choices: readonly Choice[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => searchRef.current?.focus(), []);
  const needle = query.trim().toLowerCase();
  const shown = choices.filter(
    (choice) => !needle || `${choice.name} ${choice.detail ?? ''}`.toLowerCase().includes(needle),
  );
  return (
    <>
      <Input
        ref={searchRef}
        id={`${idPrefix}-search`}
        type="search"
        placeholder={searchPlaceholder}
        aria-label={searchPlaceholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div
        role="radiogroup"
        aria-label={label}
        // Fills the height its step leaves it, and scrolls inside that.
        className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto tw:rounded-lg tw:border"
      >
        {shown.length === 0 && (
          <p className="tw:flex tw:h-full tw:items-center tw:justify-center tw:text-sm tw:text-muted-foreground">
            {noMatches}
          </p>
        )}
        {shown.map((choice) => {
          const isPicked = choice.id === selectedId;
          return (
            <label
              key={choice.id}
              htmlFor={`${idPrefix}-${choice.id}`}
              className={cn(
                'tw:flex tw:cursor-pointer tw:items-center tw:gap-2.5 tw:border-t tw:px-3 tw:py-2 tw:text-sm tw:first:border-t-0 tw:hover:bg-muted',
                isPicked && 'tw:bg-muted',
              )}
            >
              <input
                type="radio"
                id={`${idPrefix}-${choice.id}`}
                name={idPrefix}
                checked={isPicked}
                onChange={() => onSelect(choice.id)}
                className="tw:accent-primary"
              />
              {choice.icon}
              <span className="tw:w-20 tw:shrink-0 tw:font-medium">{choice.name}</span>
              {choice.detail && (
                <span className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-muted-foreground">
                  {choice.detail}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </>
  );
}

/** The languages setup offers, as the story's language mock lists them. */
const SETUP_LANGUAGES: readonly Choice[] = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español', detail: 'Spanish' },
  { id: 'fr', name: 'Français', detail: 'French' },
  { id: 'pt', name: 'Português', detail: 'Portuguese' },
  { id: 'de', name: 'Deutsch', detail: 'German' },
  { id: 'ru', name: 'Русский', detail: 'Russian' },
  { id: 'zh-Hans', name: '中文（简体）', detail: 'Chinese (Simplified)' },
  { id: 'hi', name: 'हिन्दी', detail: 'Hindi' },
  { id: 'ar', name: 'العربية', detail: 'Arabic' },
  { id: 'id', name: 'Bahasa Indonesia', detail: 'Indonesian' },
  { id: 'sw', name: 'Kiswahili', detail: 'Swahili' },
  { id: 'ko', name: '한국어', detail: 'Korean' },
  { id: 'ja', name: '日本語', detail: 'Japanese' },
];

const LANGUAGE_STRINGS = getLocalizedStrings([
  '%firstRun_language_title%',
  '%firstRun_language_search_placeholder%',
]);

/** The Language step, in the same chooser as the Sync step's projects. */
function LanguageStep(props: FirstRunStepProps) {
  const { onNext } = props;
  const { languageCode, setLanguageCode } = useFirstUseSync();
  useOwnFooter(props);
  const title = LANGUAGE_STRINGS['%firstRun_language_title%'];
  return (
    <>
      {/* Takes the column's free height, so the language list fills it. */}
      <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-3">
        <h2 className="tw:text-base tw:font-semibold">{title}</h2>
        <ChoiceList
          idPrefix="first-use-language"
          label={title}
          searchPlaceholder={LANGUAGE_STRINGS['%firstRun_language_search_placeholder%']}
          noMatches={STRINGS.noMatchingLanguages}
          choices={SETUP_LANGUAGES}
          selectedId={languageCode}
          onSelect={setLanguageCode}
        />
      </div>
      <div className="tw:flex tw:justify-end">
        <Button onClick={onNext}>{STRINGS.next}</Button>
      </div>
    </>
  );
}

/**
 * The Sync step. Before Sync, nothing is known about the user's projects, so it says what Sync gets
 * in general; once Sync starts, the step turns into its progress, with Cancel back to here.
 */
function ImportView({ onBack }: { onBack?: () => void }) {
  const {
    importState,
    importSelectedIds,
    toggleImport,
    selectAllImport,
    startImport,
    skipImport,
    importDoneCount,
    copiedIds,
    namesOf,
  } = useFirstUseSync();
  // Coming back from step 5, what was copied stays copied: only the rest can be picked.
  const copyable = PARATEXT_9_ITEMS.filter((item) => !copiedIds.has(item.id));
  const selected = copyable.filter((item) => importSelectedIds.has(item.id));
  const isAllSelected = selected.length === copyable.length;
  const isCopying = importState === 'copying';
  const rowFor = (item: Paratext9Item) => {
    const checkboxId = `import-${item.id}`;
    const isCopied = copiedIds.has(item.id);
    const selectedIndex = selected.indexOf(item);
    let status: RowStatus = 'waiting';
    if (selectedIndex >= 0 && selectedIndex < importDoneCount) status = 'done';
    else if (selectedIndex === importDoneCount) status = 'syncing';
    const content = (
      <>
        <span className="tw:flex tw:w-4 tw:justify-center">
          {isCopied && <StatusIcon status="done" />}
          {!isCopied && isCopying && selectedIndex >= 0 && <StatusIcon status={status} />}
          {!isCopied && !isCopying && (
            <Checkbox
              id={checkboxId}
              checked={importSelectedIds.has(item.id)}
              onCheckedChange={() => toggleImport(item.id)}
            />
          )}
        </span>
        {item.kind === 'project' ? (
          <Paratext9Logo size={16} />
        ) : (
          <BookOpen size={15} className="tw:shrink-0" aria-hidden />
        )}
        <span className="tw:w-20 tw:shrink-0 tw:font-medium">{namesOf(item).shortName}</span>
        <span className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-muted-foreground">
          {namesOf(item).fullName}
        </span>
        {isCopied && <Badge variant="muted">{STRINGS.importCopied}</Badge>}
        {item.isOnlyHere && (
          <Tooltip>
            <TooltipTrigger asChild>
              <GlobeOff
                role="img"
                aria-label={STRINGS.importOnlyHere}
                size={14}
                className="tw:shrink-0 tw:text-muted-foreground"
              />
            </TooltipTrigger>
            <TooltipContent>{STRINGS.importOnlyHere}</TooltipContent>
          </Tooltip>
        )}
      </>
    );
    return (
      <li key={item.id}>
        {/* While picking, the whole row is the checkbox's label, so a click anywhere toggles it. */}
        {isCopying || isCopied ? (
          <div className="tw:flex tw:items-center tw:gap-2.5 tw:px-1 tw:py-1 tw:text-sm">
            {content}
          </div>
        ) : (
          <label
            htmlFor={checkboxId}
            className="tw:flex tw:cursor-pointer tw:items-center tw:gap-2.5 tw:rounded-sm tw:px-1 tw:py-1 tw:text-sm tw:hover:bg-accent"
          >
            {content}
          </label>
        )}
      </li>
    );
  };
  const current = selected[importDoneCount];
  return (
    <>
      {/* Takes the column's free height, so the list fills it. Copying swaps only the heading and
          the row above the list, which keeps its height, so nothing moves when it starts. */}
      <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-4">
        <h2 role="status" className="tw:text-base tw:font-semibold">
          {isCopying ? STRINGS.importingHeading : STRINGS.importHeading}
        </h2>
        <div className="tw:flex tw:h-8 tw:shrink-0 tw:items-center">
          {isCopying && (
            <div className="tw:flex tw:w-full tw:items-center tw:gap-3">
              <Progress
                className="tw:flex-1"
                value={(importDoneCount / Math.max(1, selected.length)) * 100}
                aria-label={STRINGS.importingHeading}
              />
              {current && (
                <span className="tw:shrink-0 tw:text-sm tw:text-muted-foreground">
                  {format(STRINGS.importingBody, { name: namesOf(current).shortName })}
                </span>
              )}
            </div>
          )}
          {!isCopying && copyable.length > 0 && (
            // At the step's start edge, in line with its heading.
            <label
              htmlFor="import-select-all"
              className="tw:flex tw:cursor-pointer tw:items-center tw:gap-2.5 tw:rounded-sm tw:py-1 tw:pe-2 tw:text-sm tw:font-medium tw:hover:bg-accent"
            >
              <span className="tw:flex tw:w-4 tw:justify-center">
                <Checkbox
                  id="import-select-all"
                  checked={isAllSelected || (selected.length > 0 && 'indeterminate')}
                  onCheckedChange={() => selectAllImport(!isAllSelected)}
                />
              </span>
              {/* Back from step 5, what was imported stays imported: only the rest is left. */}
              {copiedIds.size > 0 ? STRINGS.selectRemaining : STRINGS.selectAll}
              {/* How much can still be imported: every project and resource not imported yet. */}
              <span className="tw:font-normal tw:text-muted-foreground">
                {importCountsText(copyable)}
              </span>
            </label>
          )}
          {!isCopying && copyable.length === 0 && (
            // Where the Select all row it takes the place of starts, with what was imported.
            <p className="tw:flex tw:items-center tw:gap-2.5 tw:text-sm tw:font-medium">
              <Check className="tw:size-4 tw:text-primary" aria-hidden />
              {STRINGS.everythingImported}
              <span className="tw:font-normal tw:text-muted-foreground">
                {importCountsText(PARATEXT_9_ITEMS)}
              </span>
            </p>
          )}
        </div>
        {/* The list scrolls on its own, so the step keeps the wizard's height. */}
        <TooltipProvider>
          <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-4 tw:overflow-y-auto tw:rounded-lg tw:border tw:p-3">
            <Section heading={STRINGS.importProjects}>
              {PARATEXT_9_ITEMS.filter((item) => item.kind === 'project').map(rowFor)}
            </Section>
            <Section heading={STRINGS.importResources}>
              {PARATEXT_9_ITEMS.filter((item) => item.kind === 'resource').map(rowFor)}
            </Section>
          </div>
        </TooltipProvider>
      </div>
      {/* Stays while copying, disabled, so the step keeps its shape. */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          {onBack && (
            <Button variant="outline" disabled={isCopying} onClick={onBack}>
              {STRINGS.back}
            </Button>
          )}
        </div>
        <div className="tw:flex tw:gap-2">
          {copyable.length === 0 ? (
            // Everything is imported: nothing is left to do here but go on.
            <Button onClick={skipImport}>{STRINGS.next}</Button>
          ) : (
            <>
              {/* Back from step 5 with items already imported, this continues with them. */}
              <Button variant="outline" disabled={isCopying} onClick={skipImport}>
                {copiedIds.size > 0 ? STRINGS.next : STRINGS.importSkip}
              </Button>
              <Button disabled={isCopying || selected.length === 0} onClick={startImport}>
                {format(STRINGS.importCopy, { count: selected.length })}
              </Button>
            </>
          )}
        </div>
      </div>
    </>
  );
}

function ConsentStep(props: FirstRunStepProps) {
  const { onBack } = props;
  const {
    startSync,
    skipSync,
    syncState,
    importState,
    fetchState,
    selectedProject,
    selectProject,
    isProjectPicked,
    importedProjects,
    backToImport,
    serverProjects,
    namesOf,
  } = useFirstUseSync();
  useOwnFooter(props);
  if (syncState !== 'idle') return <SyncingView />;
  // A Paratext 9 user is first offered to copy what Paratext 9 has on this computer.
  if (importState === 'offer' || importState === 'copying') return <ImportView onBack={onBack} />;
  // After copying, step 5 picks from the copied projects: nothing new comes from the server.
  const isPickingImported = importedProjects.length > 0;
  const isFound = isPickingImported || fetchState === 'done';
  const projects = isPickingImported ? importedProjects : serverProjects;
  const hasProjects = projects.length > 0;
  const handleBack = importState === 'done' ? backToImport : onBack;

  return (
    <>
      {/* Takes the column's free height, so the note below can center in what is left. */}
      <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-3">
        <h2 className="tw:text-base tw:font-semibold">{STRINGS.pickHeading}</h2>
        {/* Finding the projects is one call that runs in the background from the step before;
            the list shows once it has answered. */}
        <p
          role="status"
          hidden={isPickingImported}
          className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-muted-foreground"
        >
          {isFound ? (
            <>
              <Check className="tw:size-4 tw:text-primary" aria-hidden />
              {hasProjects
                ? format(STRINGS.foundProjects, { count: serverProjects.length })
                : STRINGS.noProjectsFound}
            </>
          ) : (
            <>
              <Spinner className="tw:size-4" aria-hidden />
              {STRINGS.findingBody}
            </>
          )}
        </p>
        {isFound && hasProjects && (
          <>
            <ProjectDropdown
              projects={projects}
              selectedId={isProjectPicked ? selectedProject.id : undefined}
              onSelect={selectProject}
            />
            <div className="tw:text-sm tw:text-muted-foreground">{STRINGS.moreFromHome}</div>
          </>
        )}
        {isFound && !hasProjects && (
          <p className="tw:text-sm tw:text-muted-foreground">{STRINGS.noProjectsFoundBody}</p>
        )}
        {!isFound && (
          // The dropdown's place, while the projects are being found.
          <div className="tw:h-9 tw:rounded-md tw:bg-muted" aria-hidden />
        )}
      </div>
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          {handleBack && (
            <Button variant="outline" onClick={handleBack}>
              {STRINGS.back}
            </Button>
          )}
        </div>
        <div className="tw:flex tw:gap-2">
          {hasProjects ? (
            <>
              <Button variant="ghost" onClick={skipSync}>
                {STRINGS.openWithoutProject}
              </Button>
              <Button disabled={!isFound || !isProjectPicked} onClick={startSync}>
                {/* Until a project is picked there is none to name. */}
                {isFound && isProjectPicked
                  ? format(STRINGS.syncAndOpen, { name: namesOf(selectedProject).shortName })
                  : STRINGS.syncAndOpenNone}
              </Button>
            </>
          ) : (
            <Button disabled={!isFound} onClick={skipSync}>
              {STRINGS.openWithoutProject}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * The picked project syncing, with the texts its team uses: listed under the project's name, so it
 * is clear why they download with it. Large guides wait for after setup.
 */
function SyncingView() {
  const { syncState, syncFraction, backFromSync, selectedProject, backgroundResources, namesOf } =
    useFirstUseSync();
  const isReady = syncState === 'ready';
  const name = namesOf(selectedProject).shortName;
  return (
    <>
      <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-4">
        <h2 role="status" className="tw:text-base tw:font-semibold">
          {format(STRINGS.syncingHeading, { name })}
        </h2>
        <Progress
          value={syncFraction * 100}
          aria-label={format(STRINGS.syncingHeading, { name })}
        />
        {/* What is new, and what it means for this project: its resources come after. */}
        {backgroundResources.length > 0 && (
          <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-2 tw:text-sm tw:text-muted-foreground">
            <div className="tw:flex tw:flex-col">
              <span className="tw:font-medium tw:text-foreground">
                {STRINGS.referenceDownloadsLabel}
              </span>
              <span>{STRINGS.referenceDownloadsBody}</span>
            </div>
            {/* Only the list scrolls, so the note above and the buttons below stay in view. */}
            {/* Tailwind's reset strips list semantics in Safari; role="list" restores them. */}
            {/* eslint-disable-next-line jsx-a11y/no-redundant-roles */}
            <ul
              role="list"
              className="tw:grid tw:min-h-0 tw:grid-cols-2 tw:content-start tw:gap-x-4 tw:gap-y-1 tw:overflow-y-auto"
            >
              {backgroundResources.map(namesOf).map((item) => (
                <li key={item.id} className="tw:flex tw:min-w-0 tw:gap-2" title={item.fullName}>
                  <span className="tw:shrink-0 tw:font-medium tw:whitespace-nowrap tw:text-foreground">
                    {item.shortName}
                  </span>
                  <span className="tw:truncate">{item.fullName}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {!isReady && (
        <div className="tw:flex tw:shrink-0 tw:items-center">
          <Button variant="outline" onClick={backFromSync}>
            {STRINGS.back}
          </Button>
        </div>
      )}
    </>
  );
}

/** Covers the dock while the window opens the first project, below the title bar. */
function OpeningProject({
  hostRef,
  syncedName,
}: {
  hostRef: RefObject<HTMLDivElement | null>;
  /** The project setup synced; without one, the window opens with nothing synced. */
  syncedName: string | undefined;
}) {
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const host = hostRef.current;
    const dock = host?.querySelector('.dock-layout');
    if (host && dock) setTop(dock.getBoundingClientRect().top - host.getBoundingClientRect().top);
  }, [hostRef]);
  return (
    <div
      role="status"
      className="tw:absolute tw:inset-x-0 tw:bottom-0 tw:flex tw:items-center tw:justify-center tw:gap-2 tw:bg-background tw:text-sm tw:font-medium"
      style={{ top, zIndex: Z_INDEX_ABOVE_DOCK }}
    >
      {/* The same opening screen as a project switch. */}
      <Spinner className="tw:size-4" />
      {syncedName
        ? format(STRINGS.openingProject, { name: syncedName })
        : STRINGS.preparingWorkspace}
    </div>
  );
}

type StartAt = 'language' | 'consent' | 'syncing' | 'app';

/** The wizard step each start opens at. The Sync step shows the sync's progress itself. */
const ENTRY_STEP: Record<Exclude<StartAt, 'app'>, FirstRunStep> = {
  language: 'language',
  consent: 'syncConsent',
  syncing: 'syncConsent',
};

const HEADER_KEYS: LocalizeKey[] = [
  '%firstRun_title%',
  '%firstRun_stepIndicator%',
  '%product_name%',
];

/** How many steps setup has when it copies from Paratext 9: copying and picking are 4 and 5. */
const IMPORT_FLOW_STEP_COUNT = 5;

/**
 * The wizard's title and stepper for setup with copying from Paratext 9. The shell counts its own 4
 * steps, so for this user the story hides the shell's header and each step draws this one instead.
 */
function ImportFlowHeader({ stepNumber }: { stepNumber: number }) {
  const [strings] = useLocalizedStrings(HEADER_KEYS);
  const locale = usePrimaryInterfaceLanguage();
  const numberFormat = useMemo(() => new NumberFormat(locale), [locale]);
  return (
    <div className="tw:flex tw:flex-col tw:gap-1">
      <h1 className="tw:text-lg tw:font-medium">
        {formatReplacementString(strings['%firstRun_title%'], strings)}
      </h1>
      <p className="tw:text-xs tw:text-muted-foreground" aria-live="polite">
        {formatReplacementString(strings['%firstRun_stepIndicator%'], {
          stepNumber: numberFormat.format(stepNumber),
          stepCount: numberFormat.format(IMPORT_FLOW_STEP_COUNT),
        })}
      </p>
      <WizardStepper currentStep={stepNumber} totalSteps={IMPORT_FLOW_STEP_COUNT} locale={locale} />
    </div>
  );
}

/** A step that, in setup with copying from Paratext 9, draws the 5-step header above itself. */
function withImportFlowHeader(step: NumberedStep, Step: ComponentType<FirstRunStepProps>) {
  function StepWithImportFlowHeader(props: FirstRunStepProps) {
    const { isImportFlow, importState } = useFirstUseSync();
    if (!isImportFlow) return <Step {...props} />;
    let stepNumber = NUMBERED_STEPS.indexOf(step) + 1;
    if (step === 'syncConsent' && importState !== 'offer' && importState !== 'copying')
      stepNumber += 1;
    return (
      <>
        <ImportFlowHeader stepNumber={stepNumber} />
        <Step {...props} />
      </>
    );
  }
  return StepWithImportFlowHeader;
}

/** The real wizard steps, with this story's Language, Identify and Sync steps. */
const STEP_COMPONENTS = {
  ...DEFAULT_STEP_COMPONENTS,
  language: withImportFlowHeader('language', LanguageStep),
  internetSettings: withImportFlowHeader(
    'internetSettings',
    DEFAULT_STEP_COMPONENTS.internetSettings,
  ),
  identify: withImportFlowHeader('identify', IdentifyStep),
  syncConsent: withImportFlowHeader('syncConsent', ConsentStep),
};

/** What the Identify form holds when each user reaches it. */
const INITIAL_DRAFT: Record<StoryUser, Registration> = {
  prefilled: SAMPLE_REGISTRATION,
  paratext9Import: SAMPLE_REGISTRATION,
  newUser: NO_REGISTRATION,
  invalidCode: INVALID_REGISTRATION,
  noServerProjects: SAMPLE_REGISTRATION,
};

const DEMO_MODE_KEY = 'platform-bible.firstRunDemoMode';

/**
 * The shell's step column at one height for every step, taller content scrolling inside it, with
 * the step's last row (its Back / Next buttons) at the column's foot, so the buttons stay in one
 * place from step to step. The shell takes no class names, so this reaches its column (the second
 * element down) by structure.
 */
const SAME_HEIGHT_WIZARD_CSS = `
[data-first-use-wizard] > div > div {
  height: 472px;
  max-height: 100%;
  overflow-y: auto;
}
[data-first-use-wizard] > div > div > :last-child {
  margin-top: auto;
}
[data-first-use-wizard][data-import-flow] > div > div > div:first-child {
  display: none;
}`;

/** The real steps' lead-in texts this design leaves out. */
const DROPPED_STEP_TEXT_KEYS = [
  '%firstRun_language_instruction%',
  '%firstRun_step_internetSettings_body_2%',
  '%firstRun_step_internetSettings_restartNote%',
];

/**
 * Whatever is inside the window takes the window's height rather than the screen's: the app window
 * sizes itself to the screen when it runs on its own.
 */
const WINDOW_BODY_CSS = `
[data-window-body] .tw\\:h-screen {
  height: 100%;
}`;

/** The title bar's window controls: minimize, maximize and close. */
const WINDOW_CONTROLS = [
  { id: 'minimize', Icon: Minus },
  { id: 'maximize', Icon: Square },
  { id: 'close', Icon: X },
] as const;

/**
 * The height of setup's title bar with an operating system's window buttons: on Windows as tall as
 * its caption buttons (47 px, as the app's title bar draws them), on macOS the plain bar's.
 */
const OS_TITLE_BAR_HEIGHT_PX: Record<WindowControlsOs, number> = { windows: 47, macos: 32 };
/** The plain title bar's height, `tw:h-8`. */
const PLAIN_TITLE_BAR_HEIGHT_PX = 32;

/** Setup's window: small, as a setup window is, beside the app window it opens into. */
// The registration step is the tallest without a list that scrolls: its column needs 472px while
// it is edited, with the format hint wrapping beside the edit button.
const SETUP_WINDOW_SIZE = {
  width: 'min(560px, calc(100% - 48px))',
  height: 'min(572px, calc(100% - 48px))',
};
/** The app's window once setup is done. */
const APP_WINDOW_SIZE = {
  width: 'min(1320px, calc(100% - 48px))',
  height: 'min(880px, calc(100% - 48px))',
};

/** The story's desktop: the backdrop the setup window, and then the app's window, sit on. */
function Desktop({ children }: { children: ReactNode }) {
  return (
    <div
      className="tw:relative tw:h-screen tw:w-full tw:overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #4a5d73 0%, #2f3d4f 100%)' }}
    >
      <style>{WINDOW_BODY_CSS}</style>
      {children}
    </div>
  );
}

/**
 * A window on the desktop, centered, with a plain title bar. Its body is the containing block of
 * what it holds, so overlays inside it (the opening screen, toasts, the tour) stay in the window.
 */
function AppWindow({
  size,
  style,
  os,
  children,
}: {
  size: { width: string; height: string };
  style?: CSSProperties;
  /**
   * The operating system whose window buttons the title bar carries, as the app's title bar draws
   * them. Without it, plain controls drawn only, as on a screenshot.
   */
  os?: WindowControlsOs;
  children: ReactNode;
}) {
  const titleBarHeight = os ? OS_TITLE_BAR_HEIGHT_PX[os] : PLAIN_TITLE_BAR_HEIGHT_PX;
  const title = (
    <>
      <ParatextProjectLogo isEditable size={14} />
      <span className="tw:flex-1">{STRINGS.windowTitle}</span>
    </>
  );
  return (
    <div
      className="tw:absolute tw:top-1/2 tw:left-1/2 tw:flex tw:-translate-x-1/2 tw:-translate-y-1/2 tw:flex-col tw:overflow-hidden tw:rounded-lg tw:bg-background tw:shadow-2xl tw:ring-1 tw:ring-black/30"
      // The bar's extra height over the plain one is added, so the content keeps its height.
      style={{
        ...size,
        height: `calc(${size.height} + ${titleBarHeight - PLAIN_TITLE_BAR_HEIGHT_PX}px)`,
        ...style,
      }}
    >
      {os ? (
        // The wrapper `WindowControls` expects: it keeps the bar's first div clear of the buttons.
        <div
          data-window-controls-os={os}
          className="tw:relative tw:shrink-0 tw:border-b tw:bg-muted"
        >
          <div
            className="tw:flex tw:items-center tw:gap-2 tw:ps-3 tw:text-xs tw:text-muted-foreground"
            style={{ height: titleBarHeight }}
          >
            {title}
          </div>
          <WindowControls os={os} />
        </div>
      ) : (
        <div className="tw:flex tw:h-8 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:bg-muted tw:ps-3 tw:text-xs tw:text-muted-foreground">
          {title}
          {/* The window's controls: drawn only, as on a screenshot. */}
          <span className="tw:flex tw:h-full" aria-hidden>
            {WINDOW_CONTROLS.map(({ id, Icon }) => (
              <span key={id} className="tw:flex tw:w-11 tw:items-center tw:justify-center">
                <Icon className="tw:size-3.5" />
              </span>
            ))}
          </span>
        </div>
      )}
      <div
        data-window-body
        className="tw:relative tw:min-h-0 tw:flex-1"
        style={{ transform: 'translateZ(0)' }}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Around the app once setup opens it: its own window on the desktop, or, given the operating
 * system, nothing, so the app fills the story with its own title bar, as a design story's window
 * does.
 */
function AppFrame({
  windowOs,
  children,
}: {
  windowOs: WindowControlsOs | undefined;
  children: ReactNode;
}) {
  if (!windowOs) return <AppWindow size={APP_WINDOW_SIZE}>{children}</AppWindow>;
  return (
    <div data-window-body className="tw:absolute tw:inset-0">
      {children}
    </div>
  );
}

const NO_RENAMED_ITEMS: RenamedItems = {};

type FirstUseExperienceProps = {
  /** Who starts the story: what the registration step finds. */
  user?: StoryUser;
  /** Where the story starts. */
  startAt?: StartAt;
  /** Multiplies the mock sync's speed. */
  speed?: number;
  /**
   * The window setup opens into. Defaults to the Unified designs window; another design story
   * passes its own, built on that window.
   */
  renderApp?: (props: { firstRun: FirstRunHandoff; startTour: boolean }) => ReactNode;
  /**
   * New names for projects and resources, by their id in the window's catalog, as the window
   * `renderApp` draws gives them (see `UnifiedDesignsApp`'s `renamedItems`).
   */
  renamedItems?: RenamedItems;
  /**
   * The operating system whose window buttons setup's window carries. With one, the app's window is
   * not drawn around what `renderApp` draws: the app fills the story, with its own title bar.
   */
  windowOs?: WindowControlsOs;
};

export function FirstUseExperience({
  user = 'prefilled',
  startAt = 'language',
  speed = 1,
  renderApp,
  renamedItems = NO_RENAMED_ITEMS,
  windowOs,
}: FirstUseExperienceProps) {
  const [phase, setPhase] = useState<Phase>(() => {
    if (startAt === 'app') return 'app';
    return startAt === 'syncing' ? 'syncing' : 'wizard';
  });
  // "Don't sync yet" closes the wizard without a sync: no Synced, and nothing downloads after.
  const [hasSynced, setHasSynced] = useState(true);
  const [syncFraction, setSyncFraction] = useState(0);
  const [draft, setDraft] = useState<Registration>(INITIAL_DRAFT[user]);
  // A Paratext 9 user's registration is read from Paratext 9's settings before the wizard starts.
  const [savedRegistration, setSavedRegistration] = useState<Registration | undefined>(
    hasParatext9(user) ? SAMPLE_REGISTRATION : undefined,
  );
  // Copying from Paratext 9, for the user who has projects and resources there: all of them are
  // picked to start with.
  const [importState, setImportState] = useState<ImportState>(
    user === 'paratext9Import' ? 'offer' : 'none',
  );
  const [importSelectedIds, setImportSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(PARATEXT_9_ITEMS.map((item) => item.id)),
  );
  const [importDoneCount, setImportDoneCount] = useState(0);
  const [languageCode, setLanguageCode] = useState('en');
  // Opening on the Sync step, setup has passed the steps that start finding the projects.
  const [fetchState, setFetchState] = useState<FetchState>(() => {
    if (startAt === 'syncing' || startAt === 'app') return 'done';
    return startAt === 'consent' ? 'fetching' : 'idle';
  });
  const startFetch = useCallback(
    () => setFetchState((state) => (state === 'idle' ? 'fetching' : state)),
    [],
  );
  const [copiedIds, setCopiedIds] = useState<ReadonlySet<string>>(() => new Set());
  const isImportFlow = user === 'paratext9Import';
  // A user the server has no project for finds none, and setup opens the window without one.
  const serverProjects = user === 'noServerProjects' ? NO_SYNC_ITEMS : SERVER_PROJECTS;
  // The copied projects the server has, in Paratext 9's order; one only on this computer cannot sync.
  const importedProjects = useMemo(
    () =>
      PARATEXT_9_ITEMS.filter((item) => item.kind === 'project' && copiedIds.has(item.id)).flatMap(
        (item) => SERVER_PROJECTS.filter((project) => project.id === item.id),
      ),
    [copiedIds],
  );
  // The project the window opens on: the first the server lists until the user picks another.
  const [selectedProjectId, setSelectedProjectId] = useState(SERVER_PROJECTS[0].id);
  // The Sync step picks no project for the user. A story that starts past it uses the first.
  const [isProjectPicked, setIsProjectPicked] = useState(false);
  const pickProject = useCallback((id: string) => {
    setSelectedProjectId(id);
    setIsProjectPicked(true);
  }, []);
  const selectedProject =
    SERVER_PROJECTS.find((item) => item.id === selectedProjectId) ?? SERVER_PROJECTS[0];
  // What was copied from Paratext 9 is on this computer already.
  const backgroundResources = useMemo(
    () => resourcesFor(selectedProject).filter((item) => !copiedIds.has(item.id)),
    [selectedProject, copiedIds],
  );
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const hostRef = useRef<HTMLDivElement>(null);
  // The tooltip provider's contract: a ref-callback container starts as null, not undefined.
  // eslint-disable-next-line no-null/no-null -- ref-callback state must init to null, per the provider's contract
  const [wizardEl, setWizardEl] = useState<HTMLDivElement | null>(null);

  // The mock sync of the project; the window opens once it has synced.
  useEffect(() => {
    if (phase !== 'syncing') return undefined;
    const duration =
      (copiedIds.has(selectedProject.id) ? PROJECT_SYNC_COPIED_MS : PROJECT_SYNC_MS) / speed;
    const startedAt = performance.now();
    const interval = setInterval(() => {
      const fraction = Math.min(1, (performance.now() - startedAt) / duration);
      setSyncFraction(fraction);
      if (fraction < 1) return;
      clearInterval(interval);
      // Done: straight into the window, which opens on the project as a project switch does.
      setPhase('closing');
    }, 50);
    return () => clearInterval(interval);
  }, [phase, speed, copiedIds, selectedProject]);

  // The mock copy from Paratext 9: one picked item after another.
  useEffect(() => {
    if (importState !== 'copying') return undefined;
    // Only what is not copied yet: back from step 5, the earlier copies are already done.
    const picked = PARATEXT_9_ITEMS.filter(
      (item) => importSelectedIds.has(item.id) && !copiedIds.has(item.id),
    );
    if (importDoneCount >= picked.length) {
      setCopiedIds((ids) => new Set([...ids, ...picked.map((item) => item.id)]));
      setImportState('done');
      return undefined;
    }
    const timeout = setTimeout(() => setImportDoneCount((count) => count + 1), COPY_MS / speed);
    return () => clearTimeout(timeout);
  }, [importState, importDoneCount, importSelectedIds, copiedIds, speed]);

  // Finding the user's projects on the server runs in the background from the moment setup can
  // reach the server with a valid registration, and takes a while. A Paratext 9 user who is offered
  // to copy their projects only needs the server's list once the copy leaves nothing to sync (they
  // skipped it, or copied no project the server has), so it is not found before then.
  const isFetchWaitingForImport =
    isImportFlow && (importState !== 'done' || importedProjects.length > 0);
  useEffect(() => {
    if (fetchState !== 'fetching' || isFetchWaitingForImport) return undefined;
    const timeout = setTimeout(() => setFetchState('done'), FINDING_MS / speed);
    return () => clearTimeout(timeout);
  }, [fetchState, isFetchWaitingForImport, speed]);

  // Ready → the wizard fades out → the window opens the first project → the app.
  useEffect(() => {
    const next: Partial<Record<Phase, [Phase, number]>> = {
      closing: ['opening', FADE_MS],
      opening: ['app', OPENING_MS],
    };
    const step = next[phase];
    if (!step) return undefined;
    const timeout = setTimeout(() => setPhase(step[0]), step[1]);
    return () => clearTimeout(timeout);
  }, [phase]);

  const isWizardShown = phase !== 'opening' && phase !== 'app';
  // The window as setup leaves it: the synced project open, and anything imported from Paratext 9.
  // Nothing synced, it opens with no project.
  const handoff = useMemo<FirstRunHandoff>(() => {
    const imported = catalogIdsOf(copiedIds);
    if (!hasSynced)
      return {
        installedIds: imported,
        backgroundIds: [],
        hasNoServerProjects: serverProjects.length === 0,
      };
    // The project's resources download after setup; no other project syncs.
    return {
      openProjectId: CATALOG_IDS[selectedProject.id],
      installedIds: [...new Set([...catalogIdsOf([selectedProject.id]), ...imported])],
      backgroundIds: catalogIdsOf(backgroundResources.map((item) => item.id)),
    };
  }, [hasSynced, copiedIds, backgroundResources, selectedProject, serverProjects]);
  const isWindowShown = phase === 'closing' || phase === 'opening' || phase === 'app';
  let syncState: SyncState = 'ready';
  // "Don't sync yet" fades out on the Sync step itself, not on a sync that never ran.
  if (phase === 'wizard' || !hasSynced) syncState = 'idle';
  else if (phase === 'syncing') syncState = phase;
  const [isRegistrationFromParatext9, setIsRegistrationFromParatext9] = useState(
    hasParatext9(user),
  );
  const saveRegistration = useCallback(
    (registration: Registration) => {
      setSavedRegistration(registration);
      setIsRegistrationFromParatext9(false);
      startFetch();
    },
    [startFetch],
  );
  const sync = useMemo<FirstUseSync>(
    () => ({
      serverProjects,
      draft,
      setDraft,
      savedRegistration,
      isRegistrationFromParatext9,
      saveRegistration,
      startSync: () => {
        // The projects were found before the button could be pressed, so the sync starts at once.
        setPhase('syncing');
      },
      skipSync: () => {
        setHasSynced(false);
        setPhase('closing');
      },
      // Back to the project list; the next "Sync and open" starts over.
      backFromSync: () => {
        setSyncFraction(0);
        setPhase('wizard');
      },
      syncState,
      selectedProject,
      selectProject: pickProject,
      isProjectPicked,
      backgroundResources,
      syncFraction,
      languageCode,
      setLanguageCode,
      fetchState,
      startFetch,
      importState,
      importSelectedIds,
      toggleImport: (id) =>
        setImportSelectedIds((ids) => {
          const next = new Set(ids);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        }),
      selectAllImport: (isSelected) =>
        setImportSelectedIds(
          isSelected ? new Set(PARATEXT_9_ITEMS.map((item) => item.id)) : new Set(),
        ),
      startImport: () => {
        setImportDoneCount(0);
        setImportState('copying');
      },
      skipImport: () => setImportState('done'),
      isImportFlow,
      importedProjects,
      backToImport: () => setImportState('offer'),
      importDoneCount,
      copiedIds,
      namesOf: (item) => namesWith(renamedItems, item),
    }),
    [
      renamedItems,
      serverProjects,
      isImportFlow,
      importedProjects,
      languageCode,
      fetchState,
      startFetch,
      importState,
      importSelectedIds,
      importDoneCount,
      copiedIds,
      draft,
      savedRegistration,
      isRegistrationFromParatext9,
      saveRegistration,
      syncState,
      selectedProject,
      backgroundResources,
      syncFraction,
      isProjectPicked,
      pickProject,
    ],
  );

  return (
    <Desktop>
      {/* The app's window opens as setup's starts to fade, under the opening screen, so it never
          shows before its project is ready. The tour starts once the opening screen is gone. */}
      {isWindowShown && (
        <AppFrame windowOs={windowOs}>
          <div ref={hostRef} className="tw:relative tw:h-full tw:w-full tw:overflow-hidden">
            {renderApp ? (
              renderApp({ firstRun: handoff, startTour: phase === 'app' })
            ) : (
              <UnifiedDesignsApp firstRun={handoff} startTour={phase === 'app'} />
            )}
            {(phase === 'closing' || phase === 'opening') && (
              <OpeningProject
                hostRef={hostRef}
                // The window opens on the project only if it synced; otherwise on the workspace.
                syncedName={
                  handoff.openProjectId
                    ? namesWith(renamedItems, selectedProject).shortName
                    : undefined
                }
              />
            )}
          </div>
        </AppFrame>
      )}
      {/* Setup's own small window, in front of the app's while both show. */}
      {isWizardShown && (
        <AppWindow
          os={windowOs}
          size={SETUP_WINDOW_SIZE}
          style={{
            opacity: phase === 'closing' ? 0 : 1,
            transition: `opacity ${FADE_MS}ms`,
            zIndex: Z_INDEX_FIRST_RUN,
          }}
        >
          <div
            ref={setWizardEl}
            className="tw:absolute tw:inset-0 tw:overflow-auto tw:bg-background"
          >
            <TooltipPortalContainerProvider container={wizardEl}>
              <PopoverPortalContainerProvider container={wizardEl}>
                <FirstUseSyncContext.Provider value={sync}>
                  {/* Every step keeps one height, so the wizard does not jump between steps. */}
                  <style>{SAME_HEIGHT_WIZARD_CSS}</style>
                  <div
                    data-first-use-wizard
                    data-import-flow={isImportFlow || undefined}
                    className="tw:contents"
                  >
                    <FirstRunShell
                      entryStep={startAt === 'app' ? 'language' : ENTRY_STEP[startAt]}
                      stepComponents={STEP_COMPONENTS}
                    />
                  </div>
                </FirstUseSyncContext.Provider>
              </PopoverPortalContainerProvider>
            </TooltipPortalContainerProvider>
          </div>
        </AppWindow>
      )}
      {/* The story's own note sits on the desktop, beside setup's window, not in it. */}
      {phase === 'wizard' && <StoryNote user={user} />}
    </Desktop>
  );
}

/** What the first-use stories need around them: the wizard's language and internet mocks. */
export const FIRST_USE_DECORATORS: Decorator[] = [
  withFirstRunLanguage({
    interfaceLanguage: ['en'],
    setupLanguages: {
      en: { autonym: 'English' },
      es: { autonym: 'Español', uiNames: { en: 'Spanish' } },
      fr: { autonym: 'Français', uiNames: { en: 'French' } },
    },
  }),
  withInternetSettings(),
];

/** Demo mode lets the Identify step accept any registration without the backend. */
export function firstUseBeforeEach() {
  localStorage.setItem(DEMO_MODE_KEY, 'true');
  // This design drops the lead-in text of the real Language and Internet steps.
  const strings = getLocalizationMap();
  const dropped = Object.fromEntries(DROPPED_STEP_TEXT_KEYS.map((key) => [key, strings[key]]));
  DROPPED_STEP_TEXT_KEYS.forEach((key) => {
    strings[key] = '';
  });
  return () => {
    localStorage.removeItem(DEMO_MODE_KEY);
    Object.assign(strings, dropped);
  };
}

const meta: Meta<typeof FirstUseExperience> = {
  title: 'Design ideas/First-use experience',
  excludeStories: ['FirstUseExperience', 'FIRST_USE_DECORATORS', 'firstUseBeforeEach'],
  component: FirstUseExperience,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '⚠️ **Prototype only** (PT-4963). The first-use wizard from its first step, in demo ' +
          'mode (the note beside it has registrations to paste). Registration needs no restart: ' +
          'once a valid code is entered it is saved and the wizard moves on. Its sync: before ' +
          'Sync it can only say what Sync gets in general; once started it finds the projects, ' +
          'shows one progress bar counting projects and resources that only moves forward, can ' +
          'be canceled, leaves large guides for after setup, and closes by itself into the ' +
          'window, which opens the most recent project and shows Synced.',
      },
    },
  },
  args: { user: 'prefilled', startAt: 'language', speed: 1 },
  argTypes: {
    user: {
      control: 'inline-radio',
      options: ['prefilled', 'paratext9Import', 'newUser', 'invalidCode', 'noServerProjects'],
    },
    startAt: { control: 'inline-radio', options: ['language', 'consent', 'syncing', 'app'] },
    speed: { control: { type: 'range', min: 0.25, max: 4, step: 0.25 } },
  },
  decorators: FIRST_USE_DECORATORS,
  beforeEach: firstUseBeforeEach,
  tags: ['!autodocs'],
};
export default meta;

type Story = StoryObj<typeof FirstUseExperience>;

/** The whole wizard, from choosing a language to the window, with a registration filled in. */
export const FirstStart: Story = { name: 'First start' };

/**
 * A Paratext 9 user with projects and resources on this computer: before syncing, setup offers to
 * copy them from Paratext 9, and Sync then only brings the copied ones up to date.
 */
export const Paratext9Import: Story = {
  name: 'Paratext 9 user, import from Paratext 9',
  args: { user: 'paratext9Import' },
};

/**
 * A registered user the Send/Receive server has no project for yet: the Sync step finds none, and
 * setup opens the window without a project, where the tour says how one arrives.
 */
export const NoServerProjects: Story = {
  name: 'First start, no projects on the server',
  args: { user: 'noServerProjects' },
};

/** A new user without a registration: the form starts empty. */
export const NewUser: Story = { name: 'New user, no registration', args: { user: 'newUser' } };

/** A registration code that is not valid: the form says so and Next stays disabled. */
export const InvalidRegistration: Story = {
  name: 'Registration not valid',
  args: { user: 'invalidCode' },
};

/** The wizard's Sync step. */
export const SyncStep: Story = { name: 'Sync step', args: { startAt: 'consent' } };

/** The sync already running. */
export const Syncing: Story = { args: { startAt: 'syncing' } };

/** Just after setup: the window with Synced, and the large guides downloading in the background. */
export const AfterSetup: Story = { name: 'After setup', args: { startAt: 'app' } };
