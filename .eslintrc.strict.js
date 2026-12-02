/**
 * Strict ESLint configuration
 *
 * Paranext plugin rules for new code, on top of the usual lint rules: naming conventions, styling
 * rules, localization requirements, and code quality checks. Existing code still has violations, so
 * CI runs this config only on the files a pull request changes (the "check strict lint rules on
 * changed files" step in .github/workflows/test.yml).
 *
 * It does not extend .eslintrc.js. ESLint still applies .eslintrc.js and each directory's own
 * config, and a --config file outranks them, so extending .eslintrc.js here would switch back on
 * the rules a directory turns off (e2e-tests/.eslintrc.json turns off no-undef, for example).
 *
 * The root .eslintignore skips extensions/ and lib/, so this config does not reach them, and the
 * overrides below for extensions/src/** have no effect yet.
 *
 * TODO(PT-5126): Clear the existing violations, then run this config on every file (extensions
 * included) and drop the changed-files limit.
 *
 * Run: npm run lint:strict Or: npx eslint --config .eslintrc.strict.js <files>
 */

/** Localization rules, for code that never reaches users */
const LOCALIZATION_RULES_OFF = {
  'paranext/no-hardcoded-jsx-strings': 'off',
  'paranext/require-localized-aria': 'off',
  'paranext/require-localized-strings-array': 'off',
  'paranext/no-hardcoded-string-comparison': 'off',
};

module.exports = {
  plugins: ['paranext'],
  ignorePatterns: ['.erb/**'],
  rules: {
    // === Naming conventions ===

    // Command naming: extensionName.commandName (camelCase)
    'paranext/command-naming': 'error',

    // Setting naming: extensionName.settingName (camelCase)
    'paranext/setting-naming': 'error',

    // DataProvider naming: extensionName.dataName (camelCase). The allowed names were published
    // before the convention; extensions, Paratext 10 Studio and the C# data provider
    // (c-sharp/Projects/ProjectInterfaces.cs) use them, so they cannot be renamed.
    'paranext/dataprovider-naming': [
      'error',
      {
        allow: [
          'platformScripture.USFM_Book',
          'platformScripture.USFM_Chapter',
          'platformScripture.USFM_Verse',
          'platformScripture.USX_Book',
          'platformScripture.USX_Chapter',
          'platformScripture.USX_Verse',
          'platformScripture.USJ_Book',
          'platformScripture.USJ_Chapter',
          'platformScripture.USJ_Verse',
          'platformScripture.PlainText_Verse',
          'platformScripture.MarkerNames',
          'platformScripture.StyleInfo',
          'platformScripture.Versification',
          'platformScripture.Pt9Interlinear',
          'platformScripture.CopyLimit',
        ],
      },
    ],

    // A file assigning globalThis.webViewComponent must be named *.web-view.tsx; the extension build
    // bundles only those
    'paranext/webview-file-naming': 'error',

    // Service files must be in *.service.ts in services/ directory
    'paranext/service-file-naming': 'warn',

    // Command registration must include metadata
    'paranext/registration-structure': 'warn',

    // === Styling (Tailwind) ===

    // No hardcoded colors - use theme tokens (tw:bg-background, tw:text-foreground)
    // See: Component-Builder-Patterns.md "Styling Rules (Enforced by ESLint)"
    'paranext/no-hardcoded-tailwind-colors': 'error',

    // No shadow classes - app and extension code do not use shadows; only platform-bible-react's
    // overlay components do
    // See: Component-Builder-Patterns.md "Styling Rules (Enforced by ESLint)"
    'paranext/no-tailwind-shadows': 'error',

    // === Localization ===

    // aria-label/aria-describedby must use localized strings
    // See: Code-Style-Guide.md "Localization"
    'paranext/require-localized-aria': 'warn',

    // Detect hardcoded strings in JSX that should be localized
    // See: Code-Style-Guide.md "Localization"
    'paranext/no-hardcoded-jsx-strings': 'warn',

    // No comparisons against hardcoded English strings
    // See: Code-Style-Guide.md "Localization"
    'paranext/no-hardcoded-string-comparison': 'error',

    // === Code quality ===

    // Registrations must be added to context.registrations for cleanup
    // See: Entry-Point-Guide.md
    'paranext/registration-cleanup': 'warn',
  },
  overrides: [
    {
      // Extension entry points - strict registration and cleanup
      files: ['extensions/src/**/main.ts', 'src/extension-host/**/*.ts'],
      rules: {
        'paranext/registration-structure': 'error',
        'paranext/registration-cleanup': 'error',
      },
    },
    {
      // WebView files - strict localization
      files: ['**/*.web-view.tsx'],
      rules: {
        'paranext/require-localized-strings-array': 'warn',
        'paranext/require-localized-aria': 'error',
        'paranext/no-hardcoded-jsx-strings': 'error',
      },
    },
    {
      // Extension source files - require provenance comments
      files: ['extensions/src/**/*.ts', 'extensions/src/**/*.tsx'],
      excludedFiles: ['**/*.test.ts', '**/*.test.tsx', '**/*.d.ts'],
      rules: {
        'paranext/require-provenance-comment': 'warn',
      },
    },
    {
      // Tests, test support code and stories never ship, so they may hardcode strings, colors and
      // shadows: tests assert on classes, and story frames imitate platform-bible-react's overlays,
      // which do use shadows
      files: [
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.spec.ts',
        '**/*.spec.tsx',
        '**/*.test-util.ts',
        '**/*.test-utils.ts',
        '**/*.test-utils.tsx',
        '**/*.fixture.ts',
        '**/*.fixtures.ts',
        '**/*.stories.ts',
        '**/*.stories.tsx',
        'src/stories/**',
        '**/testing/**',
        'e2e-tests/**',
        '.storybook/**',
        'vitest.setup*.ts',
      ],
      rules: {
        ...LOCALIZATION_RULES_OFF,
        'paranext/no-tailwind-shadows': 'off',
        'paranext/no-hardcoded-tailwind-colors': 'off',
      },
    },
    {
      // Test extensions load only in noisy dev mode (TEST_EXTENSION_NAMES in
      // src/extension-host/data/test-extension-names.data.ts, whose test keeps this folder list in
      // step), so like tests they never reach users. c-sharp-provider-test's 'current-time'
      // provider is named by the C# test data provider.
      files: [
        'extensions/src/c-sharp-provider-test/**',
        'extensions/src/evil/**',
        'extensions/src/hello-rock3/**',
        'extensions/src/hello-someone/**',
        'extensions/src/quick-verse/**',
      ],
      rules: {
        ...LOCALIZATION_RULES_OFF,
        'paranext/dataprovider-naming': 'off',
      },
    },
    {
      // Find's replace preview offers highlight color schemes the user picks by name ('red-cyan',
      // 'red-green', 'grey-blue'), so their colors are fixed on purpose rather than theme tokens.
      // Its 'bar' shape draws top and bottom lines with an inset shadow because a global
      // border-color rule overrides Tailwind border colors (explained in the file).
      files: ['extensions/src/platform-scripture/src/find/replace-preview-styles.ts'],
      rules: {
        'paranext/no-hardcoded-tailwind-colors': 'off',
        'paranext/no-tailwind-shadows': 'off',
      },
    },
  ],
};
