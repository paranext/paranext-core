// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { InventorySummaryItem } from 'platform-bible-react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MarkerInventory } from './marker-inventory.component';

// jsdom has no ResizeObserver or matchMedia; the shared Select and Tooltip reach both.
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

const MARKER_STRINGS = {
  '%webView_inventory_table_header_marker%': 'Marker',
  '%webView_inventory_table_header_preceding_marker%': 'Preceding Marker',
  '%webView_inventory_table_header_style_name%': 'Style Name',
  '%webView_inventory_table_header_count%': 'Count',
  '%webView_inventory_table_header_status%': 'Status',
  '%webView_inventory_show_preceding_marker%': 'Show preceding marker',
  '%webView_inventory_unknown_marker%': 'Unknown marker',
};

/** Two markers, so neither is selected on its own and only the item table renders. */
const ITEMS: InventorySummaryItem[] = [
  { key: 'p', count: 3 },
  { key: 'zz', count: 1 },
];

function renderMarkerInventory() {
  return render(
    <MarkerInventory
      inventoryItems={ITEMS}
      setVerseRef={vi.fn()}
      localizedStrings={{ '%webView_inventory_scope_chapter%': 'Current chapter' }}
      markerInventoryStrings={MARKER_STRINGS}
      markerNames={['p - Paragraph - Normal']}
      scope="chapter"
      onScopeChange={vi.fn()}
      areInventoryItemsLoading={false}
    />,
  );
}

function columnHeaders(): string[] {
  const [itemTable] = screen.getAllByRole('table');
  return within(itemTable)
    .getAllByRole('columnheader')
    .map((header) => header.textContent ?? '');
}

describe('markers inventory', () => {
  it('lists each marker with its count and style name, and has no status column', () => {
    renderMarkerInventory();

    expect(columnHeaders()).toEqual(['Marker', 'Count', 'Style Name']);
    const [itemTable] = screen.getAllByRole('table');
    const rows = within(itemTable).getAllByRole('row').slice(1);
    expect(
      rows.map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
    ).toEqual([
      ['p', '3', 'p - Paragraph - Normal'],
      ['zz', '1', 'Unknown marker'],
    ]);
  });

  it('has no approve or deny buttons', () => {
    renderMarkerInventory();

    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });

  it('has no status filter, only the scope', () => {
    renderMarkerInventory();

    expect(screen.getAllByRole('combobox').map((dropdown) => dropdown.textContent)).toEqual([
      'Current chapter',
    ]);
  });

  it('shows the preceding marker when asked', () => {
    renderMarkerInventory();

    fireEvent.click(screen.getByRole('checkbox'));

    expect(columnHeaders()).toEqual(['Preceding Marker', 'Marker', 'Count', 'Style Name']);
  });
});
