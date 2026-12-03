// THROWAWAY SPIKE for design §6.4 (cross-window tab drag). Never merged.
// Run: electron spike/cross-window-drag [--cover] [--no-ghost]
// Env: SPIKE_LOG=<file> (JSON lines), SPIKE_POLL_MS (default 16)
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const fs = require('fs');
const path = require('path');

const isCover = process.argv.includes('--cover');
const useGhost = !process.argv.includes('--no-ghost');
const logFile =
  process.env.SPIKE_LOG ??
  path.join(app.getPath('temp'), `spike-${isCover ? 'cover' : 'main'}.jsonl`);
const pollMs = Number(process.env.SPIKE_POLL_MS ?? 16);
const t0 = performance.now();

function log(source, event, data = {}) {
  const line = JSON.stringify({ t: +(performance.now() - t0).toFixed(1), source, event, ...data });
  fs.appendFileSync(logFile, `${line}\n`);
}

if (isCover) {
  // A separate process = "another application" for the occlusion probe.
  app.whenReady().then(() => {
    const [x, y, w, h] = (process.env.SPIKE_COVER_BOUNDS ?? '760,140,300,250')
      .split(',')
      .map(Number);
    const win = new BrowserWindow({
      x,
      y,
      width: w,
      height: h,
      title: 'COVER (other app)',
      alwaysOnTop: true,
      backgroundColor: '#cc3333',
      webPreferences: { preload: path.join(__dirname, 'preload.js') },
    });
    // Instrumented too: a release that escapes the source's capture would land here.
    ipcMain.on('spike-log', (e, role, event, data) => log(role, event, data));
    win.loadFile(path.join(__dirname, 'index.html'), { query: { role: 'cover' } });
    log('cover', 'ready', { bounds: win.getBounds() });
  });
} else {
  /** @type {Record<string, BrowserWindow>} */
  const windows = {};
  let ghost;
  let poll;
  let dragging = false;
  let probe; // { until, events: [] }
  let dragCount = 0;
  let ghostFromRenderer = false;
  const rendererGhostDrags = (process.env.SPIKE_RENDERER_GHOST_DRAGS ?? '').split(',').map(Number);

  function windowAt(point) {
    // D9 stand-in: any app window whose bounds contain the point (ghost excluded).
    return Object.entries(windows)
      .filter(([, w]) => !w.isDestroyed())
      .filter(([, w]) => {
        const b = w.getBounds();
        return (
          point.x >= b.x && point.x < b.x + b.width && point.y >= b.y && point.y < b.y + b.height
        );
      })
      .map(([name]) => name);
  }

  function makeWindow(name, x, y) {
    const win = new BrowserWindow({
      x,
      y,
      width: 500,
      height: 380,
      title: name.toUpperCase(),
      webPreferences: { preload: path.join(__dirname, 'preload.js') },
    });
    win.webContents.on('console-message', (event) =>
      log(`console:${name}`, event.level, { message: event.message }),
    );
    const page = name === 'source' && process.env.SPIKE_RCDOCK ? 'rcdock.html' : 'index.html';
    win.loadFile(path.join(__dirname, page), { query: { role: name } });
    for (const ev of ['focus', 'blur', 'move']) win.on(ev, () => log(`main:${name}`, `bw-${ev}`));
    windows[name] = win;
    return win;
  }

  function startPoll() {
    let last;
    let ticks = 0;
    let maxGap = 0;
    let prev = performance.now();
    poll = setInterval(() => {
      const now = performance.now();
      maxGap = Math.max(maxGap, now - prev);
      prev = now;
      ticks += 1;
      const p = screen.getCursorScreenPoint();
      if (!last || last.x !== p.x || last.y !== p.y) {
        const s0 = performance.now();
        if (ghost && !ghostFromRenderer) ghost.setPosition(p.x + 14, p.y + 14);
        const setPosMs = performance.now() - s0;
        log('main', 'cursor', { p, over: windowAt(p), setPosMs: +setPosMs.toFixed(2) });
        last = p;
      }
    }, pollMs);
    poll.stats = () => ({ ticks, maxGap: +maxGap.toFixed(1) });
  }

  function stopPoll() {
    if (!poll) return;
    log('main', 'poll-stats', poll.stats());
    clearInterval(poll);
    poll = undefined;
  }

  ipcMain.on('spike-log', (e, role, event, data) => {
    log(role, event, data);
    if (ghostFromRenderer && dragging && role === 'source' && event === 'mousemove')
      ghost.setPosition(data.sx + 14, data.sy + 14);
    if (probe && role !== 'source' && performance.now() <= probe.until)
      probe.events.push({ role, event, dt: +(performance.now() - probe.start).toFixed(1) });
  });

  ipcMain.on('drag-begin', (e, data) => {
    dragging = true;
    dragCount += 1;
    ghostFromRenderer = rendererGhostDrags.includes(dragCount);
    log('main', 'drag-begin', {
      ...data,
      dragCount,
      ghostFromRenderer,
      cursor: screen.getCursorScreenPoint(),
    });
    if (useGhost) {
      ghost.setPosition(data.screenX + 14, data.screenY + 14);
      ghost.showInactive();
    }
    startPoll();
    // Focus-loss probe (§6.4 q4), app-driven: focus another window mid-drag.
    const blurAfter = Number(process.env.SPIKE_BLUR_AFTER_MS ?? 0);
    if (blurAfter)
      setTimeout(() => {
        log('main', 'forcing-focus', { to: 'target' });
        windows.target.focus();
      }, blurAfter);
  });

  ipcMain.on('drag-end', (e, data) => {
    if (!dragging) return;
    dragging = false;
    stopPoll();
    if (ghost) ghost.hide();
    const p = screen.getCursorScreenPoint();
    const over = windowAt(p);
    log('main', 'drag-end', { ...data, cursor: p, over });
    // Occlusion probe (§6.4 q3): does a window under the release point get a pointer event
    // within 100 ms without further movement?
    probe = { start: performance.now(), until: performance.now() + 150, events: [] };
    setTimeout(() => {
      log('main', 'probe-result', { over, events: probe.events });
      probe = undefined;
    }, 160);
  });

  app.whenReady().then(() => {
    log('main', 'ready', {
      platform: process.platform,
      ozone: app.commandLine.getSwitchValue('ozone-platform') || '(default)',
      sessionType: process.env.XDG_SESSION_TYPE,
      wayland: process.env.WAYLAND_DISPLAY,
      displays: screen
        .getAllDisplays()
        .map((d) => ({ id: d.id, bounds: d.bounds, workArea: d.workArea, scale: d.scaleFactor })),
    });
    makeWindow('source', 100, 100);
    let [targetX, targetY] = (process.env.SPIKE_TARGET_POS ?? '700,100').split(',').map(Number);
    const second = screen.getAllDisplays().find((d) => d.id !== screen.getPrimaryDisplay().id);
    if (process.env.SPIKE_TARGET_ON_SECOND && second) {
      targetX = second.workArea.x + Math.round(second.workArea.width / 2) - 250;
      targetY = second.workArea.y + Math.round(second.workArea.height / 2) - 190;
    }
    makeWindow('target', targetX, targetY);
    if (useGhost) {
      ghost = new BrowserWindow({
        width: 180,
        height: 30,
        frame: false,
        focusable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        resizable: false,
        show: false,
        hasShadow: false,
        webPreferences: { preload: path.join(__dirname, 'preload.js') },
      });
      ghost.setIgnoreMouseEvents(true);
      ghost.setAlwaysOnTop(true, 'screen-saver');
      if (process.env.SPIKE_GHOST_ONLY)
        ghost.webContents.once('did-finish-load', () => {
          ghost.setPosition(300, 300);
          ghost.showInactive();
          log('main', 'ghost-shown', {
            focused: BrowserWindow.getFocusedWindow()?.getTitle() ?? null,
          });
        });
      ghost.loadURL(
        'data:text/html,<title>SPIKE-GHOST</title><body style="margin:0;background:%23335;color:white;font:13px sans-serif;padding:6px;opacity:.9">⧉ Genesis 1 (ghost)</body>',
      );
    }
    setInterval(() => {
      for (const [name, w] of Object.entries(windows))
        if (!w.isDestroyed())
          log(`main:${name}`, 'bounds', { b: w.getBounds(), cb: w.getContentBounds() });
    }, 5000).unref();
    for (const [name, w] of Object.entries(windows))
      w.webContents.once('did-finish-load', () =>
        log(`main:${name}`, 'bounds', { b: w.getBounds(), cb: w.getContentBounds() }),
      );
  });

  app.on('window-all-closed', () => app.quit());
}
