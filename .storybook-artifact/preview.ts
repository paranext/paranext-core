import { DEFAULT_STORYBOOK_THEME_STATE } from '../lib/platform-bible-react/.storybook/theme-constants';
import { getLocalizationMap } from '../.storybook/localization.utils';

// The design stories open in the Paratext theme unless the viewer picked another one.
Object.assign(DEFAULT_STORYBOOK_THEME_STATE, { family: 'paratext' });

// The design stories show the product as Paratext: the first-run wizard's "Set up {%product_name%}",
// the title bar's product menu, and every other string built from the product name. The map is
// shared and cached, so this runs before any story resolves a string.
Object.assign(getLocalizationMap(), {
  '%product_name%': 'Paratext',
  '%product_shortName%': 'Paratext',
});

export { default } from '../.storybook/preview';
