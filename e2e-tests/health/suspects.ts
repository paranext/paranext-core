/**
 * Names the changes that could have broken a group of tests: every change merged between the last
 * run they passed in and the first run they failed in, ranked by how closely each touches what the
 * tests are about.
 *
 * "Suspect" is meant literally. The ranking narrows where to look first; it proves nothing, and a
 * change that only shares the range is still in the list.
 */
import { type SubsetSources, isPrefixKey, isSpecKey, matchesPrefix } from '../e2e-recommendations';
import { specFileOfKey } from './run-record';

/** One change on the main line of the branch, as far as ranking needs it. */
export interface Change {
  sha: string;
  /** First line of the commit message. */
  title: string;
  /** Repository-relative paths the change touched. */
  files: string[];
  /** The pull request that merged it, when known. */
  pullRequest?: number;
  /** GitHub login of the pull request's author, when known. */
  authorLogin?: string;
  /** Author name from the commit, for when no login is known. */
  authorName?: string;
  /** For a change in another repository (a dependency built from a moving branch): its `owner/name`. */
  repository?: string;
}

export type SuspectReason =
  | 'onlyChange'
  | 'changedTheSpec'
  | 'changedTestSupport'
  | 'changedTestedCode'
  | 'changedDrivenCode'
  | 'unpinnedDependency'
  | 'inRange';

export interface Suspect {
  change: Change;
  /** Higher is closer to the failing tests; 0 means it only shares the range. */
  score: number;
  /** Why it ranks where it does, strongest first. Never empty. */
  reasons: SuspectReason[];
  /** Up to a few of the files behind the strongest reason. */
  evidenceFiles: string[];
}

const TESTS_ROOT = 'e2e-tests/tests/';
const ISOLATED_ROOT = 'isolated/';
const MAX_EVIDENCE_FILES = 3;

/** Points per reason. A change scores each reason once, however many files or tests back it. */
const POINTS: Record<SuspectReason, number> = {
  changedTheSpec: 5,
  changedTestedCode: 4,
  changedTestSupport: 2,
  changedDrivenCode: 1,
  unpinnedDependency: 1,
  onlyChange: 0,
  inRange: 0,
};

/** Support code every spec runs through: fixtures, setup, configuration, the runner. */
const isTestSupport = (file: string) =>
  file.startsWith('e2e-tests/') &&
  !file.startsWith(TESTS_ROOT) &&
  !file.startsWith('e2e-tests/health/') &&
  !file.endsWith('.test.ts') &&
  !file.endsWith('.md');

/**
 * The source prefixes the map lists for one spec: those of its own key, of a prefix key that covers
 * it, and of the subset directory it lives in.
 */
function sourcesOfSpec(
  specFile: string,
  sources: SubsetSources,
): { main: string[]; incidental: string[] } {
  const main: string[] = [];
  const incidental: string[] = [];
  if (!specFile.startsWith(ISOLATED_ROOT)) return { main, incidental };
  const relative = specFile.slice(ISOLATED_ROOT.length);
  Object.entries(sources).forEach(([key, entry]) => {
    let covers: boolean;
    if (isSpecKey(key)) covers = relative === key;
    else if (isPrefixKey(key)) covers = relative.startsWith(key);
    else covers = relative.startsWith(`${key}/`);
    if (!covers) return;
    main.push(...entry.main);
    incidental.push(...entry.incidental);
  });
  return { main, incidental };
}

/**
 * Ranks `changes` as suspects for the failing tests `testKeys`.
 *
 * @param sources The map from isolated specs to the source they are about
 *   (`tests/isolated/subset-sources.json`).
 */
export function rankSuspects(
  testKeys: string[],
  changes: Change[],
  sources: SubsetSources,
): Suspect[] {
  const specFiles = [...new Set(testKeys.map(specFileOfKey))];
  const specPaths = specFiles.map((file) => `${TESTS_ROOT}${file}`);
  // A page object or helper beside a spec counts as the spec. A loose spec sits in the isolated
  // root, which is every spec's directory and so nobody's own.
  const ownDirectories = [
    ...new Set(specPaths.map((file) => file.slice(0, file.lastIndexOf('/') + 1))),
  ].filter((directory) => directory !== `${TESTS_ROOT}${ISOLATED_ROOT}`);
  const main = new Set<string>();
  const incidental = new Set<string>();
  specFiles.forEach((specFile) => {
    const found = sourcesOfSpec(specFile, sources);
    found.main.forEach((prefix) => main.add(prefix));
    found.incidental.forEach((prefix) => incidental.add(prefix));
  });
  const inChangesOfThisRepository = changes.filter((change) => !change.repository);

  const suspects = changes.map((change): Suspect => {
    const found = new Map<SuspectReason, string[]>();
    const note = (reason: SuspectReason, files: string[]) => {
      if (files.length > 0) found.set(reason, files);
    };
    if (change.repository) {
      found.set('unpinnedDependency', []);
    } else {
      note(
        'changedTheSpec',
        change.files.filter(
          (file) =>
            specPaths.includes(file) ||
            ownDirectories.some((directory) => file.startsWith(directory)),
        ),
      );
      note(
        'changedTestedCode',
        change.files.filter((file) => [...main].some((prefix) => matchesPrefix(file, prefix))),
      );
      note('changedTestSupport', change.files.filter(isTestSupport));
      note(
        'changedDrivenCode',
        change.files.filter((file) =>
          [...incidental].some((prefix) => matchesPrefix(file, prefix)),
        ),
      );
    }
    if (inChangesOfThisRepository.length === 1 && !change.repository) found.set('onlyChange', []);

    const reasons = [...found.keys()].sort((a, b) => POINTS[b] - POINTS[a]);
    const score = reasons.reduce((total, reason) => total + POINTS[reason], 0);
    const strongest = reasons.find((reason) => (found.get(reason) ?? []).length > 0);
    return {
      change,
      score,
      reasons: reasons.length > 0 ? reasons : ['inRange'],
      evidenceFiles: (strongest ? (found.get(strongest) ?? []) : []).slice(0, MAX_EVIDENCE_FILES),
    };
  });
  // Stable: equal scores keep the order the changes came in (newest first, from git)
  return suspects
    .map((suspect, index) => ({ suspect, index }))
    .sort((a, b) => b.suspect.score - a.suspect.score || a.index - b.index)
    .map(({ suspect }) => suspect);
}

/**
 * Whether a suspect touches what the failing tests are about: it scores at least as much as a
 * change to the code the specs are about. This is the bar for being mentioned in an issue, for a
 * report's "ranked" confidence and for the suspects the chat summary names.
 */
export const isCloseSuspect = (suspect: Suspect) => suspect.score >= POINTS.changedTestedCode;

/** How much the ranking says, for the wording of a report. */
export type Confidence = 'single' | 'ranked' | 'unranked' | 'none';

/**
 * - `single`: one change of this repository in the range.
 * - `ranked`: several, and at least one touches what the tests are about.
 * - `unranked`: several, none closer than the others.
 * - `none`: no change in the range, so the same code passed and then failed.
 */
export function confidenceOf(suspects: Suspect[]): Confidence {
  const own = suspects.filter((suspect) => !suspect.change.repository);
  if (own.length === 0) return 'none';
  if (own.length === 1) return 'single';
  return own.some(isCloseSuspect) ? 'ranked' : 'unranked';
}
