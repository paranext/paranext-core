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
  and the pointer, for a drop that rc-dock is not running (the cross-window drop target's).
- rc-tabs' idle overflow box is removed from layout in both modes (the Simple-mode Resources column
  included).
- In Power mode, rc-dock's edge-split drop layer (`.dock-drop-edge`) starts below the tab bar
  instead of overlapping its bottom strip, so a drop there joins the bar instead of splitting the
  layout.

---

## A tab dragged in from another window

While a tab dragged from another window is over this one (Power mode), the main process calls this
window's `tabDragOver`, `tabDragLeave` and `resolveTabDrop` (`tab-drop-target.service.ts`). No
rc-dock drag runs in this window, so none of the drop targets above take part: the target works out
the spot itself (`cross-window-drop-target.util.ts`) and draws rc-dock's own drop indicator through
this window's dock (`getCrossWindowDock().setDropRect`), so it looks like a drag inside the window.

- **Finding the spot:** `elementFromPoint`, as rc-dock's own drag does, so whatever is on top wins (a
  floating tab group over a docked one; a dialog over the dock is no spot at all). A hidden document
  (a minimized window), a tab pane hidden with `display: none`, or a box with no area gives no
  placement, and the tab then opens where a move from the tab menu puts it.
- **Mapping it:** a tab header joins before or after that tab by its hit area's midpoint; the rest of
  a tab bar appends; a tab group's content goes through `getTabGroupDropRegion` (center joins, edge
  bands split). A floating tab group has no split bands: its whole content joins. A maximized tab
  group is no spot at all: the adopt finds the tab group it opens a dropped tab into by id among
  docked and floating tab groups only, so the tab would not land where the indicator showed.
- **Near an outer edge:** a split very close to an edge splits an enclosing box, as rc-dock's
  in-window edge drop does (a full-width row along the bottom of the window, for example): the same
  thresholds (`getRequestedSplitDepth`) and the same walk up the layout (`getActualSplitDepth`,
  pinned against rc-dock's `DockDropEdge.getActualDepth`). The placement carries that `depth`, and
  `placeTabInDock` walks that many boxes up from the tab group, stopping at the outermost docked
  box; a tab group that is no longer docked (floated or maximized since the release) gets no split,
  and the tab stays in the tab group it opened into.
- **Where it differs from a drag inside the window:** over the last tab's trailing half the
  indicator is rc-dock's 30px
  `after-tab` one, not `TabBarDropZone`'s widened one, which only exists during a drag in its own
  window; both append the tab. On a crowded tab bar, whose drop zone has no width, the rest of the
  bar still appends, and the indicator covers the whole bar.
- **At release** the placement is read again from the dock as it is then, never from the last hover.
  The main process passes it to `adoptWebView`, which docks the tab with `dockMove`
  (`placeTabInDock` in `cross-window-dock.util.ts`).

Covered by `cross-window-drop-target.util.test.tsx` and
`tab-drop-target.service.drop-indicator.test.ts`.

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

## Power mode: dragging a tab out of its window

A single web-view tab can be dragged out of its window: released outside every window of the app it
opens in a new window there (tear-off); released over another window it moves into that window.
rc-dock runs the drag as long as the pointer is inside the source window; the main process follows
it from there (`src/main/services/tab-drag-session.util.ts`). The window's halves are:

- `tab-drag-tracker.util.ts` (`installTabDragTracker`, installed by `PlatformDockLayout`) tells the
  main process when a tab starts and stops being dragged, with its tab group's geometry, and
  whether the release was inside this window's page viewport (the main process cannot tell that
  from the pointer it reads later). DevTools docked in the window are outside that viewport, so a
  release over them can tear the tab off; accepted, as DevTools are a developer tool. A whole tab
  group, a floating group rc-dock drags as a group, and a tab that is not a web view are not
  tracked.
- `cross-window-dock.util.ts` holds this window's rc-dock instance. It docks a tab dropped from
  another window (`placeTabInDock`, with the same `dockMove` an in-window drop makes), and the drop
  target in `src/renderer/services/tab-drop-target.service.ts` reads it to show where a tab would
  land (`setDropRect`). `PapiDockLayout` deliberately offers neither: it is public API.

See `adr-cross-window-tab-drag-coordinated-by-main` in `.context/standards/Architecture-Decisions.md`.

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
(`rc-dock-tab-cache-patch.test.ts` and `rc-dock-dock-move-patch.test.tsx` do).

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

Policy: patch rc-dock to fix its bugs, not to add features; build features app-side (see
`adr-tab-bar-drop-zone-app-side-target` in `.context/standards/Architecture-Decisions.md`). The
`tabNavList` and `onDragStart` hunks are the recorded exception, agreed by Rolf Heij, as product
owner, on 2026-12-07; the reasons, and why an app-only bar without a patch loses (rc-dock hands out
each tab's header only through the tab-list component), are in `adr-power-tab-bar-never-scrolls`.

A changed patch is not picked up by an existing install: reinstall rc-dock (for example move
`node_modules/rc-dock` aside and run `npm install`, or `npx patch-package` on a clean copy) and
rebuild the renderer library bundle (`npm run build:dll`) so the dev server does not serve the old
build.

The install fails when an installed package does not carry its patch (the root `postinstall` runs the
check right after `postinstall:build`) and names the package to move aside; `npm run verify:patches`
runs the same check on an existing install.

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
  `body.dock-dragging` (set for the length of every drag). The cross-window
  drop target also reads `.dock-fbox` (a floating tab group, which has no split bands) and
  `.dock-mbox` (a maximized tab group, which it refuses as a target), and
  relies on rc-tabs rendering a tab group's `.dock-tab` elements in `.dock-nav-list` in the order of
  `PanelData.tabs`, and on rc-dock rendering each box (`.dock-box`, with its `data-dockid`) as the
  direct parent element of its children, so a split's indicator is drawn `depth` `parentElement`
  steps above the tab group, as `DockDropEdge` does (both pinned against a real rc-dock render by
  `cross-window-drop-target.dom-contract.test.tsx`).
- **Drag arming:** `DragDropDiv` arms a drag only from React `onMouseDown(Capture)` /
  `onTouchStart(Capture)` and checks `drag-ignore` on the pressed element. The press guard in
  `platform-dock-layout-tab-bar-press-handlers.util.ts` relies on that: its document-capture
  listeners run before React's root listener, so a press on a tab's close "x" never reaches
  `DragDropDiv`. It is app-side rather than a patch hunk so an upgrade carries one hunk fewer and the
  guard also works on an install whose patch is stale. The guard stops the press at document capture,
  so document- and window-level bubble listeners do not see a press on a tab's "x" either (for
  example rc-trigger's outside-press handler of Simple mode's rc-tabs overflow dropdown; Power
  mode's Radix list dismisses on `pointerdown` and is unaffected). (`.dock-tab .dock-tab-close-btn` and
  `.dock-dropdown .dock-tab-close-btn` are the selectors; the maximized panel's "close all" button
  shares the class and is left alone.)
  Storybook's layout stories (`src/stories/platform/ten-layout-shared.tsx`) render the Power bar
  without the press guard, so a press on a tab's "x" there can still arm a drag.
- **APIs:** `DragDropDiv` (`getRef`, `onDragOverT`/`onDragLeaveT`/`onDropT`; `reject()` lets the
  hit-test walk keep going up, `accept('')` stops it); `DragState.getData('tab' | 'panel', dockId)`;
  `addDragStateListener`/`removeDragStateListener` (called with the drag's scope at start and `null`
  at end, including drop and Escape; a listener added mid-drag is not told about the running drag,
  and `isDragging()` and `DragState.getData` are already set when listeners fire at start and
  cleared before the `null` call, which `isTabOrTabGroupDragRunning` relies on);
  `DockContext.setDropRect(element, 'middle', source)` (sizes the
  indicator from `element.getBoundingClientRect()`; `'remove'` clears only a matching `source`);
  `DockContext.dockMove(source, panel, 'middle')` (appends and selects the moved tab), and
  `dockMove(tab, panel, side)` / `dockMove(tab, tab, 'before-tab' | 'after-tab')` for a tab dropped
  from another window;
  `DockContext.getRootElement()` (searched for `.dock-panel[data-dockid]` by the join drop zone);
  `DockLayout.getRootElement()` (the drag tracker, the cross-window drop target and
  `PlatformDockLayout`);
  `DockLayout.find(id, Filter.AnyTab)` (the drag tracker);
  `DockDropEdge.getDirection`'s split rule (a normalized distance under 0.3 of `min(side, 500)`,
  mirrored by `getTabGroupDropRegion` and pinned by its test against rc-dock's own code);
  `TabGroup.panelExtra(panelData, context)`; `TabGroup.tabNavList` (our patch) and the props rc-tabs
  11.16.1 passes its `TabNavList` (`id`, `activeKey`, `onTabClick`, `extra`, `panes` keyed by tab id
  with rc-dock's header as each pane's `tab`, `moreIcon`, `popupClassName`, `rtl`), which
  `PowerTabNavList` reads; `DockContext.find(tabId)` returning our tab data (its `tabTitle`);
  `DockContext.navigateToPanel(bar, key)` (called without rc-dock's own `!isMaximized` guard, which
  is safe while Power groups set `maximizable: false`); `TabGroup.disableDock`, read by rc-dock's
  `DockDropLayer` and `DockDropEdge` for the dragged item's group, and by `hitTestCrossWindowDock`
  (through `DockLayout.getGroup`) for the group of the target tab group, the one under the pointer;
  `dockMove` never reads it.
- **Ordering and behavior:** `createDraggingElement` appends `.dragging-layer` (carrying the dragged
  group's classes, and a copy of the dragged tab's header, whose text the drag tracker reads as the
  tab's title) to `<body>` _before_ it calls drag-state listeners, and `setData` runs before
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
- **Values copied from rc-dock:** `getRequestedSplitDepth` in `cross-window-drop-target.util.ts`
  repeats `DockDropEdge.getDirection`'s thresholds as `SPLIT_EDGE_MAX_MEASURED_LENGTH` (500 px),
  `NEAR_EDGE_FRACTION` / `NEAR_EDGE_SPLIT_DEPTH` (within 0.075 asks for depth 3) and
  `CLOSE_TO_EDGE_FRACTION` / `CLOSE_TO_EDGE_SPLIT_DEPTH` (within 0.15 asks for depth 1), and
  `getActualSplitDepth` repeats `DockDropEdge.getActualDepth`. Keep them equal to rc-dock's, or a
  tab dropped from another window splits a different box than a drag inside the window would.
- **A release outside the window:** rc-dock keeps receiving the pointer while its button is held
  outside the window, and ends its drag normally (drag-state listeners get `null`) on a release
  there. The drag tracker relies on that to report the end of a drag that left the window.
- **The release event:** `DragDropDiv` ends a drag from a capture `mouseup` listener on the
  document (`touchend` for a touch drag), calling drag-state listeners synchronously from it. The
  drag tracker reads the same event's `clientX`/`clientY` to tell the main process whether the
  release was inside the page's viewport; it reads its answer only after that event, so the order of its
  listener and rc-dock's does not matter.

---

## Known Issues

- Simple mode keeps rc-tabs' scrolling tab list, so a tab there can still be cut off at the bar's
  edge; Power mode's tab list never scrolls (see "Overflow").
- Focus classes are slow to apply due to JavaScript; CSS `:focus-within` may help in the future.
- There is a transition mismatch when keyboard focusing a front tab; this has been improved but is not fully resolved.
