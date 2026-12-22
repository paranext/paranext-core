/**
 * The Sync bet: the current project's Send/Receive status in the title bar's Sync button, in each
 * situation of the Sync statuses story (`sync-improvements.stories.tsx`), which the strip's Sync
 * status picks. Clicking the status opens a popover under the button, in one of two versions of the
 * Sync status catalog, which the strip's Status click picks:
 *
 * - 1. As first published: what the situation is, its facts as a list, and the next action at the
 *        bottom.
 * - 7. Pending changes look pending: the action beside the heading; changes not synced yet in a
 *        long-dashed, italic box, and what the last sync did in a "What was synced" table.
 *
 * Sync now and Retry run a sync that ends after a moment; Cancel stops it. Conflicts and failures
 * stay on the button until their popover has been opened: closing it clears them.
 */
import { ArrowDown, ArrowUp, CircleCheck, GitMerge, LoaderCircle } from 'lucide-react';
import { Button, cn, Popover, PopoverContent, PopoverTrigger } from 'platform-bible-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  LOCAL_ORDER,
  LOCAL_SITUATIONS,
  type LocalSituation,
  SyncButtonFace,
  syncButtonClassName,
} from '../../sync-statuses';
import type { CombinedBet } from '../combined-bet.model';
import {
  type DesignOption,
  setDesignOption,
  useDesignOption,
  useIsDesignOptionOffered,
  useOfferedDesignOption,
} from '../combined-design-options';
import { useCombinedEditor } from '../combined-editor.context';
import { onProjectChanged } from '../combined-project-changes';
import { COMBINED_PROJECT_SHORT_NAME } from '../combined-text.data';

const PROJECT = COMBINED_PROJECT_SHORT_NAME;
const COMMENTS_TAB_ID = 'combined-comments-tab';
/** How long a sync started here runs before it ends. */
const SYNC_MS = 2500;

export const SYNC_SITUATION_OPTION: DesignOption = {
  id: 'sync.situation',
  label: 'Sync status',
  question: 'Which situation the current project’s sync is in, as its Sync button shows it.',
  choices: LOCAL_ORDER.map((situation) => ({
    value: situation,
    label: LOCAL_SITUATIONS[situation].name,
  })),
  defaultValue: 'inSync',
};

export const SYNC_CLICK_OPTION: DesignOption = {
  id: 'sync.statusClick',
  label: 'Status click',
  question:
    'What clicking the Sync status shows: the Sync status catalog’s version 1 or its version 7.',
  choices: [
    { value: 'v1', label: '1) As first published' },
    { value: 'v7', label: '7) Pending changes look pending' },
  ],
  defaultValue: 'v1',
};

const isSituation = (value: string): value is LocalSituation =>
  LOCAL_ORDER.some((situation) => situation === value);

const STRINGS = {
  syncNow: 'Sync now',
  cancel: 'Cancel',
  retry: 'Retry',
  later: 'Later',
  ok: 'OK',
  reviewInComments: 'Review in Comments',
  copyDetails: 'Copy details',
  internetSettings: 'Internet settings',
  howToShare: 'How to share it',
  registerProject: 'Register project',
  whatWasSynced: 'What was synced',
  sent: 'Sent',
  received: 'Received',
  from: 'From',
  applied: 'applied',
  notApplied: 'not applied',
  merged: 'merged',
} as const;

/** Which way a running sync goes: v7 names it Sending, Receiving or Syncing. */
type SyncDirection = 'send' | 'receive' | 'both';

const DIRECTION_OF: Partial<Record<LocalSituation, SyncDirection>> = {
  toSend: 'send',
  paused: 'send',
  toReceive: 'receive',
};

/**
 * Where a change to the project takes the status: a project in sync then has changes to send, and
 * one with changes to receive has both. The others already have changes to send, or keep showing
 * what they show (offline, waiting, not shared); a sync running, a conflict or a failure leave
 * changes to send once they are over.
 */
const AFTER_CHANGE: Partial<Record<LocalSituation, LocalSituation>> = {
  inSync: 'toSend',
  received: 'toSend',
  toReceive: 'toSendAndReceive',
};

/** What a popover's buttons do. */
type Actions = {
  syncNow: () => void;
  cancel: () => void;
  close: () => void;
  review: () => void;
  goToVerse: (verse: number) => void;
};

const TONE_TEXT = {
  warning: 'tw:text-amber-600 tw:dark:text-amber-400',
  destructive: 'tw:text-destructive',
} as const;

function Heading({ situation, children }: { situation: LocalSituation; children: ReactNode }) {
  const { tone } = LOCAL_SITUATIONS[situation];
  const Icon = LOCAL_SITUATIONS[situation].icon;
  return (
    <h4
      className={cn(
        'tw:m-0 tw:flex tw:items-center tw:gap-1.5 tw:text-sm tw:font-semibold',
        (tone === 'warning' || tone === 'destructive') && TONE_TEXT[tone],
      )}
    >
      {situation === 'syncing' ? (
        <LoaderCircle className="tw:size-4 tw:animate-spin" />
      ) : (
        Icon && <Icon className="tw:size-4" />
      )}
      {children}
    </h4>
  );
}

/** A Scripture reference in Genesis 1, which moves the project editor there. */
function VerseLink({ verse, actions }: { verse: number; actions: Actions }) {
  return (
    <button
      type="button"
      className="tw:font-medium tw:underline tw:decoration-foreground/40 tw:underline-offset-2 tw:hover:decoration-foreground"
      onClick={() => actions.goToVerse(verse)}
    >
      Genesis 1:{verse}
    </button>
  );
}

// Version 1: the heading, the facts as a list, a note, and the actions at the bottom.

function Facts({ rows }: { rows: readonly [ReactNode, ReactNode][] }) {
  return (
    <dl className="tw:m-0 tw:grid tw:grid-cols-[auto_1fr] tw:gap-x-2.5 tw:gap-y-0.5 tw:text-xs">
      {rows.map(([term, value], index) => (
        // The rows are fixed for each situation.
        // eslint-disable-next-line react/no-array-index-key
        <div key={index} className="tw:contents">
          <dt className="tw:text-muted-foreground">{term}</dt>
          <dd className="tw:m-0 tw:tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="tw:m-0 tw:text-[13px] tw:text-muted-foreground">{children}</p>;
}

function Buttons({ children }: { children: ReactNode }) {
  return <div className="tw:flex tw:flex-wrap tw:justify-end tw:gap-1.5">{children}</div>;
}

function Version1({ situation, actions }: { situation: LocalSituation; actions: Actions }) {
  const syncNow = (
    <Buttons>
      <Button size="sm" onClick={actions.syncNow}>
        {STRINGS.syncNow}
      </Button>
    </Buttons>
  );
  switch (situation) {
    case 'inSync':
    case 'received':
      return (
        <>
          <Heading situation={situation}>In sync with the team</Heading>
          <Facts
            rows={[
              ['Last synced', situation === 'received' ? 'Just now' : 'Today, 10:42'],
              ['Sent', '14 verses'],
              ['Received', '3 verses, from Anna'],
            ]}
          />
          {syncNow}
        </>
      );
    case 'toSend':
      return (
        <>
          <Heading situation={situation}>Changes to send</Heading>
          <Facts
            rows={[
              ['Last synced', 'Today, 09:15'],
              ['Not sent', 'Genesis 1–2 (8 verses)'],
            ]}
          />
          <Note>Your changes are safe on this computer. Sync to share them with the team.</Note>
          {syncNow}
        </>
      );
    case 'toReceive':
      return (
        <>
          <Heading situation={situation}>The team has changes for you</Heading>
          <Facts
            rows={[
              ['Checked', '2 minutes ago'],
              ['Waiting', 'Anna, Bert · Exodus 3'],
            ]}
          />
          {syncNow}
        </>
      );
    case 'toSendAndReceive':
      return (
        <>
          <Heading situation={situation}>Changes to send and receive</Heading>
          <Facts
            rows={[
              ['Not sent', 'Genesis 1–2'],
              ['Waiting', 'Anna · Exodus 3'],
            ]}
          />
          {syncNow}
        </>
      );
    case 'paused':
      return (
        <>
          <Heading situation={situation}>Sync paused</Heading>
          <Facts rows={[['Not sent', 'Genesis 1–2']]} />
          <Note>Automatic sync is off until Paratext restarts. Sync now to send your changes.</Note>
          {syncNow}
        </>
      );
    case 'syncing':
      return (
        <>
          <Heading situation={situation}>Syncing {PROJECT}</Heading>
          <Facts
            rows={[
              ['Step', 'Receiving changes'],
              ['Progress', '40%'],
            ]}
          />
          <Buttons>
            <Button size="sm" variant="outline" onClick={actions.cancel}>
              {STRINGS.cancel}
            </Button>
          </Buttons>
        </>
      );
    case 'conflicts':
      return (
        <>
          <Heading situation={situation}>Sync ended with conflicts</Heading>
          <Facts
            rows={[
              [<VerseLink key="3" verse={3} actions={actions} />, 'You and Anna'],
              [<VerseLink key="5" verse={5} actions={actions} />, 'You and Anna'],
            ]}
          />
          <Note>Anna’s version is in the text; yours is kept in a comment on each verse.</Note>
          <Buttons>
            <Button size="sm" variant="outline" onClick={actions.close}>
              {STRINGS.later}
            </Button>
            <Button size="sm" onClick={actions.review}>
              {STRINGS.reviewInComments}
            </Button>
          </Buttons>
        </>
      );
    case 'failed':
      return (
        <>
          <Heading situation={situation}>Sync failed</Heading>
          <Facts
            rows={[
              ['When', 'Today, 10:50'],
              ['Why', 'The server did not answer'],
            ]}
          />
          <Note>Your changes are safe on this computer.</Note>
          <Buttons>
            <Button size="sm" variant="outline" onClick={actions.close}>
              {STRINGS.copyDetails}
            </Button>
            <Button size="sm" onClick={actions.syncNow}>
              {STRINGS.retry}
            </Button>
          </Buttons>
        </>
      );
    case 'offline':
      return (
        <>
          <Heading situation={situation}>You are offline</Heading>
          <Facts rows={[['Not sent', 'Genesis 1–2']]} />
          <Note>Your changes sync when you are back online.</Note>
          <Buttons>
            <Button size="sm" variant="outline" onClick={actions.close}>
              {STRINGS.internetSettings}
            </Button>
          </Buttons>
        </>
      );
    case 'serverBusy':
      return (
        <>
          <Heading situation={situation}>Waiting for the server</Heading>
          <Facts
            rows={[
              ['Syncing now', 'Anna'],
              ['Since', '1 minute'],
            ]}
          />
          <Note>Your sync starts when theirs is done.</Note>
          <Buttons>
            <Button size="sm" variant="outline" onClick={actions.cancel}>
              {STRINGS.cancel}
            </Button>
          </Buttons>
        </>
      );
    case 'localOnly':
    default:
      return (
        <>
          <Heading situation={situation}>Only on this computer</Heading>
          <Facts rows={[['Project', PROJECT]]} />
          <Note>
            Nobody else can see this project. An administrator can put it on the Send/Receive
            server.
          </Note>
          <Buttons>
            <Button size="sm" variant="outline" onClick={actions.close}>
              {STRINGS.howToShare}
            </Button>
          </Buttons>
        </>
      );
  }
}

// Version 7: the action beside the heading; pending changes in a long-dashed, italic box.

function HeadRow({
  situation,
  title,
  action,
}: {
  situation: LocalSituation;
  title: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
      <Heading situation={situation}>{title}</Heading>
      {action}
    </div>
  );
}

/** One kind of change: what it is, which, and who made it. */
type Change = { kind: string; what: string; from?: string };

const TO_SEND: readonly Change[] = [
  { kind: 'Text', what: 'Genesis 1–2' },
  { kind: 'Comments', what: '2' },
  { kind: 'Settings', what: 'Book names' },
];

const TO_RECEIVE: readonly Change[] = [
  { kind: 'Text', what: 'Exodus 3', from: 'Anna' },
  { kind: 'Comments', what: '3', from: 'Anna, Bert' },
  { kind: 'Team layout', what: 'Changed', from: 'Bert' },
];

/** Changes not synced yet: long-dashed and italic, so they read as provisional. */
function Pending({
  changes,
  direction,
}: {
  changes: readonly Change[];
  direction?: 'up' | 'down';
}) {
  const Arrow = direction === 'down' ? ArrowDown : ArrowUp;
  return (
    <div
      className={cn(
        'tw:relative tw:grid tw:items-baseline tw:gap-x-2 tw:gap-y-1 tw:rounded-md tw:bg-muted/50 tw:px-2.5 tw:py-2 tw:text-[13px]',
        direction ? 'tw:grid-cols-[16px_auto_1fr_auto]' : 'tw:grid-cols-[auto_1fr_auto]',
      )}
    >
      <svg
        aria-hidden
        className="tw:pointer-events-none tw:absolute tw:inset-0 tw:size-full tw:overflow-visible tw:text-muted-foreground"
      >
        <rect
          x="0.75"
          y="0.75"
          rx="6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="7 5"
          style={{ width: 'calc(100% - 1.5px)', height: 'calc(100% - 1.5px)' }}
        />
      </svg>
      {direction && (
        <Arrow className="tw:row-span-3 tw:mt-0.5 tw:size-3.5 tw:self-start tw:text-muted-foreground" />
      )}
      {changes.map((change) => (
        <div key={change.kind} className="tw:contents">
          <span className="tw:text-muted-foreground">{change.kind}</span>
          <span className="tw:min-w-0 tw:italic">{change.what}</span>
          <span className="tw:text-end tw:text-xs tw:text-muted-foreground">{change.from}</span>
        </div>
      ))}
    </div>
  );
}

const SYNCED_ROWS: readonly { kind: string; sent: string; received: string; from: string }[] = [
  { kind: 'Text', sent: 'Genesis 1–2', received: 'Exodus 3', from: 'Anna' },
  { kind: 'Comments', sent: '2', received: '3', from: 'Anna, Bert' },
  { kind: 'Settings', sent: 'Book names', received: '—', from: '' },
  { kind: 'Team layout', sent: '—', received: 'Changed', from: 'Bert' },
];

/** What the last sync did, folded away: a plain, solid table once the changes have synced. */
function WhatWasSynced({ isOpen = false }: { isOpen?: boolean }) {
  return (
    <details open={isOpen} className="tw:border-t tw:pt-1.5">
      <summary className="tw:cursor-pointer tw:text-[13px] tw:font-medium">
        {STRINGS.whatWasSynced}
      </summary>
      <table className="tw:mt-1.5 tw:w-full tw:table-fixed tw:border-collapse tw:text-xs">
        <colgroup>
          <col className="tw:w-[24%]" />
          <col className="tw:w-[28%]" />
          <col className="tw:w-[28%]" />
          <col className="tw:w-[20%]" />
        </colgroup>
        <thead>
          <tr className="tw:text-[11px] tw:tracking-wide tw:text-muted-foreground tw:uppercase">
            <th aria-label="Kind" />
            <th scope="col" className="tw:py-1 tw:text-start tw:font-medium">
              {STRINGS.sent}
            </th>
            <th scope="col" className="tw:py-1 tw:text-start tw:font-medium">
              {STRINGS.received}
            </th>
            <th scope="col" className="tw:py-1 tw:text-start tw:font-medium">
              {STRINGS.from}
            </th>
          </tr>
        </thead>
        <tbody>
          {SYNCED_ROWS.map((row) => (
            <tr key={row.kind} className="tw:border-t tw:align-top">
              <th
                scope="row"
                className="tw:py-1 tw:pe-1.5 tw:text-start tw:font-medium tw:text-muted-foreground"
              >
                {row.kind}
              </th>
              <td className="tw:py-1 tw:pe-1.5">{row.sent}</td>
              <td className="tw:py-1 tw:pe-1.5">{row.received}</td>
              <td className="tw:py-1 tw:text-muted-foreground">{row.from}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** The conflict list's marks: whose change is in the text, whose is not, and merged ones. */
function Who({ mark, children }: { mark: 'applied' | 'notApplied' | 'merged'; children: string }) {
  let icon = <CircleCheck className="tw:size-3.5 tw:text-green-700 tw:dark:text-green-400" />;
  if (mark === 'notApplied')
    icon = (
      <CircleCheck className="tw:size-3.5 tw:text-muted-foreground tw:[stroke-dasharray:3_3]" />
    );
  if (mark === 'merged') icon = <GitMerge className="tw:size-3.5 tw:text-primary" />;
  return (
    <span className="tw:inline-flex tw:items-center tw:gap-1" title={STRINGS[mark]}>
      {icon}
      {children}
    </span>
  );
}

function Version7({
  situation,
  direction,
  actions,
}: {
  situation: LocalSituation;
  direction: SyncDirection;
  actions: Actions;
}) {
  const syncNow = (isPrimary: boolean) => (
    <Button size="sm" variant={isPrimary ? 'default' : 'outline'} onClick={actions.syncNow}>
      {STRINGS.syncNow}
    </Button>
  );
  const line = (text: ReactNode) => <p className="tw:m-0 tw:text-[13px]">{text}</p>;
  switch (situation) {
    case 'inSync':
    case 'received':
      return (
        <>
          <HeadRow situation={situation} title="Up to date" action={syncNow(false)} />
          {line(situation === 'received' ? 'Last synced just now.' : 'Last synced today at 10:42.')}
          <WhatWasSynced isOpen={situation === 'received'} />
        </>
      );
    case 'toSend':
      return (
        <>
          <HeadRow situation={situation} title="Changes to send" action={syncNow(true)} />
          <Pending changes={TO_SEND} />
        </>
      );
    case 'paused':
      return (
        <>
          <HeadRow situation={situation} title="Changes to send" action={syncNow(true)} />
          <Pending changes={TO_SEND} />
          <Note>Automatic sync is off until Paratext restarts.</Note>
        </>
      );
    case 'toReceive':
      return (
        <>
          <HeadRow situation={situation} title="Incoming changes" action={syncNow(true)} />
          <Pending changes={TO_RECEIVE} />
        </>
      );
    case 'toSendAndReceive':
      return (
        <>
          <HeadRow situation={situation} title="Changes to sync" action={syncNow(true)} />
          <Pending changes={TO_SEND} direction="up" />
          <Pending changes={TO_RECEIVE} direction="down" />
        </>
      );
    case 'syncing': {
      let title = 'Syncing';
      if (direction === 'send') title = 'Sending';
      if (direction === 'receive') title = 'Receiving';
      return (
        <>
          <HeadRow
            situation={situation}
            title={title}
            action={
              <Button size="sm" variant="outline" onClick={actions.cancel}>
                {STRINGS.cancel}
              </Button>
            }
          />
          <div className="tw:h-1 tw:overflow-hidden tw:rounded-full tw:bg-muted">
            <div className="tw:h-full tw:w-2/5 tw:bg-foreground" />
          </div>
        </>
      );
    }
    case 'conflicts':
      return (
        <>
          <HeadRow situation={situation} title="2 conflicts to look at" />
          <div className="tw:flex tw:flex-wrap tw:gap-2.5 tw:text-xs tw:text-muted-foreground">
            <Who mark="applied">{STRINGS.applied}</Who>
            <Who mark="notApplied">{STRINGS.notApplied}</Who>
            <Who mark="merged">{STRINGS.merged}</Who>
          </div>
          <div className="tw:flex tw:justify-between tw:gap-2.5 tw:text-[13px]">
            <VerseLink verse={3} actions={actions} />
            <span className="tw:inline-flex tw:gap-2.5">
              <Who mark="applied">Anna</Who>
              <Who mark="notApplied">You</Who>
            </span>
          </div>
          <div className="tw:flex tw:justify-between tw:gap-2.5 tw:text-[13px]">
            <VerseLink verse={5} actions={actions} />
            <Who mark="merged">Anna, You</Who>
          </div>
          <WhatWasSynced />
          <Buttons>
            <Button size="sm" variant="outline" onClick={actions.close}>
              {STRINGS.ok}
            </Button>
            <Button size="sm" onClick={actions.review}>
              {STRINGS.reviewInComments}
            </Button>
          </Buttons>
        </>
      );
    case 'failed':
      return (
        <>
          <HeadRow
            situation={situation}
            title="Could not sync"
            action={
              <Button size="sm" onClick={actions.syncNow}>
                {STRINGS.retry}
              </Button>
            }
          />
          {line('The server did not answer.')}
        </>
      );
    case 'offline':
      return (
        <>
          <HeadRow situation={situation} title="Offline" />
          {line('Your changes sync when you are back online.')}
        </>
      );
    case 'serverBusy':
      return (
        <>
          <HeadRow
            situation={situation}
            title="Waiting for Anna"
            action={
              <Button size="sm" variant="outline" onClick={actions.cancel}>
                {STRINGS.cancel}
              </Button>
            }
          />
          {line(`Anna is currently syncing ${PROJECT}. Your sync will start afterwards.`)}
        </>
      );
    case 'localOnly':
    default:
      return (
        <>
          <HeadRow
            situation={situation}
            title="Not registered"
            action={
              <Button size="sm" onClick={actions.close}>
                {STRINGS.registerProject}
              </Button>
            }
          />
          {line('Register this project to share it with a team.')}
        </>
      );
  }
}

/**
 * The title bar's Sync button in the strip's situation, opening the strip's version of the popover.
 * In a story whose strip does not offer the options, it starts in sync, keeps its situation to
 * itself and opens version 1.
 */
function SyncStatus() {
  const isSituationOffered = useIsDesignOptionOffered(SYNC_SITUATION_OPTION);
  const chosen = useDesignOption(SYNC_SITUATION_OPTION);
  const [ownSituation, setOwnSituation] = useState<LocalSituation>('inSync');
  const shown = isSituationOffered ? chosen : ownSituation;
  const situation: LocalSituation = isSituation(shown) ? shown : 'inSync';
  const version = useOfferedDesignOption(SYNC_CLICK_OPTION);
  const { activateTab, navigateToVerse } = useCombinedEditor();
  const [isOpen, setIsOpen] = useState(false);
  const [direction, setDirection] = useState<SyncDirection>('both');
  // A sync started here: the situation it started from, to go back to on Cancel, and its timer.
  const runRef = useRef<{ from: LocalSituation; timer: ReturnType<typeof setTimeout> } | undefined>(
    undefined,
  );
  const setSituation = (next: LocalSituation) =>
    isSituationOffered ? setDesignOption(SYNC_SITUATION_OPTION.id, next) : setOwnSituation(next);
  // Picking another situation in the strip drops a sync started here.
  useEffect(() => {
    if (situation === 'syncing' || !runRef.current) return;
    clearTimeout(runRef.current.timer);
    runRef.current = undefined;
  }, [situation]);
  useEffect(() => () => clearTimeout(runRef.current?.timer), []);
  // A change made while the status cannot show it (a sync running, a conflict or a failure shown),
  // for the status to show once that is over.
  const hasUnshownChangeRef = useRef(false);
  const latestRef = useRef({ situation, setSituation });
  latestRef.current = { situation, setSituation };
  useEffect(
    () =>
      onProjectChanged(() => {
        const { situation: now, setSituation: show } = latestRef.current;
        const next = AFTER_CHANGE[now];
        if (next) show(next);
        else if (now === 'syncing' || LOCAL_SITUATIONS[now].isSticky)
          hasUnshownChangeRef.current = true;
      }),
    [],
  );
  /** `next`, or where an unshown change takes it, which it then shows. */
  const withUnshownChange = (next: LocalSituation): LocalSituation => {
    if (!hasUnshownChangeRef.current) return next;
    hasUnshownChangeRef.current = false;
    return AFTER_CHANGE[next] ?? next;
  };

  const close = () => {
    setIsOpen(false);
    // Opening a conflict or a failure is what clears it: its outcome has been seen.
    if (LOCAL_SITUATIONS[situation].isSticky) setSituation(withUnshownChange('inSync'));
  };
  const actions: Actions = {
    syncNow: () => {
      const willReceive = situation !== 'toSend' && situation !== 'paused';
      setDirection(DIRECTION_OF[situation] ?? 'both');
      const timer = setTimeout(() => {
        runRef.current = undefined;
        // Changes made during the sync are left to send.
        latestRef.current.setSituation(withUnshownChange(willReceive ? 'received' : 'inSync'));
      }, SYNC_MS);
      runRef.current = { from: situation, timer };
      setSituation('syncing');
    },
    cancel: () => {
      const from = runRef.current?.from ?? 'toSend';
      clearTimeout(runRef.current?.timer);
      runRef.current = undefined;
      // A wait for the server cancelled leaves the changes unsent.
      setSituation(withUnshownChange(situation === 'serverBusy' ? 'toSend' : from));
      setIsOpen(false);
    },
    close,
    review: () => {
      close();
      activateTab(COMMENTS_TAB_ID);
    },
    goToVerse: (verse) => {
      setIsOpen(false);
      navigateToVerse(verse);
    },
  };
  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        if (open) setIsOpen(true);
        else close();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          data-sync-situation={situation}
          className={syncButtonClassName(situation)}
        >
          <SyncButtonFace situation={situation} />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className={cn(
          'tw:flex tw:flex-col tw:gap-2 tw:p-3 tw:text-sm',
          version === 'v7' ? 'tw:w-[22rem]' : 'tw:w-80',
        )}
      >
        {version === 'v7' ? (
          <Version7 situation={situation} direction={direction} actions={actions} />
        ) : (
          <Version1 situation={situation} actions={actions} />
        )}
      </PopoverContent>
    </Popover>
  );
}

export const syncBet: CombinedBet = {
  id: 'sync',
  name: 'Sync',
  description:
    'The title bar’s Sync button shows the project’s Send/Receive status. Pick a situation with the strip’s Sync status, and click the button to see the details and the next action; the strip’s Status click switches between the Sync status catalog’s version 1 (As first published) and version 7 (Pending changes look pending). Sync now and Retry run a short sync; a conflict or a failure stays on the button until its details have been opened.',
  tabs: [],
  initialActiveTabIds: [],
  titleBarSync: <SyncStatus />,
  designOptions: [SYNC_SITUATION_OPTION, SYNC_CLICK_OPTION],
};
