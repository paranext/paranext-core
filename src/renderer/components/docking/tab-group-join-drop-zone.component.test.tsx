import { act, render } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DockContext, DragState, PanelData } from 'rc-dock';
import {
  TAB_GROUP_JOIN_DROP_ZONE_CLASS,
  TAB_GROUP_JOIN_DROP_ZONE_FRAME_CLASS,
  TabGroupJoinDropZone,
} from './tab-group-join-drop-zone.component';
import { SPLIT_BAND_FRACTION, SPLIT_BAND_MAX_DEPTH } from './tab-group-drop-region.util';
import {
  createDockContext,
  createDragState,
  createPanel,
  createTab,
  DOCK_ID,
  OTHER_GROUP,
  resetDragStateStore,
} from './__tests__/rc-dock.test-utils';

interface MockDragDropDivProps {
  className?: string;
  onDragOverT?: (state: DragState) => void;
  onDragLeaveT?: (state: DragState) => void;
  onDropT?: (state: DragState) => unknown;
}

// Captures the handlers the zone passes to `DragDropDiv`, so tests drive them directly instead of
// simulating mouse events through rc-dock's DragManager. `DragState` stays real, so seeded drag data
// is read back through rc-dock's own store.
const mockDragDropDivProps = vi.fn<(props: MockDragDropDivProps) => void>();
const addDragStateListenerMock = vi.fn<(callback: (scope: unknown) => void) => void>();
const removeDragStateListenerMock = vi.fn<(callback: (scope: unknown) => void) => void>();

vi.mock('rc-dock', async () => {
  const actual = await vi.importActual<object>('rc-dock');
  return {
    ...actual,
    addDragStateListener: (callback: (scope: unknown) => void) =>
      addDragStateListenerMock(callback),
    removeDragStateListener: (callback: (scope: unknown) => void) =>
      removeDragStateListenerMock(callback),
    DragDropDiv: ({ className, onDragOverT, onDragLeaveT, onDropT }: MockDragDropDivProps) => {
      mockDragDropDivProps({ className, onDragOverT, onDragLeaveT, onDropT });
      return <div className={className} />;
    },
  };
});

function getHandlers(): MockDragDropDivProps {
  const lastCall = mockDragDropDivProps.mock.calls.at(-1);
  if (!lastCall) throw new Error('DragDropDiv was not rendered');
  return lastCall[0];
}

function getDragStateListener(): (scope: unknown) => void {
  const lastCall = addDragStateListenerMock.mock.calls.at(-1);
  if (!lastCall) throw new Error('addDragStateListener was not called');
  return lastCall[0];
}

/**
 * A dock root holding a `.dock-panel` for `panel`, as rc-dock renders it, plus a second panel the
 * zone must not mount into. The zone itself renders where `panelExtra` would put it: elsewhere.
 */
function renderZone(panel: PanelData, contextOverrides: Partial<DockContext> = {}) {
  const root = document.createElement('div');
  root.className = 'dock-layout';
  const panelElement = document.createElement('div');
  panelElement.className = 'dock-panel dock-style-platform-bible';
  panelElement.dataset.dockid = panel.id;
  const otherPanelElement = document.createElement('div');
  otherPanelElement.className = 'dock-panel dock-style-platform-bible';
  otherPanelElement.dataset.dockid = 'some-other-panel';
  root.append(otherPanelElement, panelElement);
  document.body.append(root);

  const context = createDockContext({ getRootElement: vi.fn(() => root), ...contextOverrides });
  const result = render(<TabGroupJoinDropZone panelData={panel} context={context} />);
  return { ...result, context, root, panelElement, otherPanelElement };
}

/** Starts a drag carrying `data`, as rc-dock does: data first, then the drag-state listeners. */
function startDrag(data: Record<string, unknown> | undefined) {
  const state = createDragState(data);
  act(() => getDragStateListener()(DOCK_ID));
  return state;
}

function endDrag() {
  // rc-dock calls the listeners with `null` at drag end.
  // eslint-disable-next-line no-null/no-null
  act(() => getDragStateListener()(null));
}

describe('TabGroupJoinDropZone', () => {
  beforeEach(() => {
    mockDragDropDivProps.mockClear();
    addDragStateListenerMock.mockClear();
    removeDragStateListenerMock.mockClear();
    resetDragStateStore();
  });
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('mounts nothing outside a drag', () => {
    const { container, root } = renderZone(createPanel());
    expect(container).toBeEmptyDOMElement();
    expect(root.querySelector(`.${TAB_GROUP_JOIN_DROP_ZONE_FRAME_CLASS}`)).toBeNull();
  });

  it('during a tab drag, mounts its frame and zone inside its own tab group, with the band sizing', () => {
    const { panelElement, otherPanelElement } = renderZone(createPanel());
    startDrag({ tab: createTab({ id: 'dragged' }) });

    const frame = panelElement.querySelector<HTMLElement>(
      `:scope > .${TAB_GROUP_JOIN_DROP_ZONE_FRAME_CLASS}`,
    );
    expect(frame).not.toBeNull();
    expect(frame?.querySelector(`.${TAB_GROUP_JOIN_DROP_ZONE_CLASS}`)).not.toBeNull();
    expect(frame?.style.getPropertyValue('--split-band-fraction')).toBe(`${SPLIT_BAND_FRACTION}`);
    expect(frame?.style.getPropertyValue('--split-band-max-depth')).toBe(
      `${SPLIT_BAND_MAX_DEPTH}px`,
    );
    expect(otherPanelElement).toBeEmptyDOMElement();
  });

  it('mounts during a tab group drag too', () => {
    const { panelElement } = renderZone(createPanel());
    startDrag({ panel: createPanel({ id: 'dragged-panel' }) });
    expect(panelElement.querySelector(`.${TAB_GROUP_JOIN_DROP_ZONE_CLASS}`)).not.toBeNull();
  });

  it('mounts nothing for a drag carrying no tab or tab group (a divider drag)', () => {
    const { panelElement } = renderZone(createPanel());
    startDrag({ divider: true });
    expect(panelElement).toBeEmptyDOMElement();
  });

  it('unmounts at drag end and clears its indicator', () => {
    const { panelElement, context } = renderZone(createPanel());
    const state = startDrag({ tab: createTab({ id: 'dragged' }) });
    getHandlers().onDragOverT?.(state);
    vi.mocked(context.setDropRect).mockClear();

    endDrag();

    expect(panelElement).toBeEmptyDOMElement();
    // rc-dock's own clearing contract passes `null`.
    // eslint-disable-next-line no-null/no-null
    expect(context.setDropRect).toHaveBeenCalledWith(null, 'remove', expect.anything());
  });

  it('claims the drop with the indicator over the whole tab group, then joins it with middle', () => {
    const panel = createPanel({ tabs: [createTab({ id: 'resident' })] });
    const { panelElement, context } = renderZone(panel);
    const tab = createTab({ id: 'dragged' });
    const state = startDrag({ tab });
    const accept = vi.spyOn(state, 'accept');

    getHandlers().onDragOverT?.(state);
    expect(context.setDropRect).toHaveBeenCalledWith(panelElement, 'middle', expect.anything());
    expect(accept).toHaveBeenCalledWith('');

    getHandlers().onDropT?.(state);
    expect(context.dockMove).toHaveBeenCalledWith(tab, panel, 'middle');
  });

  it('clears its indicator on drag leave, with the same source it claimed it with', () => {
    const { context } = renderZone(createPanel());
    const state = startDrag({ tab: createTab({ id: 'dragged' }) });
    getHandlers().onDragOverT?.(state);
    const claimSource = vi.mocked(context.setDropRect).mock.calls[0][2];

    getHandlers().onDragLeaveT?.(state);
    // rc-dock's own clearing contract passes `null`.
    // eslint-disable-next-line no-null/no-null
    expect(context.setDropRect).toHaveBeenLastCalledWith(null, 'remove', claimSource);
  });

  it.each<[string, () => { data: Record<string, unknown>; target: PanelData }]>([
    [
      'a tab from another group',
      () => ({
        data: { tab: createTab({ id: 'dragged', group: OTHER_GROUP }) },
        target: createPanel(),
      }),
    ],
    [
      'the only tab of this tab group (dropping it would change nothing)',
      () => {
        const target = createPanel();
        const tab = createTab({ id: 'only', parent: target });
        target.tabs = [tab];
        return { data: { tab }, target };
      },
    ],
    ['this tab group itself', () => ({ data: { panel: createPanel() }, target: createPanel() })],
  ])('rejects %s: no indicator, and a release does nothing', (_, makeCase) => {
    const { data, target } = makeCase();
    const { context } = renderZone(target);
    const state = startDrag(data);
    const reject = vi.spyOn(state, 'reject');

    getHandlers().onDragOverT?.(state);
    expect(reject).toHaveBeenCalled();
    expect(context.setDropRect).not.toHaveBeenCalled();

    getHandlers().onDropT?.(state);
    expect(context.dockMove).not.toHaveBeenCalled();
  });

  it('offers no drop for a tab over its own tab group, even one the tab bar would move to the end', () => {
    const panel = createPanel();
    const dragged = createTab({ id: 'dragged', parent: panel });
    panel.tabs = [dragged, createTab({ id: 'other', parent: panel })];
    const { context } = renderZone(panel);
    const state = startDrag({ tab: dragged });
    const reject = vi.spyOn(state, 'reject');

    getHandlers().onDragOverT?.(state);
    expect(reject).toHaveBeenCalled();
    expect(context.setDropRect).not.toHaveBeenCalled();

    getHandlers().onDropT?.(state);
    expect(context.dockMove).not.toHaveBeenCalled();
  });

  it('joins a tab that belongs to another tab group', () => {
    const panel = createPanel({ id: 'target' });
    const otherPanel = createPanel({ id: 'source' });
    const dragged = createTab({ id: 'dragged', parent: otherPanel });
    otherPanel.tabs = [dragged, createTab({ id: 'stays', parent: otherPanel })];
    const { context } = renderZone(panel);
    const state = startDrag({ tab: dragged });

    getHandlers().onDragOverT?.(state);
    expect(context.setDropRect).toHaveBeenCalled();
    getHandlers().onDropT?.(state);
    expect(context.dockMove).toHaveBeenCalledWith(dragged, panel, 'middle');
  });

  it('refuses a floating tab group being moved, so moving a float never docks it', () => {
    const float = createPanel({ id: 'float', parent: { mode: 'float', children: [] } });
    float.tabs = [createTab({ id: 'in-float', parent: float })];
    const { context } = renderZone(createPanel({ id: 'target' }));
    const state = startDrag({ panel: float });
    const reject = vi.spyOn(state, 'reject');

    getHandlers().onDragOverT?.(state);
    expect(reject).toHaveBeenCalled();
    expect(context.setDropRect).not.toHaveBeenCalled();
    getHandlers().onDropT?.(state);
    expect(context.dockMove).not.toHaveBeenCalled();
  });

  it('joins a docked tab group dragged by its tab bar', () => {
    const docked = createPanel({ id: 'docked', parent: { mode: 'horizontal', children: [] } });
    docked.tabs = [createTab({ id: 'in-docked', parent: docked })];
    const target = createPanel({ id: 'target' });
    const { context } = renderZone(target);
    const state = startDrag({ panel: docked });

    getHandlers().onDragOverT?.(state);
    expect(context.setDropRect).toHaveBeenCalled();
    getHandlers().onDropT?.(state);
    expect(context.dockMove).toHaveBeenCalledWith(docked, target, 'middle');
  });

  it('follows its tab group into a new element when rc-dock replaces it mid-drag', () => {
    const panel = createPanel();
    const { root, panelElement, context, rerender } = renderZone(panel);
    startDrag({ tab: createTab({ id: 'dragged' }) });
    expect(panelElement.querySelector(`.${TAB_GROUP_JOIN_DROP_ZONE_CLASS}`)).not.toBeNull();

    // A layout change: rc-dock renders the same tab group into a new element, and `panelExtra`
    // re-renders with a fresh `panelData` object.
    const replacement = document.createElement('div');
    replacement.className = panelElement.className;
    replacement.dataset.dockid = panel.id;
    panelElement.replaceWith(replacement);
    rerender(<TabGroupJoinDropZone panelData={{ ...panel }} context={context} />);

    expect(root.contains(panelElement)).toBe(false);
    expect(replacement.querySelector(`.${TAB_GROUP_JOIN_DROP_ZONE_CLASS}`)).not.toBeNull();
  });

  it('mounts nothing when its tab group is not in the layout', () => {
    const { root } = renderZone(createPanel({ id: 'not-rendered' }), {});
    root
      .querySelectorAll('.dock-panel')
      .forEach((element) => element.removeAttribute('data-dockid'));
    startDrag({ tab: createTab({ id: 'dragged' }) });
    expect(root.querySelector(`.${TAB_GROUP_JOIN_DROP_ZONE_FRAME_CLASS}`)).toBeNull();
  });

  it('stops listening when unmounted', () => {
    const { unmount } = renderZone(createPanel());
    const listener = getDragStateListener();
    unmount();
    expect(removeDragStateListenerMock).toHaveBeenCalledWith(listener);
  });
});
