# Test health

Built 2026-12-28 03:18 UTC from the newest CI runs. 🟩 passed, 🟨 passed on retry, 🟥 failed, ⬜ parked, ▫️ no result for a test, ❔ a run in which a machine did not report; oldest run on the left.

## e2e-nightly (paranext/paranext-core)

**163** passing, **0** failing, **5** flaky, **14** parked, over the last 14 runs.

Runs: [🟥 3](https://github.com/paranext/paranext-core/actions/runs/49611319002) [🟥 3](https://github.com/paranext/paranext-core/actions/runs/49701433971) [🟥 3](https://github.com/paranext/paranext-core/actions/runs/49959260669) [🟩](https://github.com/paranext/paranext-core/actions/runs/50209418328) [🟩](https://github.com/paranext/paranext-core/actions/runs/50431566758) [🟩](https://github.com/paranext/paranext-core/actions/runs/50570280407) [🟩](https://github.com/paranext/paranext-core/actions/runs/50714494511) [🟩](https://github.com/paranext/paranext-core/actions/runs/50954105616) [🟥 1](https://github.com/paranext/paranext-core/actions/runs/51228226506) [🟩](https://github.com/paranext/paranext-core/actions/runs/51491522168) [🟩](https://github.com/paranext/paranext-core/actions/runs/51709383482) [🟥 1](https://github.com/paranext/paranext-core/actions/runs/51883837496) [🟩](https://github.com/paranext/paranext-core/actions/runs/52044356345) [🟩](https://github.com/paranext/paranext-core/actions/runs/52209717456)

### Flaky

- 🟩🟩🟩🟩🟩🟩🟨🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › top toolbar BCV picker closes on a click inside the editor` — 1× passed on retry, in 14 runs
- 🟥🟥🟥🟨🟩🟩🟩🟩🟥🟩🟩🟥🟩🟩 `isolated/multi-window/web-view-move-between-windows.spec.ts` `moving a web view between windows › a tab moved to a new window through its context menu leaves its window, arrives in the new one, and leaves a Home tab behind` — 1× passed on retry, 2× differed on one commit, 5× flipped between passing and failing, in 14 runs
- 🟥🟥🟥🟨🟩🟩🟩🟩🟨🟩🟩🟨🟩🟩 `isolated/multi-window/web-view-move-between-windows.spec.ts` `moving a web view between windows › a window created for a moved web view does not take the foreground` — 3× passed on retry, 1× flipped between passing and failing, in 14 runs
- 🟨🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/in-editor-paste.spec.ts` `the editor’s own paste in Simple mode’s paragraph-structure view › Ctrl+V and both menus’ Paste reproduce copied Scripture, held off during a chapter load` — 1× passed on retry, in 14 runs
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟨🟩🟩🟨🟩 `isolated/title-bar/app-menu-icon.spec.ts` `the toolbar logo opens and closes the app menu` — 2× passed on retry, in 14 runs

### Parked

| Test | Ticket | Reason | Parked for |
| --- | --- | --- | --- |
| `isolated/bcv-open-resource-books-simple.spec.ts` `simple mode: book/chapter/verse control reaches books in an open resource › offers a book from an open resource, greyed, and navigates to it` | PT-5011 | `PT-5011: the Simple-mode Bible texts and Commentaries panels never publish navigableProjectIds` | 12 days |
| `isolated/comment-assignment/last-assignee-persistence.spec.ts` `Comment last-assignee persistence (PT-3878) › pre-selects the last assigned user when opening the next comment thread` | not needed | `This machine has no Paratext registration, so it has no user name to give a role on the test project, and every comment write is refused. Register Paratext (profile menu → Internet & connectivity, or the first-run wizard) and re-run.` | 12 days |
| `isolated/comment-assignment/last-assignee-persistence.spec.ts` `Comment last-assignee persistence (PT-3878) › resets to the last assignee when a thread is collapsed and re-expanded` | not needed | `This machine has no Paratext registration, so it has no user name to give a role on the test project, and every comment write is refused. Register Paratext (profile menu → Internet & connectivity, or the first-run wizard) and re-run.` | 12 days |
| `isolated/find-follows-read-only-project-simple.spec.ts` `simple mode: Find follows the editor onto an Editable=F project › re-points Find when an Editable=F project is picked in the title bar` | PT-5052 | `PT-5052: two Simple-mode project switches that overlap register the project-switch events twice, and the second registration is rejected` | 12 days |
| `isolated/find/replace.spec.ts` `Replace operations › replaces every visible result from Replace All` | not needed | `Find hides Replace All while IS_REPLACE_ALL_ENABLED is false` | 12 days |
| `isolated/multi-window/per-window-ui.spec.ts` `per-window UI isolation › a context menu raised from window 2's web view renders only in window 2` | PT-5009 | `PT-5009: a context menu raised from a second window's web view never renders` | 12 days |
| `isolated/navigation-history/navigation-history.spec.ts` `Reference history › keyboard shortcuts navigate back and forward` | not needed | `Harness limitation: the main process's before-input-event handles these keys, and CDP key events never reach it` | 12 days |
| `isolated/scripture-editor/chapter-marker-empty-book.spec.ts` `scripture editor chapter marker in an empty book › in Power mode › the \ palette offers \c in an empty book` | PT-5053 | `PT-5053: a marker picked right after a keyboard caret move is silently dropped` | 12 days |
| `isolated/scripture-editor/chapter-marker-formatted-caret.spec.ts` `scripture editor chapter-marker repair in the Formatted view › leaves the caret where the editor put it, so typing after the repair stays in order` | PT-5123 | `PT-5123: deleting a selected chapter number in the Formatted view keeps the marker, so no repair runs` | 12 days |
| `isolated/scripture-editor/chapter-marker-repair.spec.ts` `scripture editor chapter-marker repair › keeps focus on the control the user moved to in the editor's web view after correcting the chapter number` | PT-5122 | `PT-5122: the editor takes focus back into the text after a chapter-marker correction` | 12 days |
| `isolated/scripture-editor/chapter-marker-restore.spec.ts` `scripture editor chapter-marker restore › keeps what is left on a chapter line below a restored marker, with the caret in it` | PT-5059 | `PT-5059: a chapter-marker correction can repeat while the user types and leave the caret outside the typed line` | 12 days |
| `isolated/scripture-editor/chapter-marker-restore.spec.ts` `scripture editor chapter-marker restore › restores the marker of a blank chapter typed into, and tells the user` | PT-5059 | `PT-5059: a chapter-marker correction can repeat while the user types and leave the caret on the chapter line` | 12 days |
| `isolated/scripture-editor/marker-palette-typed-through.spec.ts` `scripture editor marker palette typed through › markers typed straight through, without waiting for the palette, become those markers` | PT-5050 | `PT-5050: keys typed while the marker palette is still opening can be lost` | 12 days |
| `isolated/scripture-editor/no-unasked-edits-invisible-characters-on-simple-paragraph-structure.spec.ts` `whitespace and invisible characters survive the whole app › Simple paragraph-structure view, allow invisible characters on: opening writes nothing, an edit keeps the seeded characters, typed and pasted characters save as Paratext 9 saves them, and a copy gives them out` | PT-5055 | `PT-5055: deleting characters one by one can leave the file holding an older editor state (a save dropped while another is in flight, or an older save landing after a newer one); every phase that waits for a save can hit it: the typed and the pasted delete-one-by-one phases and the final typing step` | 12 days |

<details>
<summary>Every test (182), by area</summary>

<details>
<summary>isolated (17)</summary>

- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/bcv-open-resource-books-simple.spec.ts` `simple mode: book/chapter/verse control reaches books in an open resource › offers a book from an open resource, greyed, and navigates to it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/comments-tab.spec.ts` `Comments tab in P10 Simple mode (PT-4068 / PT-4069) › Comments tab is visible in Column 3 in the English UI`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/comments-tab.spec.ts` `Comments tab in P10 Simple mode (PT-4068 / PT-4069) › Comments tab scope filter offers all four scopes in Simple mode (PT-4070)`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/comments-tab.spec.ts` `Comments tab in P10 Simple mode (PT-4068 / PT-4069) › Comments tab updates when the active project changes (PT-4069)`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/comments-tab.spec.ts` `Comments tab in P10 Simple mode (PT-4068 / PT-4069) › filter dropdowns are operable with the keyboard (PT-4070)`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/comments-tab.spec.ts` `Comments tab in P10 Simple mode (PT-4068 / PT-4069) › filter toolbar stays visible when the comment list is scrolled to the bottom (PT-4070)`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/comments-tab.spec.ts` `Comments tab in P10 Simple mode (PT-4068 / PT-4069) › selecting the Comments tab displays the panel`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/comments-tab.spec.ts` `Comments tab in P10 Simple mode (PT-4068 / PT-4069) › when a project has comments, at least one is visible in the Comments tab`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/find-follows-read-only-project-simple.spec.ts` `simple mode: Find follows the editor onto an Editable=F project › re-points Find when an Editable=F project is picked in the title bar`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/home-closes-after-open-simple.spec.ts` `Simple mode: Home closes after a project opens › closes Home after switching projects, and after opening the project already showing`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/internet-settings.spec.ts` `Internet connectivity settings › Internet connectivity panel lists its options and gates the server section`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/no-projects-without-sample.spec.ts` `with no projects and no sample, the editor and Home show their empty states`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/onboarding-tour.spec.ts` `Onboarding tour in Power mode › does not show on its own, Help offers no replay, and the tour command reduces to the profile stop`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/onboarding-tour.spec.ts` `Onboarding tour › Simple-mode tour: first launch, stops, navigation, dismissal and replay`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/papi-access.spec.ts` `An unidentified PAPI client › an unidentified socket can still list methods and run an open command`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/papi-access.spec.ts` `An unidentified PAPI client › an unidentified socket cannot register a restricted request type`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/papi-access.spec.ts` `An unidentified PAPI client › an unidentified socket is refused the restricted request types`

</details>

<details>
<summary>isolated/comment-assignment (2)</summary>

- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/comment-assignment/last-assignee-persistence.spec.ts` `Comment last-assignee persistence (PT-3878) › pre-selects the last assigned user when opening the next comment thread`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/comment-assignment/last-assignee-persistence.spec.ts` `Comment last-assignee persistence (PT-3878) › resets to the last assignee when a thread is collapsed and re-expanded`

</details>

<details>
<summary>isolated/content-zoom-live-sharing (4)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/content-zoom-live-sharing/live-sharing-across-tabs.spec.ts` `a live Settings-default change moves only follower panes › an own-level editor pane is untouched; a default-level comment list follows, silently`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/content-zoom-live-sharing/live-sharing-across-tabs.spec.ts` `content zoom shares live between two already-open tabs of one project › zooming one editor tab moves the other with no reopen; a reset returns both`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/content-zoom-live-sharing/live-sharing-across-tabs.spec.ts` `only zoomable panes zoom and offer zoom: Power mode › Home is never scaled and offers no zoom; a Scripture editor offers it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/content-zoom-live-sharing/live-sharing-across-tabs.spec.ts` `only zoomable panes zoom and offer zoom: Simple mode › a Home tab has no tab menu and is never scaled; Find in Column 3 offers zoom`

</details>

<details>
<summary>isolated/content-zoom-restart (2)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/content-zoom-restart/content-zoom-restart-persistence.spec.ts` `content zoom survives an app restart › a project's comment list keeps its zoom level, with no indicator on arrival`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/content-zoom-restart/content-zoom-restart-persistence.spec.ts` `content zoom survives an app restart › the Scripture editor keeps its main and footnotes zoom levels, with no indicator on arrival`

</details>

<details>
<summary>isolated/content-zoom-tools (1)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/content-zoom-tools/find-inventory-checks-text-zoom.spec.ts` `content zoom in Find, the inventories and Checks › only project text zooms, and each view offers zoom before it has results`

</details>

<details>
<summary>isolated/docking (22)</summary>

- ▫️🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/float-opens-in-reach.spec.ts` `a float opened in a short window › opens with its tab header in reach`
- ▫️🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/last-docked-tab-into-float.spec.ts` `the last docked tab moved into a float › every way of moving it leaves Home in the docked area`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/middle-click-close-tab.spec.ts` `middle-click tab close › a middle click on a closable tab's header closes that tab`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/middle-click-close-tab.spec.ts` `middle-click tab close › a middle press dragged off a tab header starts no drag and changes nothing`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/middle-click-close-tab.spec.ts` `middle-click tab close › a repeat middle click on the same spot right after a close is ignored once`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/simple-mode-no-dock.spec.ts` `Power mode (control): the same drags are allowed › a docked panel can be dragged by the empty part of its tab bar`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/simple-mode-no-dock.spec.ts` `Power mode (control): the same drags are allowed › a float dragged by its tab bar over a docked panel mounts that panel's drop layer`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/simple-mode-no-dock.spec.ts` `Power mode (control): the same drags are allowed › a float dragged onto another float's tab is offered a merge`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/simple-mode-no-dock.spec.ts` `Simple mode: dragging never changes what is docked › a Resources tab dragged by its padding onto a sibling tab is not reordered`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/simple-mode-no-dock.spec.ts` `Simple mode: dragging never changes what is docked › a float dragged by its tab bar moves, but no column offers to dock it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/simple-mode-no-dock.spec.ts` `Simple mode: dragging never changes what is docked › a float dragged onto another float's tab is not merged into it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/simple-mode-no-dock.spec.ts` `Simple mode: dragging never changes what is docked › the Resources column cannot be dragged by its tab bar`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-drop-zone.spec.ts` `tab-bar drop zone › a tab released on the zone remainder of its own bar becomes the last tab`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-drop-zone.spec.ts` `tab-bar drop zone › every part of another panel's empty bar space appends a dropped tab`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-drop-zone.spec.ts` `tab-bar drop zone › starting a drag on a crowded bar leaves the tab row and the indicator in place`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-drop-zone.spec.ts` `tab-bar drop zone › the zone claims the last tab's trailing half`
- ▫️▫️▫️🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-overflow.spec.ts` `crowded Power-mode tab bar › activating a listed tab slides the run only as far as needed`
- ▫️▫️▫️🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-overflow.spec.ts` `crowded Power-mode tab bar › headers shorten their titles before any tab moves into the overflow list`
- ▫️▫️▫️🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-overflow.spec.ts` `crowded Power-mode tab bar › the bar shows whole tabs only, and every tab once in the bar or the list, at every width`
- ▫️▫️▫️🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-bar-overflow.spec.ts` `crowded Power-mode tab bar › the overflow list and the tab bar’s close button switch and close tabs as expected`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-group-join-drop-zone.spec.ts` `tab group center drop › a tab released on the center joins that tab group; one released in a band still splits it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/docking/tab-group-join-drop-zone.spec.ts` `tab group center drop › own tab group, and a moved float, get no center drop`

</details>

<details>
<summary>isolated/dynamic-menus (1)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/dynamic-menus/insert-items-follow-editable-state.spec.ts` `Dynamic menu items › Insert items stay disabled in a tab opened read-only, follow the project in a tab opened editable, and Show footnotes shows its checkmark`

</details>

<details>
<summary>isolated/find (35)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Editor selection to Find › pre-fills and searches the editor selection when Find is invoked from the editor menu`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Find Panel Basics › should activate the Find tab and focus the search box when invoked from the editor hamburger menu`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Find Panel Basics › should render the search input and scope selector`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Jumping to a result scrolls the editor to the match › a match at the end of a chapter scrolls into view`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Jumping to a result scrolls the editor to the match › a match at the start of a chapter scrolls up into view`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Jumping to a result scrolls the editor to the match › at a narrow width, same-chapter and different-chapter matches land in view`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Jumping to a result scrolls the editor to the match › different chapter, opened with a double-click: the match lands fully in view`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Jumping to a result scrolls the editor to the match › different chapter: the match lands fully in view, not against the bottom edge`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Jumping to a result scrolls the editor to the match › same chapter: a match below the fold scrolls into view`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Jumping to a result scrolls the editor to the match › the reported repro: a match at the end of a mid-chapter verse lands at the top`
- ▫️▫️▫️▫️▫️▫️▫️▫️▫️🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Result menu › arrow keys in the selected result’s menu move through the menu, not the results`
- ▫️▫️▫️▫️▫️▫️▫️▫️▫️🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Result menu › choosing an item in a hovered result’s menu does not select that result`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Scope Switching › should re-search and update results when the scope is changed`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Filters › should apply match-case and whole-word filters simultaneously`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Filters › should keep the filters button still while a filter change re-runs the search`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Filters › should show an error message when an invalid regex pattern is entered in regex mode`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search History › should add search term to history after 5 seconds of inactivity`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search History › should add search term to history immediately when Enter is pressed`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search History › should add the term in the box to history when options change, even right after an option change already recorded a different term`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Results › does not tolerate a whitespace gap away from a paragraph boundary`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Results › finds a phrase copied across a paragraph boundary`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Results › should clear results when the clear (X) button is clicked`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Results › should display results when a search term is entered`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Results › should show no-results message for a term with no matches`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/find.spec.ts` `Search Results › should update results when the search term is modified`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Preserve Case › displays the Preserve Case checkbox in Replace mode`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Preserve Case › keeps results visible while Preserve Case is toggled on and off`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Preserve Case › replaces with Preserve Case enabled`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Replace mode › shows the replace input and controls when switching to Replace mode`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Replace operations › replaces a result found by a regex search`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/find/replace.spec.ts` `Replace operations › replaces every visible result from Replace All`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Replace operations › replaces from the Replace button inside a result card`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Replace operations › replaces the focused result from the header Replace button`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Replace operations › replaces the focused result when Enter is pressed on its card`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/find/replace.spec.ts` `Search history on close › adds the search term to history when the Find panel is closed`

</details>

<details>
<summary>isolated/first-run (3)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/first-run/first-run.spec.ts` `First-run sync consent gate › "Don't sync yet" after Unrestricted: no sync before consent, then deferred for the session`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/first-run/first-run.spec.ts` `First-run sync consent gate › "Sync" after Unrestricted: no sync before consent, and choosing Sync does not defer`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/first-run/first-run.spec.ts` `First-run wizard › wizard walkthrough: Language → Internet Settings → Identify → Sync consent → Sync progress`

</details>

<details>
<summary>isolated/menu-dismissal (11)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › Platform menu closes on a click inside the editor`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › a paragraph marker tooltip lets a click through to what is beneath it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › controls › a click inside the open BCV picker keeps it open`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › controls › a main-frame click still closes the Platform menu`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › editor hamburger closes on a click inside the editor`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › editor hamburger closes on a click on the main toolbar`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › inline markers menu closes on a click on the main toolbar`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › opening a toolbar menu closes an open editor hamburger`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › opening a toolbar menu closes an open web-view Select and stays open`
- 🟩🟩🟩🟩🟩🟩🟨🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › top toolbar BCV picker closes on a click inside the editor`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/menu-dismissal/cross-frame-dismissal.spec.ts` `menus dismiss when the click lands in another frame › top toolbar BCV stays open after a quick-nav arrow until its trigger is clicked`

</details>

<details>
<summary>isolated/multi-window (23)</summary>

- 🟥🟥🟥🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/interface-mode-switch.spec.ts` `switching interface mode › a power to simple to power round trip returns both windows with their tabs`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/interface-mode-switch.spec.ts` `switching interface mode › switching to simple with only the primary open, then creating a window`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/interface-mode-switch.spec.ts` `switching interface mode › switching to simple with two windows open leaves exactly the primary`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/multi-window.spec.ts` `multi-window lifecycle › quitting with two windows open runs the shutdown tasks exactly once and exits cleanly`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/multi-window.spec.ts` `multi-window lifecycle › scroll group and theme changes reach every window, and closing any window disturbs neither`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/multi-window.spec.ts` `multi-window lifecycle › second window opens with Home docked, focus routing follows the focused window, and closing the secondary window does not shut the app down`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/multi-window.spec.ts` `multi-window lifecycle › the active-tab focus ring belongs to the window main broadcasts as focused, and a cross-window web-view reveal catches focus up onto the revealed tab`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/multi-window/per-window-ui.spec.ts` `per-window UI isolation › a context menu raised from window 2's web view renders only in window 2`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/per-window-ui.spec.ts` `per-window UI isolation › overlays, dialogs, notifications, and navigation targets stay in their own window`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/tab-tear-off.spec.ts` `tearing a tab off › a tab released outside every window opens in a new window; Escape and a closing window's only tab do not`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/web-view-move-between-windows.spec.ts` `moving a web view between windows › a moved web view keeps its own text-area zoom level in the window it arrives in, with no indicator on it`
- 🟥🟥🟥🟨🟩🟩🟩🟩🟥🟩🟩🟥🟩🟩 `isolated/multi-window/web-view-move-between-windows.spec.ts` `moving a web view between windows › a tab moved to a new window through its context menu leaves its window, arrives in the new one, and leaves a Home tab behind`
- 🟥🟥🟥🟨🟩🟩🟩🟩🟨🟩🟩🟨🟩🟩 `isolated/multi-window/web-view-move-between-windows.spec.ts` `moving a web view between windows › a window created for a moved web view does not take the foreground`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/web-view-move-between-windows.spec.ts` `moving a web view between windows › moving a web view into an open window and back out again reports the id it answers to, and each source window is left as the rules say`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-close-rule.spec.ts` `window close rule › a quit arriving while the question is open still keeps the primary for next launch`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-close-rule.spec.ts` `window close rule › a second close while the question is still open asks nothing new`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-close-rule.spec.ts` `window close rule › closing the primary with another window open asks, and cancel keeps everything`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-close-rule.spec.ts` `window close rule › confirming closes every window, and the next launch restores all of them`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-close-rule.spec.ts` `window close rule › creating a window while the question is open does not strand the quit it might still receive`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-close-rule.spec.ts` `window close rule › the primary survives having its last tab moved out, and comes back with Home`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-layout-persistence.spec.ts` `window layout persistence › a pre-multi-window profile upgrades to one window with its legacy layout, and new windows still dock only their own Home tab`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-layout-persistence.spec.ts` `window layout persistence › three windows all come back after a quit — restoring is not capped at two`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/multi-window/window-layout-persistence.spec.ts` `window layout persistence › windows, layouts, and bounds survive relaunch; a deliberately closed window stays closed`

</details>

<details>
<summary>isolated/navigation-history (2)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/navigation-history/navigation-history.spec.ts` `Reference history › back/forward buttons and the right-click history menu move through visited references`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/navigation-history/navigation-history.spec.ts` `Reference history › keyboard shortcuts navigate back and forward`

</details>

<details>
<summary>isolated/notes-content-zoom (3)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/notes-content-zoom/comment-list-content-zoom.spec.ts` `comment list content zoom › Ctrl+wheel and the zoom commands zoom only the comment text while cards and controls keep interface scale, remember the level per project, and stay BCV-synced once zoomed`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/notes-content-zoom/comments-panel-content-zoom.spec.ts` `Comments panel content zoom in Power mode › the tab context menu drives the same Zoom in / Zoom out / Reset ladder as the wheel`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/notes-content-zoom/comments-panel-content-zoom.spec.ts` `Comments panel content zoom in Simple mode › Ctrl+wheel and the tab menu zoom the panel and remember the level per project`

</details>

<details>
<summary>isolated/overlay (5)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/overlay/dialog-rendering.spec.ts` `all dialog types render correctly in modal and non-modal form`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/overlay/overlay-web-view.spec.ts` `overlay command palette rendering and interaction`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/overlay/overlay-web-view.spec.ts` `overlay context menu rendering and interaction`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/overlay/overlay-web-view.spec.ts` `overlay modal dialog rendering and interaction via WebView triggers`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/overlay/overlay-web-view.spec.ts` `overlay popover rendering and interaction`

</details>

<details>
<summary>isolated/resources-content-zoom (1)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/resources-content-zoom/bible-texts-panel-content-zoom.spec.ts` `Bible Texts panel content zoom › Ctrl+= and Ctrl+wheel scale the panel, Ctrl+0 resets it, the level reaches memory, and the editor is untouched`

</details>

<details>
<summary>isolated/scripture-editor (43)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/attribute-display-settle.spec.ts` `scripture editor attribute display › char-span attribute bytes display and settle in Standard view and hide in Simple view`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/scripture-editor/chapter-marker-empty-book.spec.ts` `scripture editor chapter marker in an empty book › in Power mode › the \ palette offers \c in an empty book`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/chapter-marker-empty-book.spec.ts` `scripture editor chapter marker in an empty book › in Simple mode › "Add chapter number" starts chapter 1 of an empty book while structure is locked`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/scripture-editor/chapter-marker-formatted-caret.spec.ts` `scripture editor chapter-marker repair in the Formatted view › leaves the caret where the editor put it, so typing after the repair stays in order`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/scripture-editor/chapter-marker-repair.spec.ts` `scripture editor chapter-marker repair › keeps focus on the control the user moved to in the editor's web view after correcting the chapter number`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/chapter-marker-repair.spec.ts` `scripture editor chapter-marker repair › removes the marker, keeps the paragraph whole, and returns the caret to where it was`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/chapter-marker-repair.spec.ts` `scripture editor chapter-marker repair › repairs a mistyped chapter marker, reports it, and keeps the chapter saving`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/scripture-editor/chapter-marker-restore.spec.ts` `scripture editor chapter-marker restore › keeps what is left on a chapter line below a restored marker, with the caret in it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/chapter-marker-restore.spec.ts` `scripture editor chapter-marker restore › puts a backspaced chapter marker back and leaves the caret on the chapter line`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/scripture-editor/chapter-marker-restore.spec.ts` `scripture editor chapter-marker restore › restores the marker of a blank chapter typed into, and tells the user`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/chapter-switch-edit-pause.spec.ts` `scripture editor typing during a chapter move › holds off keys typed while the chapter changes, and keeps the editor focused`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/clipboard-usfm-round-trip.spec.ts` `scripture editor clipboard USFM round trip › Standard view copy/paste round-trips byte-faithful USFM through the real OS clipboard`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/content-zoom-default-level.spec.ts` `scripture editor content zoom — non-default Settings level › a per-area reset returns to the seeded Settings default, not 1.0`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/content-zoom.spec.ts` `scripture editor content zoom › Ctrl+wheel and the zoom commands scale the text and footnotes areas independently and remember each level`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/endnote-insert-context-menu.spec.ts` `scripture editor endnote insert + context-menu parity › right-click menu mirrors the Insert menu and inserts a \fe endnote`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/footnote-pane-holds-updates-after-insert.spec.ts` `footnotes pane: incoming updates around a new footnote › the text and a footnote row share one edit window for incoming updates`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/footnotes-pane-keeps-text-scroll.spec.ts` `footnotes pane and the Scripture text scroll position › opening and closing the footnotes pane leaves the text where the reader scrolled it`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/formatted-default-simple-mode.spec.ts` `scripture editor default view › a first-open editor keeps the formatted view in simple mode`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/gutter-marker-no-overlap.spec.ts` `gutter marker glyphs versus paragraph text › no glyph overlaps its paragraph text at any column width down to the floor`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/gutter-marker-no-overlap.spec.ts` `paragraph-style trigger at the editor column floor › keeps the marker whole when the column is dragged to its minimum width`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/hidden-view-clipboard.spec.ts` `the clipboard in Simple mode’s paragraph-structure view › copy, URL paste, refused delete and unlocked cut in the paragraph-structure view`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/hidden-view-drag-move.spec.ts` `a drag-move in Simple mode’s paragraph-structure view, structure unlocked › a move that loses nothing goes through, and a move whose / would land against a / is refused with a notice and keeps the /`
- 🟨🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/in-editor-paste.spec.ts` `the editor’s own paste in Simple mode’s paragraph-structure view › Ctrl+V and both menus’ Paste reproduce copied Scripture, held off during a chapter load`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/marker-palette-typed-commit.spec.ts` `scripture editor marker palette typed commit › '\' 'f' Space at a paragraph end puts the caret in the new footnote in the pane`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/marker-palette-typed-commit.spec.ts` `scripture editor marker palette typed commit › a marker typed through the palette becomes that marker`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/scripture-editor/marker-palette-typed-through.spec.ts` `scripture editor marker palette typed through › markers typed straight through, without waiting for the palette, become those markers`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/no-unasked-edits-footnotes-pane-power-standard.spec.ts` `the app makes no unasked edits to Scripture › footnotes pane from Standard view: opening a row writes nothing, and an edit in a row changes only what was typed`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/no-unasked-edits-footnotes-pane-simple.spec.ts` `the app makes no unasked edits to Scripture › footnotes pane from the Simple paragraph-structure view: opening a row writes nothing, and an edit in a row changes only what was typed`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/no-unasked-edits-invisible-characters-off-power-standard.spec.ts` `whitespace and invisible characters survive the whole app › Standard view, allow invisible characters off: opening writes nothing, an edit keeps the seeded characters, typed and pasted characters save as Paratext 9 saves them, and a copy gives them out`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/no-unasked-edits-invisible-characters-on-power-standard.spec.ts` `whitespace and invisible characters survive the whole app › Standard view, allow invisible characters on: opening writes nothing, an edit keeps the seeded characters, typed and pasted characters save as Paratext 9 saves them, and a copy gives them out`
- ⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ `isolated/scripture-editor/no-unasked-edits-invisible-characters-on-simple-paragraph-structure.spec.ts` `whitespace and invisible characters survive the whole app › Simple paragraph-structure view, allow invisible characters on: opening writes nothing, an edit keeps the seeded characters, typed and pasted characters save as Paratext 9 saves them, and a copy gives them out`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/no-unasked-edits-power-preview.spec.ts` `the app makes no unasked edits to Scripture › Preview: nothing done in the read-only view writes to the project`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/no-unasked-edits-power-standard.spec.ts` `the app makes no unasked edits to Scripture › Standard view: opening writes nothing, an edit undone restores the file, and an edit stays in its verse`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/no-unasked-edits-simple-paragraph-structure.spec.ts` `the app makes no unasked edits to Scripture › Simple paragraph-structure view: opening writes nothing, an edit undone restores the file, and an edit stays in its verse`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/paragraph-style-selected-marker.spec.ts` `paragraph style picked with a gutter marker selected › retags the selected paragraph, not the one the caret was in before`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/paragraph-style-trigger-narrow.spec.ts` `paragraph-style trigger at narrow editor widths › keeps its whole box inside the toolbar zone instead of being clipped`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/preview-read-only-power-mode.spec.ts` `Power-mode Standard view and Preview › Ctrl+E toggles Standard view and a read-only Preview`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/simple-view-popups.spec.ts` `scripture editor pop-ups in the Simple-mode view › the inline marker menu stays at interface scale, and the backslash respects the right-click menu`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/standard-view-annotation-positions.spec.ts` `scripture editor settled positions › positions past a space run the user typed address the text they name`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/standard-view-annotation-positions.spec.ts` `scripture editor settled positions › programmatic positions inside a char marker address the text they name`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/standard-view-annotation-shapes.spec.ts` `scripture editor annotation shapes › annotations across verse numbers, milestones, char openers and paragraphs keep the text and the document intact`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/type-through-save-echo.spec.ts` `scripture editor type-through › preserves every character and the caret across the PDP save/echo round-trip`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scripture-editor/unclosed-note-close-undo.spec.ts` `closing an unclosed note in the text, then undoing › one undo opens the note again holding all of its text`

</details>

<details>
<summary>isolated/scroll-groups (1)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/scroll-groups/scroll-group-sync.spec.ts` `scroll group sync › an external BCV change scrolls the verse into view, and clicking a verse reports it to the scroll group (PT9-style click-follow)`

</details>

<details>
<summary>isolated/settings-zoom-stepper (2)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/settings-zoom-stepper/settings-zoom-stepper.spec.ts` `Settings layout and zoom steppers › every Settings card fits the pane at normal and narrow widths`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/settings-zoom-stepper/settings-zoom-stepper.spec.ts` `Settings layout and zoom steppers › the zoom stepper wraps, takes a typed percentage, and edits Interface scaling`

</details>

<details>
<summary>isolated/title-bar (2)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟨🟩🟩🟨🟩 `isolated/title-bar/app-menu-icon.spec.ts` `the toolbar logo opens and closes the app menu`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/title-bar/title-bar-narrow-width.spec.ts` `Title bar at narrow window widths › Simple-mode title bar fits at the minimum window width`

</details>

<details>
<summary>isolated/web-view-lifecycle (2)</summary>

- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/web-view-lifecycle/moved-tab-root-unmount.spec.ts` `web view tab moved within its window › unmounts the React root of the document its iframe replaced`
- 🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 `isolated/web-view-lifecycle/stale-root-unmount.spec.ts` `web view reload › unmounts the React root of every document it replaces, after its own teardown listeners ran`

</details>

</details>
