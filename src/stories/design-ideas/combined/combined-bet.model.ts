import type { CurrentAppShellTab } from '../../platform/current-app-shell';
import type { BetId } from './combined-editor.context';

/** Simple's three columns, by the id of their dock panel. */
export type SimpleColumn = 'modelText' | 'project' | 'resources';

/** A tab a bet adds to one of Simple's columns, or puts in place of an existing one. */
export type BetTab = {
  column: SimpleColumn;
  tab: CurrentAppShellTab;
  /** The web view type of an existing tab this one replaces, in that tab's place. */
  replacesWebViewType?: string;
  /** Inserted before the first tab instead of after the last. */
  isFirst?: boolean;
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
};
