/**
 * What a dock tab shows in a bet's own story when the bet does not use it: the tab keeps its title
 * and icon, and its content says the tab belongs to the Default story, which combines every design,
 * with a link there.
 */
import { linkTo } from '@storybook/addon-links';
import { EyeOff } from 'lucide-react';
import type { MouseEvent } from 'react';

const STRINGS = {
  notInStory: 'Not part of this story',
  openDefault: 'Open the Default story, which combines all designs',
};

const DEFAULT_STORY_ID = 'design-ideas-combined-designs--default';
const goToDefaultInStorybook = linkTo('Design ideas/Combined designs', 'Default');

declare global {
  interface Window {
    /** The published artifact's story picker: switches the story and updates the hash. */
    // Named by the artifact's picker script, not by this code.
    // eslint-disable-next-line @typescript-eslint/naming-convention
    __ARTIFACT_SELECT_STORY__?: (id: string) => void;
  }
}

/** Switches to the Default story: through the artifact's picker there, else through Storybook. */
function openDefaultStory(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  // Dynamic lookup: the picker script sets it on the window after this module loads.
  // eslint-disable-next-line no-underscore-dangle
  const selectStory = window.__ARTIFACT_SELECT_STORY__;
  if (selectStory) selectStory(DEFAULT_STORY_ID);
  else goToDefaultInStorybook(event);
}

export function NotInStoryPlaceholder() {
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:items-center tw:justify-center tw:gap-2 tw:bg-background tw:p-6 tw:text-center">
      <EyeOff aria-hidden className="tw:size-8 tw:text-muted-foreground" />
      <p className="tw:text-sm tw:font-medium tw:text-muted-foreground">{STRINGS.notInStory}</p>
      <a
        href="#default"
        onClick={openDefaultStory}
        className="tw:text-xs tw:text-muted-foreground tw:underline tw:underline-offset-4 tw:hover:text-foreground"
      >
        {STRINGS.openDefault}
      </a>
    </div>
  );
}
