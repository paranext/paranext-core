/** The {@link FEEDBACK_AREAS} entry that is sent as no area at all */
export const FEEDBACK_AREA_OTHER = 'Other';

/**
 * Organizational areas a user can pick when reporting a problem, in Paratext 9's order. Values are
 * sent to Usersnap verbatim, so they match Support's records; the dialog shows each one under a
 * localized label instead.
 */
export const FEEDBACK_AREAS = Object.freeze([
  'UBS Africa',
  'UBS Americas',
  'UBS Asia-Pacific',
  'UBS Europe Middle-East',
  'SIL Africa',
  'SIL Americas',
  'SIL Asia',
  'SIL Pacific',
  'SIL Eurasia',
  FEEDBACK_AREA_OTHER,
] as const);

/** One of the fixed {@link FEEDBACK_AREAS} */
export type FeedbackArea = (typeof FEEDBACK_AREAS)[number];

/** Whether `value` is one of the fixed {@link FEEDBACK_AREAS} */
export function isFeedbackArea(value: unknown): value is FeedbackArea {
  return FEEDBACK_AREAS.some((area) => area === value);
}
