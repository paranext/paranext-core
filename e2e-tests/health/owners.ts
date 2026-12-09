/**
 * Who owns a test area: the person who decides who looks at a failure there when no change stands
 * out as its cause. Recorded as `owner` (a GitHub login) on the area's entry in
 * `tests/isolated/subset-sources.json`. The author of a suspect change always comes first; an owner
 * is the fallback, not the person who fixes everything in the area.
 */
import { type SubsetSources, isPrefixKey, isSpecKey } from '../e2e-recommendations';
import { specFileOfKey } from './run-record';

const ISOLATED_ROOT = 'isolated/';

/**
 * The owner of the area a spec belongs to. The most specific entry that covers the spec and names
 * an owner wins: the spec's own key, then the longest prefix key, then its subset directory.
 *
 * @param specFile The spec's path relative to `e2e-tests/tests/`.
 */
export function ownerOfSpec(specFile: string, sources: SubsetSources): string | undefined {
  if (!specFile.startsWith(ISOLATED_ROOT)) return undefined;
  const relative = specFile.slice(ISOLATED_ROOT.length);
  const covering = Object.keys(sources)
    .filter((key) => {
      if (isSpecKey(key)) return relative === key;
      if (isPrefixKey(key)) return relative.startsWith(key);
      return relative.startsWith(`${key}/`);
    })
    // A spec key equals the whole path and a prefix key is longer than its subset's name, so
    // length orders them from most to least specific
    .sort((a, b) => b.length - a.length);
  return covering.map((key) => sources[key].owner).find((owner) => !!owner);
}

/** The distinct owners of the areas the tests `testKeys` belong to, in the order first met. */
export function areaOwnersOf(testKeys: string[], sources: SubsetSources): string[] {
  const owners = testKeys.flatMap((key) => ownerOfSpec(specFileOfKey(key), sources) ?? []);
  return [...new Set(owners)];
}

/**
 * The areas with no owner, when owners are in use at all: once one area names an owner, every area
 * has to, since a failure in an area without one would again belong to nobody. An area is a subset
 * directory or a loose spec; a spec or prefix key inside a subset may name its own owner and
 * otherwise has the owner {@link ownerOfSpec} finds for it.
 */
export function areasMissingAnOwner(sources: SubsetSources): string[] {
  const keys = Object.keys(sources);
  if (keys.every((key) => !sources[key].owner)) return [];
  // Asked the way a spec at that path would be: a nested key has an owner when its own entry, a
  // prefix key that covers it, or its subset names one
  return keys.filter(
    (key) => !sources[key].owner && !ownerOfSpec(`${ISOLATED_ROOT}${key}`, sources),
  );
}
