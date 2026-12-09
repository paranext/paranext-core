import type { DockLayout, DropDirection, LayoutBase } from 'rc-dock';
import { Filter } from 'rc-dock/lib/Algorithm';
import type { LayoutInfo } from '@shared/models/docking-framework.model';
import { savedLayoutDockedAreaHasTabs } from '@shared/utils/saved-layout-reconciliation.util';
import { isTab } from './docking-framework-internal.model';

/**
 * Whether the dock's docked area shows a tab: a tab in a docked tab group, or in a tab group
 * maximized over the docked area. Reads the dock's live layout, so it counts tabs the saved layout
 * leaves out — error tabs and dialogs, whose savers return `undefined`.
 */
function dockedAreaShowsTab(dockLayout: Pick<DockLayout, 'find'>): boolean {
  return !!dockLayout.find(
    // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
    (item) => isTab(item),
    // Docked or maximized tabs: the same docked area `savedLayoutDockedAreaHasTabs` looks at. This is
    // the API for rc-dock, so we must use it
    // eslint-disable-next-line no-bitwise
    Filter.Docked | Filter.Max | Filter.Tab,
  );
}

/**
 * Whether a layout change leaves this window's docked area empty in a way that must be handled:
 * Home fills the docked area, or a window with no tab left anywhere is reported to the main process
 * (see `handleDockEmptiedByRemoval`).
 *
 * That is any change that takes the docked area from showing a tab to showing none, whatever kind
 * of change it is: floating or closing a tab, dropping a tab or a whole tab group onto a floating
 * tab group, or moving a tab to another window. It is also floating or closing a tab while the
 * docked area is already empty, as it can be after a refill failed or in a layout saved with only
 * floating tabs: closing the last of those leaves a window with nothing in it, which the main
 * process must hear about. Opening a new floating tab there (a dialog included) counts as floating
 * one, since rc-dock reports both as `'float'`.
 *
 * Any other change made while the docked area is already empty answers `false` — a floating tab
 * updating itself while Home is on its way, or a tab moving between floats — so one emptying asks
 * for one refill, and the tab that docking Home adds ends the empty state rather than starting
 * another. A float closed or floated in the moment before that Home lands still asks again, so it
 * can add a second Home. A layout load never reaches this: rc-dock does not report a loaded layout
 * as a change.
 *
 * A tab the saved layout leaves out (an error tab, a dialog) still counts as shown: the layout
 * rc-dock reports is the saved one, so the answer comes from the dock's live layouts instead, the
 * one it is changing from and the one it has changed to.
 *
 * Asked from rc-dock's `onLayoutChange`, which runs before the dock adopts the layout it reports.
 * rc-dock adopts it synchronously once `onLayoutChange` returns, so this reads the layout changed
 * to after a microtask, and answers then. That holds only for an uncontrolled dock, one given no
 * `layout` prop, as `DockLayoutWrapper` is: a controlled dock adopts a layout only when its owner
 * re-renders it, so this would read the layout changed from twice.
 *
 * @param dockLayout The dock whose layout is changing, still holding the layout it is changing from
 * @param nextLayout The layout the dock is changing to, as rc-dock reports it (the saved form)
 * @param direction How rc-dock reports the change: `'float'`, `'remove'`, a drop direction, ...
 */
export async function shouldHandleEmptyDockedArea(
  dockLayout: Pick<DockLayout, 'find'>,
  nextLayout: LayoutBase,
  direction: DropDirection | undefined,
): Promise<boolean> {
  // Checked first because it is the cheap answer on almost every change: a saved tab in the docked
  // area is a shown one, and the walk stops at the first it finds.
  // `LayoutBase` is rc-dock's saved layout, which the opaque `LayoutInfo` stands for outside rc-dock
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  if (savedLayoutDockedAreaHasTabs(nextLayout as unknown as LayoutInfo)) return false;

  const dockedAreaShowedTab = dockedAreaShowsTab(dockLayout);
  await Promise.resolve();
  if (dockedAreaShowsTab(dockLayout)) return false;
  return dockedAreaShowedTab || direction === 'float' || direction === 'remove';
}
