import rule from './webview-file-naming';
import { ruleTester } from '../test.utils';

const WEB_VIEW_ASSIGNMENT = `globalThis.webViewComponent = function MyView() { return null; };`;

ruleTester.run('webview-file-naming', rule, {
  valid: [
    // A WebView named *.web-view.tsx
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/extensions/src/my-extension/src/web-views/my-view.web-view.tsx',
    },
    // ... wherever it lives (some extensions keep WebViews directly in src/)
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/extensions/src/my-extension/src/my-view.web-view.tsx',
    },
    // A component beside the WebViews is not a WebView
    {
      code: `export function Clock() { return null; }`,
      filename: '/extensions/src/my-extension/src/web-views/components/clock.component.tsx',
    },
    // Nor is a hook
    {
      code: `export function useTopMenu() { return undefined; }`,
      filename: '/extensions/src/my-extension/src/web-views/use-top-menu.hook.ts',
    },
    // Nor are a WebView's stories
    {
      code: `export default { title: 'My view' };`,
      filename: '/extensions/src/my-extension/src/web-views/my-view.web-view.stories.tsx',
    },
    // A test may assign the global to stand up a WebView of its own
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/src/renderer/services/web-view.service.test.ts',
    },
    // ... and so may test support code
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/extensions/src/my-extension/src/web-views/my-view.test-utils.tsx',
    },
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/extensions/src/my-extension/src/web-views/my-view.fixture.ts',
    },
    // Reading the global, or setting some other global, is not a WebView
    {
      code: `const view = globalThis.webViewComponent; globalThis.otherComponent = view;`,
      filename: '/extensions/src/my-extension/src/helper.ts',
    },
  ],
  invalid: [
    // A WebView without the suffix is never bundled
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/extensions/src/my-extension/src/web-views/my-view.tsx',
      errors: [{ messageId: 'invalidWebViewFileName' }],
    },
    // ... wherever it lives
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/extensions/src/my-extension/src/my-view.component.tsx',
      errors: [{ messageId: 'invalidWebViewFileName' }],
    },
    // .web-view.ts is not bundled either; the build looks for .web-view.tsx
    {
      code: WEB_VIEW_ASSIGNMENT,
      filename: '/extensions/src/my-extension/src/my-view.web-view.ts',
      errors: [{ messageId: 'invalidWebViewFileName' }],
    },
    // Computed access to the global
    {
      code: `globalThis['webViewComponent'] = function MyView() { return null; };`,
      filename: '/extensions/src/my-extension/src/my-view.tsx',
      errors: [{ messageId: 'invalidWebViewFileName' }],
    },
    // Through `global`, as several shipped WebViews assign it
    {
      code: `global.webViewComponent = function MyView() { return null; };`,
      filename: '/extensions/src/my-extension/src/my-view.tsx',
      errors: [{ messageId: 'invalidWebViewFileName' }],
    },
    // Reported once per file, at the first assignment
    {
      code: `${WEB_VIEW_ASSIGNMENT}\n${WEB_VIEW_ASSIGNMENT}`,
      filename: '/extensions/src/my-extension/src/my-view.tsx',
      errors: [{ messageId: 'invalidWebViewFileName', line: 1 }],
    },
  ],
});
