import rule from './setting-naming';
import { ruleTester } from '../test.utils';

ruleTester.run('setting-naming', rule, {
  valid: [
    // Valid setting name in SettingTypes interface
    {
      code: `
        declare module 'papi-shared-types' {
          interface SettingTypes {
            'platformScripture.fontSize': number;
          }
        }
      `,
    },
    // Property outside SettingTypes interface is not checked
    {
      code: `
        interface Other {
          'Bad-Name': string;
        }
      `,
    },
  ],
  // Renaming a setting would orphan every stored value and reader of the old name, so the rename is
  // offered as a suggestion and `--fix` leaves the code alone (`output: null`).
  invalid: [
    {
      code: `
        declare module 'papi-shared-types' {
          interface SettingTypes {
            'PlatformScripture.FontSize': number;
          }
        }
      `,
      output: null,
      errors: [
        {
          messageId: 'invalidSettingName',
          suggestions: [
            {
              messageId: 'renameSetting',
              data: { suggested: 'platformScripture.fontSize' },
              output: `
        declare module 'papi-shared-types' {
          interface SettingTypes {
            'platformScripture.fontSize': number;
          }
        }
      `,
            },
          ],
        },
      ],
    },
    {
      code: `
        declare module 'papi-shared-types' {
          interface SettingTypes {
            'platform-scripture.font-size': number;
          }
        }
      `,
      output: null,
      errors: [
        {
          messageId: 'invalidSettingName',
          suggestions: [
            {
              messageId: 'renameSetting',
              data: { suggested: 'platformScripture.fontSize' },
              output: `
        declare module 'papi-shared-types' {
          interface SettingTypes {
            'platformScripture.fontSize': number;
          }
        }
      `,
            },
          ],
        },
      ],
    },
    // No valid name can be made from it, so there is nothing to suggest
    {
      code: `
        declare module 'papi-shared-types' {
          interface SettingTypes {
            'no-dot-setting': number;
          }
        }
      `,
      output: null,
      errors: [{ messageId: 'invalidSettingName', suggestions: [] }],
    },
  ],
});
