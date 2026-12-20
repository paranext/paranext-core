import { vi } from 'vitest';
import type { installTabBarPressHandlers as realInstallTabBarPressHandlers } from '../platform-dock-layout-tab-bar-press-handlers.util';

/**
 * Mock of platform-dock-layout-tab-bar-press-handlers.util.ts. Every test that renders the dock
 * layout mocks this module with `vi.mock(path)` and no factory, so this file is the one place to
 * update when the module's exports change.
 */
export const installTabBarPressHandlers = vi.fn<typeof realInstallTabBarPressHandlers>();
