/**
 * Something before one `@` and something after it, with no whitespace or commas anywhere, so a list
 * of addresses fails too. The domain's dots are checked apart: folding them into this expression
 * makes it backtrack in polynomial time on a long run of dots.
 */
const LOCAL_PART_AND_DOMAIN = /^[^@\s,]+@([^@\s,]+)$/;

/**
 * Whether `address` looks enough like an email address for Support to reply to it: one `@` with
 * something before it, and a domain after it that contains a `.` but neither starts nor ends with
 * one. A basic check against typos, not a validation: it accepts many addresses that cannot receive
 * mail. Pass the address trimmed; surrounding whitespace fails the check.
 */
export function isPlausibleEmailAddress(address: string): boolean {
  const domain = LOCAL_PART_AND_DOMAIN.exec(address)?.[1];
  if (!domain) return false;
  // The separator is ASCII and the check only asks where a `.` is, so native search is exact here
  return domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.');
}
