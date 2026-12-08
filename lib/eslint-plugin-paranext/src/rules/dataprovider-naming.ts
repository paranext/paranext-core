import { ESLintUtils, TSESTree } from '@typescript-eslint/utils';
import { isValidExtensionIdentifier, renameSuggestions } from '../utils/naming-patterns';

const createRule = ESLintUtils.RuleCreator(() => '');

type Options = [{ allow?: string[] }];

/**
 * ESLint rule: paranext/dataprovider-naming
 *
 * Enforces that DataProvider names follow the pattern: 'extensionName.dataName' where both parts
 * are camelCase.
 *
 * Option `allow`: published names that predate the convention and cannot be renamed without
 * breaking their users.
 */
export default createRule<Options, 'invalidDataProviderName' | 'renameDataProvider'>({
  name: 'dataprovider-naming',
  meta: {
    type: 'problem',
    docs: {
      description: "Enforce DataProvider naming convention: 'extensionName.dataName' (camelCase)",
      recommended: 'error',
    },
    hasSuggestions: true,
    schema: [
      {
        type: 'object',
        properties: {
          allow: { type: 'array', items: { type: 'string' }, uniqueItems: true },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      invalidDataProviderName:
        "DataProvider name '{{actual}}' does not follow the pattern 'extensionName.dataName' (camelCase)",
      renameDataProvider:
        "Rename to '{{suggested}}' - also update everything that uses the old name",
    },
  },
  defaultOptions: [{ allow: [] }],

  create(context, [{ allow = [] }]) {
    const allowed = new Set(allow);

    return {
      TSPropertySignature(node: TSESTree.TSPropertySignature) {
        // Only check in papi-shared-types module augmentation for DataProviders
        if (!isInDataProvidersInterface(node)) return;

        // Get the property key (provider name)
        const { key } = node;
        if (key.type !== TSESTree.AST_NODE_TYPES.Literal) return;

        const providerName = key.value;
        if (typeof providerName !== 'string') return;
        if (isValidExtensionIdentifier(providerName) || allowed.has(providerName)) return;

        context.report({
          node: key,
          messageId: 'invalidDataProviderName',
          data: { actual: providerName },
          suggest: renameSuggestions(key, providerName, 'renameDataProvider'),
        });
      },
    };
  },
});

/**
 * Checks if a TSPropertySignature is inside a DataProviders or ProjectDataProviderInterfaces
 * interface.
 */
function isInDataProvidersInterface(node: TSESTree.TSPropertySignature): boolean {
  // Walk up the tree to find the interface declaration
  let current: TSESTree.Node | undefined = node.parent;
  while (current) {
    if (current.type === TSESTree.AST_NODE_TYPES.TSInterfaceDeclaration) {
      if (
        current.id.name === 'DataProviders' ||
        current.id.name === 'ProjectDataProviderInterfaces'
      ) {
        return true;
      }
    }
    current = current.parent;
  }
  return false;
}
