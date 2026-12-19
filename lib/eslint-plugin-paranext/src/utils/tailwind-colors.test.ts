import { describe, expect, it } from 'vitest';
import { isHardcodedColorUtility } from './tailwind-colors';

describe('isHardcodedColorUtility', () => {
  it('matches fixed colors on any color utility', () => {
    expect(isHardcodedColorUtility('text-red-500')).toBe(true);
    expect(isHardcodedColorUtility('text-shadow-red-500')).toBe(true);
    expect(isHardcodedColorUtility('border-be-black/20')).toBe(true);
    expect(isHardcodedColorUtility('bg-[color:#fff]')).toBe(true);
    expect(isHardcodedColorUtility('bg-[oklch(0.5_0.1_200)]')).toBe(true);
  });

  it('does not match theme tokens, keywords or colors built on a CSS variable', () => {
    expect(isHardcodedColorUtility('text-primary')).toBe(false);
    expect(isHardcodedColorUtility('bg-transparent')).toBe(false);
    expect(isHardcodedColorUtility('bg-[hsl(var(--primary))]')).toBe(false);
    expect(isHardcodedColorUtility('bg-[color:var(--primary)]')).toBe(false);
  });
});
