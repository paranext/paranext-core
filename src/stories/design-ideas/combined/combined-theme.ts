/**
 * The light, dark or system appearance the user menu sets in the combined window, applied the way
 * Storybook's own theme control does: the choice is stored under the toolbar's `localStorage` key
 * and announced on its channel event, which the preview's theme decorator applies. The theme family
 * (Paratext or Platform) stays whatever is stored.
 */
import { useEffect, useMemo, useState } from 'react';
import { addons } from 'storybook/preview-api';
import type {
  ThemeMock,
  ThemeMockColorScheme,
} from '../../../../.storybook/mocks/theme-mock-channel';

/** The key and event of `lib/platform-bible-react/.storybook/theme-apply.ts`. */
const THEME_STORAGE_KEY = 'platform-bible-storybook-theme';
const THEME_CHANNEL_EVENT = 'platform-bible/storybook-theme-changed';
const DEFAULT_FAMILY = 'paratext';

type StoredTheme = { family: string; colorScheme: ThemeMockColorScheme };

function readStoredTheme(): StoredTheme {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null');
    if (parsed && typeof parsed === 'object' && 'family' in parsed && 'colorScheme' in parsed) {
      const { family, colorScheme } = parsed;
      if (
        typeof family === 'string' &&
        (colorScheme === 'light' || colorScheme === 'dark' || colorScheme === 'system')
      )
        return { family, colorScheme };
    }
  } catch {
    // An unreadable value falls back to the default below.
  }
  return { family: DEFAULT_FAMILY, colorScheme: 'light' };
}

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

/** The value for `ThemeMockContext`: the stored appearance, and a setter that applies a new one. */
export function useCombinedThemeMock(): ThemeMock {
  const [colorScheme, setColorSchemeState] = useState(() => readStoredTheme().colorScheme);
  const [isSystemDark, setIsSystemDark] = useState(prefersDark);
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setIsSystemDark(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return useMemo(() => {
    const systemScheme = isSystemDark ? 'dark' : 'light';
    return {
      colorScheme,
      effectiveColorScheme: colorScheme === 'system' ? systemScheme : colorScheme,
      setColorScheme: (next) => {
        const state = { family: readStoredTheme().family, colorScheme: next };
        try {
          localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(state));
        } catch {
          // Storage can be unavailable in a sandboxed frame; the channel event still applies it.
        }
        addons.getChannel().emit(THEME_CHANNEL_EVENT, state);
        setColorSchemeState(next);
      },
    };
  }, [colorScheme, isSystemDark]);
}
