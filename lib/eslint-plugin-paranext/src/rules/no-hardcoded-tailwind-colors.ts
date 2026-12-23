import { ESLintUtils, TSESTree } from '@typescript-eslint/utils';
import { findPrefixedClasses, visitClassStrings } from '../utils/tailwind-classes';
import { isHardcodedColorUtility } from '../utils/tailwind-colors';

const createRule = ESLintUtils.RuleCreator(() => '');

/**
 * ESLint rule: paranext/no-hardcoded-tailwind-colors
 *
 * Prevents hardcoded colors in Tailwind classes, which do not follow the light and dark themes. Use
 * theme tokens instead. Checks every class string in the file, whatever variants the class has
 * (`tw:dark:text-red-300`).
 *
 * Bad: tw:bg-black, tw:text-red-500, tw:dark:ring-blue-900, tw:bg-[#fff],
 * tw:shadow-[0_1px_2px_#000]
 *
 * Good: tw:bg-background, tw:text-destructive, tw:bg-primary/20, tw:bg-[hsl(var(--primary))],
 * tw:shadow-md, tw:shadow-[0_0_0_1px_var(--border)]
 *
 * See: .context/standards/Component-Builder-Patterns.md "Styling Rules (Enforced by ESLint)"
 */
export default createRule({
  name: 'no-hardcoded-tailwind-colors',
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow hardcoded colors in Tailwind classes; use theme tokens instead',
      recommended: 'error',
    },
    schema: [],
    messages: {
      hardcodedColor:
        "Hardcoded color '{{className}}' detected. Use theme tokens instead (tw:bg-background, tw:text-foreground, etc.)",
    },
  },
  defaultOptions: [],

  create(context) {
    return visitClassStrings((node: TSESTree.Node, text: string) => {
      findPrefixedClasses(text)
        .filter(({ utility }) => isHardcodedColorUtility(utility))
        .forEach(({ className }) => {
          context.report({ node, messageId: 'hardcodedColor', data: { className } });
        });
    });
  },
});
