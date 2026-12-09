/**
 * The health report of a suite: its incidents with their suspects, its flaky tests and its parked
 * tests. Everything the issues, the digest and the board show is read from this one object.
 */
import { type SubsetSources } from '../e2e-recommendations';
import { isolatedCommand } from '../core-specs';
import {
  type Incident,
  type RunReference,
  type SuiteHealth,
  type TestHealth,
  groupIncidents,
} from './analyze';
import { areaOwnersOf, ownerOfSpec } from './owners';
import { specFileOfKey } from './run-record';
import { type Change, type Confidence, type Suspect, confidenceOf, rankSuspects } from './suspects';

/** An incident with the changes that could have caused it. */
export interface IncidentReport extends Incident {
  suspects: Suspect[];
  confidence: Confidence;
  /** Web address of the comparison between the last passing and the first failing commit. */
  compareUrl?: string;
  /**
   * Set when the changes between the two runs could not be read (a commit that is no longer in the
   * history, a failed request); `suspects` is then empty for that reason alone.
   */
  rangeError?: string;
  /** Commands that run the failing specs locally. */
  reproduceCommands: string[];
  /**
   * GitHub logins of the owners of the areas the failing tests belong to; empty when none is
   * recorded.
   */
  areaOwners: string[];
}

export interface HealthReport {
  generatedAt: string;
  health: SuiteHealth;
  incidents: IncidentReport[];
  flaky: TestHealth[];
  /** The area owner of each flaky test that has one, by test key. */
  flakyOwners: Record<string, string>;
  parked: TestHealth[];
  /** Counts of tests by state after the newest run. */
  totals: { passing: number; failing: number; flaky: number; parked: number };
}

/** Reads the changes of this repository and of its moving dependencies between two runs. */
export type ReadChangesBetween = (before: RunReference, after: RunReference) => Promise<Change[]>;

/** Days after which a parked test is called out: parking is meant to be short. */
export const PARKED_TOO_LONG_DAYS = 14;

/**
 * Whether a parked test breaks the rule that parking names a ticket. `test.fixme` and `test.fail`
 * say "this is broken", which is a ticket's business; `test.skip` says "this cannot run here" (no
 * registration on the runner, a feature switched off), which needs a reason but no ticket.
 */
export const needsTicket = (test: TestHealth) =>
  !!test.parking && test.parking.kind !== 'skip' && !test.parking.ticket;

const MAX_REPRODUCE_COMMANDS = 6;

/** One command per failing spec file; a spec is addressed by its repository path. */
function reproduceCommandsFor(tests: TestHealth[]): string[] {
  const specFiles = [...new Set(tests.map((test) => specFileOfKey(test.key)))];
  return specFiles
    .slice(0, MAX_REPRODUCE_COMMANDS)
    .map((file) => isolatedCommand(`e2e-tests/tests/${file}`));
}

export async function buildReport(
  health: SuiteHealth,
  sources: SubsetSources,
  readChangesBetween: ReadChangesBetween,
  generatedAt: string,
): Promise<HealthReport> {
  const incidents = await Promise.all(
    groupIncidents(health).map(async (incident): Promise<IncidentReport> => {
      let changes: Change[] = [];
      let rangeError: string | undefined;
      if (incident.lastPassed) {
        try {
          changes = await readChangesBetween(incident.lastPassed, incident.failingSince);
        } catch (error) {
          // One unreadable range must not cost the other groups their report
          rangeError = error instanceof Error ? error.message.split('\n')[0] : String(error);
        }
      }
      const suspects = rankSuspects(
        incident.tests.map((test) => test.key),
        changes,
        sources,
      );
      return {
        ...incident,
        suspects,
        // With no earlier passing run there is no range, which is not the same as an empty range
        confidence: incident.lastPassed ? confidenceOf(suspects) : 'unranked',
        ...(incident.lastPassed && incident.lastPassed.sha !== incident.failingSince.sha
          ? {
              compareUrl: `https://github.com/${health.repository}/compare/${incident.lastPassed.sha}...${incident.failingSince.sha}`,
            }
          : {}),
        ...(rangeError ? { rangeError } : {}),
        reproduceCommands: reproduceCommandsFor(incident.tests),
        areaOwners: areaOwnersOf(
          incident.tests.map((test) => test.key),
          sources,
        ),
      };
    }),
  );
  const flaky = health.tests.filter((test) => test.state === 'flaky');
  const count = (state: TestHealth['state']) =>
    health.tests.filter((test) => test.state === state).length;
  return {
    generatedAt,
    health,
    incidents,
    flaky,
    flakyOwners: Object.fromEntries(
      flaky.flatMap((test) => {
        const owner = ownerOfSpec(specFileOfKey(test.key), sources);
        return owner ? [[test.key, owner]] : [];
      }),
    ),
    parked: health.tests.filter((test) => test.state === 'parked'),
    totals: {
      passing: count('passing'),
      failing: count('failing'),
      flaky: count('flaky'),
      parked: count('parked'),
    },
  };
}
