import { describe, expect, it } from 'vitest';
import { type SubsetSources } from '../e2e-recommendations';
import { type Change, confidenceOf, isCloseSuspect, rankSuspects } from './suspects';

const SOURCES: SubsetSources = {
  find: {
    main: ['extensions/src/platform-scripture/src/find/'],
    incidental: ['src/renderer/components/platform-bible-toolbar.tsx'],
  },
  'loose.spec.ts': { main: ['src/main/loose.ts'], incidental: [] },
  'scripture-editor/no-unasked-edits-': { main: ['c-sharp/Projects/Usfm.cs'], incidental: [] },
  'scripture-editor': { main: ['extensions/src/platform-scripture-editor/src/'], incidental: [] },
};

const FIND_TEST = 'isolated/find/find.spec.ts › Find › finds';

const change = (sha: string, files: string[], extra: Partial<Change> = {}): Change => ({
  sha,
  title: `Change ${sha}`,
  files,
  ...extra,
});

/** A second change that touches nothing relevant, so that a case's change is not the only one. */
const PADDING = change('padding', ['LICENSE']);

const ranked = (tests: string[], changes: Change[]) =>
  rankSuspects(tests, changes, SOURCES).map((suspect) => [suspect.change.sha, suspect.reasons]);

describe('rankSuspects', () => {
  it('puts a change to the tested code above one that only shares the range', () => {
    const suspects = rankSuspects(
      [FIND_TEST],
      [
        change('docs', ['README.md']),
        change('find', ['extensions/src/platform-scripture/src/find/find.web-view.tsx']),
      ],
      SOURCES,
    );
    expect(suspects.map((suspect) => suspect.change.sha)).toEqual(['find', 'docs']);
    expect(suspects[0].reasons).toEqual(['changedTestedCode']);
    expect(suspects[0].evidenceFiles).toEqual([
      'extensions/src/platform-scripture/src/find/find.web-view.tsx',
    ]);
    expect(suspects[1]).toMatchObject({ score: 0, reasons: ['inRange'], evidenceFiles: [] });
  });

  it('ranks a change to the failing spec itself highest', () => {
    expect(
      ranked(
        [FIND_TEST],
        [
          change('code', ['extensions/src/platform-scripture/src/find/x.ts']),
          change('spec', ['e2e-tests/tests/isolated/find/find.spec.ts']),
        ],
      ),
    ).toEqual([
      ['spec', ['changedTheSpec']],
      ['code', ['changedTestedCode']],
    ]);
  });

  it('counts a page object beside the spec as the spec, but not another subset', () => {
    expect(
      ranked(
        [FIND_TEST],
        [
          change('page', ['e2e-tests/tests/isolated/find/find.page.ts']),
          change('other', ['e2e-tests/tests/isolated/docking/docking.spec.ts']),
        ],
      ),
    ).toEqual([
      ['page', ['changedTheSpec']],
      ['other', ['inRange']],
    ]);
  });

  it('does not count every isolated spec as beside a loose spec', () => {
    expect(
      ranked(
        ['isolated/loose.spec.ts › loose'],
        [change('other', ['e2e-tests/tests/isolated/another.spec.ts']), PADDING],
      ),
    ).toEqual([
      ['other', ['inRange']],
      ['padding', ['inRange']],
    ]);
  });

  it('counts shared e2e support code, but not the health tooling, unit tests or docs', () => {
    expect(
      ranked(
        [FIND_TEST],
        [
          change('fixture', ['e2e-tests/fixtures/isolated.fixture.ts']),
          change('health', ['e2e-tests/health/analyze.ts']),
          change('unit', ['e2e-tests/fixtures/helpers.test.ts']),
          change('docs', ['e2e-tests/CLAUDE.md']),
        ],
      ),
    ).toEqual([
      ['fixture', ['changedTestSupport']],
      ['health', ['inRange']],
      ['unit', ['inRange']],
      ['docs', ['inRange']],
    ]);
  });

  it('ranks code the spec only passes through below code it is about', () => {
    expect(
      ranked(
        [FIND_TEST],
        [
          change('toolbar', ['src/renderer/components/platform-bible-toolbar.tsx']),
          change('find', ['extensions/src/platform-scripture/src/find/x.ts']),
        ],
      ),
    ).toEqual([
      ['find', ['changedTestedCode']],
      ['toolbar', ['changedDrivenCode']],
    ]);
  });

  it('reads a spec key, a prefix key and the subset directory of a spec', () => {
    const editorTest = 'isolated/scripture-editor/no-unasked-edits-paste.spec.ts › keeps';
    expect(
      ranked(
        [editorTest],
        [
          change('prefix', ['c-sharp/Projects/Usfm.cs']),
          change('subset', ['extensions/src/platform-scripture-editor/src/editor.tsx']),
        ],
      ),
    ).toEqual([
      ['prefix', ['changedTestedCode']],
      ['subset', ['changedTestedCode']],
    ]);
    expect(
      ranked(['isolated/loose.spec.ts › loose'], [PADDING, change('loose', ['src/main/loose.ts'])]),
    ).toEqual([
      ['loose', ['changedTestedCode']],
      ['padding', ['inRange']],
    ]);
    // A file path listed without a trailing slash matches only that file
    expect(
      ranked(
        ['isolated/loose.spec.ts › loose'],
        [change('near', ['src/main/loose.ts.bak']), PADDING],
      ),
    ).toEqual([
      ['near', ['inRange']],
      ['padding', ['inRange']],
    ]);
  });

  it('marks the only change of this repository as such, whatever it touched', () => {
    const suspects = rankSuspects(
      [FIND_TEST],
      [
        change('only', ['README.md']),
        change('editor', [], { repository: 'paranext/scripture-editors' }),
      ],
      SOURCES,
    );
    expect(suspects.map((suspect) => [suspect.change.sha, suspect.reasons])).toEqual([
      ['editor', ['unpinnedDependency']],
      ['only', ['onlyChange']],
    ]);
    expect(confidenceOf(suspects)).toBe('single');
  });

  it('keeps the given order between changes of equal score', () => {
    expect(
      ranked([FIND_TEST], [change('newer', ['a.md']), change('older', ['b.md'])]).map(
        ([sha]) => sha,
      ),
    ).toEqual(['newer', 'older']);
  });
});

describe('confidenceOf', () => {
  const rank = (changes: Change[]) => confidenceOf(rankSuspects([FIND_TEST], changes, SOURCES));

  it('is none when no change of this repository is in the range', () => {
    expect(rank([])).toBe('none');
    expect(rank([change('editor', [], { repository: 'paranext/scripture-editors' })])).toBe('none');
  });

  it('is ranked when one of several changes touches the tested code or the spec', () => {
    expect(
      rank([
        change('a', ['README.md']),
        change('b', ['extensions/src/platform-scripture/src/find/x.ts']),
      ]),
    ).toBe('ranked');
  });

  it('is unranked when none of several changes is closer than passing through', () => {
    expect(
      rank([
        change('a', ['README.md']),
        change('b', ['src/renderer/components/platform-bible-toolbar.tsx']),
      ]),
    ).toBe('unranked');
  });
});

describe('isCloseSuspect', () => {
  const suspectFor = (files: string[]) =>
    rankSuspects([FIND_TEST], [change('x', files), PADDING], SOURCES)[0];

  it('is true for a change to code the spec is about', () => {
    const suspect = suspectFor(['extensions/src/platform-scripture/src/find/find.web-view.tsx']);
    expect(isCloseSuspect(suspect)).toBe(true);
  });

  it('is false for a change to shared e2e support code alone', () => {
    const suspect = suspectFor(['e2e-tests/fixtures/helpers.ts']);
    expect(suspect.reasons).toEqual(['changedTestSupport']);
    expect(isCloseSuspect(suspect)).toBe(false);
  });
});
