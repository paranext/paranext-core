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

  it('matches fixed colors inside an arbitrary shadow', () => {
    expect(isHardcodedColorUtility('shadow-[0_0_0_1px_#fff]')).toBe(true);
    expect(isHardcodedColorUtility('shadow-[0_2px_8px_rgba(0,0,0,0.2)]')).toBe(true);
    expect(isHardcodedColorUtility('inset-shadow-[0_1px_rgb(0_0_0/20%)]')).toBe(true);
    expect(isHardcodedColorUtility('drop-shadow-[0_1px_1px_#000]')).toBe(true);
    expect(isHardcodedColorUtility('text-shadow-[0_1px_2px_oklch(0.5_0.1_200)]/50')).toBe(true);
    // The color before the offsets
    expect(isHardcodedColorUtility('shadow-[#000_0_1px_2px]')).toBe(true);
    // One fixed color among several shadows
    expect(
      isHardcodedColorUtility('shadow-[0_0_0_1px_var(--border),0_2px_8px_rgba(0,0,0,0.2)]'),
    ).toBe(true);
  });

  it('does not match shadow sizes or arbitrary shadows colored by a CSS variable', () => {
    expect(isHardcodedColorUtility('shadow-md')).toBe(false);
    expect(isHardcodedColorUtility('shadow-[var(--popover-shadow)]')).toBe(false);
    expect(isHardcodedColorUtility('shadow-[0_0_0_1px_var(--sidebar-border)]')).toBe(false);
    expect(isHardcodedColorUtility('shadow-[0_2px_8px_hsl(var(--primary)/20%)]')).toBe(false);
    // A fixed color as the variable's fallback
    expect(isHardcodedColorUtility('shadow-[0_1px_2px_var(--border,#0000001a)]')).toBe(false);
    expect(isHardcodedColorUtility('shadow-[0_1px_2px_var(--border,rgb(0_0_0/0.1))]')).toBe(false);
    expect(
      isHardcodedColorUtility('shadow-[0_1px_var(--border,#0001),0_2px_var(--ring,#0002)]'),
    ).toBe(false);
    expect(
      isHardcodedColorUtility(
        'shadow-[inset_0_2px_0_0_var(--tw-ring-color),inset_0_-2px_0_0_var(--tw-ring-color)]',
      ),
    ).toBe(false);
  });

  it('does not match theme tokens, keywords or colors built on a CSS variable', () => {
    expect(isHardcodedColorUtility('text-primary')).toBe(false);
    expect(isHardcodedColorUtility('bg-transparent')).toBe(false);
    expect(isHardcodedColorUtility('bg-[hsl(var(--primary))]')).toBe(false);
    expect(isHardcodedColorUtility('bg-[color:var(--primary)]')).toBe(false);
  });
});
