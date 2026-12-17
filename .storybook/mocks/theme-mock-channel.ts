/**
 * Opt-in channel for the theme in Storybook.
 *
 * The user menu's Appearance row reads and writes the theme with
 * `useData(themeServiceDataProviderName).CurrentTheme(...)` and `.ShouldMatchSystem(...)`, which
 * the mocked `useData` (`renderer-papi-hooks.tsx`) answers with the caller's default and no setter,
 * so the row shows no choice and does nothing. A story that wants the row to work provides the
 * colour scheme here and applies it as it likes; the mock serves those two data types only.
 *
 * Kept dependency-free (types only) so story files under `src/` can import it without pulling the
 * webpack-only hooks mock into `tsc`, the same split `main-menu-mock-channel.ts` uses.
 */
import { createContext } from 'react';

/** The user menu's three appearance choices. */
export type ThemeMockColorScheme = 'light' | 'dark' | 'system';

export type ThemeMock = {
  colorScheme: ThemeMockColorScheme;
  /** The scheme `system` resolves to right now, which `CurrentTheme` reports as its type. */
  effectiveColorScheme: 'light' | 'dark';
  setColorScheme: (colorScheme: ThemeMockColorScheme) => void;
};

/** `undefined` (no provider) leaves both data types at the caller's default, as before. */
export const ThemeMockContext = createContext<ThemeMock | undefined>(undefined);
