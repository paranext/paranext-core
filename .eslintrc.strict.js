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
 * The root .eslintignore skips extensions/ and the lib/ workspaces it lists, and the CI step leaves
 * out every file under lib/ and extensions/, so the overrides below for extensions/src/** have no
 * effect yet.
 *
 * TODO(PT-5126): Clear the existing violations, then run this config on every file (extensions
 * included) and drop the changed-files limit.
 *
 * Run: npm run lint:strict Or: npx eslint --config .eslintrc.strict.js <files>
 */
module.exports = {
  plugins: ['paranext'],
  ignorePatterns: ['.erb/**'],
  rules: {
    // === Naming conventions ===

    // Command naming: extensionName.commandName (camelCase)
    'paranext/command-naming': 'error',

    // Setting naming: extensionName.settingName (camelCase)
    'paranext/setting-naming': 'error',

    // DataProvider naming: extensionName.dataName (camelCase)
    'paranext/dataprovider-naming': 'error',

    // WebView files must end with .web-view.tsx or .web-view.html
    'paranext/webview-file-naming': 'error',

    // Service files must be in *.service.ts in services/ directory
    'paranext/service-file-naming': 'warn',

    // Command registration must include metadata
    'paranext/registration-structure': 'warn',

    // === Styling (Tailwind) ===

    // No hardcoded colors - use theme tokens (tw:bg-background, tw:text-foreground)
    // See: Code-Style-Guide.md "Theming Requirements"
    'paranext/no-hardcoded-tailwind-colors': 'error',

    // No shadow classes - shadows not used in Platform.Bible
    // See: Code-Style-Guide.md "Theming Requirements"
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
      // Service files are not WebView source files even if they live in a web-views subfolder
      files: ['src/renderer/services/**'],
      rules: {
        'paranext/webview-file-naming': 'off',
      },
    },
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
      // Test files and stories - disable localization rules (hardcoded strings are fine). All of
      // e2e-tests/ is test code, including fixtures and helpers that are not named *.spec.ts.
      files: [
        '**/*.test.ts',
        '**/*.test.tsx',
        '**/*.spec.ts',
        '**/*.spec.tsx',
        '**/*.stories.ts',
        '**/*.stories.tsx',
        '**/testing/**',
        'e2e-tests/**',
      ],
      rules: {
        'paranext/no-hardcoded-jsx-strings': 'off',
        'paranext/require-localized-aria': 'off',
        'paranext/require-localized-strings-array': 'off',
        'paranext/no-hardcoded-string-comparison': 'off',
      },
    },
  ],
};
