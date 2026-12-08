import path from 'path';
import { describe, expect, test } from 'vitest';
import { getArchivedLogFilePath } from '@node/utils/log-file-path.util';

describe('getArchivedLogFilePath', () => {
  test('inserts .old-<index> before the extension', () => {
    expect(getArchivedLogFilePath(path.join('logs', 'main.log'), 1)).toBe(
      path.join('logs', 'main.old-1.log'),
    );
    expect(getArchivedLogFilePath(path.join('logs', 'main.log'), 4)).toBe(
      path.join('logs', 'main.old-4.log'),
    );
  });

  test('keeps the directory and handles names containing dots', () => {
    expect(getArchivedLogFilePath(path.join('a', 'b', 'my.app.log'), 2)).toBe(
      path.join('a', 'b', 'my.app.old-2.log'),
    );
  });

  test('a file without an extension gets the suffix at the end', () => {
    expect(getArchivedLogFilePath('main', 1)).toBe('main.old-1');
  });
});
