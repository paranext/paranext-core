// @vitest-environment node
import { Writable } from 'node:stream';
import concurrently from 'concurrently';
import { buildShellCommand, quoteArgumentForShell } from './start-main.util';

describe('quoteArgumentForShell', () => {
  it.each([
    ['--remote-debugging-port=9223', "'--remote-debugging-port=9223'"],
    ["it's", `'it'\\''s'`],
    ['a b', "'a b'"],
  ])('quotes %j for a POSIX shell', (argument, expected) => {
    expect(quoteArgumentForShell(argument, 'linux')).toBe(expected);
  });

  it.each([
    ['--remote-debugging-port=9223', '"--remote-debugging-port=9223"'],
    ['C:\\Program Files\\', '"C:\\Program Files\\\\"'],
    ['say "hi"', '"say \\"hi\\""'],
    ['a\\"b', '"a\\\\\\"b"'],
    ['x & y', '"x & y"'],
  ])('quotes %j for cmd.exe', (argument, expected) => {
    expect(quoteArgumentForShell(argument, 'win32')).toBe(expected);
  });
});

describe('buildShellCommand', () => {
  it('leaves the program as written and quotes each argument', () => {
    expect(buildShellCommand('electronmon .', ['--a=1', '--b'], 'win32')).toBe(
      'electronmon . "--a=1" "--b"',
    );
  });

  it('passes arguments through concurrently unchanged on this platform', async () => {
    // Arguments that concurrently's own `{@}` placeholder mangles on Windows, plus spaces, quotes
    // and backslashes
    const args = [
      '--remote-debugging-port=9223',
      '--window-size',
      '1920x1080',
      'with space',
      'say "hi"',
      'C:\\trailing\\',
    ];
    const printArgs = 'console.log(JSON.stringify(process.argv.slice(1)))';
    const { result, commands } = concurrently(
      [
        buildShellCommand(
          // `--` so node passes the arguments to the script instead of reading them as options
          `node -e ${quoteArgumentForShell(printArgs, process.platform)} --`,
          args,
          process.platform,
        ),
      ],
      // Keep concurrently's own logging out of the test output; the child's output is read below
      { outputStream: new Writable({ write: (_chunk, _encoding, callback) => callback() }) },
    );
    let output = '';
    commands[0].stdout.subscribe((chunk: Buffer) => {
      output += chunk.toString();
    });
    await result;

    expect(JSON.parse(output.trim())).toEqual(args);
  });
});
