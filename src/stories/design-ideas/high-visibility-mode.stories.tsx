/*
 * Design-ideas story: a high visibility mode, switched on from a new "High visibility" row in the
 * user menu. Controls get stronger edges and contrast; outline and ghost buttons get a body of their
 * own while every button variant stays distinguishable. Styling: `high-visibility-mode.css.ts`.
 */

import type { Meta, StoryObj } from '@storybook/react-webpack5';
import { useState } from 'react';
import { CurrentAppShell, type CurrentAppMode } from '../platform/current-app-shell';
import {
  buildCurrentPowerWorkingLayout,
  buildCurrentSimpleLayout,
} from '../platform/current-app-mock-panels';
import { HighVisibilitySideBySide } from './high-visibility-samples.component';
import {
  HighVisibilityUserMenuRow,
  useHighVisibility,
} from './high-visibility-user-menu.component';

type HighVisibilityAppProps = {
  /** The interface mode the window starts in. The user menu's Simple / Power switch changes it. */
  mode: CurrentAppMode;
  /** Whether the mode starts on. The user menu's "High visibility" row changes it. */
  isHighVisibility: boolean;
};

/** The current app with the "High visibility" row added to its real user menu. */
function HighVisibilityApp({ mode: initialMode, isHighVisibility }: HighVisibilityAppProps) {
  const [mode, setMode] = useState(initialMode);
  const [isOn, setIsOn] = useState(isHighVisibility);
  useHighVisibility(isOn);

  return (
    <div className="tw:h-screen tw:w-full">
      <CurrentAppShell
        // The layout is read once on mount, so a mode switch remounts the shell with its own.
        key={mode}
        mode={mode}
        layout={mode === 'simple' ? buildCurrentSimpleLayout() : buildCurrentPowerWorkingLayout()}
        isBookChapterControlBookmarked
        isHistoryButtonsPowerStyle
        onModeChange={setMode}
      />
      <HighVisibilityUserMenuRow isOn={isOn} onChange={setIsOn} />
    </div>
  );
}

const meta: Meta<typeof HighVisibilityApp> = {
  title: 'Design ideas/High visibility mode',
  component: HighVisibilityApp,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '⚠️ **Prototype only.** A "High visibility" switch in the user menu. When on, borders, ' +
          'inputs, muted text and the focus ring take more contrast; outline buttons get a ' +
          'page-colored body inside a 2px edge, ghost buttons a light tint inside a dashed edge, ' +
          'links are always underlined, and pressed toggles read as pressed by fill, edge and ' +
          'weight. Default and secondary buttons keep their fills, so every variant stays ' +
          'distinguishable. Open the user menu (top right) to switch it.',
      },
    },
  },
  args: { mode: 'simple', isHighVisibility: true },
  argTypes: {
    mode: { control: 'inline-radio', options: ['simple', 'power'] },
  },
};

export default meta;
type Story = StoryObj<typeof HighVisibilityApp>;

/** Simple mode with the mode on. The user menu's new last row switches it. */
export const Simple: Story = {};

/** Power mode with the mode on. */
export const Power: Story = { args: { mode: 'power' } };

/** Every button variant and the other changed controls, with the mode off and on. */
export const ControlsSideBySide: Story = {
  render: () => <HighVisibilitySideBySide />,
  parameters: { layout: 'padded' },
};
