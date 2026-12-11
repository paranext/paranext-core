import { ForwardedRef, forwardRef, useImperativeHandle } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import DockLayout, { DropDirection, LayoutBase } from 'rc-dock';
import { instance, mock, when } from 'ts-mockito';
import { logger } from '@shared/services/logger.service';

// The same file-level stubs `platform-dock-layout.component.test.tsx` needs to import the component
vi.mock('@shared/services/logger.service');
vi.mock('@renderer/services/theme.service', () => ({
  __esModule: true,
  localThemeService: {},
}));
vi.mock('@renderer/hooks/use-is-power-mode.hook', () => ({
  useIsPowerMode: () => false,
}));
vi.mock('@renderer/components/docking/window-label.util', () => ({
  updateWindowTitle: vi.fn(),
}));
vi.mock('@renderer/services/dialog.service-shard', () => ({
  hasDialogRequest: () => false,
  resolveDialogRequest: vi.fn(),
}));
vi.mock('@renderer/components/docking/platform-dock-layout-middle-click-handlers.util', () => ({
  installMiddleClickTabBarHandlers: vi.fn(),
}));

// What the component hands the service once its docked area has emptied is what these tests check
const mocks = vi.hoisted(() => ({
  handleDockedAreaEmptied: vi.fn<(layout: unknown) => Promise<void>>(),
}));
vi.mock('@renderer/services/web-view.service-shard', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@renderer/services/web-view.service-shard')>()),
  registerDockLayout: () => () => true,
  handleDockedAreaEmptied: mocks.handleDockedAreaEmptied,
}));

type OnLayoutChange = (
  layout: LayoutBase,
  currentTabId?: string,
  direction?: DropDirection,
) => void;

// Stands in for rc-dock's own `DockLayout`, keeping the change handler the component gives it
let mockDockLayoutInstance: DockLayout;
let reportLayoutChange: OnLayoutChange | undefined;
vi.mock('@renderer/components/docking/dock-layout-wrapper.component', () => ({
  DockLayoutWrapper: forwardRef<DockLayout, { onLayoutChange: OnLayoutChange }>(
    ({ onLayoutChange }, ref: ForwardedRef<DockLayout>) => {
      useImperativeHandle(ref, () => mockDockLayoutInstance);
      reportLayoutChange = onLayoutChange;
      return undefined;
    },
  ),
}));

// Imported after the mocks above so `vi.mock` hoisting wires them up first
// eslint-disable-next-line import/first
import { PlatformDockLayout } from './platform-dock-layout.component';

/** A layout whose docked area holds `dockedTabIds`, with one floating tab beside it */
function layoutWithDockedTabs(dockedTabIds: string[]): LayoutBase {
  return {
    dockbox: {
      mode: 'horizontal',
      children: [{ id: 'docked', tabs: dockedTabIds.map((id) => ({ id })) }],
    },
    floatbox: {
      mode: 'float',
      children: [{ id: 'float', tabs: [{ id: 'floating' }], x: 0, y: 0, w: 100, h: 100 }],
    },
  };
}

describe('PlatformDockLayout hands an emptied docked area to the web view service', () => {
  beforeEach(() => {
    vi.spyOn(logger, 'error');
    mocks.handleDockedAreaEmptied.mockReset();
    mocks.handleDockedAreaEmptied.mockResolvedValue(undefined);
    reportLayoutChange = undefined;
    const localMockDockLayout = mock(DockLayout);
    // Mounting reads the layout to name the window; an empty one is all that read needs. `find`
    // answers nothing, so the dock shows no tab before or after the change
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    when(localMockDockLayout.getLayout()).thenReturn({
      dockbox: { mode: 'horizontal', children: [] },
      floatbox: { mode: 'float', children: [] },
    } as ReturnType<DockLayout['getLayout']>);
    mockDockLayoutInstance = instance(localMockDockLayout);
    render(<PlatformDockLayout />);
  });

  afterEach(() => {
    vi.mocked(logger.error).mockRestore();
    cleanup();
  });

  /** Report a change to the component as rc-dock does, and let its deferred answer settle */
  async function changeLayout(layout: LayoutBase, direction: DropDirection) {
    if (!reportLayoutChange) throw new Error('PlatformDockLayout gave the dock no change handler');
    reportLayoutChange(layout, 'closed-tab', direction);
    // The answer comes a microtask after the change; wait past it
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
  }

  it('reports the layout changed to when closing a tab leaves the docked area empty', async () => {
    const layout = layoutWithDockedTabs([]);
    await changeLayout(layout, 'remove');
    expect(mocks.handleDockedAreaEmptied).toHaveBeenCalledExactlyOnceWith(layout);
  });

  it('reports nothing when closing a tab leaves another tab docked', async () => {
    await changeLayout(layoutWithDockedTabs(['still-docked']), 'remove');
    expect(mocks.handleDockedAreaEmptied).not.toHaveBeenCalled();
  });

  it('logs a failed handoff with the change that caused it, rather than leaving it unhandled', async () => {
    mocks.handleDockedAreaEmptied.mockRejectedValue(new Error('no Home today'));

    await changeLayout(layoutWithDockedTabs([]), 'remove');

    expect(logger.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/closed-tab.*remove.*no Home today/s),
    );
  });
});
