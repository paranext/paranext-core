import { describe, expect, it } from 'vitest';
import {
  FEEDBACK_AREA_OTHER,
  FEEDBACK_AREAS,
  isFeedbackArea,
} from '@shared/data/feedback-areas.data';

describe('isFeedbackArea', () => {
  it('accepts every fixed area, including Other', () => {
    FEEDBACK_AREAS.forEach((area) => expect(isFeedbackArea(area)).toBe(true));
    expect(isFeedbackArea(FEEDBACK_AREA_OTHER)).toBe(true);
  });

  it('rejects anything else, matching case exactly', () => {
    expect(isFeedbackArea('Bogus')).toBe(false);
    expect(isFeedbackArea('')).toBe(false);
    expect(isFeedbackArea('sil africa')).toBe(false);
    expect(isFeedbackArea(undefined)).toBe(false);
    expect(isFeedbackArea(42)).toBe(false);
  });
});
