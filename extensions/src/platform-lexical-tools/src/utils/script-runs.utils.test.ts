import { describe, expect, it } from 'vitest';
import { splitByScript } from './script-runs.utils';

describe('splitByScript', () => {
  it('returns text without Hebrew or Greek as one run without a language', () => {
    expect(splitByScript('a father')).toEqual([{ text: 'a father' }]);
  });

  it('marks Hebrew and Greek runs and keeps the text between them', () => {
    expect(splitByScript('of אָב, cf. πατήρ.')).toEqual([
      { text: 'of ' },
      { text: 'אָב', lang: 'hbo' },
      { text: ', cf. ' },
      { text: 'πατήρ', lang: 'grc' },
      { text: '.' },
    ]);
  });

  it('keeps a phrase of one script in one run but leaves out the spaces around it', () => {
    expect(splitByScript('in πρὸς Κορινθίους α ‘First')).toEqual([
      { text: 'in ' },
      { text: 'πρὸς Κορινθίους α', lang: 'grc' },
      { text: ' ‘First' },
    ]);
  });

  it('keeps combining marks in their run', () => {
    expect(splitByScript('λόγος')).toEqual([{ text: 'λόγος', lang: 'grc' }]);
  });

  it('returns no runs for empty text', () => {
    expect(splitByScript('')).toEqual([]);
  });
});
