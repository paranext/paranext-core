import { describe, expect, it } from 'vitest';
import type { QuotationRules } from 'platform-scripture';
import { quotationRulesValidator } from './quotation-rules.utils';

// What `platformScripture.quotationRules` reads for the usual English rules
const usualEnglishRules: QuotationRules = {
  levels: [
    { open: '“|«', continuer: '“', close: '”' },
    { open: '‘', continuer: '‘', close: '’' },
    { open: '“', continuer: '“', close: '”' },
  ],
  firstLevelStored: true,
  continueAt: 'p p/q1 b/q1',
  closesAllLevels: false,
  listAllMarksNearErrors: false,
  spaces: { firstLevel: 'U+00A0' },
  quotationTypes: {
    option: 'recommended',
    checkEnabled: false,
    expected: ['Normal', 'ImplicitWithPotentialSelfQuote', 'Quotation'],
    unexpected: ['Hypothetical', 'Implicit'],
  },
  applyInFootnoteCitations: true,
};

// What a project that never set up its rules reads
const neverSetUp: QuotationRules = {
  ...usualEnglishRules,
  levels: [
    { open: '', continuer: '', close: '' },
    { open: '', continuer: '', close: '' },
    { open: '', continuer: '', close: '' },
  ],
  firstLevelStored: false,
  continueAt: '',
  spaces: {},
};

/** The rules with one part replaced, typed loosely so a malformed part can be sent */
function withPart(part: string, value: unknown): unknown {
  return { ...usualEnglishRules, [part]: value };
}

const isValid = (value: unknown) =>
  // The validator receives whatever a caller sends, so each test passes an unchecked value
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  quotationRulesValidator(value as QuotationRules, usualEnglishRules, {});

describe('quotationRulesValidator', () => {
  it('accepts what a read gives', async () => {
    expect(await isValid(usualEnglishRules)).toBe(true);
  });

  it('accepts the read of a project that never set up its rules', async () => {
    expect(await isValid(neverSetUp)).toBe(true);
  });

  it('accepts a space it does not know, as a newer client may send one', async () => {
    expect(
      await isValid(withPart('spaces', { firstLevel: 'ANY', betweenConsecutiveMarks: '' })),
    ).toBe(true);
  });

  it.each([
    ['nothing', undefined],
    // A sent value can be JSON null
    // eslint-disable-next-line no-null/no-null
    ['null', null],
    ['a string', 'rules'],
    ['two levels', withPart('levels', usualEnglishRules.levels.slice(0, 2))],
    ['levels that are not an array', withPart('levels', {})],
    // A sent value can be JSON null
    // eslint-disable-next-line no-null/no-null
    ['a null level', withPart('levels', [null, ...usualEnglishRules.levels.slice(1)])],
    [
      'a level without a closing mark',
      withPart('levels', [{ open: '“', continuer: '' }, ...usualEnglishRules.levels.slice(1)]),
    ],
    [
      'a mark that is not a string',
      withPart('levels', [
        { open: 1, continuer: '', close: '”' },
        ...usualEnglishRules.levels.slice(1),
      ]),
    ],
    ['firstLevelStored left out', withPart('firstLevelStored', undefined)],
    // A sent value can be JSON null
    // eslint-disable-next-line no-null/no-null
    ['continueAt that is not a string', withPart('continueAt', null)],
    ['closesAllLevels that is not a boolean', withPart('closesAllLevels', 'false')],
    ['listAllMarksNearErrors left out', withPart('listAllMarksNearErrors', undefined)],
    ['applyInFootnoteCitations that is not a boolean', withPart('applyInFootnoteCitations', 1)],
    ['spaces that are not an object', withPart('spaces', 'U+00A0')],
    ['a space that is not a string', withPart('spaces', { firstLevel: 160 })],
    ['quotationTypes left out', withPart('quotationTypes', undefined)],
    [
      'an unknown option',
      withPart('quotationTypes', { ...usualEnglishRules.quotationTypes, option: 'auto' }),
    ],
    [
      'checkEnabled that is not a boolean',
      withPart('quotationTypes', { ...usualEnglishRules.quotationTypes, checkEnabled: 'yes' }),
    ],
    [
      'expected types that are not an array',
      withPart('quotationTypes', { ...usualEnglishRules.quotationTypes, expected: 'Normal' }),
    ],
    [
      'an unexpected type that is not a string',
      // A sent value can be JSON null
      // eslint-disable-next-line no-null/no-null
      withPart('quotationTypes', { ...usualEnglishRules.quotationTypes, unexpected: [null] }),
    ],
  ])('refuses %s', async (_description, value) => {
    expect(await isValid(value)).toBe(false);
  });
});
