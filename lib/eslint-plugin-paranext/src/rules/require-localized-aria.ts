import { ESLintUtils, TSESTree } from '@typescript-eslint/utils';

const createRule = ESLintUtils.RuleCreator(() => '');

/**
 * Text written into an ID-reference attribute: a capitalized word followed only by plain words
 * (letters and digits, capitalized at most on their first letter), as in "This describes the
 * element", or sentence punctuation (`,` `;` `!` `?` or a `.` ending a word). An ID list is any
 * whitespace-separated tokens, so no check can tell every sentence from every ID list. A list
 * containing a kebab-case or camelCase ID never matches; a list of plain words that starts with a
 * capitalized one, such as "Description footnote", does.
 */
const TEXT_IN_ID_REFERENCE = /^[A-Z][a-z]*(\s+[A-Za-z0-9][a-z0-9]*)+\s*$|[,;!?]|\.(\s|$)/;

/**
 * The string a JSX attribute value always holds, or `undefined` when it is computed. Covers a
 * string literal, a string literal in braces, and a template literal in braces with no
 * substitutions.
 */
function getStaticValue(value: TSESTree.JSXAttribute['value']): string | undefined {
  if (value?.type === 'Literal' && typeof value.value === 'string') return value.value;
  if (value?.type !== 'JSXExpressionContainer') return undefined;

  const { expression } = value;
  if (expression.type === 'Literal' && typeof expression.value === 'string')
    return expression.value;
  if (
    expression.type === 'TemplateLiteral' &&
    expression.expressions.length === 0 &&
    expression.quasis.length === 1
  )
    return expression.quasis[0].value.raw;
  return undefined;
}

/**
 * ESLint rule: paranext/require-localized-aria
 *
 * Ensures aria-label props use localized string references, not hardcoded English strings, and that
 * aria-describedby holds element IDs rather than text. aria-describedby is reported only when its
 * value reads as text (see `TEXT_IN_ID_REFERENCE`); aria-labelledby is not checked.
 *
 * Bad: aria-label="Close dialog" Good: aria-label={localizedStrings['%general_close%']}
 *
 * Bad: aria-describedby="Enter your email" Good: aria-describedby="email-hint"
 *
 * See: .context/standards/Code-Style-Guide.md "Localization"
 */
export default createRule({
  name: 'require-localized-aria',
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require aria-label to use localized strings, and aria-describedby to hold element IDs',
      recommended: 'warn',
    },
    schema: [],
    messages: {
      hardcodedAria:
        "aria-label has hardcoded string '{{value}}'. Use localized string reference instead.",
      textInIdReference:
        "aria-describedby takes element IDs, but '{{value}}' reads as text. Put the localized text in an element and reference its id instead.",
    },
  },
  defaultOptions: [],

  create(context) {
    return {
      JSXAttribute(node: TSESTree.JSXAttribute) {
        const attrName = node.name.type === 'JSXIdentifier' ? node.name.name : null;
        if (attrName !== 'aria-label' && attrName !== 'aria-describedby') return;

        // A computed value (a localized string reference, a variable, a call) is fine
        const value = getStaticValue(node.value);
        if (value === undefined) return;

        if (attrName === 'aria-label') {
          // Allow empty strings and very short strings (single chars)
          if (value.length > 1)
            context.report({
              node,
              messageId: 'hardcodedAria',
              data: { value },
            });
          return;
        }

        if (TEXT_IN_ID_REFERENCE.test(value))
          context.report({ node, messageId: 'textInIdReference', data: { value } });
      },
    };
  },
});
