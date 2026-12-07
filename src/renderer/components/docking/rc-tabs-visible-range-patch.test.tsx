// @vitest-environment jsdom
import { readFileSync } from 'fs';
import path from 'path';
import { cleanup, render, waitFor } from '@testing-library/react';
import Tabs, { TabPane } from 'rc-tabs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Pins the rc-tabs patch (`patches/rc-tabs+11.16.1.patch`) against the real rc-tabs, the build
 * vitest loads (`lib/`; the patch edits `es/`, which webpack bundles, the same way): a tab outside
 * the bar's visible range is marked `dock-tab-outside-range`, at either end, so the app can hide it
 * there. jsdom has no layout, so the widths and offsets rc-tabs reads are stubbed per element
 * class.
 */

const TAB_WIDTH = 200;

/** Widths the stubbed layout reports, by element class */
let layout: { wrap: number; list: number; tab: number };

const originalOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
const originalOffsetLeft = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetLeft');

beforeEach(() => {
  layout = { wrap: 300, list: 3 * TAB_WIDTH, tab: TAB_WIDTH };
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      const { classList } = this;
      if (classList.contains('dock-nav-wrap')) return layout.wrap;
      if (classList.contains('dock-nav-list')) return layout.list;
      if (classList.contains('dock-tab')) return layout.tab;
      return 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetLeft', {
    configurable: true,
    get(this: HTMLElement) {
      if (!this.classList.contains('dock-tab') || !this.parentElement) return 0;
      const tabs = Array.from(this.parentElement.children).filter((child) =>
        child.classList.contains('dock-tab'),
      );
      return tabs.indexOf(this) * layout.tab;
    },
  });
});

afterEach(() => {
  cleanup();
  if (originalOffsetWidth)
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', originalOffsetWidth);
  if (originalOffsetLeft)
    Object.defineProperty(HTMLElement.prototype, 'offsetLeft', originalOffsetLeft);
});

function tabsTree(activeKey: string) {
  return (
    <Tabs prefixCls="dock" activeKey={activeKey}>
      {['a', 'b', 'c'].map((key) => (
        <TabPane tab={`Tab ${key}`} key={key}>
          {key}
        </TabPane>
      ))}
    </Tabs>
  );
}

/** The keys of the tabs marked outside the visible range, in order */
function outsideTabs(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.dock-nav-list .dock-tab'))
    .filter((tab) => tab.classList.contains('dock-tab-outside-range'))
    .map((tab) => tab.textContent ?? '');
}

describe('rc-tabs visible-range patch', () => {
  it('marks the tabs that do not wholly fit in the bar, the cut-off one included', async () => {
    const { container } = render(tabsTree('a'));

    // A 300px bar shows tab a (0–200); b (200–400) is cut off and c (400–600) is past the end
    await waitFor(() => expect(outsideTabs(container)).toEqual(['Tab b', 'Tab c']));
  });

  it('marks no tab once every tab fits in the bar again', async () => {
    const { container, rerender } = render(tabsTree('a'));
    await waitFor(() => expect(outsideTabs(container)).toEqual(['Tab b', 'Tab c']));

    // rc-tabs re-measures when the active tab changes
    layout.wrap = 900;
    rerender(tabsTree('b'));

    await waitFor(() => expect(outsideTabs(container)).toEqual([]));
  });

  it('never marks the active tab, even when the bar is narrower than it', async () => {
    layout.wrap = 150;
    const { container } = render(tabsTree('c'));

    await waitFor(() => expect(outsideTabs(container)).toEqual(['Tab a', 'Tab b']));
  });

  it('carries the same mark in the build webpack bundles (`es/`) as in the one vitest loads', () => {
    const builds = ['es', 'lib'].map((build) =>
      readFileSync(
        path.join(process.cwd(), 'node_modules', 'rc-tabs', build, 'TabNavList', 'index.js'),
        'utf8',
      ),
    );
    builds.forEach((source) =>
      expect(source).toContain(
        'outsideRange: key !== activeKey && (i < visibleStart || i > visibleEnd)',
      ),
    );
    const tabNodes = ['es', 'lib'].map((build) =>
      readFileSync(
        path.join(process.cwd(), 'node_modules', 'rc-tabs', build, 'TabNavList', 'TabNode.js'),
        'utf8',
      ),
    );
    tabNodes.forEach((source) => expect(source).toContain('"-outside-range"), outsideRange)'));
  });
});
