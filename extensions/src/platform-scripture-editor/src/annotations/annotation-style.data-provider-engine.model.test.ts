import type { AnnotationStyleProperties } from 'platform-scripture-editor';
import { AnnotationStyleDataProviderEngine } from './annotation-style.data-provider-engine.model';

/** The stylesheet the engine builds for one style registered as `check`. */
async function stylesheetFor(properties: AnnotationStyleProperties): Promise<string> {
  const engine = new AnnotationStyleDataProviderEngine();
  await engine.registerAnnotationStyle('check', properties);
  return engine.getAnnotationStylesheet();
}

const BASE = '.editor-typed-mark-external-check';
const NOT_START = `${BASE}:where(:not(.editor-typed-markStart-external-check))`;
const NOT_END = `${BASE}:where(:not(.editor-typed-markEnd-external-check))`;

/** One CSS rule as the engine writes it. */
function rule(selector: string, ...declarations: string[]): string {
  return `${selector} {\n${declarations.map((d) => `  ${d};`).join('\n')}\n}`;
}

describe('AnnotationStyleDataProviderEngine stylesheet', () => {
  it('keeps a border and radius whole on the base and removes the inline sides elsewhere', async () => {
    expect(
      await stylesheetFor({
        backgroundColor: 'rgba(255, 0, 0, 0.1)',
        border: '1px solid red',
        borderRadius: '4px',
      }),
    ).toBe(
      [
        rule(
          BASE,
          'background-color: rgba(255, 0, 0, 0.1)',
          'border: 1px solid red',
          'border-radius: 4px',
        ),
        rule(
          NOT_START,
          'border-inline-start: none',
          'border-start-start-radius: 0',
          'border-end-start-radius: 0',
        ),
        rule(
          NOT_END,
          'border-inline-end: none',
          'border-start-end-radius: 0',
          'border-end-end-radius: 0',
        ),
      ].join('\n\n'),
    );
  });

  it('keeps one- and two-value padding and margin whole and removes their inline sides', async () => {
    expect(await stylesheetFor({ padding: '1px 4px', margin: '2px' })).toBe(
      [
        rule(BASE, 'padding: 1px 4px', 'margin: 2px'),
        rule(NOT_START, 'padding-inline-start: 0', 'margin-inline-start: 0'),
        rule(NOT_END, 'padding-inline-end: 0', 'margin-inline-end: 0'),
      ].join('\n\n'),
    );
  });

  it('handles three- and four-value padding and margin', async () => {
    expect(await stylesheetFor({ padding: '1px 2px 3px', margin: '1px 2px 3px 4px' })).toBe(
      [
        rule(BASE, 'padding: 1px 2px 3px', 'margin: 1px 2px 3px 4px'),
        rule(NOT_START, 'padding-inline-start: 0', 'margin-inline-start: 0'),
        rule(NOT_END, 'padding-inline-end: 0', 'margin-inline-end: 0'),
      ].join('\n\n'),
    );
  });

  it('handles a var() holding several values and a var() beside another value', async () => {
    expect(
      await stylesheetFor({
        padding: 'var(--gap)',
        margin: '1px var(--gap)',
        borderRadius: 'var(--r)',
      }),
    ).toBe(
      [
        rule(BASE, 'padding: var(--gap)', 'margin: 1px var(--gap)', 'border-radius: var(--r)'),
        rule(
          NOT_START,
          'padding-inline-start: 0',
          'margin-inline-start: 0',
          'border-start-start-radius: 0',
          'border-end-start-radius: 0',
        ),
        rule(
          NOT_END,
          'padding-inline-end: 0',
          'margin-inline-end: 0',
          'border-start-end-radius: 0',
          'border-end-end-radius: 0',
        ),
      ].join('\n\n'),
    );
  });

  it('handles an elliptical and a several-value radius', async () => {
    expect(await stylesheetFor({ borderRadius: '4px/8px' })).toBe(
      [
        rule(BASE, 'border-radius: 4px/8px'),
        rule(NOT_START, 'border-start-start-radius: 0', 'border-end-start-radius: 0'),
        rule(NOT_END, 'border-start-end-radius: 0', 'border-end-end-radius: 0'),
      ].join('\n\n'),
    );
    expect(await stylesheetFor({ borderRadius: '4px 8px' })).toContain('border-radius: 4px 8px;');
  });

  it('gives an override a priority when the host value has one, spaced or not', async () => {
    expect(
      await stylesheetFor({
        padding: '2px !important',
        margin: '1px 2px!important',
        border: '1px solid red !important',
        borderRadius: '4px !important',
      }),
    ).toBe(
      [
        rule(
          BASE,
          'padding: 2px !important',
          'margin: 1px 2px!important',
          'border: 1px solid red !important',
          'border-radius: 4px !important',
        ),
        rule(
          NOT_START,
          'padding-inline-start: 0 !important',
          'margin-inline-start: 0 !important',
          'border-inline-start: none !important',
          'border-start-start-radius: 0 !important',
          'border-end-start-radius: 0 !important',
        ),
        rule(
          NOT_END,
          'padding-inline-end: 0 !important',
          'margin-inline-end: 0 !important',
          'border-inline-end: none !important',
          'border-start-end-radius: 0 !important',
          'border-end-end-radius: 0 !important',
        ),
      ].join('\n\n'),
    );
  });

  it('gives only the override of an important property a priority', async () => {
    const stylesheet = await stylesheetFor({ padding: '2px !important', margin: '2px' });
    expect(stylesheet).toContain('  padding-inline-start: 0 !important;');
    expect(stylesheet).toContain('  margin-inline-start: 0;');
  });

  it('writes only the base rule for a style with no box property', async () => {
    expect(
      await stylesheetFor({ textDecorationLine: 'underline', textDecorationStyle: 'wavy' }),
    ).toBe(rule(BASE, 'text-decoration-line: underline', 'text-decoration-style: wavy'));
  });

  it('writes an override rule only for the box properties the style sets', async () => {
    const stylesheet = await stylesheetFor({ borderRadius: '2px' });
    expect(stylesheet).not.toContain('padding');
    expect(stylesheet).toContain('border-start-start-radius: 0;');
  });

  it('keeps several registered types from interfering', async () => {
    const engine = new AnnotationStyleDataProviderEngine();
    await engine.registerAnnotationStyle('one', { padding: '1px' });
    await engine.registerAnnotationStyle('two', { color: 'red' });
    await engine.registerAnnotationStyle('thr/ee', { border: '1px solid red' });
    expect(await engine.getAnnotationStylesheet()).toBe(
      [
        rule('.editor-typed-mark-external-one', 'padding: 1px'),
        rule('.editor-typed-mark-external-two', 'color: red'),
        rule('.editor-typed-mark-external-thr-ee', 'border: 1px solid red'),
        rule(
          '.editor-typed-mark-external-one:where(:not(.editor-typed-markStart-external-one))',
          'padding-inline-start: 0',
        ),
        rule(
          '.editor-typed-mark-external-one:where(:not(.editor-typed-markEnd-external-one))',
          'padding-inline-end: 0',
        ),
        rule(
          '.editor-typed-mark-external-thr-ee:where(:not(.editor-typed-markStart-external-thr-ee))',
          'border-inline-start: none',
        ),
        rule(
          '.editor-typed-mark-external-thr-ee:where(:not(.editor-typed-markEnd-external-thr-ee))',
          'border-inline-end: none',
        ),
      ].join('\n\n'),
    );
  });

  it("exempts an element from a side's override where a type that wins that box property has that edge", async () => {
    const engine = new AnnotationStyleDataProviderEngine();
    await engine.registerAnnotationStyle('outer', { padding: '0 4px', border: '1px solid red' });
    await engine.registerAnnotationStyle('inner', { padding: '0 2px' });
    const outer = '.editor-typed-mark-external-outer';
    const inner = '.editor-typed-mark-external-inner';
    expect(await engine.getAnnotationStylesheet()).toBe(
      [
        rule(outer, 'padding: 0 4px', 'border: 1px solid red'),
        rule(inner, 'padding: 0 2px'),
        rule(
          `${outer}:where(:not(.editor-typed-markStart-external-outer, .editor-typed-markStart-external-inner))`,
          'padding-inline-start: 0',
        ),
        rule(
          `${outer}:where(:not(.editor-typed-markStart-external-outer))`,
          'border-inline-start: none',
        ),
        rule(
          `${outer}:where(:not(.editor-typed-markEnd-external-outer, .editor-typed-markEnd-external-inner))`,
          'padding-inline-end: 0',
        ),
        rule(
          `${outer}:where(:not(.editor-typed-markEnd-external-outer))`,
          'border-inline-end: none',
        ),
        rule(
          `${inner}:where(:not(.editor-typed-markStart-external-inner))`,
          'padding-inline-start: 0',
        ),
        rule(`${inner}:where(:not(.editor-typed-markEnd-external-inner))`, 'padding-inline-end: 0'),
      ].join('\n\n'),
    );
  });

  it("keeps the later type's box whole over an earlier type's edge", async () => {
    // The outer box registered after the inner one: an element the inner annotation starts or ends
    // on is still a middle element of the outer one, whose base rule wins it.
    const engine = new AnnotationStyleDataProviderEngine();
    await engine.registerAnnotationStyle('inner', { border: '1px solid green' });
    await engine.registerAnnotationStyle('outer', { border: '2px solid blue' });
    const stylesheet = await engine.getAnnotationStylesheet();
    expect(stylesheet).toContain(
      rule(
        '.editor-typed-mark-external-outer:where(:not(.editor-typed-markStart-external-outer))',
        'border-inline-start: none',
      ),
    );
    expect(stylesheet).toContain(
      rule(
        '.editor-typed-mark-external-inner:where(:not(.editor-typed-markStart-external-inner, .editor-typed-markStart-external-outer))',
        'border-inline-start: none',
      ),
    );
  });

  it('lets an important value win a box property over a type registered later', async () => {
    const engine = new AnnotationStyleDataProviderEngine();
    await engine.registerAnnotationStyle('loud', { padding: '0 4px !important' });
    await engine.registerAnnotationStyle('quiet', { padding: '0 2px' });
    const stylesheet = await engine.getAnnotationStylesheet();
    expect(stylesheet).toContain(
      rule(
        '.editor-typed-mark-external-loud:where(:not(.editor-typed-markStart-external-loud))',
        'padding-inline-start: 0 !important',
      ),
    );
    expect(stylesheet).toContain(
      rule(
        '.editor-typed-mark-external-quiet:where(:not(.editor-typed-markStart-external-loud, .editor-typed-markStart-external-quiet))',
        'padding-inline-start: 0',
      ),
    );
  });

  it('lets the later of two important values win a box property', async () => {
    const engine = new AnnotationStyleDataProviderEngine();
    await engine.registerAnnotationStyle('first', { border: '1px solid green !important' });
    await engine.registerAnnotationStyle('second', { border: '2px solid blue !important' });
    const stylesheet = await engine.getAnnotationStylesheet();
    expect(stylesheet).toContain(
      rule(
        '.editor-typed-mark-external-second:where(:not(.editor-typed-markStart-external-second))',
        'border-inline-start: none !important',
      ),
    );
    expect(stylesheet).toContain(
      rule(
        '.editor-typed-mark-external-first:where(:not(.editor-typed-markStart-external-first, .editor-typed-markStart-external-second))',
        'border-inline-start: none !important',
      ),
    );
  });

  it('picks the winner of each box property apart', async () => {
    // `a` wins the padding (important), `b` the border (registered later).
    const engine = new AnnotationStyleDataProviderEngine();
    await engine.registerAnnotationStyle('a', {
      padding: '1px !important',
      border: '1px solid red',
    });
    await engine.registerAnnotationStyle('b', { padding: '2px', border: '2px solid blue' });
    const a = '.editor-typed-mark-external-a';
    const b = '.editor-typed-mark-external-b';
    expect(await engine.getAnnotationStylesheet()).toBe(
      [
        rule(a, 'padding: 1px !important', 'border: 1px solid red'),
        rule(b, 'padding: 2px', 'border: 2px solid blue'),
        rule(
          `${a}:where(:not(.editor-typed-markStart-external-a))`,
          'padding-inline-start: 0 !important',
        ),
        rule(
          `${a}:where(:not(.editor-typed-markStart-external-a, .editor-typed-markStart-external-b))`,
          'border-inline-start: none',
        ),
        rule(
          `${a}:where(:not(.editor-typed-markEnd-external-a))`,
          'padding-inline-end: 0 !important',
        ),
        rule(
          `${a}:where(:not(.editor-typed-markEnd-external-a, .editor-typed-markEnd-external-b))`,
          'border-inline-end: none',
        ),
        rule(
          `${b}:where(:not(.editor-typed-markStart-external-a, .editor-typed-markStart-external-b))`,
          'padding-inline-start: 0',
        ),
        rule(`${b}:where(:not(.editor-typed-markStart-external-b))`, 'border-inline-start: none'),
        rule(
          `${b}:where(:not(.editor-typed-markEnd-external-a, .editor-typed-markEnd-external-b))`,
          'padding-inline-end: 0',
        ),
        rule(`${b}:where(:not(.editor-typed-markEnd-external-b))`, 'border-inline-end: none'),
      ].join('\n\n'),
    );
  });

  it('writes the rules again without a deleted type', async () => {
    const engine = new AnnotationStyleDataProviderEngine();
    const nonce = await engine.registerAnnotationStyle('outer', { padding: '1px' });
    await engine.registerAnnotationStyle('inner', { padding: '2px' });
    expect(await engine.getAnnotationStylesheet()).toContain('markStart-external-outer');
    await engine.deleteAnnotationStyle(nonce);
    expect(await engine.getAnnotationStylesheet()).toBe(
      [
        rule('.editor-typed-mark-external-inner', 'padding: 2px'),
        rule(
          '.editor-typed-mark-external-inner:where(:not(.editor-typed-markStart-external-inner))',
          'padding-inline-start: 0',
        ),
        rule(
          '.editor-typed-mark-external-inner:where(:not(.editor-typed-markEnd-external-inner))',
          'padding-inline-end: 0',
        ),
      ].join('\n\n'),
    );
  });
});
