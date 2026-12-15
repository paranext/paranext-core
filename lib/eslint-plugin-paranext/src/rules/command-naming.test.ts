import rule from './command-naming';
import { ruleTester } from '../test.utils';

ruleTester.run('command-naming', rule, {
  valid: [
    // Direct call with valid name
    { code: `registerCommand('myExtension.doThing', handler)` },
    // Member expression call with valid name
    { code: `papi.commands.registerCommand('platformScripture.openFind', handler)` },
    // Non-registerCommand calls are ignored
    { code: `someFunction('Not-A-Command')` },
    // Non-string argument is ignored
    { code: `registerCommand(commandVar, handler)` },
    // Numeric first arg is ignored
    { code: `registerCommand(42, handler)` },
  ],
  // Renaming a command would break everything that sends it, so the rename is offered as a
  // suggestion and `--fix` leaves the code alone (`output: null`).
  invalid: [
    {
      code: `registerCommand('MyExtension.DoThing', handler)`,
      output: null,
      errors: [
        {
          messageId: 'invalidCommandName',
          suggestions: [
            {
              messageId: 'renameCommand',
              data: { suggested: 'myExtension.doThing' },
              output: `registerCommand('myExtension.doThing', handler)`,
            },
          ],
        },
      ],
    },
    {
      code: `papi.commands.registerCommand('PlatformScripture.OpenFind', handler)`,
      output: null,
      errors: [
        {
          messageId: 'invalidCommandName',
          suggestions: [
            {
              messageId: 'renameCommand',
              data: { suggested: 'platformScripture.openFind' },
              output: `papi.commands.registerCommand('platformScripture.openFind', handler)`,
            },
          ],
        },
      ],
    },
    // No valid name can be made from it, so there is nothing to suggest
    {
      code: `registerCommand('no-dot-and-bad', handler)`,
      output: null,
      errors: [{ messageId: 'invalidCommandName', suggestions: [] }],
    },
  ],
});
