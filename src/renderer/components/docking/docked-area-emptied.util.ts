import type { DockLayout, LayoutBase } from 'rc-dock';
import { Filter } from 'rc-dock/lib/Algorithm';
import type { LayoutInfo } from '@shared/models/docking-framework.model';
import { savedLayoutDockedAreaHasTabs } from '@shared/utils/saved-layout-reconciliation.util';
import { isTab } from './docking-framework-internal.model';

/**
 * Whether a layout change takes this window's docked area from holding a tab to holding none —
 * whatever kind of change it is: floating or closing a tab, dropping a tab or a whole tab group
 * onto a floating tab group, or moving a tab to another window.
 *
 * Asked from rc-dock's `onLayoutChange`, which runs before the dock adopts the layout it reports:
 * `nextLayout` is the layout the dock is changing to, while `dockLayout` still holds the one it is
 * changing from.
 *
 * Only the change that empties the docked area answers `true`. A change made while the docked area
 * is already empty — a floating tab updating itself while Home is on its way, or anything after a
 * refill failed — answers `false`, so one emptying asks for one refill, and the tab that docking
 * Home adds ends the empty state rather than starting another. That also keeps it out of a layout
 * load's way: rc-dock does not report a loaded layout as a change, and the dock it replaces holds
 * no docked tab before the first load.
 *
 * @param dockLayout The dock whose layout is changing, still holding the layout it is changing from
 * @param nextLayout The layout the dock is changing to, as rc-dock reports it
 */
export function didLayoutChangeEmptyDockedArea(
  dockLayout: Pick<DockLayout, 'find'>,
  nextLayout: LayoutBase,
): boolean {
  // Checked first because it is the cheap answer on almost every change: the walk stops at the
  // first docked tab it finds.
  // `LayoutBase` is rc-dock's saved layout, which the opaque `LayoutInfo` stands for outside rc-dock
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  if (savedLayoutDockedAreaHasTabs(nextLayout as unknown as LayoutInfo)) return false;
  return !!dockLayout.find(
    // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
    (item) => isTab(item),
    // Docked or maximized tabs: the same docked area `savedLayoutDockedAreaHasTabs` looks at. This is
    // the API for rc-dock, so we must use it
    // eslint-disable-next-line no-bitwise
    Filter.Docked | Filter.Max | Filter.Tab,
  );
}
