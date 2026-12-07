# Docking System Customizations and Behaviors

This document describes the customizations to rc-dock, expected behaviors, and known issues for the docking system used in this project. It covers the structure of tab groups, the states tabs can be in, intentional UI/UX improvements, and areas for future work.

---

## Objects

- **Tab group**
- **Tab**
  - Tab header
  - Tab content

---

## States

- **"front"**  
  The tab that's selected in a tab group.  
  In rc-dock, this is `dock-tab-active` (i.e., "active" means the tab that is selected in a tab group).

- **"back"**  
  Any tab that's not "front" in a tab group.  
  In rc-dock, this is "inactive" (i.e., any tab that is not "active" in a tab group).

- **"focus-within"**  
  The tab that has CSS `:focus-within` (i.e., the tab with a cursor or keyboard focus within it).  
  A tab with focus-within is always a "front" tab.  
  _Note: Avoid depending on `:focus-within` unless you specifically want this behavior._  
  In rc-dock, this is `platform-dock-tab-window-focus` (the tab that is not "floating" and has a window focus, including focus on the tab header).

- **"blur"**  
  The tab that does not have focus (i.e., not "focus-within").

- **"highlight"**  
  A tab that was recently made or has had a significant change.  
  This is a temporary state that lasts a few seconds after the tab is activated or its content changes.
  - `platform-dock-tab-active-highlight`
  - `platform-dock-tabpane-active-highlight`

---

## Spacing & Visual Customizations

- Intentional spacing around the whole tab group (and ideally the whole layout).
- Content pane uses a border radius for a softer appearance.
- Tab separators and gaps prevent tabs from visually running into each other.
- Grab and right-click areas of tabs match the visual tab for improved usability.
- Tab close button contrast is improved for accessibility.
- "More Tabs" icon redesigned for clarity.
- Tab header row uses consistent spacing and alignment.
- Overflow shadows removed for a cleaner look.
- Overflow (more) menu items have improved styling.
- Tab headers have spacing to prevent focus ring clipping.
- Tab header dividers become transparent when focused to avoid visual clashes.
- The empty remainder of each Power-mode tab bar accepts dropped tabs (`TabBarDropZone`). During a
  drag, "+" slides to the bar's end and the drop target covers the last tab's trailing half, the
  gap, "+", and the bar's trailing padding. While some tabs are only in the overflow list the bar
  has no empty remainder, so the zone is not drawn; a drop on a shown tab's trailing half still
  lands after that tab.
- The center of each Power-mode tab group's content accepts dropped tabs too
  (`TabGroupJoinDropZone`): a tab or tab group released there joins the group, appended as its
  last tab and selected, and the drop indicator covers the whole tab group. Only the band along
  each edge (30% of the side, at most 150 px — rc-dock's own edge-split rule) splits. A tab over
  its own tab group's center is offered no drop (the tab bar reorders within a group), and neither
  is a floating tab group being moved (a float docks only through a tab bar). A refused drop does
  nothing on release; every refusal but the moved float also shows rc-dock's not-allowed badge on
  the drag icon, while a moved float passes through with no indicator and no badge and keeps
  moving. A floating tab group has no split bands, so its whole content is the join target, except
  rc-dock's resize handles along its border, which paint above the target. The target is portalled
  into the tab group's `.dock-panel` only while a tab or tab group is being dragged, and stacked
  above rc-dock's `.dock-drop-edge`. Because the target accepts, rc-dock's walk never reaches the
  group's `DockPanel.onDragOver`, which mounts the edge layer: when the pointer enters a group
  straight through its center, its first move into a band only mounts that layer, and the split
  indicator shows from the next move. In the window, the join/split decision is the target's CSS
  inset (the same constants as `getTabGroupDropRegion`) plus rc-dock's hit test;
  `getTabGroupDropRegion` (`tab-group-drop-region.util.ts`) is a pure function of the content rect
  and the pointer, for a drop that rc-dock is not running (see its `TODO(PT-5132)`).
- rc-tabs' idle overflow box is removed from layout in both modes (the Simple-mode Resources column
  included).
- In Power mode, rc-dock's edge-split drop layer (`.dock-drop-edge`) starts below the tab bar
  instead of overlapping its bottom strip, so a drop there joins the bar instead of splitting the
  layout.

---

## Simple mode: dragging never changes what is docked

A floating panel can be moved by its tab bar, but no drag docks it, merges it into another tab
group, or undocks anything. Each rc-dock drop path has its own guard:

- **Drop squares over a panel** (rc-dock's `DockDropLayer`): every Simple-mode group sets
  `disableDock` (`getGroups` in `platform-dock-layout-positioning.util.ts`). `tabLocked` alone does
  not cover this: rc-dock honors it only when a single tab is dragged, and dragging a float by its
  tab bar drags the whole tab group.
- **A tab in another tab bar** (rc-dock's `TabCache.onDragOver`, which accepts a whole tab group of
  the same group): `dock-layout-wrapper.simple-mode.scss` sets `pointer-events: none` on every tab
  bar while `<body>` carries `dock-dragging`, so rc-dock's hit test never lands on one.
- **Undocking**: every group sets `floatable: false`, so no float drop square is ever offered.

The docked Resources column cannot be dragged at all. Pressing its tab title starts no drag (the
title is marked `drag-ignore`), and the stylesheet takes the rest of its tab bar out of hit-testing,
apart from each tab's `.dock-tab-btn` and the overflow button, so a press there lands on the panel
beneath, which starts no drag. A drag that starts on a tab's padding still begins, but it can drop
nowhere.

`disableDock` only gates drag-and-drop; code that places tabs with `dockMove` is unaffected. Covered
by `simple-mode-no-dock.test.tsx` and the `docking` e2e subset (`simple-mode-no-dock.spec.ts`).

---

## Overflow

- Overflow (more) menu is styled to match the rest of the UI.
- Power mode: the tab bar never scrolls (`PowerTabNavList`, `power-tab-nav-list.component.tsx`). It
  shows the run of whole tabs that fit, always with the active tab, and every other tab only in the
  overflow list, which opens on a click of the "more" button. The run is decided by
  `computeTabRun` (`tab-run.util.ts`) from each tab's floor, measured from a hidden row that
  rebuilds the header's floor from the sizes in `_tab-bar-metrics.scss`. While tabs are in the list,
  the shown tabs fill the bar. Left/Right walk every tab of the group from the focused tab and
  Home/End go to its ends.
  The overflow button shows how many tabs are listed (room kept for the group's most digits, so the
  run does not shift as the count changes) and highlights briefly when it appears; the list keeps
  group order with a divider where the bar's tabs sit.
  Simple mode keeps rc-tabs' scrolling tab list. See `adr-power-tab-bar-never-scrolls`.

---

## Cleanup

- Unused styles in `_vars.scss` should be removed (**pending**).
- Regions should only include appropriate rules (**pending**).
- Overlapping opacity artifacts in concave corners have been fixed.
- Clipping on tab header focus rings has been fixed.
- Divider between tab headers becomes transparent when focused, improving focus visibility.

---

## rc-dock version and patches

rc-dock is pinned to exactly `3.3.2` (`package.json`). `patches/rc-dock+3.3.2.patch` only applies to
that version, and the code below relies on rc-dock internals, so any upgrade must re-check the list
in "rc-dock internals we depend on".

The patch edits rc-dock's `es/` build (the one webpack bundles). Vitest loads `lib/`, so unit
tests don't see an `es/`-only hunk unless they import `rc-dock/es/...` directly
(`rc-dock-tab-cache-patch.test.ts` and `rc-dock-dock-move-patch.test.tsx` do). The close-button
hunk edits both builds, so the DOM-contract test, which renders `rc-dock` itself, pins it.

- `DockLayout.dockMove`: looks the source and target up by id in the current layout before moving,
  and treats a drop onto itself, or a whole tab group dropped next to one of its own tabs, as a
  no-op (a float still floats). A drag holds the objects it found at drag start, and
  `updateTab` replaces a tab's object, so a tab updated mid-drag could otherwise be lost or
  duplicated on drop (`rc-dock-dock-move-patch.test.tsx`).
- `DockLayout.updateTab`: updating a tab without activating it no longer focuses that tab's panel.
- `DockLayout.setDropRect`: guards a `null` `oldStates.dropRect` on a doubled `'remove'`.
- `DockTabs` `isPopupDiv`: tells the overflow dropdown's hidden tab copies apart from the real strip
  by walking to the nearest `<li>` (stopping at `.dock-nav-list`) instead of counting two levels, so
  the dropdown's zero-size hit area can't overwrite the real one (ticlo/rc-dock#161).
- `DockTabs.renderTabBar` (`es/` and `lib/`, plus the `TabGroup` type in both `.d.ts` builds): a
  tab group can supply its own tab list (`TabGroup.tabNavList`) in place of rc-tabs' `TabNavList`.
  Power-mode groups set it to `PowerTabNavList`; a group that sets nothing is unchanged
  (`rc-dock-tab-nav-list-patch.test.ts`, which imports both builds). This hunk and the
  `TabCache.onDragStart` one below exist for that tab list rather than to fix a bug; see
  `adr-power-tab-bar-never-scrolls`.
- `TabCache.onDragStart` (`es/` and `lib/`): a tab that `PowerTabNavList` shows only in its
  overflow list has no header in the bar, so the drag starts from the pressed header (the list
  row) instead, and a floated tab is sized from its panel found by id. Without it a drag from a
  list row would throw (`rc-dock-tab-drag-start-patch.test.ts`). The list stays mounted, hidden,
  while such a drag runs, because unmounting the row would cancel it.
- `DockTabs` close button (`es/` and `lib/`): carries `drag-ignore`, rc-dock's own opt-out, so a
  press on a tab's "x" (in the bar or in the overflow list) never arms a drag of the tab or its
  group, and a click whose pointer moves a little still closes the tab. It also cancels its press's
  default, so the press moves no focus: a focused tab is scrolled into view by rc-tabs, which for a
  tab cut off at the bar's edge would move the "x" out from under the pointer before the release
  (`platform-dock-layout-middle-click.dom-contract.test.tsx`). This hunk applies to every tab
  group, Simple mode included: there it reaches the tabs that have an "x" in Simple mode, which are
  floating tabs and dialogs (the tabs pinned in Simple mode's columns are not closable).

Policy: patch rc-dock to fix its bugs, not to add features; build features app-side (see
`adr-tab-bar-drop-zone-app-side-target` in `.context/standards/Architecture-Decisions.md`). The
`tabNavList` and `onDragStart` hunks are the recorded exception (`adr-power-tab-bar-never-scrolls`).

A changed patch is not picked up by an existing install: reinstall rc-dock (for example move
`node_modules/rc-dock` aside and run `npm install`, or `npx patch-package` on a clean copy) and
rebuild the renderer library bundle (`npm run build:dll`) so the dev server does not serve the old
build.

---

## rc-dock internals we depend on

Check each of these when upgrading rc-dock or rc-tabs, then run the docking unit tests and
`npm run test:e2e:isolated docking`.

- **DOM classes:** `.dock-panel` (and its `data-dockid`), `.dock-bar`, `.dock-nav`, `.dock-nav-wrap`,
  `.dock-nav-list`, `.dock-tab`, `.dock-tab-btn` (rc-tabs' tab button, which the tab's drag element
  fills exactly), `.dock-tab-hit-area`, `.dock-extra-content` (where `TabGroup.panelExtra` renders),
  `.dock-nav-operations` / `.dock-nav-operations-hidden` (rc-tabs keeps the idle overflow box in the
  DOM), `.dock-style-<token>` group classes (`groupClassNames`),
  `body > .dragging-layer`, `.dock-layout > .dock-drop-indicator`, `.dock-drop-edge` (and its
  z-index of 100, which `TabGroupJoinDropZone`'s frame must exceed),
  `.dock-drop-square`, `.dock-fbox` (the class the float selector relies on), and
  `body.dock-dragging` (set for the length of every drag).
- **APIs:** `DragDropDiv` (`getRef`, `onDragOverT`/`onDragLeaveT`/`onDropT`; `reject()` lets the
  hit-test walk keep going up, `accept('')` stops it); `DragState.getData('tab' | 'panel', dockId)`;
  `addDragStateListener`/`removeDragStateListener` (called with the drag's scope at start and `null`
  at end, including drop and Escape; a listener added mid-drag is not told about the running drag,
  and `isDragging()` and `DragState.getData` are already set when listeners fire at start and
  cleared before the `null` call, which `isTabOrTabGroupDragRunning` relies on);
  `DockContext.setDropRect(element, 'middle', source)` (sizes the
  indicator from `element.getBoundingClientRect()`; `'remove'` clears only a matching `source`);
  `DockContext.dockMove(source, panel, 'middle')` (appends and selects the moved tab);
  `DockContext.getRootElement()` (searched for `.dock-panel[data-dockid]`);
  `DockDropEdge.getDirection`'s split rule (a normalized distance under 0.3 of `min(side, 500)`,
  mirrored by `getTabGroupDropRegion` and pinned by its test against rc-dock's own code);
  `TabGroup.panelExtra(panelData, context)`; `TabGroup.tabNavList` (our patch) and the props rc-tabs
  11.16.1 passes its `TabNavList` (`id`, `activeKey`, `onTabClick`, `extra`, `panes` keyed by tab id
  with rc-dock's header as each pane's `tab`, `moreIcon`, `popupClassName`, `rtl`), which
  `PowerTabNavList` reads; `DockContext.find(tabId)` returning our tab data (its `tabTitle`);
  `DockContext.navigateToPanel(bar, key)`; `TabGroup.disableDock` (read only by `DockDropLayer`
  and `DockDropEdge`, keyed on the dragged item's group, and never by `dockMove`).
- **Ordering and behavior:** `createDraggingElement` appends `.dragging-layer` (carrying the dragged
  group's classes) to `<body>` _before_ it calls drag-state listeners, and `setData` runs before
  `startDrag`; `DragManager._onMove` hit-tests with `elementFromPoint` (which skips
  `pointer-events: none` elements) and walks up parents, first acceptor wins — so a target
  painted above `.dock-drop-edge` takes the drop there, and one that rejects never falls through
  to the edge layer beside it; `DockPanel` renders its drop layer after its other children, so a
  sibling inserted earlier needs a higher z-index, not DOM order, to paint above it; `TabCache.onDragOver`
  picks `after-tab` past a tab's midpoint and draws a fixed 30px indicator; `DockPanel` mounts its
  drop layer (`.dock-drop-edge` in edge mode, positioned `top: 30px` by rc-dock — overridden by
  this app, see `dock-layout-wrapper.component.scss`) only after its own `onDragOver` runs; rc-tabs
  11.16.1 never measures the operations box and keeps the active tab scrolled into view (Simple
  mode); a floating
  `DockPanel` registers no `onDragOverT`, so no `.dock-drop-edge` mounts in a float (an upgrade that
  added one would sit under the join zone, which covers a float's whole frame with `inset: 0`, and
  lose its splits silently); a `.dock-panel` element is replaced only by remounting its `DockPanel`
  (`DockBox` keys it by panel id, and `DragDropDiv` keeps its element), which remounts the join
  zone too, so `TabGroupJoinDropZone` looks the element up once per drag;
  `TabCache` keeps one ref per tab header and ignores a header whose nearest `<li>` comes
  before `.dock-nav-list`, which is why `PowerTabNavList` draws each header once and renders its
  overflow rows as `<li>`; rc-dock's own keyboard and focus code reads `.dock-tab-btn` and
  `.dock-tab-active > .dock-tab-btn`.

---

## Known Issues

- Simple mode keeps rc-tabs' scrolling tab list, so a tab there can still be cut off at the bar's
  edge; Power mode's tab list never scrolls (see "Overflow").
- Focus classes are slow to apply due to JavaScript; CSS `:focus-within` may help in the future.
- There is a transition mismatch when keyboard focusing a front tab; this has been improved but is not fully resolved.
