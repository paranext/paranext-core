import { readFileSync } from 'fs';
import { join } from 'path';
import postcss from 'postcss';
import { compile } from 'sass';
import { describe, expect, it } from 'vitest';

const EDITOR_OVERRIDES_SCSS_PATH = join(__dirname, '_editor-overrides.scss');
const USJ_NODES_SCSS_PATH = join(__dirname, '_usj-nodes.scss');
const DEMO_EDITOR_OVERRIDES_CSS_PATH = join(
  __dirname,
  '../../../../lib/platform-bible-react/src/components/demo/scripture-editor/editor-overrides.css',
);

const ENHANCED_RESOURCES_EDITOR_OVERRIDES_SCSS_PATH = join(
  __dirname,
  '../../platform-enhanced-resources/src/_editor-overrides.scss',
);

/**
 * The selectors in a stylesheet that style focus on whatever element holds it, because the compound
 * selector carrying `:focus` or `:focus-visible` names no element, class, id or attribute outside a
 * `:not()`. Selectors for a pseudo-element, such as `:focus ::selection`, do not draw on the
 * focused element and are left out.
 */
function selectorsStylingAnyFocusedElement(stylesheetPath: string): string[] {
  const selectors: string[] = [];
  postcss.parse(compile(stylesheetPath).css).walkRules((rule) => {
    rule.selectors.forEach((selector) => {
      if (selector.includes('::')) return;
      const subject =
        selector
          .replace(/:not\([^)]*\)/g, '')
          .trim()
          .split(/[\s>+~]+/)
          .pop() ?? '';
      if (/^\*?(:focus(-visible)?)+$/.test(subject)) selectors.push(selector);
    });
  });
  return selectors;
}

/** The top-level `::selection` rule (the unfocused selection), as sorted `prop: value` strings. */
function unfocusedSelectionDeclarations(stylesheetPath: string): string[] {
  const body = /(?:^|\n)::selection \{([^}]*)\}/.exec(readFileSync(stylesheetPath, 'utf8'))?.[1];
  if (body === undefined) throw new Error(`${stylesheetPath} has no top-level ::selection rule`);
  return postcss
    .parse(`a {${body}}`)
    .nodes.flatMap((rule) => (rule.type === 'rule' ? rule.nodes : []))
    .flatMap((node) => (node.type === 'decl' ? [`${node.prop}: ${node.value}`] : []))
    .sort();
}

/**
 * Pins the right-click context menu's viewport-capped, visibly-scrollable list — see the comment
 * above the rule in `_editor-overrides.scss` for why this cannot be dropped on a routine vendored
 * refresh. Modeled on `simple-mode.scss.test.ts`'s source-scan approach: the affordance is a CSS
 * rule with no React counterpart to exercise, so a text pin is what catches a refresh silently
 * reinstating the vendored file's fixed 200px cap and hidden scrollbar.
 */
describe('_editor-overrides.scss', () => {
  it('caps the context menu list to the viewport instead of a fixed 200px', () => {
    const scss = readFileSync(EDITOR_OVERRIDES_SCSS_PATH, 'utf8');

    expect(scss).toContain('.typeahead-popover.auto-embed-menu ul {');
    expect(scss).toContain('max-height: calc(100vh - 16px);');
  });

  it('shows a visible, thin scrollbar for the context menu list rather than the vendored hidden one', () => {
    const scss = readFileSync(EDITOR_OVERRIDES_SCSS_PATH, 'utf8');

    expect(scss).toContain('overflow-y: auto;');
    expect(scss).toContain('scrollbar-width: thin;');
  });

  it('keeps a wheel scroll at the end of the list from chaining to the ancestor and closing the menu', () => {
    const scss = readFileSync(EDITOR_OVERRIDES_SCSS_PATH, 'utf8');

    expect(scss).toContain('overscroll-behavior: contain;');
  });

  // These stylesheets are unlayered, so a focus style on every element beats each component's own
  // Tailwind focus classes whatever their specificity. `:focus-visible` also matches a text input
  // or a menu opened with the mouse, so such a rule draws rings after ordinary clicks.
  it.each([
    ['the Scripture editor', EDITOR_OVERRIDES_SCSS_PATH],
    ['the Storybook demo editor', DEMO_EDITOR_OVERRIDES_CSS_PATH],
    ['Enhanced Resources', ENHANCED_RESOURCES_EDITOR_OVERRIDES_SCSS_PATH],
  ])('leaves focus rings to each component in %s', (_name, stylesheetPath) => {
    expect(selectorsStylingAnyFocusedElement(stylesheetPath)).toEqual([]);
  });

  // In every built-in theme `--secondary` equals or nearly equals `--muted`, the Simple tint on
  // character markers with no visible style, so a selection there would vanish into it.
  it('keeps the unfocused selection off the character-marker tint and its look-alike', () => {
    const background = unfocusedSelectionDeclarations(EDITOR_OVERRIDES_SCSS_PATH).find(
      (declaration) => declaration.startsWith('background-color: '),
    );

    expect(background).toBeDefined();
    expect(background).not.toMatch(/var\(--(secondary|muted)\)/);
  });

  it('shows the unfocused selection in the Storybook demo editor as the app does', () => {
    expect(unfocusedSelectionDeclarations(DEMO_EDITOR_OVERRIDES_CSS_PATH)).toEqual(
      unfocusedSelectionDeclarations(EDITOR_OVERRIDES_SCSS_PATH),
    );
  });

  // A match the editor paints as several elements keeps one rounded outline: a radius on the base
  // class would round every element's corners and notch the match where two elements meet. The
  // corner rules name the base class as well, to outrank a registered annotation style's overrides.
  it("rounds only a find match's outer corners", () => {
    const scss = readFileSync(EDITOR_OVERRIDES_SCSS_PATH, 'utf8');
    const base = /\.editor-typed-mark-external-find-result-highlight \{([^}]*)\}/.exec(scss)?.[1];

    expect(base).toBeDefined();
    expect(base).not.toMatch(/radius/);
    expect(scss).toMatch(
      /\.editor-typed-mark-external-find-result-highlight\.editor-typed-markStart-external-find-result-highlight \{\s*border-start-start-radius: 2px;\s*border-end-start-radius: 2px;\s*\}/,
    );
    expect(scss).toMatch(
      /\.editor-typed-mark-external-find-result-highlight\.editor-typed-markEnd-external-find-result-highlight \{\s*border-start-end-radius: 2px;\s*border-end-end-radius: 2px;\s*\}/,
    );
  });
});

describe('selected paragraph marker row', () => {
  // The editor marks the paragraph whose gutter marker is selected with `psc-para-marker-selected`.
  // Selection gets a channel of its own, as in adr-list-selection-on-a-dedicated-visual-channel,
  // never the active-text focus box. Unlike that ADR's comment cards, the row also takes a fill
  // (its background carries no status), and fill and bar reach across the gutter as box-shadows.
  // Which tokens the bar and glyph are painted in is pinned by
  // paragraph-marker-selection-contrast.test.ts, next to the contrast sweep over those tokens.

  /** The stylesheet with its comments removed, so prose that names a selector cannot match it. */
  const declarations = readFileSync(EDITOR_OVERRIDES_SCSS_PATH, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /** The declarations of the rule with exactly this selector, or undefined if there is none. */
  const block = (selector: string) =>
    declarations.match(new RegExp(`(?:^|\\})\\s*${escape(selector)}\\s*\\{([^}]*)\\}`))?.[1];
  const SELECTED_ROW = '.psc-gutter-markers .para.psc-para-marker-selected';

  it('measures the reach in a gutter width registered as a length, not in the paragraph’s own font size', () => {
    // An unregistered `4em` resolves where it is used, so a `\mt1` (166%) would push the bar past
    // the editor's edge, where it is clipped, and a `\cd` (91%) would stop it inside the gutter.
    // usj-nodes-styles.test.ts pins the registration and the gutter's value in both copies; this
    // pins only that the gutter the reach reads is registered and set, outside a comment.
    const usjNodes = readFileSync(USJ_NODES_SCSS_PATH, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(usjNodes).toMatch(/@property --psc-gutter-width\s*\{/);
    expect(usjNodes).toMatch(/(?:^|\})\s*\.psc-gutter-markers\s*\{[^}]*--psc-gutter-width:/);
    const reach = block(SELECTED_ROW)?.match(/--psc-para-marker-selection-reach:([^;]*);/)?.[1];
    expect(reach).toContain('var(--psc-gutter-width)');
  });

  it('fills the row and reaches the fill and bar toward the left in LTR', () => {
    const ltr = block(SELECTED_ROW);
    expect(ltr).toContain('background-color: var(--accent)');
    // Toward inline-start, which is the left in LTR.
    expect(ltr).toMatch(/box-shadow:\s*calc\(4px - var\(--psc-para-marker-selection-reach\)\)/);
  });

  it('mirrors the fill and bar to the right in RTL', () => {
    const rtl = block(".psc-gutter-markers[dir='rtl'] .para.psc-para-marker-selected");
    expect(rtl).toMatch(/box-shadow:\s*calc\(var\(--psc-para-marker-selection-reach\) - 4px\)/);
  });

  it('strengthens the selected glyph', () => {
    const glyph = block(`${SELECTED_ROW} > .marker:not(.verse):not(.chapter):first-child`);
    expect(glyph).toContain('font-weight: 700');
  });

  it('keeps an unselected glyph regular, even in a bold heading', () => {
    const glyph = block(
      '.psc-gutter-markers .para > .marker:not(.verse):not(.chapter):first-child',
    );
    expect(glyph).toMatch(/(?:^|[;\s])font-weight: 400;/);
  });

  it('keeps the selected row visible in forced colors, which drop the box-shadow and fill', () => {
    const forcedColors = declarations.match(
      new RegExp(
        `@media \\(forced-colors: active\\)\\s*\\{\\s*${escape(SELECTED_ROW)}\\s*\\{([^}]*)\\}`,
      ),
    )?.[1];
    expect(forcedColors).toMatch(/outline:[^;]*\bHighlight\b/);
  });

  it('uses no pseudo-element, which the focus box and book code already own', () => {
    // Positive control first: the selector this sweep looks for is present at all.
    expect(declarations).toContain('.psc-para-marker-selected');
    expect(declarations).not.toMatch(/\.psc-para-marker-selected[^{,]*::?(?:before|after)/);
  });
});

describe('armed merge tint at content zoom', () => {
  const ARMED_TINT =
    '.psc-gutter-markers .para > .marker.para-merge-armed:not(.verse):not(.chapter):first-child::before';
  const ZOOM = 'var(--platform-content-zoom-main, var(--platform-content-zoom-default, 1))';

  /** Each compiled rule's own declarations, as `prop: value` strings, keyed by its selector. */
  function compiledDeclarations(stylesheetPath: string): Map<string, string[]> {
    const rules = new Map<string, string[]>();
    postcss.parse(compile(stylesheetPath).css).walkRules((rule) => {
      const declarations = rule.nodes.flatMap((node) =>
        node.type === 'decl' ? [`${node.prop}: ${node.value}`] : [],
      );
      rules.set(rule.selector, [...(rules.get(rule.selector) ?? []), ...declarations]);
    });
    return rules;
  }

  it('divides only the bounds the editor publishes by the zoom, so the tint stays on the text', () => {
    // The editor publishes the bounds in on-screen pixels, already zoomed; the tint is inside the
    // zoom area, which multiplies them again. The 3px padding is in the text's own scale.
    const padding = /\$armed-marker-padding:\s*([^;]+);/.exec(
      readFileSync(USJ_NODES_SCSS_PATH, 'utf8'),
    )?.[1];
    const base = compiledDeclarations(USJ_NODES_SCSS_PATH).get(ARMED_TINT);
    const override = compiledDeclarations(EDITOR_OVERRIDES_SCSS_PATH).get(`.usfm${ARMED_TINT}`);

    expect(padding).toBe('3px');
    // The rule this overrides still exists under the selector one class less specific.
    expect(base).toContain('left: calc(var(--para-merge-armed-text-left, 0px) - 3px)');
    expect(override).toEqual([
      `left: calc(var(--para-merge-armed-text-left, 0px) / ${ZOOM} - ${padding})`,
      // Unpublished, the width is the marker's whole box; the fallback is scaled up by the zoom so
      // the division leaves it at 100%.
      `width: calc(var(--para-merge-armed-text-width, calc(100% * ${ZOOM})) / ${ZOOM} + 6px)`,
    ]);
  });
});
