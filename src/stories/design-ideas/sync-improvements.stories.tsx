/*
 * Design-ideas story: Send/Receive statuses in Simple mode, and where each one shows.
 *
 * The rule: the current project's sync shows where the project is, in the title bar's Sync button
 * and in the project's editor. Any other sync (another project, synced when the user switches to it
 * or from Home) and any resource download shows in a toast at the bottom center. Either way, a sync
 * that ended with conflicts, or failed, stays on screen until the user looks at it, and clicking it
 * opens the details.
 *
 * The window is a stand-in: only the title bar's Sync button, the editor and the toasts take part.
 */

import type { Meta, StoryObj } from '@storybook/react-webpack5';
import { CircleAlert, TriangleAlert, X } from 'lucide-react';
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Sonner,
  sonner,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { useEffect, useState } from 'react';
import { ParatextProjectLogo } from './paratext-project-logo.component';
import {
  BANNER_CLASS,
  CONFLICT_COUNT,
  format,
  LOCAL_ORDER,
  LOCAL_SITUATIONS,
  type LocalSituation,
  SYNC_STRINGS as STRINGS,
  SyncButtonFace,
  syncButtonClassName,
} from './sync-statuses';

/** What a details dialog shows: a sync's conflicts or its failure. */
type Details = { kind: 'conflicts' | 'failed'; name: string };

function DetailsDialog({
  details,
  onClose,
  onRetry,
}: {
  details: Details | undefined;
  onClose: () => void;
  onRetry: () => void;
}) {
  const isConflicts = details?.kind === 'conflicts';
  const name = details?.name ?? '';
  return (
    <Dialog open={details !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {format(isConflicts ? STRINGS.conflictsTitle : STRINGS.failedTitle, { name })}
          </DialogTitle>
          <DialogDescription>
            {isConflicts ? STRINGS.conflictsBody : STRINGS.failedBody}
          </DialogDescription>
        </DialogHeader>
        {isConflicts && (
          <ul className="tw:flex tw:flex-col tw:gap-1 tw:text-sm">
            <li>Genesis 1:3 — you and Anna both changed this verse</li>
            <li>Genesis 1:5 — you and Anna both changed this verse</li>
          </ul>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {STRINGS.close}
          </Button>
          <Button onClick={onRetry}>{isConflicts ? STRINGS.reviewConflicts : STRINGS.retry}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The title bar's Sync button, in the current project's situation. */
function SyncButton({
  situation,
  onOpenDetails,
}: {
  situation: LocalSituation;
  onOpenDetails: () => void;
}) {
  const spec = LOCAL_SITUATIONS[situation];
  const button = (
    <Button
      variant="ghost"
      size="sm"
      className={syncButtonClassName(situation)}
      onClick={spec.isSticky ? onOpenDetails : undefined}
    >
      <SyncButtonFace situation={situation} />
    </Button>
  );
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="bottom">{spec.tooltip}</TooltipContent>
    </Tooltip>
  );
}

/** The project's editor, with a line across its top for what the sync means for the open text. */
function Editor({
  situation,
  onOpenDetails,
  onDismiss,
}: {
  situation: LocalSituation;
  onOpenDetails: () => void;
  onDismiss: () => void;
}) {
  const spec = LOCAL_SITUATIONS[situation];
  const banner = spec.editorBanner;
  return (
    <div className="tw:relative tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:bg-background">
      {/* Syncing: a thin progress line under the editor's toolbar, as the text may change. */}
      {situation === 'syncing' && (
        <div className="tw:h-0.5 tw:w-full tw:bg-muted">
          <div className="tw:h-full tw:w-2/5 tw:bg-primary" />
        </div>
      )}
      {banner && (
        <div
          role="status"
          className={cn(
            'tw:flex tw:items-center tw:gap-2 tw:px-4 tw:py-2 tw:text-sm',
            BANNER_CLASS[banner.tone],
          )}
        >
          {banner.tone === 'warning' && <TriangleAlert className="tw:size-4 tw:shrink-0" />}
          {banner.tone === 'destructive' && <CircleAlert className="tw:size-4 tw:shrink-0" />}
          <span className="tw:min-w-0 tw:flex-1">{banner.text}</span>
          {spec.isSticky ? (
            <Button size="sm" variant="outline" className="tw:h-7" onClick={onOpenDetails}>
              {situation === 'conflicts' ? STRINGS.review : STRINGS.details}
            </Button>
          ) : (
            <Button
              size="icon"
              variant="ghost"
              className="tw:size-7"
              aria-label={STRINGS.dismiss}
              onClick={onDismiss}
            >
              <X />
            </Button>
          )}
        </div>
      )}
      <div className="tw:flex tw:flex-col tw:gap-3 tw:px-10 tw:py-6 tw:font-serif tw:text-lg tw:leading-loose">
        <h2 className="tw:text-center tw:font-bold">{STRINGS.editorTitle}</h2>
        <p>
          <span className="tw:me-1 tw:text-2xl tw:font-bold">1</span>
          {STRINGS.verse}
        </p>
      </div>
    </div>
  );
}

/** An event for another project or a resource: it shows in a toast, never in the title bar. */
type OtherEvent = {
  name: string;
  note: string;
  run: (openDetails: (details: Details) => void) => void;
};

const STEP_MS = 1800;

const OTHER_EVENTS: readonly OtherEvent[] = [
  {
    name: 'Switch to HNF: it syncs',
    note: 'Ends quietly: the toast goes after a few seconds.',
    run: () => {
      const id = sonner.loading(format(STRINGS.syncingOther, { name: 'HNF' }));
      setTimeout(
        () => sonner.success(format(STRINGS.syncedOther, { name: 'HNF' }), { id }),
        STEP_MS,
      );
    },
  },
  {
    name: 'Sync MRSYR from Home: conflicts',
    note: 'The toast stays, with Review.',
    run: (openDetails) => {
      const id = sonner.loading(format(STRINGS.syncingOther, { name: 'MRSYR' }));
      setTimeout(
        () =>
          sonner.warning(format(STRINGS.conflictsOther, { name: 'MRSYR', count: CONFLICT_COUNT }), {
            id,
            duration: Infinity,
            closeButton: true,
            action: {
              label: STRINGS.review,
              onClick: () => openDetails({ kind: 'conflicts', name: 'MRSYR' }),
            },
          }),
        STEP_MS,
      );
    },
  },
  {
    name: 'Sync TPTS from Home: fails',
    note: 'The toast stays, with Details.',
    run: (openDetails) => {
      const id = sonner.loading(format(STRINGS.syncingOther, { name: 'TPTS' }));
      setTimeout(
        () =>
          sonner.error(format(STRINGS.failedOther, { name: 'TPTS' }), {
            id,
            duration: Infinity,
            closeButton: true,
            action: {
              label: STRINGS.details,
              onClick: () => openDetails({ kind: 'failed', name: 'TPTS' }),
            },
          }),
        STEP_MS,
      );
    },
  },
  {
    name: 'Get the resource ESV',
    note: 'Ends quietly.',
    run: () => {
      const id = sonner.loading(format(STRINGS.gettingResource, { name: 'ESV' }));
      setTimeout(
        () => sonner.success(format(STRINGS.gotResource, { name: 'ESV' }), { id }),
        STEP_MS,
      );
    },
  },
  {
    name: 'Get the resource NIV11: fails',
    note: 'The toast stays, with Retry.',
    run: () => {
      const id = sonner.loading(format(STRINGS.gettingResource, { name: 'NIV11' }));
      setTimeout(
        () =>
          sonner.error(format(STRINGS.failedResource, { name: 'NIV11' }), {
            id,
            description: STRINGS.failedResourceBody,
            duration: Infinity,
            closeButton: true,
            action: { label: STRINGS.retry, onClick: () => {} },
          }),
        STEP_MS,
      );
    },
  },
];

function SyncStatusesStory({ initialSituation = 'inSync' }: { initialSituation?: LocalSituation }) {
  const [situation, setSituation] = useState<LocalSituation>(initialSituation);
  const [details, setDetails] = useState<Details>();
  useEffect(() => setSituation(initialSituation), [initialSituation]);
  const openLocalDetails = () =>
    setDetails({ kind: situation === 'conflicts' ? 'conflicts' : 'failed', name: 'NNB' });
  // Looking at the details is what clears a sticky status: the sync's outcome has been seen.
  const closeDetails = () => {
    if (details?.name === 'NNB') setSituation('inSync');
    setDetails(undefined);
  };
  return (
    <TooltipProvider>
      <div className="tw:flex tw:min-h-screen tw:flex-wrap tw:gap-6 tw:bg-muted/40 tw:p-6">
        <div className="tw:flex tw:w-80 tw:flex-col tw:gap-5">
          <section className="tw:flex tw:flex-col tw:gap-1.5">
            <h3 className="tw:text-sm tw:font-semibold">{STRINGS.thisProjectHeading}</h3>
            {LOCAL_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={situation === key}
                onClick={() => setSituation(key)}
                className={cn(
                  'tw:flex tw:flex-col tw:rounded-md tw:border tw:px-3 tw:py-1.5 tw:text-start tw:text-sm',
                  situation === key ? 'tw:border-primary tw:bg-background' : 'tw:bg-background/60',
                )}
              >
                <span className="tw:font-medium">{LOCAL_SITUATIONS[key].name}</span>
                <span className="tw:text-xs tw:text-muted-foreground">
                  {LOCAL_SITUATIONS[key].note}
                </span>
              </button>
            ))}
          </section>
          <section className="tw:flex tw:flex-col tw:gap-1.5">
            <h3 className="tw:text-sm tw:font-semibold">{STRINGS.othersHeading}</h3>
            {OTHER_EVENTS.map((event) => (
              <button
                key={event.name}
                type="button"
                onClick={() => event.run(setDetails)}
                className="tw:flex tw:flex-col tw:rounded-md tw:border tw:bg-background/60 tw:px-3 tw:py-1.5 tw:text-start tw:text-sm tw:hover:bg-background"
              >
                <span className="tw:font-medium">{event.name}</span>
                <span className="tw:text-xs tw:text-muted-foreground">{event.note}</span>
              </button>
            ))}
          </section>
        </div>
        {/* The stand-in window: the title bar, and the project's editor. */}
        <div className="tw:flex tw:h-[560px] tw:min-w-0 tw:flex-1 tw:basis-[640px] tw:flex-col tw:overflow-hidden tw:rounded-lg tw:border tw:bg-background tw:shadow-xl">
          <div className="tw:flex tw:h-12 tw:shrink-0 tw:items-center tw:gap-3 tw:border-b tw:bg-muted/50 tw:px-3">
            <ParatextProjectLogo isEditable size={22} />
            <span className="tw:text-sm tw:font-medium">Paratext</span>
            <span className="tw:text-sm tw:font-medium">Help</span>
            <span className="tw:mx-auto tw:truncate tw:text-sm">{STRINGS.project}</span>
            <SyncButton situation={situation} onOpenDetails={openLocalDetails} />
          </div>
          <Editor
            situation={situation}
            onOpenDetails={openLocalDetails}
            onDismiss={() => setSituation('inSync')}
          />
        </div>
      </div>
      <DetailsDialog
        details={details}
        onClose={closeDetails}
        onRetry={() => {
          if (details?.name === 'NNB' && details.kind === 'failed') setSituation('syncing');
          else closeDetails();
          setDetails(undefined);
        }}
      />
      <Sonner position="bottom-center" />
    </TooltipProvider>
  );
}

const meta: Meta<typeof SyncStatusesStory> = {
  title: 'Design ideas/Sync improvements',
  component: SyncStatusesStory,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
  argTypes: {
    initialSituation: { control: 'select', options: LOCAL_ORDER },
  },
};
export default meta;

type Story = StoryObj<typeof SyncStatusesStory>;

/**
 * Each situation of the current project, in its title bar Sync button and its editor, and the
 * toasts for other projects and resources.
 */
export const SyncStatuses: Story = { name: 'Sync statuses' };
