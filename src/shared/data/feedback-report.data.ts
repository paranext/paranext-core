/**
 * Longest time, in milliseconds, any one source of feedback report details may take before its
 * field is dropped. The main process applies it to each source behind its feedback commands, and
 * the renderer to each source it reads itself.
 */
export const FEEDBACK_SOURCE_TIME_LIMIT_MS = 3000;

/**
 * Longest time, in milliseconds, the renderer waits for a main-process feedback command
 * (`platform.getFeedbackSystemDetails`, `platform.getFeedbackComputerName`,
 * `platform.getFeedbackLogs`). It is longer than {@link FEEDBACK_SOURCE_TIME_LIMIT_MS}, which each
 * source behind those commands has, so the command settles first and a slow source drops only its
 * own field rather than the whole result.
 */
export const FEEDBACK_COMMAND_TIME_LIMIT_MS = FEEDBACK_SOURCE_TIME_LIMIT_MS + 1000;
