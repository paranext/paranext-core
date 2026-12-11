import path from 'path';

/**
 * Path of the archived copy of a log file. Index 1 is the most recent archive (`main.old-1.log` for
 * `main.log`); higher indexes are older. Shared by the log archiver, which writes these files, and
 * by readers of them, so the two agree on the name.
 *
 * @param logFilePath Path of the current log file
 * @param index Archive index, 1 or greater
 */
export function getArchivedLogFilePath(logFilePath: string, index: number): string {
  const { dir, name, ext } = path.parse(logFilePath);
  return path.join(dir, `${name}.old-${index}${ext}`);
}
