/*
 * Design-ideas story: the conflict note a sync leaves in Comments, as PT-4625 specifies it.
 *
 * - The note is assigned to the user whose sync made it, so they can act on it.
 * - Only someone who may decide (an administrator, or the assigned user with edit rights on the
 *   chapter) is asked to choose; everyone else sees a static list with the current version marked.
 * - The decision is not final: it can be reopened and changed, until the verse changes otherwise.
 * - Once the verse has changed since the conflict, there is no choice left; the note says so.
 * - Conflicts Paratext resolved itself (duplicate verses and the like) never ask for a choice.
 * - The summary always says "Current:", never "Kept".
 */

import type { Meta, StoryObj } from '@storybook/react-webpack5';
import { ChevronDown, ChevronRight, CircleCheck, Pencil, TriangleAlert } from 'lucide-react';
import { Button, cn, Label, RadioGroup, RadioGroupItem } from 'platform-bible-react';
import { Fragment, useEffect, useState } from 'react';

const STRINGS = {
  conflict: 'Conflict',
  choose: 'Choose which change to keep.',
  conflictingChanges: 'Conflicting changes',
  resolvedAutomatically: 'resolved automatically',
  current: 'Current:',
  combine: 'Combine',
  saveAndResolve: 'Save & resolve',
  reopen: 'Reopen to choose which change to keep.',
  changedSince:
    'The verse has changed since this conflict was recorded. To change it, edit the text.',
  mergedItself:
    'Paratext merged this itself (duplicate verse number). To change it, edit the text.',
  history: 'History',
  systemKept: 'Paratext kept change A automatically',
  resolvedKeeping: '{who} resolved the note, keeping {choice} — {date}',
  assignedTo: 'Assigned to {who}',
  you: 'You',
  today: 'today',
  editVerse: 'Someone edits the verse',
  resolve: 'Resolve',
  viewer: 'Who is looking',
  situation: 'What has happened',
} as const;

/** A piece of a verse: plain text, or a change from one text to another. */
type Segment = string | { from: string; to: string };

const VERSE_REF = 'Exodus 6:2';
const CHANGE_A: readonly Segment[] = [
  'God spoke to Moses and said to him, “I am the ',
  { from: 'LORD', to: 'Lord' },
  '.”',
];
const CHANGE_B: readonly Segment[] = [
  'God spoke to Moses and ',
  { from: 'said', to: 'declared' },
  ' to him, “I am the LORD.”',
];
const COMBINED: readonly Segment[] = [
  'God spoke to Moses and ',
  { from: 'said', to: 'declared' },
  ' to him, “I am the ',
  { from: 'LORD', to: 'Lord' },
  '.”',
];
const EDITED_SINCE: readonly Segment[] = [
  'God spoke to Moses and Aaron and said to them, “I am the LORD.”',
];

type Choice = 'A' | 'B' | 'combine';
const CHOICE_ORDER: readonly Choice[] = ['A', 'B', 'combine'];
// A is the team member's change the sync brought in; B is the change made on this computer, by the
// user the note is assigned to.
const CHOICES: Record<Choice, { label: string; segments: readonly Segment[] }> = {
  A: { label: 'A', segments: CHANGE_A },
  B: { label: 'B', segments: CHANGE_B },
  combine: { label: STRINGS.combine, segments: COMBINED },
};

type Viewer = 'assigned' | 'admin' | 'noEditRights';
const VIEWER_ORDER: readonly Viewer[] = ['assigned', 'admin', 'noEditRights'];
const VIEWERS: Record<Viewer, string> = {
  assigned: 'You: assigned, with edit rights',
  admin: 'An administrator',
  noEditRights: 'A team member without edit rights',
};

type Situation = 'open' | 'resolved' | 'changedSince' | 'automatic';
const SITUATION_ORDER: readonly Situation[] = ['open', 'resolved', 'changedSince', 'automatic'];
const SITUATIONS: Record<Situation, string> = {
  open: 'Open: nobody has decided',
  resolved: 'Resolved',
  changedSince: 'The verse changed since',
  automatic: 'Resolved by Paratext (duplicate verse)',
};

function Verse({ segments, hasDiff = true }: { segments: readonly Segment[]; hasDiff?: boolean }) {
  return (
    <span dir="auto">
      {/* Keyed by content: a verse's pieces are distinct and never reorder. */}
      {segments.map((segment) =>
        typeof segment === 'string' ? (
          <Fragment key={segment}>{segment}</Fragment>
        ) : (
          <Fragment key={`${segment.from}→${segment.to}`}>
            {hasDiff && (
              <del className="tw:text-muted-foreground tw:decoration-destructive">
                {segment.from}
              </del>
            )}
            <ins className="tw:rounded-sm tw:bg-primary/10 tw:no-underline">{segment.to}</ins>
          </Fragment>
        ),
      )}
    </span>
  );
}

/** The conflict note, as Comments shows it: its summary, and its details when expanded. */
function ConflictNote({
  viewer,
  situation,
  decision,
  onDecide,
  onReopen,
}: {
  viewer: Viewer;
  situation: Situation;
  /** What was decided, if anything; Paratext's own pick is A. */
  decision: Choice | undefined;
  onDecide: (choice: Choice) => void;
  onReopen: () => void;
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const canDecide = viewer !== 'noEditRights';
  const assignee = viewer === 'assigned' ? STRINGS.you : 'Bert';
  const authorOf = (choice: Choice) => {
    if (choice === 'A') return 'Anna';
    return choice === 'B' ? assignee : `Anna, ${assignee}`;
  };
  const isLive = canDecide && situation === 'open';
  const [selected, setSelected] = useState<Choice>(decision ?? 'A');
  useEffect(() => setSelected(decision ?? 'A'), [decision, situation]);
  const kept = decision ?? 'A';
  let current: readonly Segment[] = CHOICES[kept].segments;
  if (situation === 'changedSince') current = EDITED_SINCE;
  const hasCurrentDiff = situation !== 'changedSince';
  return (
    <article className="tw:flex tw:w-[440px] tw:flex-col tw:rounded-lg tw:border tw:bg-background tw:text-sm tw:shadow-sm">
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((expanded) => !expanded)}
        className="tw:flex tw:flex-col tw:gap-1 tw:px-4 tw:py-3 tw:text-start"
      >
        <span className="tw:flex tw:items-center tw:gap-2">
          {isExpanded ? (
            <ChevronDown className="tw:size-4" />
          ) : (
            <ChevronRight className="tw:size-4" />
          )}
          <TriangleAlert className="tw:size-4 tw:text-amber-600" />
          <span className="tw:font-medium">
            {STRINGS.conflict}
            {isLive && <span className="tw:font-normal"> · {STRINGS.choose}</span>}
          </span>
          <span className="tw:ms-auto tw:text-xs tw:text-muted-foreground">{VERSE_REF}</span>
        </span>
        <span className="tw:ps-6">
          <span className="tw:text-muted-foreground">{STRINGS.current} </span>
          <Verse segments={current} hasDiff={hasCurrentDiff} />
        </span>
        <span className="tw:ps-6 tw:text-xs tw:text-muted-foreground">
          {STRINGS.assignedTo.replace('{who}', assignee)}
        </span>
      </button>
      {isExpanded && (
        <div className="tw:flex tw:flex-col tw:gap-3 tw:border-t tw:px-4 tw:py-3">
          <div className="tw:font-medium">
            {STRINGS.conflictingChanges}
            {isLive && <span className="tw:font-normal"> · {STRINGS.choose}</span>}
            {situation === 'automatic' && (
              <span className="tw:font-normal"> · {STRINGS.resolvedAutomatically}</span>
            )}
          </div>
          {isLive ? (
            <RadioGroup
              value={selected}
              onValueChange={(value) =>
                setSelected(value === 'B' || value === 'combine' ? value : 'A')
              }
              className="tw:gap-2"
            >
              {CHOICE_ORDER.map((choice) => (
                <div key={choice} className="tw:flex tw:items-start tw:gap-2">
                  <RadioGroupItem value={choice} id={`choice-${choice}`} className="tw:mt-0.5" />
                  <Label htmlFor={`choice-${choice}`} className="tw:flex tw:gap-2 tw:font-normal">
                    <span className="tw:w-16 tw:shrink-0 tw:font-medium">
                      {CHOICES[choice].label}
                    </span>
                    <span className="tw:flex tw:flex-col">
                      <Verse segments={CHOICES[choice].segments} />
                      <span className="tw:text-xs tw:text-muted-foreground">
                        {authorOf(choice)}
                      </span>
                    </span>
                  </Label>
                </div>
              ))}
            </RadioGroup>
          ) : (
            // Static: a list, not a radio group nobody can change; the current version is marked.
            <ul className="tw:flex tw:flex-col tw:gap-2">
              {(decision === 'combine' && situation !== 'automatic'
                ? CHOICE_ORDER
                : CHOICE_ORDER.slice(0, 2)
              ).map((choice) => {
                const isCurrent =
                  situation !== 'changedSince' &&
                  choice === (situation === 'automatic' ? 'A' : kept);
                return (
                  <li key={choice} className="tw:flex tw:items-start tw:gap-2">
                    <span className="tw:mt-0.5 tw:flex tw:w-4 tw:justify-center">
                      {isCurrent && (
                        <CircleCheck
                          className="tw:size-4 tw:text-green-700"
                          aria-label={STRINGS.current}
                        />
                      )}
                    </span>
                    <span className="tw:w-16 tw:shrink-0 tw:font-medium">
                      {CHOICES[choice].label}
                    </span>
                    <span className="tw:flex tw:flex-col">
                      <Verse segments={CHOICES[choice].segments} />
                      <span className="tw:text-xs tw:text-muted-foreground">
                        {authorOf(choice)}
                      </span>
                    </span>
                  </li>
                );
              })}
              {situation === 'changedSince' && (
                <li className="tw:flex tw:items-start tw:gap-2">
                  <CircleCheck className="tw:mt-0.5 tw:size-4 tw:text-green-700" aria-hidden />
                  <span className="tw:w-16 tw:shrink-0 tw:font-medium">{STRINGS.current}</span>
                  <Verse segments={EDITED_SINCE} hasDiff={false} />
                </li>
              )}
            </ul>
          )}
          {isLive && (
            <div className="tw:flex tw:justify-end">
              <Button size="sm" onClick={() => onDecide(selected)}>
                {STRINGS.saveAndResolve}
              </Button>
            </div>
          )}
          {situation === 'resolved' && canDecide && (
            <Button
              variant="link"
              size="sm"
              className="tw:h-auto tw:self-start tw:p-0"
              onClick={onReopen}
            >
              {STRINGS.reopen}
            </Button>
          )}
          {situation === 'changedSince' && (
            <p className="tw:text-muted-foreground">{STRINGS.changedSince}</p>
          )}
          {situation === 'automatic' && (
            <p className="tw:text-muted-foreground">{STRINGS.mergedItself}</p>
          )}
          <div className="tw:flex tw:flex-col tw:gap-1">
            <span className="tw:text-xs tw:font-medium tw:text-muted-foreground">
              {STRINGS.history}
            </span>
            <ul className="tw:flex tw:list-disc tw:flex-col tw:gap-0.5 tw:ps-5 tw:text-xs">
              <li>{STRINGS.systemKept}</li>
              {decision && situation !== 'automatic' && (
                <li>
                  {STRINGS.resolvedKeeping
                    .replace('{who}', assignee)
                    .replace('{choice}', CHOICES[decision].label)
                    .replace('{date}', STRINGS.today)}
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </article>
  );
}

function SyncConflictsStory({
  initialViewer = 'assigned',
  initialSituation = 'open',
}: {
  initialViewer?: Viewer;
  initialSituation?: Situation;
}) {
  const [viewer, setViewer] = useState<Viewer>(initialViewer);
  const [situation, setSituation] = useState<Situation>(initialSituation);
  const [decision, setDecision] = useState<Choice | undefined>(
    initialSituation === 'resolved' ? 'B' : undefined,
  );
  const pick = <T extends string>(
    options: Record<T, string>,
    order: readonly T[],
    value: T,
    onChange: (next: T) => void,
    label: string,
  ) => (
    <section className="tw:flex tw:flex-col tw:gap-1.5">
      <h3 className="tw:text-sm tw:font-semibold">{label}</h3>
      {order.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={cn(
            'tw:rounded-md tw:border tw:px-3 tw:py-1.5 tw:text-start tw:text-sm',
            value === key ? 'tw:border-primary tw:bg-background' : 'tw:bg-background/60',
          )}
        >
          {options[key]}
        </button>
      ))}
    </section>
  );
  return (
    <div className="tw:flex tw:min-h-screen tw:flex-wrap tw:items-start tw:gap-8 tw:bg-muted/40 tw:p-6">
      <div className="tw:flex tw:w-72 tw:flex-col tw:gap-5">
        {pick(VIEWERS, VIEWER_ORDER, viewer, setViewer, STRINGS.viewer)}
        {pick(
          SITUATIONS,
          SITUATION_ORDER,
          situation,
          (next) => {
            setSituation(next);
            setDecision(next === 'resolved' ? 'B' : undefined);
          },
          STRINGS.situation,
        )}
        <Button
          variant="outline"
          size="sm"
          className="tw:self-start"
          disabled={situation === 'changedSince' || situation === 'automatic'}
          onClick={() => setSituation('changedSince')}
        >
          <Pencil />
          {STRINGS.editVerse}
        </Button>
      </div>
      <ConflictNote
        viewer={viewer}
        situation={situation}
        decision={decision}
        onDecide={(choice) => {
          setDecision(choice);
          setSituation('resolved');
        }}
        onReopen={() => setSituation('open')}
      />
    </div>
  );
}

const meta: Meta<typeof SyncConflictsStory> = {
  title: 'Design ideas/Sync conflicts',
  component: SyncConflictsStory,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
};
export default meta;

type Story = StoryObj<typeof SyncConflictsStory>;

/**
 * PT-4625: the conflict note for each viewer and situation. Choosing and saving resolves it; the
 * choice can be reopened and changed until the verse is edited otherwise.
 */
export const SyncConflicts: Story = { name: 'Sync conflicts (PT-4625)' };
