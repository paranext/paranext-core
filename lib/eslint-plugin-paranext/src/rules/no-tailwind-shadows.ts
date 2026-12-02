import { ESLintUtils, TSESTree } from '@typescript-eslint/utils';
import { findPrefixedClasses, visitClassStrings } from '../utils/tailwind-classes';
import { isColorOnlyShadowUtility } from '../utils/tailwind-colors';

const createRule = ESLintUtils.RuleCreator(() => '');

/**
 * Shadow utilities: box (`shadow-md`), inset (`inset-shadow-sm`), filter (`drop-shadow-lg`) and
 * text shadows, including sizes and arbitrary values (`shadow-[0_0_0_1px_red]`). `*-none`, which
 * removes a shadow, is allowed, and so is a utility that sets only the shadow's color to a palette,
 * keyword or arbitrary color (`shadow-red-500`, `shadow-transparent`), which adds no shadow;
 * no-hardcoded-tailwind-colors checks that color. A theme-token color (`shadow-primary`) is
 * reported: telling it apart from a shadow size would need the theme's token list, and nothing uses
 * one.
 */
const SHADOW_UTILITY = /^(inset-|drop-|text-)?shadow(-.+)?$/;
const NO_SHADOW_UTILITY = /^(inset-|drop-|text-)?shadow-none$/;

/**
 * ESLint rule: paranext/no-tailwind-shadows
 *
 * Prevents shadow classes in Tailwind. App and extension code do not use shadows; only
 * platform-bible-react's overlay components (popovers, menus and the like) do. Checks every class
 * string in the file, whatever variants the class has (`tw:hover:shadow-md`).
 *
 * Bad: tw:shadow, tw:shadow-sm, tw:hover:shadow-md, tw:data-[state=on]:shadow-xs,
 * tw:shadow-[inset_0_2px_0_0_red] Good: tw:shadow-none
 *
 * See: .context/standards/Component-Builder-Patterns.md "Styling Rules (Enforced by ESLint)"
 */
export default createRule({
  name: 'no-tailwind-shadows',
  meta: {
    type: 'problem',
    docs: {
      description:
        "Disallow shadow classes in Tailwind; only platform-bible-react's overlay components use shadows",
      recommended: 'error',
    },
    schema: [],
    messages: {
      shadowClass:
        "Shadow class '{{className}}' is not allowed. App and extension code do not use shadows; only platform-bible-react's overlay components do",
    },
  },
  defaultOptions: [],

  create(context) {
    return visitClassStrings((node: TSESTree.Node, text: string) => {
      findPrefixedClasses(text)
        .filter(
          ({ utility }) =>
            SHADOW_UTILITY.test(utility) &&
            !NO_SHADOW_UTILITY.test(utility) &&
            !isColorOnlyShadowUtility(utility),
        )
        .forEach(({ className }) => {
          context.report({ node, messageId: 'shadowClass', data: { className } });
        });
    });
  },
});
