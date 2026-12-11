import { describe, expect, it } from 'vitest';
import {
  MS_PER_DAY,
  PULL_REQUEST_IN_TITLE,
  cellCode,
  cellText,
  code,
  day,
  daysBetween,
  isRecord,
  shortSha,
  specName,
} from './format';

describe('code', () => {
  it('shows a backtick as an apostrophe, so the span cannot end early', () => {
    expect(code('a`b')).toBe("`a'b`");
  });

  it('collapses line breaks and the space around them to one space', () => {
    expect(code('one\n\n  two')).toBe('`one two`');
    expect(code('one\r\ntwo')).toBe('`one two`');
  });
});

describe('table cells', () => {
  it('shows a pipe as a broken bar in a code span', () => {
    expect(cellCode('a|b')).toBe('`a¦b`');
  });

  it('shows a pipe as a broken bar and a line break as a space in plain text', () => {
    expect(cellText('a|b\nc')).toBe('a¦b c');
  });
});

describe('small helpers', () => {
  it('shortens a commit, a time and a spec path', () => {
    expect(shortSha('0123456789abcdef')).toBe('0123456');
    expect(day('2026-01-02T03:04:05Z')).toBe('2026-01-02');
    expect(specName('isolated/find/find.spec.ts')).toBe('find.spec.ts');
  });

  it('counts whole days between two times, never below zero', () => {
    expect(MS_PER_DAY).toBe(86_400_000);
    expect(daysBetween('2026-01-01T00:00:00Z', '2026-01-04T00:00:00Z')).toBe(3);
    expect(daysBetween('2026-01-04T00:00:00Z', '2026-01-01T00:00:00Z')).toBe(0);
  });

  it('tells an object from everything else', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord(JSON.parse('null'))).toBe(false);
    expect(isRecord('x')).toBe(false);
  });

  it('reads the pull request a commit title ends with', () => {
    expect(PULL_REQUEST_IN_TITLE.exec('Fix Find (#12)')?.[1]).toBe('12');
    expect(PULL_REQUEST_IN_TITLE.test('Fix (#12) Find')).toBe(false);
  });
});
