// Utilities for finding Platform.Bible's `tw`-prefixed Tailwind classes in source strings

import { TSESTree } from '@typescript-eslint/utils';

/**
 * Whether a JSX attribute holds classes: `className`, `class`, and any prop whose name contains
 * "class" (`buttonClassName`, `classNameForVerseText`, `findClass`). Strings in any other attribute
 * (`id`, `data-*`) are not classes.
 */
function isClassAttributeName(name: string): boolean {
  return /class/i.test(name);
}

/** A `tw`-prefixed class found in a string */
export type PrefixedClass = {
  /** The class as written, e.g. `tw:hover:shadow-md` */
  className: string;
  /** The utility without the prefix, variants or `!` important marker, e.g. `shadow-md` */
  utility: string;
};

/** Splits a class on the colons that separate its variants, ignoring colons inside `[...]` */
function splitOnVariantColons(className: string): string[] {
  const segments: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < className.length; i += 1) {
    const char = className[i];
    if (char === '[') depth += 1;
    else if (char === ']') depth = Math.max(0, depth - 1);
    else if (char === ':' && depth === 0) {
      segments.push(className.slice(start, i));
      start = i + 1;
    }
  }
  segments.push(className.slice(start));
  return segments;
}

/**
 * The utility of a `tw`-prefixed class without its variants or `!` important marker, or `undefined`
 * for a class without the prefix. Handles the Tailwind 4 prefix (`tw:hover:shadow-md` gives
 * `shadow-md`) and the Tailwind 3 one (`hover:tw-shadow-md` gives `shadow-md`).
 */
export function getPrefixedUtility(className: string): string | undefined {
  const segments = splitOnVariantColons(className);
  let utility: string;
  if (segments.length > 1 && segments[0] === 'tw') {
    utility = segments[segments.length - 1];
  } else {
    const last = segments[segments.length - 1].replace(/^!/, '');
    const match = /^-?tw-(.+)$/.exec(last);
    if (!match) return undefined;
    [, utility] = match;
  }
  return utility.replace(/^!/, '').replace(/!$/, '');
}

/** Every `tw`-prefixed class in a whitespace-separated string of classes */
export function findPrefixedClasses(text: string): PrefixedClass[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((className) => {
      const utility = getPrefixedUtility(className);
      return utility ? [{ className, utility }] : [];
    });
}

/** Whether `node` is the value of a JSX attribute that does not hold classes, such as `id` */
function isNonClassJsxAttributeValue(node: TSESTree.Node): boolean {
  let current: TSESTree.Node | undefined = node.parent;
  // Step out of `{...}` and a template literal to reach the attribute the string is the value of
  if (current?.type === TSESTree.AST_NODE_TYPES.TemplateLiteral) current = current.parent;
  if (current?.type === TSESTree.AST_NODE_TYPES.JSXExpressionContainer) current = current.parent;
  return (
    current?.type === TSESTree.AST_NODE_TYPES.JSXAttribute &&
    !(
      current.name.type === TSESTree.AST_NODE_TYPES.JSXIdentifier &&
      isClassAttributeName(current.name.name)
    )
  );
}

/**
 * Builds visitors that pass to `check` every string literal and every fixed part of a template
 * literal in a file, wherever it is (a `className`, a `cn()` argument however nested, a constant, a
 * `cva` map), except values of JSX attributes that do not hold classes.
 */
export function visitClassStrings(check: (node: TSESTree.Node, text: string) => void) {
  return {
    Literal(node: TSESTree.Literal) {
      if (typeof node.value !== 'string' || isNonClassJsxAttributeValue(node)) return;
      check(node, node.value);
    },
    TemplateElement(node: TSESTree.TemplateElement) {
      if (isNonClassJsxAttributeValue(node)) return;
      check(node, node.value.raw);
    },
  };
}
