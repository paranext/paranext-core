// @vitest-environment jsdom
import { readFileSync } from 'fs';
import { join } from 'path';
import postcss, { type Rule } from 'postcss';
import { compile } from 'sass';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CHARACTER_MARKER_BAR_HOST_CLASS_NAME,
  getSimpleModeRootClassNames,
} from './platform-scripture-editor.utils';
import {
  descendants,
  parseSource,
  parseWebViewSource,
  propExpressions,
} from './web-view-source.test-utils';

/**
 * The marker classes that scope a rule to Simple mode. `_simple-mode.scss` explains why the scoping
 * has to be done with classes rather than `[data-interface-mode='simple']`.
 */
const SIMPLE_SCOPE_PREFIXES = ['.editor-container-simple', '.scripture-editor-tab-nav-simple'];

const SIMPLE_MODE_SCSS_PATH = join(__dirname, '_simple-mode.scss');
const USJ_NODES_SCSS_PATH = join(__dirname, '_usj-nodes.scss');
/**
 * The standard USFM stylesheet the data provider ships; it says which markers are character
 * markers.
 */
const USFM_STY_PATH = join(__dirname, '../../../../c-sharp/assets/usfm.sty');

/** Splits a comma-separated list on its top-level commas, not the ones inside `(…)`. */
function splitTopLevelCommas(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  [...list].forEach((character) => {
    if (character === '(') depth += 1;
    if (character === ')') depth -= 1;
    if (character === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += character;
  });
  parts.push(current);
  return parts;
}

/**
 * `_simple-mode.scss` compiled, so nested rules are checked as the browser sees them: every rule
 * with its full selector.
 */
function compiledSimpleModeRules(): Rule[] {
  const rules: Rule[] = [];
  postcss.parse(compile(SIMPLE_MODE_SCSS_PATH).css).walkRules((rule) => {
    rules.push(rule);
  });
  return rules;
}

/** The value a rule's own declaration of `prop` sets, if it has one. */
function declarationValue(rule: Rule | undefined, prop: string): string | undefined {
  return rule?.nodes.flatMap((node) =>
    node.type === 'decl' && node.prop === prop ? [node.value] : [],
  )[0];
}

/**
 * Every transition delay a rule's own declarations set, in ms, from `transition-delay` or
 * `transition`.
 */
function transitionDelaysMs(rule: Rule | undefined): number[] {
  const toMs = (time: string) => parseFloat(time) * (time.endsWith('ms') ? 1 : 1000);
  return (rule?.nodes ?? []).flatMap((node) => {
    if (node.type !== 'decl') return [];
    if (node.prop === 'transition-delay')
      return splitTopLevelCommas(node.value).map((time) => toMs(time.trim()));
    if (node.prop !== 'transition') return [];
    // In the shorthand, a transition's second time is its delay.
    return splitTopLevelCommas(node.value).map((transition) => {
      const times = transition.match(/[\d.]+m?s\b/g) ?? [];
      return times.length > 1 ? toMs(times[1]) : 0;
    });
  });
}

/** Declarations a character rule can carry without making its text look different. */
const NON_VISUAL_DECLARATIONS = new Set(['font-size: 100%']);

/**
 * Character markers in `usfm.sty` that the editor does not render as a character span: `\fig` is a
 * figure, and the table-cell markers (`\th1`, `\tcr2`, …) are real table cells.
 */
function isRenderedAsCharacterSpan(marker: string): boolean {
  return marker !== 'fig' && !/^t[hc][cr]?\d+$/.test(marker);
}

/**
 * Body-text character markers: `\StyleType Character` in `usfm.sty`, leaving out the footnote and
 * cross-reference markers (`\TextType NoteText`).
 */
function bodyTextCharacterMarkers(): string[] {
  const field = (block: string, name: string) =>
    block
      .split('\n')
      .find((line) => line.startsWith(`\\${name} `))
      ?.slice(name.length + 2)
      .trim();

  return readFileSync(USFM_STY_PATH, 'utf8')
    .replace(/\r/g, '')
    .split('\n\\Marker ')
    .slice(1)
    .filter(
      (block) =>
        field(block, 'StyleType')?.toLowerCase() === 'character' &&
        field(block, 'TextType') !== 'NoteText',
    )
    .map((block) => block.split('\n')[0].trim())
    .filter(isRenderedAsCharacterSpan);
}

/**
 * The body-text character markers whose `_usj-nodes.scss` styling changes nothing visible. That
 * file is all of Simple's character styling (the project stylesheet applies in Standard view only).
 * Every rule naming a marker counts, wherever it sits and however its selector is grouped.
 */
function markersWithNoVisibleStyle(): string[] {
  const declarationsByMarker = new Map<string, string[]>();
  postcss.parse(readFileSync(USJ_NODES_SCSS_PATH, 'utf8')).walkRules((rule) => {
    const declarations = rule.nodes.flatMap((node) =>
      node.type === 'decl' ? [`${node.prop}: ${node.value}`] : [],
    );
    rule.selectors.forEach((selector) => {
      [...selector.matchAll(/\.usfm_([\w-]+)/g)].forEach(([, marker]) => {
        declarationsByMarker.set(marker, [
          ...(declarationsByMarker.get(marker) ?? []),
          ...declarations,
        ]);
      });
    });
  });

  return bodyTextCharacterMarkers()
    .filter((marker) =>
      (declarationsByMarker.get(marker) ?? []).every((declaration) =>
        NON_VISUAL_DECLARATIONS.has(declaration),
      ),
    )
    .sort();
}

/** The `.usfm_*` markers named in a selector's `:is(…)` list. */
function markersInIsList(selector: string): string[] {
  const isList = /:is\(([^)]*)\)/.exec(selector);
  if (!isList) throw new Error(`${selector} has no :is(…) marker list`);
  return isList[1]
    .split(',')
    .map((marker) => marker.trim().replace(/^\.usfm_/, ''))
    .sort();
}

const MARKER_INDICATOR_SCOPE = '.editor-container-simple.character-marker-indicators';

describe('_simple-mode.scss', () => {
  it('scopes every rule to a Simple-mode marker class', () => {
    // This is the one failure mode no runtime test can catch: a selector that escapes the Simple
    // scope narrows the text column for every POWER-mode user too, silently, for a control they
    // cannot see. `_usj-nodes.scss` styles the editor in both modes and this file is compiled into
    // every web view's CSS, so the marker-class prefix is the only thing keeping Power untouched.
    const selectors = compiledSimpleModeRules().flatMap((rule) => rule.selectors);

    expect(selectors.length).toBeGreaterThan(0);
    const escaped = selectors.filter(
      (selector) => !SIMPLE_SCOPE_PREFIXES.some((prefix) => selector.startsWith(prefix)),
    );
    expect(escaped).toEqual([]);
  });

  it('reserves exactly 64px for the character-marker bar, in absolute units', () => {
    // Pinned because this single value is the whole text-column cost of the feature, and because the
    // bar container's inline `width` reads the same custom property — a change here silently resizes
    // both. 64px fits an icon-only trigger exactly, with no slack: the icon, chevron, `gap-1.5`,
    // padding, and border are ~56px, plus the toolbar's own 8px margin.
    const scss = readFileSync(SIMPLE_MODE_SCSS_PATH, 'utf8');

    expect(scss).toContain('--psc-character-marker-bar-width: 64px;');
    // The UNIT is the point, not just the number: every term in the 56px of chrome is a fixed pixel
    // amount, so a font-relative reservation under-reserves at any base font size below 16px and the
    // trigger spills inline-start over project text.
    expect(scss).not.toMatch(/--psc-character-marker-bar-width:\s*[\d.]+(em|rem|%|ch|ex)/);
  });

  it('gates the bar on the same conditions the reservation selects on', () => {
    // The highest-coupling point in this feature, and the one failure it exists to prevent: a bar
    // that renders where this stylesheet does not match paints over project text. The two halves
    // live in different languages and different files, so nothing but this test can hold them
    // together. The CSS side cannot select on `.editor-container-simple` alone: this stylesheet is
    // compiled into the Model Text and resource-text panels too, which apply that class and have no
    // bar, and the Model Text panel renders gutter markers. `character-marker-bar-host`, which only
    // the Scripture editor root carries (whenever it is not in Power mode, as the bar's gate
    // requires), is what keeps the reservation to the editor that has the bar.
    //
    // Deliberately a source scan, in the same spirit as the scope guard above: the mount site is
    // deep inside a web view that cannot be rendered in isolation, and a refactor that restates the
    // gate differently SHOULD fail here rather than pass quietly.
    const scss = readFileSync(SIMPLE_MODE_SCSS_PATH, 'utf8');
    const webView = readFileSync(join(__dirname, 'platform-scripture-editor.web-view.tsx'), 'utf8');

    // CSS side: the host class and the gutter class on one selector, so BOTH are required.
    expect(scss).toContain(
      `.editor-container-simple.${CHARACTER_MARKER_BAR_HOST_CLASS_NAME} .usfm.psc-gutter-markers {`,
    );
    // React side: the bar slot is empty unless the same conditions hold.
    expect(webView).toContain('isPowerMode || !viewOptions.hasGutterParaMarkers ? undefined');
  });

  describe('character-marker bar reservation', () => {
    /** The rules that reserve the bar's width beside the text. */
    const reservationRules = () =>
      compiledSimpleModeRules().filter((rule) =>
        rule.nodes.some(
          (node) =>
            node.type === 'decl' &&
            (node.prop === 'padding-inline-end' || node.prop === 'padding-left') &&
            node.value.includes('--psc-character-marker-bar-width'),
        ),
      );

    /**
     * Gutter-marker text as the editor renders it, under a root carrying `rootClasses`: the element
     * the reservation pads.
     */
    const gutterTextUnder = (rootClasses: string[], dir: 'ltr' | 'rtl') => {
      const root = document.createElement('div');
      root.className = rootClasses.join(' ');
      root.innerHTML = `<div class="editor-container"><div class="editor-input usfm psc-gutter-markers" dir="${dir}"></div></div>`;
      document.body.append(root);
      const text = root.querySelector('.usfm');
      if (!text) throw new Error('fixture did not render');
      return text;
    };

    const isReserved = (element: Element) =>
      reservationRules().some((rule) =>
        rule.selectors.some((selector) => element.matches(selector)),
      );

    afterEach(() => {
      document.body.replaceChildren();
    });

    it('finds the reservation rules, one per direction', () => {
      // Keeps the matching tests below from passing against an empty rule list.
      expect(reservationRules()).toHaveLength(2);
    });

    it.each(['ltr', 'rtl'] as const)(
      'reserves the bar’s space beside the Scripture editor’s Simple text (%s)',
      (dir) => {
        // One Simple case stands for all of them: `getSimpleModeRootClassNames`'s own tests pin
        // that every Simple case carries the host class this rule matches on.
        expect(
          isReserved(
            gutterTextUnder(
              getSimpleModeRootClassNames({
                isPowerMode: false,
                isInterfaceModeLoading: false,
                isDurablyReadOnly: false,
              }),
              dir,
            ),
          ),
        ).toBe(true);
      },
    );

    it.each(['ltr', 'rtl'] as const)(
      'reserves no space beside gutter text in the read-only Simple panels (%s)',
      (dir) => {
        // The root classes the Model Text and resource-text panels apply: the source scan below
        // pins that they apply `editor-container-simple` and none of the editor root's other classes.
        expect(isReserved(gutterTextUnder(['editor-container-simple'], dir))).toBe(false);
      },
    );

    it('reserves nothing in Power mode', () => {
      expect(
        isReserved(
          gutterTextUnder(
            getSimpleModeRootClassNames({
              isPowerMode: true,
              isInterfaceModeLoading: false,
              isDurablyReadOnly: false,
            }),
            'ltr',
          ),
        ),
      ).toBe(false);
    });
  });

  it('reserves the gutter in unzoomed pixels, in both directions, so the fixed-size bar never overlaps zoomed text', () => {
    // The reservation is padding on `.usfm`, inside the editor's content-zoom area; the bar sits
    // outside that area at its own fixed 64px. Divided by the area's factor, the padding renders at
    // exactly the bar's width at every zoom level, instead of shrinking under it below 100 %.
    // Whitespace-insensitive, so the formatter's line breaks inside `calc(` cannot fail it.
    const scss = readFileSync(SIMPLE_MODE_SCSS_PATH, 'utf8')
      .replace(/\s+/g, ' ')
      .replace(/\( /g, '(')
      .replace(/ \)/g, ')');
    const reservation =
      'calc(var(--psc-character-marker-bar-width) / var(--platform-content-zoom-main, var(--platform-content-zoom-default, 1)))';

    expect(scss).toContain(`padding-inline-end: ${reservation};`);
    expect(scss).toContain(`padding-left: ${reservation};`);
    expect(scss).not.toMatch(
      /padding-(inline-end|left):\s*var\(--psc-character-marker-bar-width\);/,
    );
  });

  it('keeps the active text box’s end stroke between the caret and the bar trigger at every zoom level', () => {
    // The trigger starts 4px past the text column and does not zoom; the box's reach past the
    // column and its stroke do, unless both are divided by the area's factor. Zoomed, the stroke
    // grows back over the column's last pixels and hides the caret at a line's end from about
    // 170 %. The offset and the width are the ones `_usj-nodes.scss` gives the box everywhere
    // else, so the two cannot drift apart.
    const baseBox = /\.psc-active-focus \.psc-active-text::after\s*\{([^}]*)\}/.exec(
      readFileSync(USJ_NODES_SCSS_PATH, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''),
    )?.[1];
    const baseOffset = /inset-inline-end:\s*([^;]+);/.exec(baseBox ?? '')?.[1]?.trim();
    const baseStroke = /border:\s*(\S+)\s/.exec(baseBox ?? '')?.[1];
    const code = compiledSimpleModeRules()
      .filter(
        (rule) =>
          rule.selector === '.editor-container-simple .psc-active-focus .psc-active-text::after',
      )
      .flatMap((rule) => rule.nodes.flatMap((node) => (node.type === 'decl' ? [node] : [])))
      .map((decl) => `${decl.prop}: ${decl.value}`);

    expect(baseOffset).toBe('-3px');
    expect(baseStroke).toBe('2.5px');
    expect(code).toEqual([
      `inset-inline-end: calc(${baseOffset} / var(--platform-content-zoom-main, var(--platform-content-zoom-default, 1)))`,
      `border-width: calc(${baseStroke} / var(--platform-content-zoom-main, var(--platform-content-zoom-default, 1)))`,
    ]);
  });

  describe('character markers with no visible style', () => {
    const indicatorRules = () =>
      compiledSimpleModeRules().filter(({ selector }) =>
        selector.startsWith(MARKER_INDICATOR_SCOPE),
      );
    const restingRule = () => indicatorRules().find(({ selector }) => !selector.endsWith(':hover'));
    const hoverRule = () => indicatorRules().find(({ selector }) => selector.endsWith(':hover'));

    it('finds the markers it is meant to find', () => {
      // Guards the derivation itself, so the equality check below cannot pass vacuously.
      const markers = markersWithNoVisibleStyle();

      expect(markers).toEqual(expect.arrayContaining(['w', 'wg', 'wh', 'wa', 'rb', 'ior']));
      ['bd', 'nd', 'wj', 'ft', 'xt', 'tc1', 'fig'].forEach((marker) =>
        expect(markers).not.toContain(marker),
      );
    });

    it('marks exactly the markers whose style is invisible, on hover too', () => {
      // A marker that gains a visible style in `_usj-nodes.scss` must leave the list, or bold or
      // underlined text picks up the tint; one that loses it must join, or users type inside it
      // unawares again.
      expect(indicatorRules()).toHaveLength(2);
      indicatorRules().forEach(({ selector }) =>
        expect(markersInIsList(selector)).toEqual(markersWithNoVisibleStyle()),
      );
    });

    it('draws the hover line only after a delay and starts removing it at once', () => {
      // The line is always drawn but transparent. Only the hover rule carries a delay, so the
      // line fades in late and starts fading out as soon as the pointer leaves.
      const resting = restingRule();
      const hovered = hoverRule();
      const hoverColor = declarationValue(hovered, 'text-decoration-color');

      expect(declarationValue(resting, 'text-decoration-line')).toBe('underline');
      expect(declarationValue(resting, 'text-decoration-color')).toBe('transparent');
      expect(hoverColor).toBeDefined();
      expect(hoverColor).not.toBe('transparent');
      expect(Math.max(0, ...transitionDelaysMs(resting))).toBe(0);
      expect(Math.max(0, ...transitionDelaysMs(hovered))).toBeGreaterThan(0);
    });

    it('is switched on from the Scripture editor root only, not the read-only Simple panels', () => {
      // When the class applies is unit-tested on `getSimpleModeRootClassNames`; this checks the
      // editor root uses it and the panels do not.
      expect(
        propExpressions(parseWebViewSource(), 'div', 'className').some((expression) =>
          expression.includes('getSimpleModeRootClassNames('),
        ),
      ).toBe(true);
      ['model-text-panel.component.tsx', 'resource-text-panel.component.tsx'].forEach((panel) => {
        const nodes = descendants(parseSource(panel));
        const strings = nodes.flatMap((node) =>
          ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node) || ts.isJsxText(node)
            ? [node.text]
            : [],
        );
        expect(strings.some((text) => text.includes('editor-container-simple'))).toBe(true);
        expect(strings.some((text) => text.includes('character-marker-indicators'))).toBe(false);
        expect(strings.some((text) => text.includes(CHARACTER_MARKER_BAR_HOST_CLASS_NAME))).toBe(
          false,
        );
        expect(
          nodes.some(
            (node) =>
              ts.isIdentifier(node) &&
              (node.text === 'getSimpleModeRootClassNames' ||
                node.text === 'CHARACTER_MARKER_BAR_HOST_CLASS_NAME'),
          ),
        ).toBe(false);
      });
    });
  });
});
