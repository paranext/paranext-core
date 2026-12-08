import { describe, expect, it } from 'vitest';
import { isPlausibleEmailAddress } from '@renderer/components/dialogs/report-details-consent.utils';

describe('isPlausibleEmailAddress', () => {
  it.each(['name@example.org', 'a@b.co', 'first.last+tag@mail.example.org', 'josé@correo.es'])(
    'accepts %s',
    (address) => {
      expect(isPlausibleEmailAddress(address)).toBe(true);
    },
  );

  it.each([
    ['empty', ''],
    ['no @', 'name.example.org'],
    ['two @', 'name@example@example.org'],
    ['nothing before the @', '@example.org'],
    ['nothing after the @', 'name@'],
    ['no . in the domain', 'name@example'],
    ['domain starts with .', 'name@.org'],
    ['domain ends with .', 'name@example.'],
    ['the only . is last', 'name@exampleorg.'],
    ['a space', 'na me@example.org'],
    ['a space in the domain', 'name@exam ple.org'],
    ['a leading space', ' name@example.org'],
    ['a trailing tab', 'name@example.org\t'],
    ['a line break', 'name@example.org\nother'],
    ['a comma', 'name,other@example.org'],
    ['a list of addresses', 'name@example.org,other@example.org'],
  ])('rejects %s', (_case, address) => {
    expect(isPlausibleEmailAddress(address)).toBe(false);
  });

  it('answers quickly for a domain that is a long run of dots', () => {
    // A backtracking check takes seconds on this; a linear one takes well under a millisecond
    const address = `!@!.${'.'.repeat(50000)}`;
    const start = performance.now();
    expect(isPlausibleEmailAddress(address)).toBe(false);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
