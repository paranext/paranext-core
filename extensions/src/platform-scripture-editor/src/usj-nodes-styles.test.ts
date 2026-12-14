import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import postcss, { type Root } from 'postcss';
import { compile } from 'sass';

/**
 * Regression pin for the vendored editor stylesheet `_usj-nodes.scss`.
 *
 * `_usj-nodes.scss` is a MANUAL copy of the editor library's `packages/platform/src/usj-nodes.css`
 * (see the file header). The editor JS (delivered separately, via the linked
 * `@eten-tech-foundation/platform-editor` package) renders an UnknownNode's own USFM bytes — the
 * opening marker and, for `\optbreak`, its `//` token — as REAL ImmutableTypedTextNode child text.
 * The library removed the two CSS `::before` rules that used to synthesize those labels precisely
 * because they now DUPLICATE the real text.
 *
 * When the vendored copy drifts (keeps the old `::before` rules while the JS renders real text) the
 * duplication is visible: a bare `\fig` shows its marker twice, and — the live-reported bug — a
 * single `//` optbreak displays as `////` with a caret that cannot be placed inside it (the extra
 * `//` is a pseudo-element, not addressable text). This test fails if any content-generating
 * `::before` is re-introduced onto an `.unknown-block`/`.unknown-inline` selector, catching that
 * drift before it ships.
 */
describe('_usj-nodes.scss vendored editor stylesheet', () => {
  const scss = readFileSync(path.resolve(__dirname, '_usj-nodes.scss'), 'utf8');

  // The editor holds a stored no-break space as U+001A where `~` is an ordinary character, and a
  // browser draws a control character as a box unless the FIRST family has a glyph for it.
  // The family name is fixed by the editor library; host stylesheets name it as a literal.
  const NBSP_STAND_IN_FONT_FAMILY = 'PlatformEditorNbspStandIn';
  it("leads the Scripture font stack with the editor's no-break-space stand-in family", () => {
    expect(scss.replace(/\/\*[\s\S]*?\*\//g, '')).toMatch(
      new RegExp(
        `\\.usfm\\.formatted-font \\{[^}]*font-family: '${NBSP_STAND_IN_FONT_FAMILY}', var\\(--usj-font-fallback, serif\\);`,
      ),
    );
  });

  it('still styles the UnknownNode containers (guards against reading the wrong/empty file)', () => {
    expect(scss).toContain('.marker-editable .unknown-block');
    expect(scss).toContain('.marker-editable .unknown-inline');
  });

  it('does not synthesize marker/optbreak text via ::before (the JS renders it as real text now)', () => {
    // Any `.unknown-...::before` re-introduces the duplicate that renders `\fig` twice and `//` as
    // `////`. Matches the selector regardless of the attribute qualifier or whitespace.
    const unknownBeforeRule = /\.unknown-(?:block|inline)[^{]*::before/;
    expect(scss).not.toMatch(unknownBeforeRule);
  });

  it('does not hard-code the literal optbreak `//` token anywhere (it is a real child text node)', () => {
    // The old rule was `content: '//'`. Its removal is what fixes the `////` display.
    expect(scss).not.toMatch(/content:\s*['"]\/\/['"]/);
  });

  /**
   * Builds a matcher for "this exact selector list carries this declaration". Tolerant of
   * whitespace and of the declaration's position within the block, so reformatting the stylesheet
   * cannot fail these pins for a reason that has nothing to do with what they guard.
   */
  const rule = (selectors: string[], declaration: string) => {
    const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(
      `${selectors.map(escape).join(',\\s*')}\\s*\\{[^}]*${escape(declaration)}[^}]*\\}`,
    );
  };

  describe('PT9 Standard-view marker glyph styling', () => {
    // Standard view renders marker glyphs as MarkerNode spans carrying marker-syntax classes
    // (opening/closing/selfClosing) — not `marker`, which MarkerNode dropped upstream in #359.
    // The PT9 look (small gray) must target those classes, scoped to
    // `.formatted-font.marker-editable` so the Unformatted view keeps full-size plain markers.
    it('grays the editable marker glyphs', () => {
      expect(scss).toMatch(
        rule(
          [
            '.formatted-font.marker-editable .opening',
            '.formatted-font.marker-editable .closing',
            '.formatted-font.marker-editable .selfClosing',
            '.formatted-font.marker-editable .marker',
          ],
          'color: rgba(140, 140, 140, 1);',
        ),
      );
    });

    it('shrinks the editable marker glyphs to 0.7em, chapter tokens excluded', () => {
      expect(scss).toMatch(
        rule(
          [
            '.formatted-font.marker-editable .opening',
            '.formatted-font.marker-editable .closing',
            '.formatted-font.marker-editable .selfClosing',
            '.formatted-font.marker-editable .marker:not(.chapter)',
          ],
          'font-size: 0.7em;',
        ),
      );
    });

    // A \va/\vp value and its glyphs live inside one AttributeRunNode wrapper that already
    // carries `font-size: 66%`. Without this reset the 0.7em glyph rule above compounds against
    // that wrapper (0.7 x 0.66 ~= 46% of the paragraph), so the glyphs read visibly smaller than
    // the value they belong to. The four-class selector outranks the three-class glyph rule, so
    // the reset wins on specificity rather than declaration order.
    it('keeps \\va/\\vp glyphs the same size as their value instead of compounding', () => {
      expect(scss).toMatch(
        rule(
          [
            '.formatted-font.marker-editable .usfm_va .opening',
            '.formatted-font.marker-editable .usfm_va .closing',
            '.formatted-font.marker-editable .usfm_va .selfClosing',
            '.formatted-font.marker-editable .usfm_vp .opening',
            '.formatted-font.marker-editable .usfm_vp .closing',
            '.formatted-font.marker-editable .usfm_vp .selfClosing',
          ],
          'font-size: 100%;',
        ),
      );
    });

    // Left out, not overridden: an override would also paint over an annotation's own background
    // on a verse number it holds.
    it('gives the verse badge background only to the views without editable markers', () => {
      expect(scss).toMatch(
        /\.formatted-font:where\(:not\(\.marker-editable\)\) \.verse \{[^}]*background-color: rgba\(222, 222, 222, 1\);[^}]*\}/,
      );
      expect(scss).not.toMatch(/\.formatted-font \.verse \{[^}]*background-color/);
      expect(scss).not.toMatch(/\.formatted-font\.marker-editable \.verse \{[^}]*background-color/);
    });

    it('scopes marker validation status rules to editable marker modes', () => {
      expect(scss).toMatch(/\.marker-editable \.status_unknown/);
      expect(scss).toMatch(/\.marker-editable \.status_invalid/);
      // The unscoped legacy rules were superseded by the scoped ones; they must not return.
      expect(scss).not.toMatch(/^\.status_unknown/m);
      expect(scss).not.toMatch(/^\.status_invalid/m);
    });
  });

  describe('theming and dead declarations', () => {
    // A fixed near-black hover color is all but invisible against a dark theme. The host's
    // `--foreground` carries a complete color value here, so `var()` resolves; the literal stays
    // only as the fallback for a host that defines no such token.
    // An annotation that holds part of an attribute run cuts it into sibling `.attribute` pieces,
    // so hovering one piece lifts every attribute child of the same parent.
    it('resolves the attribute hover color against the host theme', () => {
      expect(scss).toMatch(
        rule(
          [
            '.attribute:hover',
            ':is(.char, .attribute-run, .unknown-block):has(> .attribute:hover) > .attribute',
          ],
          'color: var(--foreground',
        ),
      );
      expect(scss).toMatch(rule(['.attribute-run:hover'], 'color: var(--foreground'));
    });

    // Blink implements only `auto | text | none | all`, so `contain` never did anything. The
    // containment it appeared to provide comes from the inert UnknownNode itself. Matches a
    // DECLARATION (trailing semicolon) so the comments explaining the omission don't trip it.
    it('does not declare the no-op user-select: contain', () => {
      expect(scss).not.toMatch(/user-select:\s*contain\s*;/);
    });
  });

  describe('chapter \\ca/\\cp attribute runs', () => {
    // A chapter's own `\ca`/`\cp` runs are nested INSIDE the chapter element, so they inherit
    // `.usfm_c`'s bold and compound against its 150% font-size. Without these three rules the runs
    // render bold at roughly 200%/225% of body text instead of matching their standalone
    // `char ca`/`cp` twins, and `\ca` stays on the chapter's line instead of dropping below it.
    it('keeps a nested \\ca run non-bold like its standalone twin', () => {
      expect(scss).toMatch(/\.formatted-font \.usfm_ca \{[^}]*font-style: italic;[^}]*\}/);
      // The anti-bold rides on a DOUBLED class so a later-injected project stylesheet's
      // identical-specificity `.formatted-font .usfm_ca { font-weight: bold }` (hbkeng.scss has
      // exactly this) cannot win the tie on source order.
      expect(scss).toMatch(
        /\.formatted-font \.usfm_ca\.usfm_ca \{[^}]*font-weight: normal;[^}]*\}/,
      );
    });

    it('uncompounds the nested run sizes against the chapter and drops \\ca to its own line', () => {
      expect(scss).toContain(
        '.formatted-font .usfm_c .usfm_ca {\n  display: block;\n  font-size: calc(133% / 1.5);\n}',
      );
      expect(scss).toContain(
        '.formatted-font .usfm_c .usfm_cp {\n  font-size: calc(150% / 1.5);\n}',
      );
    });
  });

  describe('real-table box', () => {
    // PT9 boxes every table it renders (ScriptureBase.css `table`/`td`/`td.markercell`), and so
    // does the editor library. Scoping these to handbook resources alone leaves a Scripture
    // project's tables with no borders, no cell padding and uncollapsed edges, which reads as
    // run-together text rather than a table.
    it('boxes tables everywhere, not only in handbook resources', () => {
      expect(scss).toContain('.usfm table {\n  border-collapse: collapse;\n}');
      // The border color is theme-aware (var(--foreground, ...)) with PT9's literal black as the
      // no-theme fallback — a hard #000000 vanishes against a dark app theme.
      expect(scss).toMatch(
        /\.usfm td,\n\.usfm th \{[^}]*border: 1px solid var\(--foreground, #000000\);[^}]*padding-right: 0\.28em;[^}]*\}/,
      );
      expect(scss).toMatch(/\.usfm td\.markercell \{\s*border-style: none;\s*\}/);
    });

    // A row's own \tr glyph rides in the anonymous cell the browser generates around the only
    // non-cell content of a <tr>, so it matches neither the td nor the th rule and would sit flush
    // against the table edge without this. Only the head piece of a glyph an annotation cuts into
    // pieces is padded, so the cut glyph keeps the one gap the uncut glyph has.
    it('pads a row marker like the cells around it', () => {
      expect(scss).toContain(
        '.usfm .table-row > .opening:not([data-piece-continuation]),\n' +
          '.usfm .table-row > .marker:not([data-piece-continuation]) {\n' +
          '  padding-inline-start: 0.28em;\n' +
          '}',
      );
    });
  });

  // A collapsed note hides its content's text, and must hide a `<mark>` around it too, or an
  // annotation's box style would draw an empty sliver beside the caller.
  describe('collapsed note content', () => {
    it('hides an annotation mark inside it, so no box style draws beside the caller', () => {
      expect(scss).toMatch(rule(['.note.collapsed mark'], 'display: none'));
    });
  });

  describe('note caller sequences', () => {
    it('keys the caller counters on the editor-stamped data-note-kind (PT9 Standard.xslt classification)', () => {
      expect(scss).toMatch(/@counter-style cross-ref-callers/);
      expect(scss).toMatch(/counter-reset: caller crossref;/);
      // The editor stamps data-note-kind="footnote"/"crossref" on every .note per PT9's
      // Standard.xslt rule (marker starts with `f`/`ef` → footnote; EVERYTHING else — x, ex, and
      // custom note markers — crossref), so the counters key on the stamp instead of enumerating
      // marker classes here.
      expect(scss).toMatch(
        /\.note\[data-note-kind='footnote'\] \.immutable-note-caller\[data-caller='\+'\] \{\s*counter-increment: caller;\s*\}/,
      );
      expect(scss).toMatch(
        /\.note\.collapsed\[data-note-kind='footnote'\]\s+\.immutable-note-caller\[data-caller='\+'\]\s+> button::before \{\s*content: counter\(caller, note-callers\);\s*\}/,
      );
      expect(scss).toMatch(
        /\.note\[data-note-kind='crossref'\] \.immutable-note-caller\[data-caller='\+'\] \{\s*counter-increment: crossref;\s*\}/,
      );
      expect(scss).toMatch(
        /\.note\.collapsed\[data-note-kind='crossref'\]\s+\.immutable-note-caller\[data-caller='\+'\]\s+> button::before \{\s*content: counter\(crossref, cross-ref-callers\);\s*\}/,
      );
    });

    it('keeps transitional fallback rules for editor builds that predate the data-note-kind stamping', () => {
      // An unstamped .note (older editor build) falls back to the footnote sequence so its caller
      // stays visible (a counter and a non-empty ::before) instead of disappearing.
      expect(scss).toMatch(
        /\.note:not\(\[data-note-kind\]\) \.immutable-note-caller\[data-caller='\+'\] \{\s*counter-increment: caller;\s*\}/,
      );
      expect(scss).toMatch(
        /\.note\.collapsed:not\(\[data-note-kind\]\)\s+\.immutable-note-caller\[data-caller='\+'\]\s+> button::before \{\s*content: counter\(caller, note-callers\);\s*\}/,
      );
    });

    it('does not resurrect the retired marker-class or generic caller rules', () => {
      // The marker-class enumeration (`.usfm_x`/`.usfm_ex`) misclassified custom note markers —
      // PT9 gives every non-f/ef note style the cross-reference sequence — and must not return.
      expect(scss).not.toMatch(/\.note\.usfm_x \.immutable-note-caller/);
      expect(scss).not.toMatch(/\.note\.usfm_ex \.immutable-note-caller/);
      expect(scss).not.toMatch(/\.note:not\(\.usfm_x\)/);
      // Nor the fully generic rules the scoped versions replaced long ago — a re-synced copy that
      // re-adds them alongside the kind-keyed ones would double-increment the footnote counter.
      expect(scss).not.toMatch(/^\.immutable-note-caller\[data-caller='\+'\] \{/m);
      expect(scss).not.toMatch(
        /^\.note\.collapsed \.immutable-note-caller\[data-caller='\+'\] > button::before/m,
      );
    });
  });

  describe('cross-copy drift pins (must agree with the demo copy in platform-bible-react)', () => {
    // The two vendored copies of the editor stylesheet (this one and
    // lib/platform-bible-react/src/components/demo/scripture-editor/usj-nodes.css) are pinned at
    // different upstream commits, and nothing structural keeps their rule sets in agreement —
    // with each suite asserting only its own copy's rules, a fix (the RTL/bidi gutter isolation,
    // the ::after outline) can land in one copy and silently miss the other. The demo suite
    // carries a twin of each pin the copies share, so a fix landing in one copy fails the other's
    // suite until it is forwarded. The gutter indent-compensation block is covered structurally
    // instead: usj-nodes-scss-coverage.test.ts derives it from each copy's base rules and compares
    // the two copies' results, so no pin is needed for it here.
    const code = scss.replace(/\/\*[\s\S]*?\*\//g, '');
    const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const ruleBody = (selectors: string[]) => {
      const match = new RegExp(
        `(?:^|\\}|;)\\s*${selectors.map(escapeRegExp).join(',\\s*')}\\s*\\{([^}]*)\\}`,
      ).exec(code);
      return match?.[1] ?? '';
    };

    it('isolates gutter marker text as LTR (RTL glyph-offset fix)', () => {
      expect(scss).toMatch(
        /\.psc-gutter-markers \.para > \.marker:not\(\.verse\):not\(\.chapter\):first-child,\s*\.psc-gutter-markers \.book > \.marker:first-child \{[^}]*unicode-bidi: isolate;/,
      );
    });
    it('renders the active-text outline via ::after, never ::before (book-code collision)', () => {
      expect(scss).toMatch(/\.psc-active-focus \.psc-active-text::after\s*\{/);
      expect(scss.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(
        /\.psc-active-focus \.psc-active-text::before/,
      );
    });
    it('keeps the gutter chapter and verse number styles out of the Model Text panel', () => {
      const gate = '.psc-gutter-markers:where(:not(.model-text-root *))';
      expect(code).toContain(`${gate} .usfm_v,`);
      expect(code).toContain(`${gate} span.verse {`);
      expect(code).toContain(`${gate} .usfm_c {`);
      expect(code).toContain(`${gate} .usfm_c::after {`);
      expect(code).not.toMatch(/\.psc-gutter-markers (\.usfm_[cv]|span\.verse)\b/);
    });
    describe('gutter marker geometry', () => {
      const markerSelectors = [
        '.psc-gutter-markers .para > .marker:not(.verse):not(.chapter):first-child',
        '.psc-gutter-markers .book > .marker:first-child',
      ];
      const rtlMarkerSelectors = [
        ".psc-gutter-markers[dir='rtl'] .para > .marker:not(.verse):not(.chapter):first-child",
        ".psc-gutter-markers[dir='rtl'] .book > .marker:first-child",
      ];
      // Each length is registered so it computes once, on `.psc-gutter-markers`; unregistered, a
      // large-font paragraph (`\mt1`) would get a wider gutter than a `\p`. A browser discards a
      // registration whose initial value is not computationally independent (`4em`), so the value
      // is pinned as well.
      it.each(['--psc-gutter-width', '--psc-gutter-marker-gap'])(
        'registers %s as a length',
        (name) => {
          expect(code).toMatch(
            new RegExp(
              `@property ${escapeRegExp(name)}\\s*\\{[^}]*syntax:\\s*'<length>'[^}]*inherits:\\s*true[^}]*initial-value:\\s*0px`,
            ),
          );
        },
      );
      it("sizes the gutter and the marker gap in the editor's own font size", () => {
        const root = ruleBody(['.psc-gutter-markers']);
        expect(root).toContain('--psc-gutter-width: 4em;');
        expect(root).toContain('--psc-gutter-marker-gap: 0.825em;');
      });
      it("ends each marker's visible text the marker gap before the text column", () => {
        const marker = ruleBody(markerSelectors);
        // `1ch` is the width of the marker's trailing no-break space only in a monospace font.
        expect(marker).toContain(
          'right: calc(100% + var(--para-indent) + var(--psc-gutter-marker-gap) - 1ch);',
        );
        expect(marker).toContain('font-family: monospace;');
        // The paragraph's inherited text-indent would collapse or widen this shrink-to-fit box (a
        // hanging-indent `\q2`'s box would be 0px wide) and shift the glyph in RTL.
        expect(marker).toContain('text-indent: 0;');
        // The box is exactly as wide as its text, so an alignment would move nothing; the comment on
        // the RTL rule says none is set, and this keeps it true.
        expect(marker).not.toContain('text-align');
      });
      it('anchors the marker by its text-facing edge in RTL', () => {
        const rtl = ruleBody(rtlMarkerSelectors);
        // Without `right: auto` the base rule's `right` still applies, and the marker is painted
        // over the paragraph's text.
        expect(rtl).toContain('right: auto;');
        expect(rtl).toContain(
          'left: calc(100% + var(--para-indent) + var(--psc-gutter-marker-gap));',
        );
        expect(rtl).not.toContain('text-align');
      });
      it("makes the marker's gutter row clickable out to the gutter's edge", () => {
        const marker = ruleBody(markerSelectors);
        const rtl = ruleBody(rtlMarkerSelectors);
        // The box is only as wide as its text, so a `\p` would be a small target; the padding
        // grows it away from the text, and the editor clips it at the gutter's edge.
        expect(marker).toContain('padding-left: var(--psc-gutter-width);');
        // In RTL the gutter is on the other side, and the LTR padding would push the glyph out.
        expect(rtl).toContain('padding-left: 0;');
        expect(rtl).toContain('padding-right: var(--psc-gutter-width);');
      });
      it("clips the gutter's overflow at the editor's edges without making a scroll container", () => {
        // The click-target padding reaches past the gutter's outer edge, off the right edge in RTL,
        // where a scrolling ancestor would scroll the text sideways. `hidden` would make the editor
        // itself a scroll container.
        expect(ruleBody(['.usfm.psc-gutter-markers'])).toContain('overflow-x: clip;');
      });
      it('draws the active text box 3px past the end of the text column', () => {
        expect(ruleBody(['.psc-active-focus .psc-active-text::after'])).toContain(
          'inset-inline-end: -3px;',
        );
      });
    });
    it('defines the project-font fallback chain for the footnotes pane too', () => {
      // The pane's read-only rows get project font rules but sit outside `.usfm`, so without this
      // a missing project font would fall to bare `serif` there.
      expect(code).toMatch(
        /(?:^|\})\s*\.usfm,\s*\[data-footnotes-pane\]\s*\{\s*--usj-font-fallback:/,
      );
    });
    // `text-indent` is inherited, and a block box applies it to its own first line. A box inside a
    // `\q` paragraph (`text-indent: -10vw`) would otherwise draw its opening `\fig` glyph out past
    // its left edge, and one inside an indented paragraph would leave a gap before the glyph.
    it("keeps the UnknownNode block box from inheriting its paragraph's first-line indent", () => {
      expect(scss).toMatch(rule(['.marker-editable .unknown-block'], 'text-indent: 0;'));
    });
    describe('Simple-mode text sizes follow the project font size', () => {
      it('registers --psc-base-font-size as an inherited length defaulting to 16px', () => {
        expect(code).toMatch(
          /@property --psc-base-font-size\s*\{[^}]*syntax:\s*'<length>'[^}]*inherits:\s*true[^}]*initial-value:\s*16px/,
        );
        expect(ruleBody(['.psc-gutter-markers'])).toContain('--psc-base-font-size: 1em;');
      });
      // The sizes derived from it are measured in formatted-default-simple-mode.spec.ts.
    });

    describe('empty-verse caret', () => {
      // The caret rules only show in layout, so what is pinned is that each load-bearing
      // declaration stays on exactly the selector list the editor renders for. A rule is matched
      // from its start, so a declaration in some other rule ending in the same selector can't pass.
      const exactRule = (selectors: string[], declaration: string) =>
        new RegExp(
          `(?:^|\\}|;)\\s*${selectors.map(escapeRegExp).join(',\\s*')}\\s*\\{[^}]*${escapeRegExp(declaration)}`,
        );
      const activeVerse = '.psc-gutter-markers .verse:not(.marker).psc-empty-text-active';
      const host = `${activeVerse} + [data-caret-host]`;

      it('sizes the ellipsis box from one variable', () => {
        const box = [
          '.psc-gutter-markers .verse:not(.marker).psc-empty-text::after',
          `${activeVerse}::after`,
        ];
        expect(code).toMatch(exactRule(box, 'display: inline-block;'));
        expect(code).toMatch(exactRule(box, 'inline-size: var(--psc-empty-verse-ellipsis-width);'));
      });

      it('draws the ellipsis for both empty-verse classes', () => {
        expect(code).toMatch(
          exactRule(
            [
              '.psc-gutter-markers .psc-empty-text::after',
              '.psc-gutter-markers .psc-empty-text-active::after',
            ],
            "content: '…';",
          ),
        );
      });

      it("hides only the cursor's empty-verse ellipsis, keeping its box", () => {
        expect(code).toMatch(exactRule([`${activeVerse}::after`], 'color: transparent;'));
        expect(code).toMatch(exactRule([`${activeVerse}::after`], 'forced-color-adjust: none;'));
      });

      it('pulls the caret host back over the hidden ellipsis by the same width', () => {
        expect(code).toMatch(
          exactRule(
            [host],
            'margin-inline-start: calc(-1 * var(--psc-empty-verse-ellipsis-width));',
          ),
        );
        expect(code).toMatch(
          exactRule([host], 'margin-inline-end: var(--psc-empty-verse-ellipsis-width);'),
        );
      });

      it('keeps a caret host after any verse from adding a line break', () => {
        expect(code).toMatch(exactRule(['.verse + [data-caret-host]'], 'text-wrap-mode: nowrap;'));
        expect(code).toMatch(
          exactRule(['.verse + [data-caret-host]::after'], "content: '\\2060';"),
        );
      });

      it('isolates RTL verses so the caret host sits beside its own verse number', () => {
        // Without it, bidi reordering moves the host next to the following verse's digits, and
        // the host's negative margin pulls the caret back from there.
        expect(code).toMatch(
          exactRule([".psc-gutter-markers[dir='rtl'] .verse"], 'direction: rtl;'),
        );
        expect(code).toMatch(
          exactRule([".psc-gutter-markers[dir='rtl'] .verse"], 'unicode-bidi: isolate;'),
        );
        expect(code).toMatch(
          exactRule([".psc-gutter-markers[dir='rtl'] .verse.marker"], 'direction: ltr;'),
        );
      });
    });
  });
});

describe('Simple-mode section headings in the compiled editor sheets', () => {
  // Compiled, so rules from every sheet a web view `@use`s, nested rules and Sass-generated
  // properties are all seen as Sass emits them.
  const markerStylesDir = path.resolve(__dirname, 'marker-styles');
  const sheets: { file: string; root: Root }[] = [
    ...readdirSync(__dirname)
      .filter((file) => file.endsWith('.web-view.scss'))
      .map((file) => path.resolve(__dirname, file)),
    ...readdirSync(markerStylesDir)
      .filter((file) => file.endsWith('.scss'))
      .map((file) => path.resolve(markerStylesDir, file)),
  ].map((file) => ({ file: path.basename(file), root: postcss.parse(compile(file).css) }));

  /** `selector` with every `(…)` argument removed, innermost first, so `:not(.a, .b)` is `:not`. */
  const withoutArguments = (selector: string) => {
    let result = selector;
    while (/\([^()]*\)/.test(result)) result = result.replace(/\([^()]*\)/g, '');
    return result;
  };

  /**
   * A selector for a Simple-mode `\s`-`\s3` heading itself, not for something inside or after it.
   * `_simple-mode.scss` scopes its rules with `.editor-container-simple` rather than
   * `.psc-gutter-markers`, so either scope counts.
   */
  const isGutterHeading = (selector: string) =>
    (selector.includes('.psc-gutter-markers') || selector.includes('.editor-container-simple')) &&
    /\.usfm_s[1-3]?(?![\w-])[^\s>+~]*$/.test(withoutArguments(selector).trim());

  it.each([
    ['.psc-gutter-markers .usfm_s1', true],
    ['.psc-gutter-markers .usfm_s', true],
    ['.psc-gutter-markers .usfm_s3.x', true],
    ['.psc-gutter-markers .usfm_s1:not(.psc-para-marker-selected, .x)', true],
    ['.psc-gutter-markers .usfm_s1:is(.a, .b)', true],
    ['.psc-gutter-markers .usfm_s1:has(> .usfm_bd)', true],
    ['.psc-gutter-markers:not(.a, .b) .usfm_s1', true],
    ['.editor-container-simple .usfm_s1', true],
    ['.psc-gutter-markers .usfm_s1 .usfm_bd', false],
    ['.psc-gutter-markers .usfm_s1 > .marker', false],
    ['.psc-gutter-markers .usfm_s1 + .usfm_p', false],
    ['.psc-gutter-markers .usfm_s1 ~ .usfm_p', false],
    ['.psc-gutter-markers .usfm_s4', false],
    ['.psc-gutter-markers .usfm_sp', false],
    ['.psc-gutter-markers .usfm_s-x', false],
    ['.formatted-font .usfm_s1', false],
  ])('treats `%s` as a Simple-mode heading: %s', (selector, expected) => {
    expect(isGutterHeading(selector)).toBe(expected);
  });

  it('only places the headings, leaving their size, weight and color to the base styles', () => {
    // As upstream (eten-tech-foundation/scripture-editors#486), so a heading's type matches
    // Preview: the `.formatted-font .usfm_s…` rules give its size, weight and style.
    const placementProperties = ['text-align', 'border-top', 'margin-top'];
    const placed: string[] = [];
    const styled: string[] = [];
    sheets.forEach(({ file, root }) =>
      root.walkRules((rule) => {
        if (!rule.selectors.some(isGutterHeading)) return;
        rule.walkDecls((declaration) => {
          const centers = declaration.prop === 'text-align' && declaration.value === 'center';
          if (centers)
            rule.selectors
              .filter(isGutterHeading)
              .forEach((selector) => placed.push(`${file}: ${selector}`));
          // Any other `text-align` undoes the centering, which `\s3` has nowhere else.
          if (
            !placementProperties.includes(declaration.prop) ||
            (declaration.prop === 'text-align' && !centers)
          )
            styled.push(`${file}: ${rule.selector} { ${declaration.toString()} }`);
        });
      }),
    );
    // Positive control, so a parser that finds no heading rule doesn't pass vacuously. It also
    // pins the deliberate centering of every level, `\s3` included.
    ['.usfm_s', '.usfm_s1', '.usfm_s2', '.usfm_s3'].forEach((heading) =>
      expect(placed).toContain(
        `platform-scripture-editor.web-view.scss: .psc-gutter-markers ${heading}`,
      ),
    );
    expect(styled).toEqual([]);
  });

  it('transforms no text, so headings keep their typed case', () => {
    // Any text-transform hides the case the translator typed. The gutter marker glyph sits inside
    // its paragraph, so uppercase or capitalize would also show `\s1` as the invalid `\S1`. Only
    // `none` and `initial` are allowed: `revert`, `unset` and `inherit` keep an inherited transform.
    // Positive control: the marker-style sheets are in the sweep, not just the web-view ones.
    expect(sheets.map(({ file }) => file)).toContain('commentary-overrides.scss');
    const transforms: string[] = [];
    sheets.forEach(({ file, root }) =>
      root.walkDecls('text-transform', (declaration) => {
        if (!['none', 'initial'].includes(declaration.value))
          transforms.push(`${file}: ${declaration.toString()}`);
      }),
    );
    expect(transforms).toEqual([]);
  });
});
