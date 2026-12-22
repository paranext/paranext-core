// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { Canon } from '@sillsdev/scripture';
import { Section } from 'platform-bible-utils';
import { getBooksPresentFromBookIds } from 'platform-bible-utils/experimental';
import { render, screen } from '@testing-library/react';
import { ComponentProps } from 'react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { SelectBooksPicker } from './select-books-picker.component';
import { SelectBooksLocalizedStrings } from './select-books.types';

// cmdk (Command/CommandInput) instantiates a ResizeObserver on mount and cmdk's list schedules
// scrollTo; jsdom ships neither. No-op stubs are sufficient — these tests assert which controls are
// enabled and what they commit, not layout or scroll behavior. scrollIntoView is shimmed repo-wide
// in vitest.setup.ts.
class NoopResizeObserver implements ResizeObserver {
  private readonly targets = new Set<Element>();

  observe(target: Element) {
    this.targets.add(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
  }
}

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = NoopResizeObserver;
  }
  if (typeof Element.prototype.scrollTo !== 'function') {
    Element.prototype.scrollTo = () => {};
  }
});

const localizedStrings: SelectBooksLocalizedStrings = {
  '%webView_book_selector_books_selected%': 'books selected',
  '%webView_book_selector_select_books%': 'Select books',
  '%webView_book_selector_search_books%': 'Search books',
  '%webView_book_selector_select_all%': 'Select all',
  '%webView_book_selector_clear_all%': 'Clear all',
  '%webView_book_selector_no_book_found%': 'No book found',
};

/**
 * `getBooksPresentFromBookIds`, but throwing on an id the canon does not recognize. The util
 * ignores one, which would leave a mistyped fixture book silently absent and a test passing for the
 * wrong reason.
 */
function booksPresentFor(bookIds: string[]): string {
  bookIds.forEach((bookId) => {
    if (Canon.bookIdToNumber(bookId) <= 0)
      throw new Error(`booksPresentFor: '${bookId}' is not a canon book id`);
  });
  return getBooksPresentFromBookIds(bookIds);
}

async function renderOpenPicker(
  availableBookInfo: string,
  disabledSectionExplanations?: Partial<Record<Section, string>>,
  props: Partial<ComponentProps<typeof SelectBooksPicker>> = {},
) {
  const onChangeSelectedBookIds = vi.fn();
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <SelectBooksPicker
      availableBookInfo={availableBookInfo}
      selectedBookIds={['GEN', 'EXO']}
      onChangeSelectedBookIds={onChangeSelectedBookIds}
      localizedStrings={localizedStrings}
      disabledSectionExplanations={disabledSectionExplanations}
      {...props}
    />,
  );
  await user.click(screen.getByRole('combobox'));
  return { user, onChangeSelectedBookIds };
}

describe('SelectBooksPicker — "Select all" with no books known', () => {
  test("Selects every available book when the project's books are known", async () => {
    const { user, onChangeSelectedBookIds } = await renderOpenPicker(
      '1'.repeat(Canon.allBookIds.length),
    );

    await user.click(screen.getByRole('button', { name: 'Select all' }));

    expect(onChangeSelectedBookIds).toHaveBeenCalledTimes(1);
    expect(onChangeSelectedBookIds.mock.calls[0][0].length).toBeGreaterThan(0);
  });

  test('Disables "Select all" while the project\'s books are unknown', async () => {
    // `availableBookInfo` is the empty `BooksPresent` default until the setting resolves, and stays
    // empty if that read errors. Selecting all of nothing would commit an empty array, silently
    // wiping the selection the user already had.
    const { user, onChangeSelectedBookIds } = await renderOpenPicker('');

    const selectAllButton = screen.getByRole('button', { name: 'Select all' });
    expect(selectAllButton).toBeDisabled();

    await user.click(selectAllButton);
    expect(onChangeSelectedBookIds).not.toHaveBeenCalled();
  });
});

describe('SelectBooksPicker — explanations for omitted sections', () => {
  test('Explains a section that renders no group, so a search for one of its books is not a dead end', async () => {
    // Only OT books are on offer, so the Extra group is absent entirely and searching "glossary"
    // otherwise lands on the bare "No book found" with nothing saying why.
    const { user } = await renderOpenPicker(booksPresentFor(['GEN', 'EXO']), {
      [Section.Extra]: "Find can't include extra material",
    });

    expect(screen.getByText("Find can't include extra material")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Search books'), 'glossary');

    expect(screen.getByText('No book found')).toBeInTheDocument();
    expect(screen.getByText("Find can't include extra material")).toBeInTheDocument();
  });

  test('Stays quiet about a section that does have books', async () => {
    await renderOpenPicker(booksPresentFor(['GEN', 'GLO']), {
      [Section.Extra]: "Find can't include extra material",
    });

    expect(screen.queryByText("Find can't include extra material")).not.toBeInTheDocument();
  });
});

describe('SelectBooksPicker — section separators', () => {
  /** Counts the rules actually in the DOM. The popover portals out of the render container. */
  function separatorCount() {
    return document.body.querySelectorAll('[data-slot="command-separator"]').length;
  }

  test('Divides the rendered groups, and keeps doing so while the user is searching', async () => {
    // Two sections with books, so exactly one interior separator is warranted in both states.
    const { user } = await renderOpenPicker(booksPresentFor(['GEN', 'EXO', 'JHN', 'MRK']));

    expect(separatorCount()).toBe(1);

    // cmdk hides separators whenever its search box is non-empty, assuming cmdk did the filtering.
    // This picker sets `shouldFilter={false}` and filters itself, so the groups survive the query
    // and the rule between them has to survive with them.
    await user.type(screen.getByPlaceholderText('Search books'), 'n');

    expect(document.body.querySelectorAll('[cmdk-group]')).toHaveLength(2);
    expect(separatorCount()).toBe(1);
  });

  test('Leaves no dangling rule when only one section has books', async () => {
    await renderOpenPicker(booksPresentFor(['GEN', 'EXO']));

    expect(separatorCount()).toBe(0);
  });
});

describe('SelectBooksPicker — trigger', () => {
  function renderPicker(props: Partial<ComponentProps<typeof SelectBooksPicker>> = {}) {
    render(
      <SelectBooksPicker
        availableBookInfo={booksPresentFor(['GEN', 'EXO'])}
        selectedBookIds={[]}
        onChangeSelectedBookIds={vi.fn()}
        localizedStrings={localizedStrings}
        {...props}
      />,
    );
    return screen.getByRole('combobox');
  }

  test('Prompts with the localized default when nothing is selected and no placeholder is given', () => {
    expect(renderPicker()).toHaveTextContent('Select books');
  });

  test('Counts the selection with the localized default when no selected text is given', () => {
    expect(renderPicker({ selectedBookIds: ['GEN'] })).toHaveTextContent('books selected: 1');
  });

  test("Shows the caller's placeholder while nothing is selected, even with selected text given", () => {
    const trigger = renderPicker({ placeholder: 'All books', customSelectedText: 'Books: none' });
    expect(trigger).toHaveTextContent('All books');
    expect(trigger).not.toHaveTextContent('Books: none');
  });

  test("Shows the caller's selected text once books are selected, even with a placeholder given", () => {
    const trigger = renderPicker({
      selectedBookIds: ['GEN'],
      placeholder: 'All books',
      customSelectedText: 'Books: Genesis',
    });
    expect(trigger).toHaveTextContent('Books: Genesis');
    expect(trigger).not.toHaveTextContent('All books');
  });

  test("Keeps its own classes alongside the caller's, the caller winning a conflict", () => {
    const trigger = renderPicker({ buttonClassName: 'tw:max-w-none tw:w-full' });
    expect(trigger).toHaveClass('tw:justify-between', 'tw:max-w-none', 'tw:w-full');
    expect(trigger).not.toHaveClass('tw:max-w-64');
  });

  test("Puts the caller's id on the trigger", () => {
    expect(renderPicker({ id: 'books' })).toHaveAttribute('id', 'books');
  });
});

describe('SelectBooksPicker — dropdown', () => {
  test("Keeps its height cap when the caller narrows it, the caller's width winning", async () => {
    // The point of merging rather than replacing: a caller fitting the dropdown somewhere tight must
    // not lose the height cap that keeps the search input on screen.
    await renderOpenPicker(booksPresentFor(['GEN', 'EXO']), undefined, {
      popoverContentClassName: 'tw:w-80',
    });

    const dropdown = screen.getByRole('dialog');
    expect(dropdown).toHaveClass('tw:w-80', 'tw:max-h-(--radix-popover-content-available-height)');
    expect(dropdown).not.toHaveClass('tw:w-[500px]');
  });
});
