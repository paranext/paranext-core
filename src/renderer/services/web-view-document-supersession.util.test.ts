import { afterEach, describe, expect, test } from 'vitest';
import {
  forgetWebViewDocuments,
  isWebViewDocumentSuperseded,
  recordDockedWebViewDocument,
} from '@renderer/services/web-view-document-supersession.util';

describe('web view document supersession', () => {
  afterEach(() => {
    forgetWebViewDocuments('wv');
    forgetWebViewDocuments('other');
  });

  test('does not supersede a document it has never seen', () => {
    expect(isWebViewDocumentSuperseded('wv', 'n1')).toBe(false);
  });

  test('does not supersede the document most recently docked', () => {
    recordDockedWebViewDocument('wv', 'n1');

    expect(isWebViewDocumentSuperseded('wv', 'n1')).toBe(false);
  });

  test('supersedes the previous document when a new one is docked', () => {
    recordDockedWebViewDocument('wv', 'n1');
    recordDockedWebViewDocument('wv', 'n2');

    expect(isWebViewDocumentSuperseded('wv', 'n1')).toBe(true);
    expect(isWebViewDocumentSuperseded('wv', 'n2')).toBe(false);
  });

  test('keeps every earlier document superseded across repeated reloads', () => {
    recordDockedWebViewDocument('wv', 'n1');
    recordDockedWebViewDocument('wv', 'n2');
    recordDockedWebViewDocument('wv', 'n3');

    expect(isWebViewDocumentSuperseded('wv', 'n1')).toBe(true);
    expect(isWebViewDocumentSuperseded('wv', 'n2')).toBe(true);
    expect(isWebViewDocumentSuperseded('wv', 'n3')).toBe(false);
  });

  test('re-docking the same document does not supersede it', () => {
    recordDockedWebViewDocument('wv', 'n1');
    recordDockedWebViewDocument('wv', 'n1');

    expect(isWebViewDocumentSuperseded('wv', 'n1')).toBe(false);
  });

  test('keeps web views independent', () => {
    recordDockedWebViewDocument('wv', 'n1');
    recordDockedWebViewDocument('wv', 'n2');

    expect(isWebViewDocumentSuperseded('other', 'n1')).toBe(false);
  });

  test('forgets a closed web view', () => {
    recordDockedWebViewDocument('wv', 'n1');
    recordDockedWebViewDocument('wv', 'n2');

    forgetWebViewDocuments('wv');

    expect(isWebViewDocumentSuperseded('wv', 'n1')).toBe(false);
    recordDockedWebViewDocument('wv', 'n3');
    expect(isWebViewDocumentSuperseded('wv', 'n3')).toBe(false);
  });
});
