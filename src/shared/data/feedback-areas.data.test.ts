import { describe, expect, it } from 'vitest';
import { FEEDBACK_AREAS, isFeedbackArea } from '@shared/data/feedback-areas.data';

describe('FEEDBACK_AREAS', () => {
  it("is Paratext 9's list, in Paratext 9's order", () => {
    expect(FEEDBACK_AREAS).toEqual([
      'UBS Africa',
      'UBS Americas',
      'UBS Asia-Pacific',
      'UBS Europe Middle-East',
      'SIL Africa',
      'SIL Americas',
      'SIL Asia',
      'SIL Pacific',
      'SIL Eurasia',
      'Other',
    ]);
  });
});

describe('isFeedbackArea', () => {
  it('accepts a fixed area, including Other', () => {
    expect(isFeedbackArea('SIL Eurasia')).toBe(true);
    expect(isFeedbackArea('Other')).toBe(true);
  });

  it('rejects anything else, matching case exactly', () => {
    expect(isFeedbackArea('Bogus')).toBe(false);
    expect(isFeedbackArea('')).toBe(false);
    expect(isFeedbackArea('sil africa')).toBe(false);
    expect(isFeedbackArea(undefined)).toBe(false);
    expect(isFeedbackArea(42)).toBe(false);
  });
});
