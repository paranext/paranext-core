import { ESLintUtils, TSESTree } from '@typescript-eslint/utils';

const createRule = ESLintUtils.RuleCreator(() => '');

/** Valid provenance markers that indicate where code came from. */
const PROVENANCE_PATTERNS = [
  /PORTED FROM PT9/i,
  /NEW IN PT10/i,
  /ADAPTED FROM/i,
  /BASED ON/i,
  /MIGRATED FROM/i,
];

/** Check if a JSDoc comment contains a provenance marker. */
function hasProvenanceComment(comments: TSESTree.Comment[] | undefined): boolean {
  if (!comments?.length) return false;

  return comments.some((comment) =>
    PROVENANCE_PATTERNS.some((pattern) => pattern.test(comment.value)),
  );
}

/**
 * ESLint rule: paranext/require-provenance-comment
 *
 * Ensures exported functions in extensions/ have provenance comments indicating whether they were
 * ported from PT9 or are new in PT10.
 *
 * Good examples:
 *
 * - // PORTED FROM PT9: Paratext/EditForms/Whatever.cs
 * - // NEW IN PT10: Platform-specific implementation
 *
 * See: .context/standards/Code-Style-Guide.md "Source Provenance"
 */
export default createRule({
  name: 'require-provenance-comment',
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Require provenance comments (PORTED FROM PT9 / NEW IN PT10) on exported functions in extensions',
      recommended: 'warn',
    },
    schema: [],
    messages: {
      missingProvenance:
        "Exported function '{{name}}' should have a provenance comment (PORTED FROM PT9 or NEW IN PT10) in its JSDoc.",
    },
  },
  defaultOptions: [],

  create(context) {
    // On Windows ESLint gives the path with backslashes; match it as it is on Linux
    const filename = context.getFilename().replace(/\\/g, '/');

    // Only check files in extensions/
    if (!filename.includes('/extensions/')) {
      return {};
    }

    // Skip test files
    if (filename.includes('.test.') || filename.includes('.spec.')) {
      return {};
    }

    // Skip type declaration files
    if (filename.endsWith('.d.ts')) {
      return {};
    }

    const sourceCode = context.getSourceCode();

    function checkExportedFunction(
      exportNode: TSESTree.ExportNamedDeclaration | TSESTree.ExportDefaultDeclaration,
      funcDecl: TSESTree.FunctionDeclaration,
      name: string,
    ) {
      // Check comments before the function (between export and function keywords)
      // AND comments before the export keyword (standard JSDoc position)
      const commentsBefore = sourceCode.getCommentsBefore(funcDecl);
      const commentsBeforeExport = sourceCode.getCommentsBefore(exportNode);

      if (!hasProvenanceComment(commentsBefore) && !hasProvenanceComment(commentsBeforeExport)) {
        context.report({
          node: funcDecl,
          messageId: 'missingProvenance',
          data: { name },
        });
      }
    }

    return {
      // export function foo() {}
      ExportNamedDeclaration(node: TSESTree.ExportNamedDeclaration) {
        if (node.declaration?.type === 'FunctionDeclaration') {
          const funcDecl = node.declaration;
          if (funcDecl.id?.name) {
            checkExportedFunction(node, funcDecl, funcDecl.id.name);
          }
        }
      },

      // export default function foo() {}
      ExportDefaultDeclaration(node: TSESTree.ExportDefaultDeclaration) {
        if (node.declaration.type === 'FunctionDeclaration') {
          const funcDecl = node.declaration;
          checkExportedFunction(node, funcDecl, funcDecl.id?.name ?? 'default');
        }
      },
    };
  },
});
