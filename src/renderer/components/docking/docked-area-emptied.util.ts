import type { DockLayout, DropDirection, LayoutBase } from 'rc-dock';
import { Filter } from 'rc-dock/lib/Algorithm';
import type { LayoutInfo } from '@shared/models/docking-framework.model';
import { savedLayoutDockedAreaHasTabs } from '@shared/utils/saved-layout-reconciliation.util';
import { isTab } from './docking-framework-internal.model';

/**
 * Whether a layout change leaves this window's docked area empty in a way that must be handled:
 * Home fills the docked area, or a window with no tab left anywhere is reported to the main process
 * (see `handleDockEmptiedByRemoval`).
 *
 * That is any change that takes the docked area from holding a tab to holding none, whatever kind
 * of change it is: floating or closing a tab, dropping a tab or a whole tab group onto a floating
 * tab group, or moving a tab to another window. It is also floating or closing a tab while the
 * docked area is already empty, as it can be after a refill failed or in a layout saved with only
 * floating tabs: closing the last of those leaves a window with nothing in it, which the main
 * process must hear about.
 *
 * Any other change made while the docked area is already empty answers `false` — a floating tab
 * updating itself while Home is on its way, or a tab moving between floats — so one emptying asks
 * for one refill, and the tab that docking Home adds ends the empty state rather than starting
 * another. A float closed or floated in the moment before that Home lands still asks again, so it
 * can add a second Home; that is how floating and closing a tab over an empty docked area have
 * always behaved. A layout load never reaches this: rc-dock does not report a loaded layout as a
 * change.
 *
 * Asked from rc-dock's `onLayoutChange`, which runs before the dock adopts the layout it reports:
 * `nextLayout` is the layout the dock is changing to, while `dockLayout` still holds the one it is
 * changing from.
 *
 * @param dockLayout The dock whose layout is changing, still holding the layout it is changing from
 * @param nextLayout The layout the dock is changing to, as rc-dock reports it
 * @param direction How rc-dock reports the change: `'float'`, `'remove'`, a drop direction, ...
 */
export function shouldHandleEmptyDockedArea(
  dockLayout: Pick<DockLayout, 'find'>,
  nextLayout: LayoutBase,
  direction: DropDirection | undefined,
): boolean {
  // Checked first because it is the cheap answer on almost every change: the walk stops at the
  // first docked tab it finds.
  // `LayoutBase` is rc-dock's saved layout, which the opaque `LayoutInfo` stands for outside rc-dock
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  if (savedLayoutDockedAreaHasTabs(nextLayout as unknown as LayoutInfo)) return false;
  if (direction === 'float' || direction === 'remove') return true;
  return !!dockLayout.find(
    // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
    (item) => isTab(item),
    // Docked or maximized tabs: the same docked area `savedLayoutDockedAreaHasTabs` looks at. This is
    // the API for rc-dock, so we must use it
    // eslint-disable-next-line no-bitwise
    Filter.Docked | Filter.Max | Filter.Tab,
  );
}
