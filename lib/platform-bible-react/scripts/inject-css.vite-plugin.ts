import type { Plugin } from 'vite';

const CSS_EXTENSIONS = ['.css', '.less'];

/**
 * Only plain stylesheet imports. An id with a query (`?inline`, `?raw`, `?url`) asks Vite for the
 * stylesheet as a string or a URL, so it is left alone: capturing it would blank that value, or
 * break the build for `?raw` and `?url`, whose module is JavaScript.
 */
export function isCssModule(id: string): boolean {
  if (id.includes('?')) return false;
  return CSS_EXTENSIONS.some((extension) => id.endsWith(extension));
}

/**
 * Orders the stylesheets reachable from the entries the way the code imports them: a depth-first
 * walk of each entry's imports in source order, so a stylesheet comes where it is first imported.
 * Entries are walked in sorted order, so the result never depends on the order modules finished
 * loading, which varies with machine load.
 */
export function orderCssModuleIds(
  entryIds: readonly string[],
  getImportedIds: (id: string) => readonly string[],
  isCss: (id: string) => boolean,
): string[] {
  const visited = new Set<string>();
  const ordered: string[] = [];
  const visit = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    if (isCss(id)) ordered.push(id);
    getImportedIds(id).forEach(visit);
  };
  [...entryIds].sort().forEach(visit);
  return ordered;
}

// Appended after all other styles, so this library's styles override those of the code that loads
// it. Guarded so the bundle can also be loaded where there is no document.
const INJECT_STYLE_FUNCTION = `
function injectStyle(css) {
  if (typeof document === 'undefined') return;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
}
`;

/**
 * Takes every stylesheet out of the bundle and has each entry chunk inject all of them into the
 * page in one `<style>` element, in import order (see `orderCssModuleIds`).
 */
export function injectCss(): Plugin {
  const cssById = new Map<string, string>();
  return {
    name: 'platform-bible-react:inject-css',
    // Storybook and Vitest load this config too, but never render a library chunk, so emptying
    // their CSS in `transform` would leave them unstyled.
    apply: 'build',
    // Never cleared between builds: in watch mode Rollup re-transforms only the modules that
    // changed, so clearing would drop every unchanged stylesheet. Stale entries are harmless,
    // because the order comes from walking the live module graph.
    transform(code, id) {
      if (!isCssModule(id)) return undefined;
      cssById.set(id, code);
      // Nothing of the stylesheet is left in the module, so there is nothing to map.
      return { code: '', map: { mappings: '' } };
    },
    renderChunk(code, chunk) {
      if (!chunk.isEntry) return undefined;
      const moduleIds = [...this.getModuleIds()];
      const entryIds = moduleIds.filter((id) => this.getModuleInfo(id)?.isEntry);
      const css = orderCssModuleIds(
        entryIds,
        (id) => {
          const info = this.getModuleInfo(id);
          return info ? [...info.importedIds, ...info.dynamicallyImportedIds] : [];
        },
        (id) => cssById.has(id),
      )
        .map((id) => cssById.get(id))
        .join('');
      return {
        code: `${code}${INJECT_STYLE_FUNCTION}injectStyle(${JSON.stringify(css)});\n`,
        // Rollup reads null as "this code moved nothing, keep the map" but undefined as "the map is
        // missing", which empties the chunk's source map. Appending moves nothing.
        // eslint-disable-next-line no-null/no-null
        map: null,
      };
    },
  };
}
