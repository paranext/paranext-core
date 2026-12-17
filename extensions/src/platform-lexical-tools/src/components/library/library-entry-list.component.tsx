import type { LibraryEntryKey, LibraryEntrySummary } from 'platform-lexical-tools';
import { Button } from 'platform-bible-react';

export type LibraryEntryListProps = {
  entries: LibraryEntrySummary[];
  onSelectEntry: (key: LibraryEntryKey) => void;
};

/** Entries as a list: each shows its lemma and glosses, and opens the entry */
export function LibraryEntryList({ entries, onSelectEntry }: LibraryEntryListProps) {
  return (
    <ul className="tw:flex tw:flex-col">
      {entries.map((entry) => (
        <li key={`${entry.lexicon}:${entry.entryId}`}>
          <Button
            variant="ghost"
            className="tw:h-auto tw:w-full tw:justify-start tw:gap-3 tw:px-3 tw:py-1.5 tw:text-start tw:font-normal"
            onClick={() => onSelectEntry({ lexicon: entry.lexicon, entryId: entry.entryId })}
          >
            <span
              className="tw:shrink-0 tw:text-lg"
              dir="auto"
              lang={entry.lexicon === 'SDBG' ? 'grc' : 'hbo'}
            >
              {entry.lemma}
            </span>
            <span className="tw:truncate tw:text-sm tw:text-muted-foreground">
              {entry.glosses.join(', ')}
            </span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
