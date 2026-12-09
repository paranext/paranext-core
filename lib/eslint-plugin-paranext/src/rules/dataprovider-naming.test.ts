import rule from './dataprovider-naming';
import { ruleTester } from '../test.utils';

ruleTester.run('dataprovider-naming', rule, {
  valid: [
    // Valid provider name in DataProviders interface
    {
      code: `
        declare module 'papi-shared-types' {
          interface DataProviders {
            'platformScripture.scriptureData': SomeType;
          }
        }
      `,
    },
    // Property outside DataProviders interface is not checked
    {
      code: `
        interface SomeOther {
          'Bad-Name.Here': string;
        }
      `,
    },
    // Non-literal key is not checked
    {
      code: `
        declare module 'papi-shared-types' {
          interface DataProviders {
            [key: string]: SomeType;
          }
        }
      `,
    },
    // Valid provider name in ProjectDataProviderInterfaces interface
    {
      code: `
        declare module 'papi-shared-types' {
          interface ProjectDataProviderInterfaces {
            'platformScripture.scriptureProject': SomeType;
          }
        }
      `,
    },
    // A name on the allow list is accepted although it breaks the pattern
    {
      code: `
        declare module 'papi-shared-types' {
          interface ProjectDataProviderInterfaces {
            'platformScripture.USFM_Book': SomeType;
          }
        }
      `,
      options: [{ allow: ['platformScripture.USFM_Book'] }],
    },
  ],
  // Renaming a data provider would break everything that asks for it by name, so the rename is
  // offered as a suggestion and `--fix` leaves the code alone (`output: null`).
  invalid: [
    {
      code: `
        declare module 'papi-shared-types' {
          interface DataProviders {
            'PlatformScripture.ScriptureData': SomeType;
          }
        }
      `,
      output: null,
      errors: [
        {
          messageId: 'invalidDataProviderName',
          suggestions: [
            {
              messageId: 'renameDataProvider',
              data: { suggested: 'platformScripture.scriptureData' },
              output: `
        declare module 'papi-shared-types' {
          interface DataProviders {
            'platformScripture.scriptureData': SomeType;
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
          interface DataProviders {
            'platform-scripture.data': SomeType;
          }
        }
      `,
      output: null,
      errors: [
        {
          messageId: 'invalidDataProviderName',
          suggestions: [
            {
              messageId: 'renameDataProvider',
              data: { suggested: 'platformScripture.data' },
              output: `
        declare module 'papi-shared-types' {
          interface DataProviders {
            'platformScripture.data': SomeType;
          }
        }
      `,
            },
          ],
        },
      ],
    },
    // Invalid name in ProjectDataProviderInterfaces
    {
      code: `
        declare module 'papi-shared-types' {
          interface ProjectDataProviderInterfaces {
            'PlatformScripture.ScriptureProject': SomeType;
          }
        }
      `,
      output: null,
      errors: [
        {
          messageId: 'invalidDataProviderName',
          suggestions: [
            {
              messageId: 'renameDataProvider',
              data: { suggested: 'platformScripture.scriptureProject' },
              output: `
        declare module 'papi-shared-types' {
          interface ProjectDataProviderInterfaces {
            'platformScripture.scriptureProject': SomeType;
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
          interface DataProviders {
            'current-time': SomeType;
          }
        }
      `,
      output: null,
      errors: [{ messageId: 'invalidDataProviderName', suggestions: [] }],
    },
    // The allow list only exempts the names on it
    {
      code: `
        declare module 'papi-shared-types' {
          interface ProjectDataProviderInterfaces {
            'platformScripture.USFM_Chapter': SomeType;
          }
        }
      `,
      options: [{ allow: ['platformScripture.USFM_Book'] }],
      output: null,
      errors: [
        {
          messageId: 'invalidDataProviderName',
          suggestions: [
            {
              messageId: 'renameDataProvider',
              data: { suggested: 'platformScripture.usfmChapter' },
              output: `
        declare module 'papi-shared-types' {
          interface ProjectDataProviderInterfaces {
            'platformScripture.usfmChapter': SomeType;
          }
        }
      `,
            },
          ],
        },
      ],
    },
  ],
});
