import rule from './no-hardcoded-string-comparison';
import { ruleTester } from '../test.utils';

ruleTester.run('no-hardcoded-string-comparison', rule, {
  valid: [
    // Technical string comparison (kebab-case)
    { code: `if (encoding === 'utf-8') {}` },
    // Short string (less than 4 chars)
    { code: `if (x === 'yes') {}` },
    // camelCase identifier (looks technical)
    { code: `if (type === 'textField') {}` },
    // Constant comparison
    { code: `if (status === STATUS.SUCCESS) {}` },
    // Localization key pattern
    { code: `if (key === '%my_key%') {}` },
    // File extension
    { code: `if (ext === '.json') {}` },
    // MIME type
    { code: `if (type === 'application/json') {}` },
    // Non-equality operator
    { code: `if (str > 'File not found') {}` },
    // Number comparison
    { code: `if (x === 42) {}` },
    // SCREAMING_SNAKE_CASE
    { code: `if (x === 'ERROR_CODE') {}` },
    // PascalCase identifier with several capitals (an error or component name)
    { code: `if (error.name === 'TargetClosedError') {}` },
    // Dotted keys: settings, commands, menu ids
    { code: `if (key === 'platform.interfaceLanguage') {}` },
    { code: `if (command === 'paratextBibleSendReceive.cancelSendReceive') {}` },
    // File names
    { code: `if (name === 'index.d.ts') {}` },
    { code: `if (name === 'metadata.json') {}` },
    // Paths and scoped package names
    { code: `if (url.pathname === '/callback/auth0') {}` },
    { code: `if (file === 'src/extension-host/data/menu.data.json') {}` },
    { code: `if (moduleName === '@papi/backend') {}` },
    // Command-line flags
    { code: `if (arg === '--help') {}` },
    { code: `if (arg === '-v') {}` },
    // $-prefixed internal property names
    { code: `if (key === '$$typeof') {}` },
    // A single unbroken word is accepted as an identifier, even when it is English
    { code: `if (status === 'Finished') {}` },
  ],
  invalid: [
    // Text with a space between its words
    {
      code: `if (status === "Upload complete") {}`,
      errors: [{ messageId: 'hardcodedComparison' }],
    },
    // English sentence comparison
    {
      code: `if (message === "File not found") {}`,
      errors: [{ messageId: 'hardcodedComparison' }],
    },
    // User-facing string with spaces
    {
      code: `if (title !== 'Welcome Back') {}`,
      errors: [{ messageId: 'hardcodedComparison' }],
    },
    // Template literal comparison
    {
      code: 'if (msg === `Something went wrong`) {}',
      errors: [{ messageId: 'hardcodedComparison' }],
    },
    // LHS string literal
    {
      code: `if ("Invalid input data" === error) {}`,
      errors: [{ messageId: 'hardcodedComparison' }],
    },
    // A sentence ending in a period is not a dotted key or a file name
    {
      code: `if (status === 'Done.') {}`,
      errors: [{ messageId: 'hardcodedComparison' }],
    },
    {
      code: `if (message === 'File not found.') {}`,
      errors: [{ messageId: 'hardcodedComparison' }],
    },
    // A single slash between words is English, not a path
    {
      code: `if (choice === 'and/or') {}`,
      errors: [{ messageId: 'hardcodedComparison' }],
    },
  ],
});
