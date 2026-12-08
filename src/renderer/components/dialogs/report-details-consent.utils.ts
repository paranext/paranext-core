/**
 * One `@` with something before it, and a domain after it that contains a `.` but neither starts
 * nor ends with one. No whitespace or commas anywhere, so a list of addresses fails too.
 */
const PLAUSIBLE_EMAIL_ADDRESS = /^[^@\s,]+@[^@\s,.][^@\s,]*\.[^@\s,]*[^@\s,.]$/;

/**
 * Whether `address` looks enough like an email address for Support to reply to it. A basic check
 * against typos, not a validation: it accepts many addresses that cannot receive mail. Pass the
 * address trimmed; surrounding whitespace fails the check.
 */
export function isPlausibleEmailAddress(address: string): boolean {
  return PLAUSIBLE_EMAIL_ADDRESS.test(address);
}
