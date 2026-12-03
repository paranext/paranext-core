// @vitest-environment node
import fs from 'fs';
import path from 'path';
import { readExternalExtensionsSection } from './read-external-listings';
import { pushExternalExtensionsSection } from './render';
import type { ExternalExtension, ExternalExtensionListing } from './types';

const internal: ExternalExtensionListing = {
  checkoutName: 'paratext-bible-internal-extensions',
  extensions: ['paratext-bible-marketplace', 'paratext-bible-send-receive'],
  packages: [
    { name: '@emotion/cache', version: '11.14.0' },
    { name: 'lucide-react', version: '1.8.0' },
    { name: 'lucide-react', version: '1.20.0' },
  ],
};
const assistant: ExternalExtensionListing = {
  checkoutName: 'paratext-assistant',
  extensions: ['checking-assistant'],
  packages: [{ name: '@eten-tech-foundation/platform-editor', version: '0.8.16' }],
};
const entries: Record<string, ExternalExtension> = {
  'checking-assistant': {
    itemized: true,
    sourceCheckout: 'paratext-assistant',
    // Reasons are reproduced verbatim, so a backticked row here is prose, never a row.
    reason: 'Also bundles `left-pad@1.0.0`, which `npm` does not list.',
  },
  'paratext-bible-marketplace': {
    itemized: true,
    sourceCheckout: 'paratext-bible-internal-extensions',
    reason: 'Built in the internal extensions repository.',
  },
  'paratext-bible-send-receive': {
    itemized: true,
    sourceCheckout: 'paratext-bible-internal-extensions',
    reason: 'Built in the internal extensions repository.',
  },
  'lexical_database-extension': { itemized: false, reason: 'Another team builds it.' },
};

function renderSection(
  externalExtensions: Record<string, ExternalExtension>,
  listings: ExternalExtensionListing[],
): string {
  const out = ['# Notices', ''];
  pushExternalExtensionsSection(out, externalExtensions, listings);
  out.push('## .NET data provider (NuGet)', '', 'Packed: `not-a-row@1.0.0`.', '');
  return out.join('\n');
}

describe('readExternalExtensionsSection', () => {
  it('reads back two listings and a not-itemized zip as the renderer writes them', () => {
    expect(readExternalExtensionsSection(renderSection(entries, [internal, assistant]))).toEqual({
      listings: [assistant, internal],
      notItemized: ['lexical_database-extension'],
    });
  });

  it('reads a document with CRLF line endings', () => {
    const crlf = renderSection(entries, [internal, assistant]).replace(/\n/g, '\r\n');
    expect(readExternalExtensionsSection(crlf)?.listings).toEqual([assistant, internal]);
  });

  it('undoes the escapes in a listing heading and keeps a not-itemized heading as written', () => {
    const escaped = { ...assistant, checkoutName: 'checkout_with_underscores' };
    const section = readExternalExtensionsSection(
      renderSection(
        {
          'checking-assistant': entries['checking-assistant'],
          'zip_with*marks': { itemized: false, reason: 'Not built here.' },
        },
        [escaped],
      ),
    );
    expect(section?.listings).toEqual([escaped]);
    expect(section?.notItemized).toEqual(['zip_with*marks']);
  });

  it('reads the golden product document', () => {
    const golden = fs.readFileSync(
      path.join(__dirname, '__fixtures__', 'golden', 'expected-product.md'),
      'utf8',
    );
    expect(readExternalExtensionsSection(golden)).toEqual({
      listings: [
        {
          checkoutName: 'example-extensions',
          extensions: ['example-itemized-extension', 'other-itemized-extension'],
          packages: [
            { name: 'beta', version: '2.0.0' },
            { name: 'delta', version: '4.0.0' },
            { name: 'epsilon', version: '5.0.0' },
          ],
        },
      ],
      notItemized: ['example-private-extension'],
    });
  });

  it('returns undefined for a document without the section', () => {
    expect(readExternalExtensionsSection('# Notices\n\n## npm production dependencies\n')).toBe(
      undefined,
    );
  });

  it('reads a listing that names no package as having no rows', () => {
    const empty = { ...assistant, packages: [] };
    expect(readExternalExtensionsSection(renderSection(entries, [empty]))?.listings).toEqual([
      empty,
    ]);
  });

  const listingSection = (rowsParagraph: string) =>
    [
      '## Extensions packed from other repositories',
      '',
      'Prose.',
      '',
      '### checking-assistant (built in paratext-assistant)',
      '',
      rowsParagraph,
      '',
    ].join('\n');
  const include =
    'Its bundled npm packages, listed under "npm production dependencies" below, include';

  it.each([
    ['a row without a version', `${include} \`left-pad\`.`, /not a name@version row/],
    ['a scoped row without a version', `${include} \`@scope/left-pad\`.`, /not a name@version/],
    ['a row without backticks', `${include} left-pad@1.0.0.`, /not a backticked row/],
    ['a row repeated', `${include} \`a@1.0.0\`, \`a@1.0.0\`.`, /lists a@1.0.0 twice/],
    [
      '"Their" under one zip',
      `${include.replace('Its', 'Their')} \`a@1.0.0\`.`,
      /does not read back as the renderer writes a listing/,
    ],
    [
      'a different paragraph',
      'Its bundled npm packages are `a@1.0.0`.',
      /not its list of packages/,
    ],
    ['a rows paragraph that wraps', `${include}\n\`a@1.0.0\`.`, /not its list of packages/],
  ])('throws on %s', (_, paragraph, message) => {
    expect(() => readExternalExtensionsSection(listingSection(paragraph))).toThrow(message);
  });

  it('throws when a reason holding a heading ends the section before later zips', () => {
    const truncating = {
      ...entries,
      'checking-assistant': { ...entries['checking-assistant'], reason: 'See below.\n\n## Caveat' },
    };
    const markdown = renderSection(truncating, [internal, assistant]);
    expect(() => readExternalExtensionsSection(markdown)).toThrow(
      /section ends at "## Caveat", but a zip's paragraph follows it/,
    );
  });

  it('accepts a reason holding a heading in the last block, which ends nothing early', () => {
    const last = {
      ...entries,
      'lexical_database-extension': { itemized: false, reason: 'See below.\n\n## Caveat' },
    };
    expect(
      readExternalExtensionsSection(renderSection(last, [internal, assistant]))?.notItemized,
    ).toEqual(['lexical_database-extension']);
  });

  it('throws on a heading that is neither a listing nor a not-itemized zip', () => {
    const section = listingSection(`${include} \`a@1.0.0\`.`).replace(
      '### checking-assistant (built in paratext-assistant)',
      '### checking-assistant',
    );
    expect(() => readExternalExtensionsSection(section)).toThrow(/neither/);
  });

  it('throws on a listing heading with no paragraph under it', () => {
    expect(() =>
      readExternalExtensionsSection(
        '## Extensions packed from other repositories\n\n### a (built in b)\n',
      ),
    ).toThrow(/no paragraph/);
  });

  it('throws on a section that names no zip', () => {
    expect(() =>
      readExternalExtensionsSection('## Extensions packed from other repositories\n\nProse.\n'),
    ).toThrow(/names no zip/);
  });

  it('throws on a zip named twice', () => {
    const twice = renderSection(entries, [
      internal,
      { ...assistant, extensions: [internal.extensions[0]] },
    ]);
    expect(() => readExternalExtensionsSection(twice)).toThrow(/more than once/);
  });
});
