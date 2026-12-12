import { optimize } from 'webpack';
import TerserPlugin from 'terser-webpack-plugin';
import base from '../.storybook/main';

export default {
  ...base,
  stories: ['../src/stories/design-ideas/combined-designs.stories.tsx'],
  // The artifact has no docs pages or accessibility panel; leaving these out keeps it under the
  // artifact size limit.
  addons: (base.addons ?? []).filter((addon) => !String(addon).includes('addon-a11y')),
  typescript: { ...base.typescript, reactDocgen: false },
  webpackFinal: async (config, options) => {
    const merged = await base.webpackFinal!(config, options);
    merged.optimization = {
      ...merged.optimization,
      splitChunks: false,
      runtimeChunk: false,
      minimizer: [new TerserPlugin({ minify: TerserPlugin.esbuildMinify })],
    };
    merged.devtool = false;
    merged.plugins = [...(merged.plugins ?? []), new optimize.LimitChunkCountPlugin({ maxChunks: 1 })];
    return merged;
  },
};
