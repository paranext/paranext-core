// THROWAWAY SPIKE: the real rc-dock 3.3.2 (patched `es/` build, as webpack bundles it) in the
// source window, to confirm rc-dock's own drag ends (addDragStateListener(null)) when the release
// happens outside the window. Bundle: esbuild rcdock-probe.jsx --bundle --outfile=rcdock-probe.js
import React from 'react';
import { createRoot } from 'react-dom/client';
import { DockLayout } from 'rc-dock/es';
import { addDragStateListener } from 'rc-dock/es/dragdrop/DragManager';
import 'rc-dock/dist/rc-dock.css';

const role = 'source';
addDragStateListener((scope) => {
  window.spike.log(role, 'rcdock-drag-state', { scope: scope === null ? null : String(scope) });
  if (scope !== null) window.spike.dragBegin({ screenX: -1, screenY: -1, via: 'rc-dock' });
  else window.spike.dragEnd({ reason: 'rc-dock-null' });
});
for (const t of ['mousedown', 'mouseup'])
  document.addEventListener(
    t,
    (e) =>
      window.spike.log(role, `doc-${t}`, {
        sx: e.screenX,
        sy: e.screenY,
        target: e.target.className,
      }),
    true,
  );

const tab = (id) => ({
  id,
  title: id,
  content: <div style={{ padding: 20 }}>content {id}</div>,
  group: 'g',
});
const layout = {
  dockbox: { mode: 'horizontal', children: [{ id: 'panel1', tabs: [tab('tabA'), tab('tabB')] }] },
};
createRoot(document.getElementById('root')).render(
  <DockLayout
    defaultLayout={layout}
    groups={{ g: { floatable: false } }}
    dropMode="edge"
    style={{ position: 'absolute', inset: 0 }}
  />,
);
window.spike.log(role, 'loaded', { rcdock: true });
