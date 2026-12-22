/**
 * The current project's Send/Receive situations in Simple mode, as the title bar's Sync button and
 * the project's editor show them, shared by the Sync improvements story and the combined designs'
 * Sync bet.
 */
import {
  CirclePause,
  Clock,
  CloudAlert,
  CloudCheck,
  CloudDownload,
  CloudOff,
  CloudUpload,
  HardDrive,
  type LucideIcon,
  RefreshCw,
  TriangleAlert,
} from 'lucide-react';
import { cn, Spinner } from 'platform-bible-react';

export const SYNC_STRINGS = {
  thisProjectHeading: 'This project (NNB): title bar and editor',
  othersHeading: 'Other projects and resources: toasts',
  project: 'NNB - New Norwegian Bible — Working Draft',
  editorTitle: 'Genesis',
  verse: 'At the very start, God made the sky and the land.',
  sync: 'Sync',
  retry: 'Retry',
  details: 'Details',
  review: 'Review',
  close: 'Close',
  dismiss: 'Dismiss',
  conflictsTitle: 'Sync of {name} ended with conflicts',
  conflictsBody:
    'You and another team member changed the same verses. Their version is in the text; yours is kept in a comment on each verse, so nothing is lost.',
  failedTitle: 'Sync of {name} failed',
  failedBody:
    'The Send/Receive server did not answer. Your changes are safe on this computer and are sent at the next sync.',
  reviewConflicts: 'Review in Comments',
  syncingOther: 'Syncing {name}…',
  syncedOther: '{name} is up to date',
  conflictsOther: '{name} synced with {count} conflicts',
  failedOther: 'Sync of {name} failed',
  gettingResource: 'Getting {name}…',
  gotResource: '{name} is ready',
  failedResource: 'Could not get {name}',
  failedResourceBody: 'The download stopped. Try again when you are online.',
  conflictsCount: '{count} conflicts',
  receivedBanner: 'Changes from Anna were received: Genesis 1:2–5 updated.',
} as const;

export const format = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, String(value)),
    text,
  );

/** The current project's situations, as its Sync button and editor show them. */
export type LocalSituation =
  | 'inSync'
  | 'toSend'
  | 'toReceive'
  | 'toSendAndReceive'
  | 'syncing'
  | 'received'
  | 'conflicts'
  | 'failed'
  | 'offline'
  | 'serverBusy'
  | 'paused'
  | 'localOnly';

export type LocalSituationSpec = {
  /** The situation's name in the story's controls. */
  name: string;
  /** What it means, in the story's controls. */
  note: string;
  icon?: LucideIcon;
  /** The Sync button's label. */
  label: string;
  /** The Sync button's tooltip. */
  tooltip: string;
  /** A dot on the button: there is something to send or receive. */
  hasDot?: boolean;
  tone?: 'warning' | 'destructive' | 'muted';
  /** It stays on the button, and in the editor, until the user opens its details. */
  isSticky?: boolean;
  /** A line across the top of the editor. */
  editorBanner?: { text: string; tone: 'info' | 'warning' | 'destructive' | 'muted' };
};

export const CONFLICT_COUNT = 2;

export const LOCAL_SITUATIONS: Record<LocalSituation, LocalSituationSpec> = {
  inSync: {
    name: 'In sync',
    note: 'Nothing to send or receive.',
    icon: CloudCheck,
    label: 'Synced',
    tooltip: 'In sync with the team · last synced 10:42',
    tone: 'muted',
  },
  toSend: {
    name: 'Changes to send',
    note: 'Edited here since the last sync.',
    icon: CloudUpload,
    label: 'Sync',
    tooltip: 'Your changes are not sent yet',
    hasDot: true,
  },
  toReceive: {
    name: 'Changes to receive',
    note: 'The server has newer changes (known from a check, not a sync).',
    icon: CloudDownload,
    label: 'Sync',
    tooltip: 'The team has changes for you',
    hasDot: true,
  },
  toSendAndReceive: {
    name: 'Both',
    note: 'Changes here and on the server.',
    icon: RefreshCw,
    label: 'Sync',
    tooltip: 'Changes to send, and changes to receive',
    hasDot: true,
  },
  syncing: {
    name: 'Syncing',
    note: 'Started automatically or by the user.',
    label: 'Syncing…',
    tooltip: 'Syncing NNB · 40%',
  },
  received: {
    name: 'Synced, text changed',
    note: 'The sync brought the team’s changes into the open text.',
    icon: CloudCheck,
    label: 'Synced',
    tooltip: 'In sync with the team · last synced just now',
    tone: 'muted',
    editorBanner: { text: SYNC_STRINGS.receivedBanner, tone: 'info' },
  },
  conflicts: {
    name: 'Synced with conflicts',
    note: 'Both sides changed the same verses.',
    icon: TriangleAlert,
    label: format(SYNC_STRINGS.conflictsCount, { count: CONFLICT_COUNT }),
    tooltip: 'The sync ended with conflicts: click for details',
    tone: 'warning',
    isSticky: true,
    editorBanner: {
      text: `${format(SYNC_STRINGS.conflictsTitle, { name: 'NNB' })}: Genesis 1:3, 1:5.`,
      tone: 'warning',
    },
  },
  failed: {
    name: 'Sync failed',
    note: 'Server error, interrupted connection, or another failure.',
    icon: CloudAlert,
    label: 'Sync failed',
    tooltip: 'The last sync failed: click for details',
    tone: 'destructive',
    isSticky: true,
    editorBanner: { text: format(SYNC_STRINGS.failedTitle, { name: 'NNB' }), tone: 'destructive' },
  },
  offline: {
    name: 'Offline',
    note: 'No internet, or internet use is turned off.',
    icon: CloudOff,
    label: 'Offline',
    tooltip: 'Offline: your changes sync when you are back online',
    tone: 'muted',
  },
  serverBusy: {
    name: 'Waiting for the server',
    note: 'Another team member is syncing the project; this sync starts after theirs.',
    icon: Clock,
    label: 'Waiting…',
    tooltip: 'Another team member is syncing NNB. Yours starts when theirs is done.',
    tone: 'muted',
  },
  paused: {
    name: 'Sync paused',
    note: 'The user chose not to sync yet (first run), or automatic sync is off.',
    icon: CirclePause,
    label: 'Sync',
    tooltip: 'Automatic sync is paused: changes are sent only when you sync',
    hasDot: true,
  },
  localOnly: {
    name: 'On this computer only',
    note: 'A project that is not on the Send/Receive server.',
    icon: HardDrive,
    label: 'Not shared',
    tooltip: 'This project is only on this computer, so there is nothing to sync',
    tone: 'muted',
  },
};

export const LOCAL_ORDER: readonly LocalSituation[] = [
  'inSync',
  'toSend',
  'toReceive',
  'toSendAndReceive',
  'syncing',
  'received',
  'conflicts',
  'failed',
  'offline',
  'serverBusy',
  'paused',
  'localOnly',
];

export const TONE_CLASS = {
  muted: 'tw:text-muted-foreground',
  warning: 'tw:text-amber-600 tw:dark:text-amber-400',
  destructive: 'tw:text-destructive',
  info: 'tw:text-foreground',
} as const;

export const BANNER_CLASS = {
  info: 'tw:bg-muted tw:text-foreground',
  muted: 'tw:bg-muted tw:text-muted-foreground',
  warning: 'tw:bg-amber-50 tw:text-amber-900 tw:dark:bg-amber-950 tw:dark:text-amber-100',
  destructive: 'tw:bg-destructive/10 tw:text-destructive',
} as const;

/** The Sync button's classes in `situation`: its tone, and room for the dot. */
export function syncButtonClassName(situation: LocalSituation): string {
  const { tone } = LOCAL_SITUATIONS[situation];
  return cn('tw:relative tw:gap-1.5', tone && TONE_CLASS[tone]);
}

/** What the Sync button shows in `situation`: its icon (a spinner while syncing), label and dot. */
export function SyncButtonFace({ situation }: { situation: LocalSituation }) {
  const spec = LOCAL_SITUATIONS[situation];
  const Icon = spec.icon;
  return (
    <>
      {situation === 'syncing' ? <Spinner className="tw:size-4" /> : Icon && <Icon />}
      {spec.label}
      {spec.hasDot && (
        <span className="tw:absolute tw:end-1 tw:top-1 tw:size-2 tw:rounded-full tw:bg-primary" />
      )}
    </>
  );
}
