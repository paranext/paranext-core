/**
 * The comment list's tab title keys, shared by its provider in `main.ts` (which titles the tab on
 * open) and the web view (which keeps the title current), so both give the title the same shape.
 */

/** The title with no project. Its own key, so it keeps its Paratext 9 fallback translations. */
export const COMMENT_LIST_TITLE_KEY = '%webView_legacyCommentManager_commentList_title%';

/** The title with a project: `{commentListTitle}` is the base title, `{projectName}` the project's. */
export const COMMENT_LIST_TITLE_WITH_PROJECT_KEY =
  '%webView_legacyCommentManager_commentList_titleWithProject%';
