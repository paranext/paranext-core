import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, it, expect } from 'vitest';

const localizedStrings = JSON.parse(
  readFileSync(join(__dirname, '../contributions/localizedStrings.json'), 'utf8'),
) as { localizedStrings: { en: Record<string, string> } };

describe('Find and Replace failure messages', () => {
  it('says the text is unchanged when replacing one result fails', () => {
    expect(localizedStrings.localizedStrings.en['%webView_find_replaceOne_failedMessage%']).toBe(
      "Couldn't replace this result. The text is unchanged.",
    );
  });

  it('says the new text is still in the project when an undo fails', () => {
    expect(localizedStrings.localizedStrings.en['%webView_find_replace_undoFailedMessage%']).toBe(
      "Couldn't undo the replacement. The new text is still in the project.",
    );
  });
});
