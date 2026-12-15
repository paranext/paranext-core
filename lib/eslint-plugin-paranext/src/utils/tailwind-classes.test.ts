import { describe, expect, it } from 'vitest';
import { findPrefixedClasses, getPrefixedUtility } from './tailwind-classes';

describe('getPrefixedUtility', () => {
  it('strips the Tailwind 4 prefix', () => {
    expect(getPrefixedUtility('tw:shadow-md')).toBe('shadow-md');
  });

  it('strips variants, including ones with brackets holding colons or equals signs', () => {
    expect(getPrefixedUtility('tw:hover:shadow-md')).toBe('shadow-md');
    expect(getPrefixedUtility('tw:data-[state=on]:shadow-xs')).toBe('shadow-xs');
    expect(getPrefixedUtility('tw:md:peer-data-[variant=inset]:shadow-sm')).toBe('shadow-sm');
    expect(getPrefixedUtility('tw:[&:hover]:bg-red-500')).toBe('bg-red-500');
  });

  it('keeps colons inside an arbitrary value', () => {
    expect(getPrefixedUtility('tw:bg-[url(http://x)]')).toBe('bg-[url(http://x)]');
  });

  it('strips the important marker at either end', () => {
    expect(getPrefixedUtility('tw:!shadow-md')).toBe('shadow-md');
    expect(getPrefixedUtility('tw:shadow-md!')).toBe('shadow-md');
  });

  it('strips the Tailwind 3 prefix after any variants', () => {
    expect(getPrefixedUtility('tw-shadow')).toBe('shadow');
    expect(getPrefixedUtility('hover:tw-text-red-500')).toBe('text-red-500');
  });

  it('ignores classes without the prefix', () => {
    expect(getPrefixedUtility('shadow-md')).toBeUndefined();
    expect(getPrefixedUtility('scripture-font')).toBeUndefined();
    expect(getPrefixedUtility('var(--tw-ring-color)')).toBeUndefined();
  });
});

describe('findPrefixedClasses', () => {
  it('finds each prefixed class with its utility', () => {
    expect(findPrefixedClasses(' scripture-font  tw:p-4\ntw:hover:shadow ')).toEqual([
      { className: 'tw:p-4', utility: 'p-4' },
      { className: 'tw:hover:shadow', utility: 'shadow' },
    ]);
  });
});
