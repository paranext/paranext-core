/**
 * ESLint Plugin for paranext-core TypeScript patterns.
 *
 * This plugin enforces naming conventions, structural patterns, localization, and code quality
 * rules documented in .context/standards/
 *
 * Rules:
 *
 * Naming conventions:
 *
 * - Paranext/command-naming: Enforce command naming convention
 * - Paranext/setting-naming: Enforce setting naming convention
 * - Paranext/dataprovider-naming: Enforce DataProvider naming convention
 * - Paranext/webview-file-naming: Enforce WebView file naming
 * - Paranext/registration-structure: Enforce command registration metadata
 *
 * Styling:
 *
 * - Paranext/no-hardcoded-tailwind-colors: Disallow hardcoded colors; use theme tokens
 *
 * Localization:
 *
 * - Paranext/require-localized-aria: Require localized strings for aria-label, and element IDs rather
 *   than text in aria-describedby
 * - Paranext/no-hardcoded-jsx-strings: Detect hardcoded strings in JSX
 * - Paranext/no-hardcoded-string-comparison: Disallow comparisons against hardcoded strings
 * - Paranext/no-nullish-localized-fallback: Disallow dead nullish fallbacks on localized lookups
 *
 * Code quality:
 *
 * - Paranext/registration-cleanup: Ensure registrations added to context.registrations
 * - Paranext/require-disable-comment: Require explanatory comment above disable directives
 */

import commandNaming from './rules/command-naming';
import settingNaming from './rules/setting-naming';
import dataproviderNaming from './rules/dataprovider-naming';
import webviewFileNaming from './rules/webview-file-naming';
import registrationStructure from './rules/registration-structure';
import noHardcodedTailwindColors from './rules/no-hardcoded-tailwind-colors';
import requireLocalizedAria from './rules/require-localized-aria';
import noHardcodedJsxStrings from './rules/no-hardcoded-jsx-strings';
import noHardcodedStringComparison from './rules/no-hardcoded-string-comparison';
import noNullishLocalizedFallback from './rules/no-nullish-localized-fallback';
import registrationCleanup from './rules/registration-cleanup';
import requireDisableComment from './rules/require-disable-comment';

const plugin = {
  meta: {
    name: 'eslint-plugin-paranext',
    version: '0.1.0',
  },
  rules: {
    'command-naming': commandNaming,
    'setting-naming': settingNaming,
    'dataprovider-naming': dataproviderNaming,
    'webview-file-naming': webviewFileNaming,
    'registration-structure': registrationStructure,
    'no-hardcoded-tailwind-colors': noHardcodedTailwindColors,
    'require-localized-aria': requireLocalizedAria,
    'no-hardcoded-jsx-strings': noHardcodedJsxStrings,
    'no-hardcoded-string-comparison': noHardcodedStringComparison,
    'no-nullish-localized-fallback': noNullishLocalizedFallback,
    'registration-cleanup': registrationCleanup,
    'require-disable-comment': requireDisableComment,
  },
  configs: {
    recommended: {
      plugins: ['paranext'],
      rules: {
        'paranext/command-naming': 'error',
        'paranext/setting-naming': 'error',
        'paranext/dataprovider-naming': 'error',
        'paranext/webview-file-naming': 'error',
        'paranext/registration-structure': 'warn',
        'paranext/no-hardcoded-tailwind-colors': 'error',
        'paranext/require-localized-aria': 'warn',
        'paranext/no-hardcoded-jsx-strings': 'warn',
        'paranext/no-hardcoded-string-comparison': 'error',
        'paranext/no-nullish-localized-fallback': 'warn',
        'paranext/registration-cleanup': 'warn',
        'paranext/require-disable-comment': 'error',
      },
    },
    strict: {
      plugins: ['paranext'],
      rules: {
        'paranext/command-naming': 'error',
        'paranext/setting-naming': 'error',
        'paranext/dataprovider-naming': 'error',
        'paranext/webview-file-naming': 'error',
        'paranext/registration-structure': 'error',
        'paranext/no-hardcoded-tailwind-colors': 'error',
        'paranext/require-localized-aria': 'error',
        'paranext/no-hardcoded-jsx-strings': 'error',
        'paranext/no-hardcoded-string-comparison': 'error',
        'paranext/no-nullish-localized-fallback': 'error',
        'paranext/registration-cleanup': 'error',
        'paranext/require-disable-comment': 'error',
      },
    },
  },
};

export = plugin;
