import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/shadcn-ui/table';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { LanguageStrings } from 'platform-bible-utils';
import { formatScrRefWithOptionalParts } from 'platform-bible-utils/experimental';
import { ReactNode, useMemo } from 'react';
import { useContentZoomTextProps } from '@/context/content-zoom-text.context';
import { InventoryItemOccurrence } from './inventory-utils';

/**
 * Convert text with `\\word\\` markers to React elements with bold formatting.
 *
 * @param text Text containing `\\word\\` markers for bolding
 * @returns Array of React nodes with text and bold elements
 */
function formatTextWithBold(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  // Look for text wrapped in double backslashes (e.g., \\bolded text\\)
  const regex = /\\\\(.+?)\\\\/g;
  let match;

  // regex.exec() returns null when no match is found
  // eslint-disable-next-line no-null/no-null, no-cond-assign
  while ((match = regex.exec(text)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    // Add the bold text
    parts.push(<strong key={match.index}>{match[1]}</strong>);
    lastIndex = regex.lastIndex;
  }

  // Add any remaining text after the last match
  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

/**
 * Get the reference to go to for an occurrence. A verse number that can't be read is stored as -1,
 * so go to verse 0 of its chapter instead. The unreadable verse text in `verse` is left out, since
 * a receiver that reads it would get verse -1 back.
 *
 * @param reference Reference of the occurrence
 * @returns The reference to go to
 */
function getReferenceToGoTo(reference: SerializedVerseRef): SerializedVerseRef {
  if (reference.verseNum >= 0) return reference;
  const referenceToGoTo = { ...reference, verseNum: 0 };
  delete referenceToGoTo.verse;
  return referenceToGoTo;
}

/** Props for the OccurrencesTable component */
type OccurrencesTableProps = {
  /** Data that contains scriptures references and snippets of scripture */
  occurrenceData: InventoryItemOccurrence[];
  /** Callback function that is executed when the scripture reference is changed */
  setScriptureReference: (scriptureReference: SerializedVerseRef) => void;
  /**
   * Object with all localized strings that the OccurrencesTable needs to work well across multiple
   * languages
   */
  localizedStrings: LanguageStrings;
  /** Class name to apply to the occurrence text */
  classNameForText?: string;
};

/**
 * Table that shows occurrences of specified inventory item(s). The first column shows the related
 * scripture reference. The second column shows the snippet of scripture that contains the specified
 * inventory item
 */
export function OccurrencesTable({
  occurrenceData,
  setScriptureReference,
  localizedStrings,
  classNameForText,
}: OccurrencesTableProps) {
  // The occurrence snippet is project text; when the hosting view opts in with a
  // `ContentZoomTextProvider`, it zooms with the pane while the reference cell and headers keep
  // interface size.
  const zoomTextProps = useContentZoomTextProps();
  const referenceHeaderText =
    localizedStrings['%webView_inventory_occurrences_table_header_reference%'];
  const occurrenceHeaderText =
    localizedStrings['%webView_inventory_occurrences_table_header_occurrence%'];

  const occurrences: InventoryItemOccurrence[] = useMemo(() => {
    const uniqueOccurrences: InventoryItemOccurrence[] = [];
    const seen = new Set<string>();

    occurrenceData.forEach((occurrence) => {
      const key = `${occurrence.reference.book}:${occurrence.reference.chapterNum}:${occurrence.reference.verseNum}:${occurrence.text}`;

      if (!seen.has(key)) {
        seen.add(key);
        uniqueOccurrences.push(occurrence);
      }
    });

    return uniqueOccurrences;
  }, [occurrenceData]);

  return (
    <Table stickyHeader>
      <TableHeader stickyHeader>
        <TableRow>
          <TableHead>{referenceHeaderText}</TableHead>
          <TableHead>{occurrenceHeaderText}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {occurrences.length > 0 &&
          occurrences.map((occurrence) => (
            <TableRow
              key={`${occurrence.reference.book} ${occurrence.reference.chapterNum}:${
                occurrence.reference.verseNum
              }-${occurrence.text}`}
              onClick={() => {
                setScriptureReference(getReferenceToGoTo(occurrence.reference));
              }}
            >
              <TableCell>
                {formatScrRefWithOptionalParts(occurrence.reference, {
                  optionOrLocalizedBookName: 'English',
                })}
              </TableCell>
              <TableCell
                className={classNameForText}
                data-platform-content-zoom-root={zoomTextProps['data-platform-content-zoom-root']}
                data-platform-content-zoom-label={zoomTextProps['data-platform-content-zoom-label']}
              >
                {formatTextWithBold(occurrence.text)}
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

export default OccurrencesTable;
