// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { inventoryCountColumn, inventoryItemColumn } from './inventory-columns';
import { Inventory, InventorySummaryItem } from './inventory.component';

// jsdom has no ResizeObserver or matchMedia; the Select and Tooltip reach both.
beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
  );
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
});

const STRINGS = {
  '%webView_inventory_all%': 'All items',
  '%webView_inventory_scope_chapter%': 'Current chapter',
};

/** Two items, so neither is selected on its own and only the item table renders */
const ITEMS: InventorySummaryItem[] = [
  { key: 'a', count: 2 },
  { key: 'b', count: 1 },
];

const COLUMNS = [inventoryItemColumn('Item'), inventoryCountColumn('Count')];

const sharedProps = {
  inventoryItems: ITEMS,
  setVerseRef: vi.fn(),
  localizedStrings: STRINGS,
  scope: 'chapter' as const,
  onScopeChange: vi.fn(),
  columns: COLUMNS,
};

/** The toolbar's dropdowns, by the value each shows */
function dropdowns(): string[] {
  return screen.getAllByRole('combobox').map((dropdown) => dropdown.textContent ?? '');
}

function itemRows(): string[][] {
  const [itemTable] = screen.getAllByRole('table');
  return within(itemTable)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent ?? ''),
    );
}

describe('Inventory', () => {
  it('has a status filter by default', () => {
    render(<Inventory {...sharedProps} approvedItems={['a']} unapprovedItems={[]} />);

    expect(dropdowns()).toEqual(['All items', 'Current chapter']);
  });

  it('must be told which items are approved when its items have statuses', () => {
    // Only the typecheck tests this: it fails if the line below stops being a type error. At run
    // time the element is never rendered, so nothing here can fail.
    // @ts-expect-error ts(2322) - the typecheck refuses an inventory with statuses but no lists
    expectTypeOf(<Inventory {...sharedProps} />).not.toBeAny();
  });

  it('has no status filter when its items have no statuses', () => {
    render(<Inventory {...sharedProps} hasStatus={false} />);

    expect(dropdowns()).toEqual(['Current chapter']);
    expect(itemRows()).toEqual([
      ['a', '2'],
      ['b', '1'],
    ]);
  });
});
