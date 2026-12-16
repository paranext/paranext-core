import { describe, expect, it } from 'vitest';
import { isCssModule, orderCssModuleIds } from './inject-css.vite-plugin';

/** Builds an import lookup from a module graph written as `id -> imported ids, in order`. */
function importsOf(graph: Record<string, string[]>) {
  return (id: string) => graph[id] ?? [];
}

const isCss = (id: string) => id.endsWith('.css');

describe('orderCssModuleIds', () => {
  it('orders CSS the way the entry imports it, not the way files finish loading', () => {
    const graph = {
      'index.ts': ['index.css', 'footnote-editor.tsx', 'results-viewer.tsx'],
      'footnote-editor.tsx': ['editor-overrides.css'],
      'results-viewer.tsx': ['results-viewer.css'],
    };
    expect(orderCssModuleIds(['index.ts'], importsOf(graph), isCss)).toEqual([
      'index.css',
      'editor-overrides.css',
      'results-viewer.css',
    ]);
  });

  it('lists a stylesheet imported from several places once, where it is first imported', () => {
    const graph = {
      'index.ts': ['a.tsx', 'b.tsx'],
      'a.tsx': ['shared.css', 'a.css'],
      'b.tsx': ['shared.css', 'b.css'],
    };
    expect(orderCssModuleIds(['index.ts'], importsOf(graph), isCss)).toEqual([
      'shared.css',
      'a.css',
      'b.css',
    ]);
  });

  it('gives the same order whatever order the entries are listed in', () => {
    const graph = {
      'index.ts': ['index.css', 'a.tsx'],
      'experimental.ts': ['index.css', 'b.tsx'],
      'a.tsx': ['a.css'],
      'b.tsx': ['b.css'],
    };
    const forward = orderCssModuleIds(['index.ts', 'experimental.ts'], importsOf(graph), isCss);
    const backward = orderCssModuleIds(['experimental.ts', 'index.ts'], importsOf(graph), isCss);
    expect(forward).toEqual(['index.css', 'b.css', 'a.css']);
    expect(backward).toEqual(forward);
  });

  it('finishes on an import cycle', () => {
    const graph = {
      'index.ts': ['a.tsx'],
      'a.tsx': ['b.tsx', 'a.css'],
      'b.tsx': ['a.tsx', 'b.css'],
    };
    expect(orderCssModuleIds(['index.ts'], importsOf(graph), isCss)).toEqual(['b.css', 'a.css']);
  });
});

describe('isCssModule', () => {
  it.each(['/src/index.css', '/src/theme.less'])('captures the stylesheet %s', (id) =>
    expect(isCssModule(id)).toBe(true),
  );

  it.each(['/src/index.css?inline', '/src/index.css?raw', '/src/index.css?url', '/src/index.ts'])(
    'leaves %s alone',
    (id) => expect(isCssModule(id)).toBe(false),
  );
});
