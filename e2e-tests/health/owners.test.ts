import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';
import { type SubsetSources } from '../e2e-recommendations';
import { areaOwnersOf, areasMissingAnOwner, ownerOfSpec } from './owners';

const SOURCES: SubsetSources = {
  find: { main: [], incidental: [], owner: 'finder' },
  'scripture-editor': { main: [], incidental: [], owner: 'editor' },
  'scripture-editor/no-unasked-edits-': { main: [], incidental: [], owner: 'fidelity' },
  'scripture-editor/no-unasked-edits-paste.spec.ts': { main: [], incidental: [], owner: 'paste' },
  'scripture-editor/chapter-marker-repair.spec.ts': { main: [], incidental: [] },
  'loose.spec.ts': { main: [], incidental: [], owner: 'loose' },
  docking: { main: [], incidental: [] },
};

describe('ownerOfSpec', () => {
  it('takes the owner of the subset directory a spec lives in', () => {
    expect(ownerOfSpec('isolated/find/replace.spec.ts', SOURCES)).toBe('finder');
    expect(ownerOfSpec('isolated/loose.spec.ts', SOURCES)).toBe('loose');
  });

  it('prefers a prefix key over the subset, and the spec key over both', () => {
    expect(ownerOfSpec('isolated/scripture-editor/caret.spec.ts', SOURCES)).toBe('editor');
    expect(ownerOfSpec('isolated/scripture-editor/no-unasked-edits-typing.spec.ts', SOURCES)).toBe(
      'fidelity',
    );
    expect(ownerOfSpec('isolated/scripture-editor/no-unasked-edits-paste.spec.ts', SOURCES)).toBe(
      'paste',
    );
  });

  it('falls back to the subset when the spec has an entry of its own without an owner', () => {
    expect(ownerOfSpec('isolated/scripture-editor/chapter-marker-repair.spec.ts', SOURCES)).toBe(
      'editor',
    );
  });

  it('names nobody for an area without an owner, an unlisted area, or a spec outside isolated', () => {
    expect(ownerOfSpec('isolated/docking/dock.spec.ts', SOURCES)).toBeUndefined();
    expect(ownerOfSpec('isolated/unlisted/x.spec.ts', SOURCES)).toBeUndefined();
    // Same length as "isolated/", so only the check of the prefix itself tells them apart
    expect(ownerOfSpec('attached/find/replace.spec.ts', SOURCES)).toBeUndefined();
    // A subset whose name another one starts with is not that other subset
    expect(ownerOfSpec('isolated/find-more/x.spec.ts', SOURCES)).toBeUndefined();
  });
});

describe('areaOwnersOf', () => {
  it('lists each owner once, leaving out tests whose area has none', () => {
    expect(
      areaOwnersOf(
        [
          'isolated/find/find.spec.ts › Find › finds',
          'isolated/find/replace.spec.ts › Replace › replaces',
          'isolated/docking/dock.spec.ts › docks',
          'isolated/loose.spec.ts › loose',
        ],
        SOURCES,
      ),
    ).toEqual(['finder', 'loose']);
  });
});

describe('areasMissingAnOwner', () => {
  it('asks for nothing while no area names an owner', () => {
    expect(
      areasMissingAnOwner({
        find: { main: [], incidental: [] },
        'find/x.spec.ts': { main: [], incidental: [] },
      }),
    ).toEqual([]);
  });

  it('lists every area without an owner once one area has one', () => {
    // The nested entry without an owner is covered by its subset's; `docking` is not covered
    expect(areasMissingAnOwner(SOURCES)).toEqual(['docking']);
  });

  it('counts a nested entry as owned when a prefix key that covers it names an owner', () => {
    expect(
      areasMissingAnOwner({
        editor: { main: [], incidental: [] },
        'editor/no-edits-': { main: [], incidental: [], owner: 'fidelity' },
        'editor/no-edits-paste.spec.ts': { main: [], incidental: [] },
      }),
    ).toEqual(['editor']);
  });

  it('lists a nested entry whose subset has no owner either', () => {
    expect(
      areasMissingAnOwner({
        find: { main: [], incidental: [], owner: 'finder' },
        docking: { main: [], incidental: [] },
        'docking/tabs.spec.ts': { main: [], incidental: [] },
        'editor/x.spec.ts': { main: [], incidental: [], owner: 'x' },
      }),
    ).toEqual(['docking', 'docking/tabs.spec.ts']);
  });
});

describe('the owners recorded in subset-sources.json', () => {
  const sources: SubsetSources = JSON.parse(
    fs.readFileSync(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        '..',
        'tests',
        'isolated',
        'subset-sources.json',
      ),
      'utf8',
    ),
  );

  it('cover every area, once any area has one', () => {
    expect(areasMissingAnOwner(sources)).toEqual([]);
  });

  it('are GitHub logins, written without the @', () => {
    // Every entry that has the field at all, so that an empty one is caught too
    const owners = Object.values(sources).flatMap((entry) =>
      'owner' in entry ? [entry.owner] : [],
    );
    owners.forEach((owner) => expect(owner).toMatch(/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/));
  });
});
