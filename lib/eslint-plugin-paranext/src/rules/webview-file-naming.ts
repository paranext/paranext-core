import { ESLintUtils, TSESTree } from '@typescript-eslint/utils';
import * as path from 'path';

const createRule = ESLintUtils.RuleCreator(() => '');

/** The file suffix the extension build looks for when it collects React WebViews to bundle */
const WEB_VIEW_SUFFIX = '.web-view.tsx';

/** Tests and test support code, which may stand up a WebView of their own but are never bundled */
const TEST_FILE = /\.(test|spec|test-utils?|fixtures?)\./;

/** The names WebViews use for the global object when assigning `webViewComponent` */
const GLOBAL_OBJECT_NAMES = new Set(['globalThis', 'global']);

/**
 * Whether `node` is `webViewComponent` on the global object, e.g. `globalThis.webViewComponent`,
 * `global.webViewComponent` or `globalThis['webViewComponent']`
 */
function isWebViewComponentGlobal(node: TSESTree.Node): boolean {
  if (
    node.type !== TSESTree.AST_NODE_TYPES.MemberExpression ||
    node.object.type !== TSESTree.AST_NODE_TYPES.Identifier ||
    !GLOBAL_OBJECT_NAMES.has(node.object.name)
  )
    return false;
  const { property } = node;
  return node.computed
    ? property.type === TSESTree.AST_NODE_TYPES.Literal && property.value === 'webViewComponent'
    : property.type === TSESTree.AST_NODE_TYPES.Identifier && property.name === 'webViewComponent';
}

/**
 * ESLint rule: paranext/webview-file-naming
 *
 * A React WebView is the file that assigns `globalThis.webViewComponent`. The extension build only
 * bundles files named `*.web-view.tsx` (`webViewTsxGlob` in extensions/webpack/webpack.util.ts), so
 * a WebView with any other name is never built. Other files are not checked.
 */
export default createRule({
  name: 'webview-file-naming',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Enforce that a file assigning globalThis.webViewComponent is named *.web-view.tsx',
      recommended: 'error',
    },
    schema: [],
    messages: {
      invalidWebViewFileName:
        "'{{filename}}' assigns globalThis.webViewComponent, so it is a WebView and must be named '*.web-view.tsx' - the extension build only bundles WebViews with that name",
    },
  },
  defaultOptions: [],

  create(context) {
    const basename = path.basename(context.getFilename());
    if (TEST_FILE.test(basename) || basename.endsWith(WEB_VIEW_SUFFIX)) return {};

    let reported = false;
    return {
      AssignmentExpression(node: TSESTree.AssignmentExpression) {
        if (reported || !isWebViewComponentGlobal(node.left)) return;
        reported = true;
        context.report({
          node,
          messageId: 'invalidWebViewFileName',
          data: { filename: basename },
        });
      },
    };
  },
});
