import type {
  GroupsInMultiColumnMenu,
  Localized,
  MenuItemContainingCommand,
  MenuItemContainingSubmenu,
} from 'platform-bible-utils';
import type { ReactNode } from 'react';
import type { CurrentAppShellTab } from '../../platform/current-app-shell';
import type { DesignOption } from './combined-design-options';
import type { BetId } from './combined-editor.context';

/** Simple's three columns, by the id of their dock panel. */
export type SimpleColumn = 'modelText' | 'project' | 'resources';

/** A tab a bet adds to one of Simple's columns, or puts in place of an existing one. */
export type BetTab = {
  column: SimpleColumn;
  tab: CurrentAppShellTab;
  /** The web view type of an existing tab this one replaces, in that tab's place. */
  replacesWebViewType?: string;
  /** Placed after every other tab of the column, bets' tabs included, in the bets' order. */
  isLast?: boolean;
  /** Placed right after the tab with this web view type (whether a bet replaced it or not). */
  insertsAfterWebViewType?: string;
  /**
   * Moved, once every tab is placed, to right after the tab with this id; works with
   * `replacesWebViewType` too, so a replacing tab can sit somewhere else in the column.
   */
  movesAfterTabId?: string;
  /**
   * With `replacesWebViewType`: keep the replaced tab (its id, title and icon) and swap only its
   * content.
   */
  replacesContentOnly?: boolean;
};

/** One bet's contribution to the combined window. */
export type CombinedBet = {
  id: BetId;
  /** The story name of the bet on its own, e.g. "Find". */
  name: string;
  /** One or two sentences for the story's description: what to try. */
  description: string;
  tabs: readonly BetTab[];
  /** The tab (by id) the bet's own story opens on; each id may be in a different column. */
  initialActiveTabIds: readonly string[];
  /**
   * Entries the bet adds to the title bar's main menu (see
   * `src/stories/platform/current-app-menus.ts` for its groups). Handle their commands with
   * `useCombinedEditor().onMainMenuCommand`.
   */
  mainMenuItems?: readonly Localized<MenuItemContainingCommand>[];
  /**
   * Entries the bet adds to the project editor's ☰ menu, in its existing groups. Their commands
   * reach `useCombinedEditor().onMainMenuCommand` handlers too.
   */
  projectMenuItems?: readonly Localized<MenuItemContainingCommand | MenuItemContainingSubmenu>[];
  /** Groups for those entries, such as the group inside a flyout one of them opens. */
  projectMenuGroups?: GroupsInMultiColumnMenu;
  /**
   * Dialogs, toasts and the like, rendered over the window. A function gets whether the story shows
   * this bet alone, for controls that only belong in the bet's own story.
   */
  overlay?: ReactNode | ((context: { isOwnStory: boolean }) => ReactNode);
  /** Drawn in place of the title bar's Sync button, which shows the current project's sync. */
  titleBarSync?: ReactNode;
  /** Open design questions the strip above the window can switch; read with `useDesignOption`. */
  designOptions?: readonly DesignOption[];
};
