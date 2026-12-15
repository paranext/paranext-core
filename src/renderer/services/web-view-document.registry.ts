/**
 * Which iframe documents of a web view have been replaced by a reload.
 *
 * A reload docks the web view's new content and then emits `onDidUpdateWebView` straight away, but
 * the iframe only navigates to the new document on React's next commit. Until it does, the outgoing
 * document is still loaded and still subscribed, so without this record it would render its React
 * tree once more with the reloaded definition (for example a different `projectId`) just before it
 * goes away. Documents are told apart by the nonce baked into each one's bootstrap.
 *
 * A document this record has never seen is never treated as superseded, so a gap in the bookkeeping
 * can only let an extra render through, never silence a live document.
 *
 * A web view's superseded nonces are kept until it closes, one short string per reload. They are
 * not trimmed: rapid reloads can leave more than one outgoing document loaded at once, and dropping
 * an older nonce would let that document render again.
 */

type WebViewDocuments = {
  /** Nonce of the document most recently docked for the web view */
  current: string;
  /** Nonces of documents a later dock write replaced */
  superseded: Set<string>;
};

const documentsByWebViewId = new Map<string, WebViewDocuments>();

/**
 * Records that the document with `documentNonce` was just docked for `webViewId`. The document
 * docked before it, if any, is superseded from now on.
 *
 * Call only once the dock write has succeeded: a write that failed leaves the previous document
 * showing, and it must keep rendering.
 */
export function recordDockedWebViewDocument(webViewId: string, documentNonce: string): void {
  const documents = documentsByWebViewId.get(webViewId);
  if (!documents) {
    documentsByWebViewId.set(webViewId, { current: documentNonce, superseded: new Set() });
    return;
  }
  if (documents.current === documentNonce) return;
  documents.superseded.add(documents.current);
  documents.current = documentNonce;
}

/**
 * Whether the document with `documentNonce` has been replaced by a later dock write for
 * `webViewId`. Its bootstrap asks this before rendering a definition update.
 */
export function isWebViewDocumentSuperseded(webViewId: string, documentNonce: string): boolean {
  return documentsByWebViewId.get(webViewId)?.superseded.has(documentNonce) ?? false;
}

/** Drops everything recorded for `webViewId`. Call when the web view closes. */
export function forgetWebViewDocuments(webViewId: string): void {
  documentsByWebViewId.delete(webViewId);
}
