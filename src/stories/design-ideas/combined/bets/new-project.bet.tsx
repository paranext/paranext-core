import type { CombinedBet } from '../combined-bet.model';
import { NEW_PROJECT_COMMAND, NewProjectOverlay } from './new-project-wizard.component';

const STRINGS = {
  menuItem: 'New project…',
  menuItemNotes: 'Design story: opens the New project wizard',
};

/** New project as a wizard: name and language, books, registration, and an optional Advanced step. */
export const newProjectBet: CombinedBet = {
  id: 'newProject',
  name: 'New project',
  description:
    'The wizard opens when the story starts; later, open the title bar’s main menu (Paratext) and choose New project…, next to Get resources…. Step through Name and language (type a full name: the short name is proposed; click Language to see the languages on this computer, or type two letters to search), Books, and Registration (Register online now opens a stand-in for the Paratext Registry; close it without finishing to see Check again, or choose Create without registering). Create project is offered from Registration on, once every required step is complete; Advanced settings is optional. After Create project, a message points to adding the team.',
  tabs: [],
  initialActiveTabIds: [],
  mainMenuItems: [
    {
      label: STRINGS.menuItem,
      localizeNotes: STRINGS.menuItemNotes,
      group: 'platform.projectProjects',
      // Right after Get resources… (order -999999), before Import from Paratext 9… (order 50).
      order: 1,
      command: NEW_PROJECT_COMMAND,
    },
  ],
  // Its own story starts in the wizard.
  overlay: ({ isOwnStory }) => <NewProjectOverlay isOpenOnStart={isOwnStory} />,
};
