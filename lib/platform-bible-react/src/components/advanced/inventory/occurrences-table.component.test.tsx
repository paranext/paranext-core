// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  CONTENT_ZOOM_LABEL_ATTRIBUTE,
  CONTENT_ZOOM_ROOT_ATTRIBUTE,
  ContentZoomTextProvider,
} from '@/context/content-zoom-text.context';
import { OccurrencesTable } from './occurrences-table.component';

const OCCURRENCES = [
  { reference: { book: 'GEN', chapterNum: 1, verseNum: 1 }, text: 'In the \\\\beginning\\\\ God' },
];
const STRINGS = {
  '%webView_inventory_occurrences_table_header_reference%': 'Reference',
  '%webView_inventory_occurrences_table_header_occurrence%': 'Occurrence',
};

function renderTable(withProvider: boolean) {
  const table = (
    <OccurrencesTable
      occurrenceData={OCCURRENCES}
      setScriptureReference={vi.fn()}
      localizedStrings={STRINGS}
      classNameForText="scripture-font"
    />
  );
  return render(withProvider ? <ContentZoomTextProvider>{table}</ContentZoomTextProvider> : table);
}

describe('OccurrencesTable content zoom', () => {
  it('marks only the occurrence text cell inside a provider', () => {
    const { container } = renderTable(true);
    const [referenceCell, textCell] = container.querySelectorAll('tbody td');
    expect(textCell).toHaveAttribute(CONTENT_ZOOM_ROOT_ATTRIBUTE, '');
    expect(referenceCell).not.toHaveAttribute(CONTENT_ZOOM_ROOT_ATTRIBUTE);
    // Headers are controls: exactly one marker in the whole table.
    expect(container.querySelectorAll(`[${CONTENT_ZOOM_ROOT_ATTRIBUTE}]`)).toHaveLength(1);
  });

  it('names the text cell with the provider’s label', () => {
    const { container } = render(
      <ContentZoomTextProvider area="entries" label="Occurrences">
        <OccurrencesTable
          occurrenceData={OCCURRENCES}
          setScriptureReference={vi.fn()}
          localizedStrings={STRINGS}
          classNameForText="scripture-font"
        />
      </ContentZoomTextProvider>,
    );
    const textCell = container.querySelectorAll('tbody td')[1];
    expect(textCell).toHaveAttribute(CONTENT_ZOOM_ROOT_ATTRIBUTE, 'entries');
    expect(textCell).toHaveAttribute(CONTENT_ZOOM_LABEL_ATTRIBUTE, 'Occurrences');
  });

  it('marks nothing outside a provider', () => {
    const { container } = renderTable(false);
    expect(container.querySelectorAll(`[${CONTENT_ZOOM_ROOT_ATTRIBUTE}]`)).toHaveLength(0);
  });
});

// A verse marker whose number can't be read (or is over 999) is stored with verse number -1, and
// the reference from C# also carries the marker's text in `verse`.
const UNREADABLE_VERSE_OCCURRENCES = [
  {
    reference: { book: 'GEN', chapterNum: 1, verseNum: -1, verse: '\u201c28' },
    text: 'In the \\\\beginning\\\\ God',
  },
];

describe('OccurrencesTable at an ordinary verse number', () => {
  it('shows the verse and goes to its reference, verse text included, when clicked', () => {
    const reference = { book: 'GEN', chapterNum: 1, verseNum: 1, verse: '1-2' };
    const setScriptureReference = vi.fn();
    render(
      <OccurrencesTable
        occurrenceData={[{ reference, text: 'In the \\\\beginning\\\\ God' }]}
        setScriptureReference={setScriptureReference}
        localizedStrings={STRINGS}
      />,
    );
    fireEvent.click(screen.getByRole('cell', { name: 'Genesis 1:1' }));
    expect(setScriptureReference).toHaveBeenCalledWith(reference);
  });

  it('shows verse 0 and goes to it when clicked', () => {
    const reference = { book: 'GEN', chapterNum: 1, verseNum: 0 };
    const setScriptureReference = vi.fn();
    render(
      <OccurrencesTable
        occurrenceData={[{ reference, text: 'In the \\\\beginning\\\\ God' }]}
        setScriptureReference={setScriptureReference}
        localizedStrings={STRINGS}
      />,
    );
    fireEvent.click(screen.getByRole('cell', { name: 'Genesis 1:0' }));
    expect(setScriptureReference).toHaveBeenCalledWith(reference);
  });
});

describe('OccurrencesTable at an unreadable verse number', () => {
  it('shows the book and chapter only', () => {
    render(
      <OccurrencesTable
        occurrenceData={UNREADABLE_VERSE_OCCURRENCES}
        setScriptureReference={vi.fn()}
        localizedStrings={STRINGS}
      />,
    );
    expect(screen.getByRole('cell', { name: 'Genesis 1' })).toBeInTheDocument();
  });

  it('goes to verse 0 of the chapter when clicked', () => {
    const setScriptureReference = vi.fn();
    render(
      <OccurrencesTable
        occurrenceData={UNREADABLE_VERSE_OCCURRENCES}
        setScriptureReference={setScriptureReference}
        localizedStrings={STRINGS}
      />,
    );
    fireEvent.click(screen.getByRole('cell', { name: 'Genesis 1' }));
    // No `verse`: a receiver that reads it would get verse -1 back.
    expect(setScriptureReference).toHaveBeenCalledWith({ book: 'GEN', chapterNum: 1, verseNum: 0 });
  });
});
