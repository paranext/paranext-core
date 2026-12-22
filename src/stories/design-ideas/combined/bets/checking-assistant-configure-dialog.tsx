/**
 * The Configure Basic Checks window, opened from the Checking Assistant tab: one window that holds
 * the setup issues the Assistant needs the team to decide, which checks run, every rule by topic
 * and the log of changes to checking. Switching a check off takes its results out of the tab's list
 * at once; every change can be put back.
 */
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Label,
} from 'platform-bible-react';
import { CircleAlert, CircleCheck, Sparkles, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import {
  BASIC_CHECKS,
  BASIC_FINDINGS,
  type BasicCheckId,
  basicCheckName,
  type ConfigureSectionId,
  RULE_TOPICS,
  SETUP_ISSUES,
} from './checking-assistant-results.data';
import {
  type CheckingState,
  type CheckingStore,
  currentResults,
  openSetupIssues,
  putBack,
  useCheckingState,
  waitingChecks,
  withChange,
} from './checking-assistant-store';
import { ITEM_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  title: 'Configure Basic Checks',
  description:
    'Every setting for checking is in one window. The Assistant suggested these settings from your text; you decide only the gaps.',
  allIssues: 'All issues',
  checksToRun: 'Checks to run',
  rules: 'Rules',
  changes: 'Changes to checking',
  noIssues: 'No issues. Every check that is on can run.',
  issuesIntro: (count: number) =>
    `${count === 1 ? '1 issue' : `${count} issues`} the Assistant couldn’t decide from your text.`,
  decided: 'Decided',
  waitingFor: (check: string) => `${check} waits until this is decided.`,
  checksToRunIntro:
    'Checks run on your computer by themselves as you edit. Switching a check off takes its results out of the Checking Assistant.',
  results: (count: number) => (count === 1 ? '1 result' : `${count} results`),
  waiting: 'Waiting for a setup issue',
  checksForTopic: 'Checks that use these rules:',
  off: 'off',
  allowedFromResults: 'Allowed from results',
  manualConfiguration: 'Manual configuration…',
  manualConfigurationTitle:
    'Not part of this design sketch: the tab with every Paratext 9 setting and stored value.',
  noChanges:
    'No changes yet. Answers to setup issues, allowed items and checks switched on or off show here.',
  youJustNow: 'You · just now',
  putBack: 'Put back',
  putBackDone: 'Put back',
  switchedOn: (check: string) => `${check} switched on`,
  switchedOff: (check: string) => `${check} switched off`,
  numbersNotSet: 'Not set: see All issues',
};

const SOURCE = {
  assistant: 'Suggested by the Assistant',
  language: 'From Language settings',
  team: 'Set by your team',
};

/** Each topic's main settings, as the window summarizes them for the sample project. */
function topicSettings(
  topic: ConfigureSectionId,
  state: CheckingState,
): readonly [label: string, value: string, source: string][] {
  switch (topic) {
    case 'quotes':
      return [
        ['Quotes', '“ ”', SOURCE.assistant],
        ['Quotes within quotes', '‘ ’', SOURCE.assistant],
        ['Continuer', 'None', SOURCE.assistant],
      ];
    case 'numbers': {
      const issue = SETUP_ISSUES.find((candidate) => candidate.topic === 'numbers');
      const chosen = issue?.options.find((option) => option.id === state.setupAnswers[issue.id]);
      return [['Separators', chosen?.summary ?? STRINGS.numbersNotSet, SOURCE.team]];
    }
    case 'refs':
      return [
        ['Chapter/verse separator', ':', SOURCE.assistant],
        ['Verse range separator', '-', SOURCE.assistant],
      ];
    case 'chars':
      return [
        ['Alphabet', 'a–z, A–Z', SOURCE.language],
        ['Approved outside the alphabet', 'None', SOURCE.assistant],
      ];
    case 'punct':
      return [
        ['Approved punctuation', '. , ; : ! ? “ ” ‘ ’ —', SOURCE.assistant],
        ['Space before punctuation', 'Not allowed', SOURCE.assistant],
        ['Matched pairs', '( ) [ ] “ ”', SOURCE.assistant],
      ];
    case 'repeated':
      return [['Approved repeated words', 'None', SOURCE.assistant]];
    case 'caps':
      return [['Words that always start with a capital', 'God', SOURCE.assistant]];
    case 'markers':
      return [
        ['Markers in use', '\\c \\v \\p', SOURCE.assistant],
        ['Sentence final punctuation', '. ! ?', SOURCE.assistant],
      ];
    default:
      return [];
  }
}

function NavButton({
  isActive,
  onClick,
  children,
}: {
  isActive: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={isActive ? 'true' : undefined}
      onClick={onClick}
      className={`tw:flex tw:w-full tw:items-center tw:gap-2 tw:rounded-md tw:px-2 tw:py-1.5 tw:text-start tw:text-sm tw:hover:bg-muted ${isActive ? 'tw:bg-accent tw:font-medium tw:text-accent-foreground' : ''}`}
    >
      {children}
    </button>
  );
}

function IssuesSection({ store, state }: { store: CheckingStore; state: CheckingState }) {
  const open = openSetupIssues(state);
  return (
    <div className="tw:space-y-3">
      <p className="tw:text-sm tw:text-muted-foreground">
        {open.length ? STRINGS.issuesIntro(open.length) : STRINGS.noIssues}
      </p>
      {SETUP_ISSUES.map((issue) => {
        const chosen = state.setupAnswers[issue.id];
        return (
          <div key={issue.id} className="tw:space-y-2 tw:rounded-xl tw:border tw:p-3">
            <div className="tw:flex tw:items-center tw:gap-2">
              {chosen ? (
                <CircleCheck className="tw:size-4 tw:text-muted-foreground" />
              ) : (
                <CircleAlert className="tw:size-4 tw:text-amber-600" />
              )}
              <span className="tw:font-medium">{issue.question}</span>
              {chosen && <Badge variant="muted">{STRINGS.decided}</Badge>}
            </div>
            <p className="tw:text-sm tw:text-muted-foreground">{issue.detail}</p>
            <div className="tw:flex tw:flex-wrap tw:gap-2">
              {issue.options.map((option) => (
                <Button
                  key={option.id}
                  variant="outline"
                  aria-pressed={chosen === option.id}
                  className={`tw:h-auto tw:flex-col tw:items-start tw:py-1.5 ${chosen === option.id ? ITEM_SELECTION_CLASS_NAME : ''}`}
                  onClick={() =>
                    store.update((current) => ({
                      ...current,
                      setupAnswers: { ...current.setupAnswers, [issue.id]: option.id },
                      ...withChange(
                        current,
                        `${basicCheckName(issue.waitingCheck)}: ${option.summary}`,
                        { kind: 'setup', issueId: issue.id },
                      ),
                    }))
                  }
                >
                  <span className="tw:font-serif">{option.label}</span>
                  <span className="tw:text-xs tw:font-normal tw:text-muted-foreground">
                    {option.summary}
                  </span>
                </Button>
              ))}
            </div>
            {!chosen && (
              <p className="tw:text-xs tw:text-muted-foreground">
                {STRINGS.waitingFor(basicCheckName(issue.waitingCheck))}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ChecksToRunSection({ store, state }: { store: CheckingStore; state: CheckingState }) {
  const { verses } = useCombinedEditor();
  const results = currentResults(verses, state);
  const waiting = waitingChecks(state);
  const toggle = (id: BasicCheckId, isOn: boolean) =>
    store.update((current) => ({
      ...current,
      enabledChecks: isOn
        ? [...current.enabledChecks, id]
        : current.enabledChecks.filter((enabled) => enabled !== id),
      ...withChange(
        current,
        (isOn ? STRINGS.switchedOn : STRINGS.switchedOff)(basicCheckName(id)),
        { kind: 'check', check: id, wasEnabled: !isOn },
      ),
    }));
  return (
    <div className="tw:space-y-3">
      <p className="tw:text-sm tw:text-muted-foreground">{STRINGS.checksToRunIntro}</p>
      <ul className="tw:space-y-1">
        {BASIC_CHECKS.map((check) => {
          const isOn = state.enabledChecks.includes(check.id);
          const count = results.filter(
            (result) => result.kind === 'basic' && result.check === check.id,
          ).length;
          const checkboxId = `combined-checking-assistant-check-${check.id}`;
          return (
            <li key={check.id} className="tw:flex tw:items-center tw:gap-2 tw:py-0.5">
              <Checkbox
                id={checkboxId}
                checked={isOn}
                onCheckedChange={(checked) => toggle(check.id, checked === true)}
              />
              <Label htmlFor={checkboxId} className="tw:font-normal">
                {check.name}
              </Label>
              {isOn && waiting.includes(check.id) && (
                <span className="tw:text-xs tw:text-amber-700 tw:dark:text-amber-400">
                  {STRINGS.waiting}
                </span>
              )}
              {isOn && count > 0 && (
                <span className="tw:text-xs tw:text-muted-foreground">
                  {STRINGS.results(count)}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TopicSection({
  topic,
  store,
  state,
}: {
  topic: ConfigureSectionId;
  store: CheckingStore;
  state: CheckingState;
}) {
  const checks = RULE_TOPICS.find((candidate) => candidate.id === topic)?.checks ?? [];
  const allowed = BASIC_FINDINGS.filter(
    (finding) => finding.topic === topic && state.allowed.includes(finding.allow.key),
  );
  return (
    <div className="tw:space-y-4">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5 tw:text-sm">
        <span className="tw:text-muted-foreground">{STRINGS.checksForTopic}</span>
        {checks.map((id) => (
          <Badge
            key={id}
            variant={state.enabledChecks.includes(id) ? 'outline' : 'muted'}
            className="tw:font-normal"
          >
            {basicCheckName(id)}
            {!state.enabledChecks.includes(id) && ` (${STRINGS.off})`}
          </Badge>
        ))}
      </div>
      <table className="tw:w-full tw:text-sm">
        <tbody>
          {topicSettings(topic, state).map(([label, value, source]) => (
            <tr key={label} className="tw:border-b">
              <td className="tw:py-2 tw:pe-3 tw:text-muted-foreground">{label}</td>
              <td className="tw:py-2 tw:pe-3 tw:font-serif">{value}</td>
              <td className="tw:py-2 tw:text-xs tw:text-muted-foreground">
                {source === SOURCE.assistant && (
                  <Sparkles className="tw:me-1 tw:inline tw:size-3 tw:text-violet-600" />
                )}
                {source}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {allowed.length > 0 && (
        <div className="tw:space-y-1">
          <h4 className="tw:text-sm tw:font-medium">{STRINGS.allowedFromResults}</h4>
          {allowed.map((finding) => (
            <div key={finding.id} className="tw:flex tw:items-center tw:gap-2 tw:text-sm">
              <span className="tw:flex-1">{finding.allow.change}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  store.update((current) => {
                    const change = current.changes.find(
                      (entry) =>
                        !entry.isPutBack &&
                        entry.undo.kind === 'allow' &&
                        entry.undo.key === finding.allow.key,
                    );
                    return change ? putBack(current, change.id) : current;
                  })
                }
              >
                <Undo2 />
                {STRINGS.putBack}
              </Button>
            </div>
          ))}
        </div>
      )}
      <Button variant="outline" size="sm" aria-disabled title={STRINGS.manualConfigurationTitle}>
        {STRINGS.manualConfiguration}
      </Button>
    </div>
  );
}

function ChangesSection({ store, state }: { store: CheckingStore; state: CheckingState }) {
  if (state.changes.length === 0)
    return <p className="tw:text-sm tw:text-muted-foreground">{STRINGS.noChanges}</p>;
  return (
    <ul className="tw:divide-y">
      {state.changes.map((change) => (
        <li key={change.id} className="tw:flex tw:items-center tw:gap-3 tw:py-2 tw:text-sm">
          <span className="tw:flex-1">
            <span className={change.isPutBack ? 'tw:text-muted-foreground tw:line-through' : ''}>
              {change.what}
            </span>
            <span className="tw:block tw:text-xs tw:text-muted-foreground">
              {STRINGS.youJustNow}
            </span>
          </span>
          {change.isPutBack ? (
            <Badge variant="muted">{STRINGS.putBackDone}</Badge>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => store.update((current) => putBack(current, change.id))}
            >
              <Undo2 />
              {STRINGS.putBack}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ConfigureBasicChecksDialog({ store }: { store: CheckingStore }) {
  const state = useCheckingState(store);
  const { isOpen, section } = state.configure;
  const setSection = (next: ConfigureSectionId) =>
    store.update((current) => ({ ...current, configure: { isOpen: true, section: next } }));
  const issueCount = openSetupIssues(state).length;
  const fixedTitles: Partial<Record<ConfigureSectionId, string>> = {
    issues: STRINGS.allIssues,
    checksToRun: STRINGS.checksToRun,
    changes: STRINGS.changes,
  };
  const sectionTitle =
    fixedTitles[section] ?? RULE_TOPICS.find((topic) => topic.id === section)?.title;

  let content: ReactNode;
  if (section === 'issues') content = <IssuesSection store={store} state={state} />;
  else if (section === 'checksToRun') content = <ChecksToRunSection store={store} state={state} />;
  else if (section === 'changes') content = <ChangesSection store={store} state={state} />;
  else content = <TopicSection topic={section} store={store} state={state} />;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) =>
        store.update((current) => ({
          ...current,
          configure: { ...current.configure, isOpen: open },
        }))
      }
    >
      <DialogContent className="tw:flex tw:h-[80vh] tw:flex-col tw:gap-0 tw:p-0 tw:sm:max-w-3xl">
        <DialogHeader className="tw:border-b tw:p-4">
          <DialogTitle>{STRINGS.title}</DialogTitle>
          <DialogDescription>{STRINGS.description}</DialogDescription>
        </DialogHeader>
        <div className="tw:flex tw:min-h-0 tw:flex-1">
          <nav className="tw:w-52 tw:shrink-0 tw:space-y-0.5 tw:overflow-y-auto tw:border-e tw:p-2">
            <NavButton isActive={section === 'issues'} onClick={() => setSection('issues')}>
              <span className="tw:flex-1">{STRINGS.allIssues}</span>
              {issueCount > 0 && <Badge variant="destructive">{issueCount}</Badge>}
            </NavButton>
            <NavButton
              isActive={section === 'checksToRun'}
              onClick={() => setSection('checksToRun')}
            >
              {STRINGS.checksToRun}
            </NavButton>
            <div className="tw:px-2 tw:pt-3 tw:pb-1 tw:text-xs tw:font-medium tw:text-muted-foreground">
              {STRINGS.rules}
            </div>
            {RULE_TOPICS.map((topic) => (
              <NavButton
                key={topic.id}
                isActive={section === topic.id}
                onClick={() => setSection(topic.id)}
              >
                {topic.title}
              </NavButton>
            ))}
            <div className="tw:pt-3">
              <NavButton isActive={section === 'changes'} onClick={() => setSection('changes')}>
                <span className="tw:flex-1">{STRINGS.changes}</span>
                {state.changes.length > 0 && <Badge variant="muted">{state.changes.length}</Badge>}
              </NavButton>
            </div>
          </nav>
          <section className="tw:min-w-0 tw:flex-1 tw:space-y-3 tw:overflow-y-auto tw:p-4">
            <h3 className="tw:text-base tw:font-semibold">{sectionTitle}</h3>
            {content}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
