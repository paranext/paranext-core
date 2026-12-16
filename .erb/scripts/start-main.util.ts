/**
 * Quoting for the arguments `start-main.ts` passes to Electron through a shell.
 *
 * Concurrently runs each command through the platform's shell: `cmd.exe` on Windows, `/bin/sh`
 * elsewhere. Its own pass-through placeholder (`{@}`) quotes for a POSIX shell only, escaping `=`
 * as `\=`, and `cmd.exe` keeps that backslash — so on Windows Electron would receive
 * `--remote-debugging-port\=9223`, not recognise it, and open no debugging port. These functions
 * quote for the shell that will actually run the command.
 *
 * Imported by `start-main.ts` with an explicit `.ts`, because that runs under bare `node` with type
 * stripping.
 */

/**
 * Quote one argument for `/bin/sh`: single quotes keep everything literal, and a single quote
 * inside is closed, escaped and reopened.
 */
function quoteForPosixShell(argument: string): string {
  return `'${argument.replaceAll("'", `'\\''`)}'`;
}

/**
 * Quote one argument for `cmd.exe` running a Windows program, whose C runtime splits its command
 * line back into arguments. Inside double quotes `cmd.exe` leaves `&`, `|`, `<`, `>` and `^` alone;
 * the C runtime then needs every `"` escaped as `\"`, and the backslashes directly before a `"` (or
 * before the closing quote) doubled, so they stay backslashes.
 *
 * `%NAME%` is still expanded by `cmd.exe` inside double quotes, and there is no escape for it
 * there.
 */
function quoteForWindowsCommandLine(argument: string): string {
  const escaped = argument
    .replace(/(\\*)"/g, (_match, backslashes: string) => `${backslashes}${backslashes}\\"`)
    .replace(/(\\+)$/, '$1$1');
  return `"${escaped}"`;
}

/**
 * Quote an argument for the shell concurrently uses on `platform`, so the program it runs receives
 * it unchanged
 *
 * @param argument The argument exactly as the program should receive it
 * @param platform The platform the command runs on, as `process.platform` names it
 */
export function quoteArgumentForShell(argument: string, platform: typeof process.platform): string {
  return platform === 'win32' ? quoteForWindowsCommandLine(argument) : quoteForPosixShell(argument);
}

/**
 * Build a shell command that runs `program` with `args` appended, each quoted for `platform`'s
 * shell
 *
 * @param program The program and any fixed arguments, written as shell text and not quoted
 * @param args Arguments to pass through, exactly as the program should receive them
 * @param platform The platform the command runs on, as `process.platform` names it
 */
export function buildShellCommand(
  program: string,
  args: readonly string[],
  platform: typeof process.platform,
): string {
  return [program, ...args.map((argument) => quoteArgumentForShell(argument, platform))].join(' ');
}
