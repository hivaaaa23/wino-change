import {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  powerMonitor,
  globalShortcut,
  nativeTheme,
  shell,
} from 'electron';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { setupTray, destroyTray, updateTrayClickThrough, refreshTrayLanguage } from './tray';
import { setMainLang, t } from './strings';
import { loadStoredData, saveStoredData } from './storage';
import { showWindowsNotification } from './notifications';
import { startFullscreenWatcher, stopFullscreenWatcher } from './fullscreenWatcher';
import { startActiveWindowWatcher, stopActiveWindowWatcher } from './activeWindowWatcher';

let mainWindow: BrowserWindow | null = null;
let registeredHotkey: string | null = null;
let isSnapping = false;
let isDraggingWindow = false;
let dragStartBounds: { x: number; y: number; width: number; height: number } | null = null;

const isDev = process.env.NODE_ENV !== 'production' && !app.isPackaged;

function normalizeAccelerator(shortcut: string): string {
  return shortcut
    .trim()
    .replace(/\bCtrl\b/gi, 'CommandOrControl')
    .replace(/\s+/g, '');
}

let isQuitting = false;
let autoHiddenByFullscreen = false;

function notifyVisibility(visible: boolean) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tray:visibility-change', visible);
  }
}

// Always bring Wino back, even if the window was hidden, minimized or (by accident) destroyed.
export function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  autoHiddenByFullscreen = false;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  const stored = loadStoredData();
  if (stored.settings?.alwaysOnTop ?? true) {
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
  }
  mainWindow.moveTop();
  mainWindow.focus();
  notifyVisibility(true);
}

// We HIDE (not minimize): transparent frameless windows on Windows often fail to restore from minimize.
export function hideMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.hide();
}

export function toggleMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    hideMainWindow();
  } else {
    showMainWindow();
  }
}

function syncTransparentSurface() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    mainWindow.setBackgroundColor('#00000000');
    const b = mainWindow.getBounds();
    mainWindow.setBounds({ x: b.x, y: b.y, width: b.width + 1, height: b.height });
    mainWindow.setBounds(b);
    mainWindow.webContents.invalidate();
  } catch {
    // ignore
  }
}

// After sleep / screen lock / monitor change, Windows can leave a transparent window
// "stuck" with a red or black frame (the GPU surface is lost). Force Windows to repaint it.
function refreshWindowRendering() {
  const run = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      syncTransparentSurface();
      if (mainWindow.isVisible()) {
        // hide/show makes Windows rebuild the transparent surface from scratch
        mainWindow.hide();
        mainWindow.showInactive();
        if (loadStoredData().settings?.alwaysOnTop ?? true) {
          mainWindow.setAlwaysOnTop(true, 'screen-saver');
        }
      }
    } catch {
      // ignore
    }
  };
  setTimeout(run, 1200);
  setTimeout(run, 4000); // second pass: some GPUs need more time to wake up
}

function snapAndSavePosition() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayMatching(bounds);
  const wa = display.workArea;
  const data = loadStoredData();

  let nextX = bounds.x;
  let nextY = bounds.y;

  if (data.settings?.edgeSnapping !== false) {
    const snapThreshold = 22;
    if (Math.abs(bounds.x - wa.x) < snapThreshold) {
      nextX = wa.x;
    } else if (Math.abs(bounds.x + bounds.width - (wa.x + wa.width)) < snapThreshold) {
      nextX = wa.x + wa.width - bounds.width;
    }
    if (Math.abs(bounds.y - wa.y) < snapThreshold) {
      nextY = wa.y;
    } else if (Math.abs(bounds.y + bounds.height - (wa.y + wa.height)) < snapThreshold) {
      nextY = wa.y + wa.height - bounds.height;
    }
    if (nextX !== bounds.x || nextY !== bounds.y) {
      isSnapping = true;
      mainWindow.setBounds({
        x: Math.round(nextX),
        y: Math.round(nextY),
        width: bounds.width,
        height: bounds.height,
      });
      setTimeout(() => {
        isSnapping = false;
      }, 60);
    }
  }

  data.settings = {
    ...(data.settings || {}),
    characterPosition: { x: Math.round(nextX), y: Math.round(nextY) },
  };
  saveStoredData(data);
}

function registerAppHotkey(shortcut: string): boolean {
  try {
    if (registeredHotkey) {
      globalShortcut.unregister(registeredHotkey);
      registeredHotkey = null;
    }
    if (!shortcut || !shortcut.trim()) return true;

    const acc = normalizeAccelerator(shortcut);
    const ok = globalShortcut.register(acc, () => {
      toggleMainWindow();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('hotkey:triggered');
      }
    });

    if (ok) {
      registeredHotkey = acc;
    }
    return ok;
  } catch {
    return false;
  }
}

function setClickThroughState(enabled: boolean) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setIgnoreMouseEvents(enabled, { forward: true });
  }
  updateTrayClickThrough(enabled);
}

function resolveAppIconPath(): string | undefined {
  const resPath = process.resourcesPath || '';
  const candidates = [
    path.join(__dirname, '../build/icon.ico'),
    path.join(__dirname, '../public/favicon.ico'),
    path.join(__dirname, '../public/icon.png'),
    path.join(resPath, 'build/icon.ico'),
    path.join(resPath, 'public/favicon.ico'),
    path.join(resPath, 'public/icon.png'),
    path.join(resPath, 'app.asar.unpacked/build/icon.ico'),
  ];
  return candidates.find((p) => p && fs.existsSync(p));
}

function applyUserTasks() {
  if (process.platform !== 'win32') return;
  app.setUserTasks([
    {
      program: process.execPath,
      arguments: '--show-wino',
      iconPath: process.execPath,
      iconIndex: 0,
      title: t('نمایش وینو'),
      description: t('بازگرداندن وینو روی دسکتاپ'),
    },
    {
      program: process.execPath,
      arguments: '--focus-mode',
      iconPath: process.execPath,
      iconIndex: 0,
      title: t('شروع تایمر مطالعه'),
      description: t('باز کردن تنظیم تایمر مطالعه'),
    },
    {
      program: process.execPath,
      arguments: '--open-settings',
      iconPath: process.execPath,
      iconIndex: 0,
      title: t('تنظیمات'),
      description: t('باز کردن پنجره تنظیمات وینو'),
    },
  ]);
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const wa = primaryDisplay.workArea;

  const stored = loadStoredData();
  const savedPos = stored.settings?.characterPosition;
  const hasValidSavedPos =
    savedPos &&
    typeof savedPos.x === 'number' &&
    typeof savedPos.y === 'number' &&
    (savedPos.x > wa.x + 20 || savedPos.y > wa.y + 20) &&
    savedPos.x < wa.x + wa.width - 80 &&
    savedPos.y < wa.y + wa.height - 80;

  const defaultW = 320;
  const defaultH = 390;
  const defaultX = wa.x + wa.width - defaultW - 16;
  const defaultY = wa.y + wa.height - defaultH - 8;
  const initX = hasValidSavedPos ? savedPos.x : defaultX;
  const initY = hasValidSavedPos ? savedPos.y : defaultY;
  const alwaysOnTop = stored.settings?.alwaysOnTop ?? true;
  const appIconPath = resolveAppIconPath();

  mainWindow = new BrowserWindow({
    width: defaultW,
    height: defaultH,
    x: Math.round(Math.min(Math.max(wa.x, initX), Math.max(wa.x, wa.x + wa.width - defaultW))),
    y: Math.round(Math.min(Math.max(wa.y, initY), Math.max(wa.y, wa.y + wa.height - defaultH))),
    title: 'Wino',
    icon: appIconPath,
    transparent: true,
    frame: false,
    resizable: false,
    show: false,
    alwaysOnTop,
    skipTaskbar: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  if (appIconPath && process.platform === 'win32') {
    try {
      mainWindow.setIcon(appIconPath);
    } catch {
      // ignore if icon could not be bound dynamically
    }
  }

  if (alwaysOnTop) {
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
  }

  if (stored.settings?.clickThroughEnabled) {
    setClickThroughState(true);
  }

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setBackgroundColor('#00000000');
    mainWindow.show();
    mainWindow.moveTop();
    if (process.platform === 'win32') {
      setTimeout(syncTransparentSurface, 400);
      setTimeout(syncTransparentSurface, 1600);
    }
  });

  // Safety fallback in case ready-to-show is delayed on cold Windows startup
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.setBackgroundColor('#00000000');
      mainWindow.show();
      mainWindow.moveTop();
      if (process.platform === 'win32') {
        setTimeout(syncTransparentSurface, 500);
      }
    }
  }, 3000);

  if (isDev) {
    mainWindow.loadURL('http://127.0.0.1:3000');
    mainWindow.webContents.on('did-fail-load', () => {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.loadURL('http://127.0.0.1:3000');
        }
      }, 1000);
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('restore', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tray:visibility-change', true);
    }
  });

  mainWindow.on('show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tray:visibility-change', true);
    }
  });

  mainWindow.webContents.on('render-process-gone', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Native moves (e.g. Win+Arrow): snap + save. Our own drag uses drag-end below.
  mainWindow.on('moved', () => {
    if (isSnapping || isDraggingWindow) return;
    snapAndSavePosition();
  });

  // Closing the window (Alt+F4, taskbar > Close) quits the app completely.
  // (The "hide" button / tray menu still hide it to the tray without quitting.)
  mainWindow.on('close', () => {
    if (!isQuitting) {
      isQuitting = true;
      destroyTray();
      app.quit();
    }
  });

  mainWindow.on('hide', () => {
    notifyVisibility(false);
  });

  // Initialize System Tray
  setupTray(
    mainWindow,
    (enabled) => {
      setClickThroughState(enabled);
    },
    {
      show: showMainWindow,
      hide: hideMainWindow,
      toggle: toggleMainWindow,
      quit: () => {
        isQuitting = true;
        destroyTray();
        app.quit();
      },
    }
  );
}

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    showMainWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (argv.includes('--focus-mode')) {
        mainWindow.webContents.send('tray:mode-change', 'focus');
      }
      if (argv.includes('--open-settings')) {
        mainWindow.webContents.send('tray:open-settings');
      }
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.wino.desktop');

    setMainLang(loadStoredData().settings?.language, app.getLocale());
    applyUserTasks();

    const stored = loadStoredData();
    if (stored.settings?.launchOnStartup) {
      app.setLoginItemSettings({
        openAtLogin: true,
        path: app.getPath('exe'),
      });
    }

    createWindow();

    // While a movie/game/presentation is fullscreen: tell the UI (it silences reminders)
    // and hide the always-on-top character so it never covers the screen.
    startFullscreenWatcher((fullscreen) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      mainWindow.webContents.send('system:fullscreen-change', fullscreen);
      const enabled = loadStoredData().settings?.autoQuietFullscreen !== false;
      if (!enabled) return;
      if (fullscreen && mainWindow.isVisible()) {
        autoHiddenByFullscreen = true;
        hideMainWindow();
      } else if (!fullscreen && autoHiddenByFullscreen) {
        autoHiddenByFullscreen = false;
        mainWindow.showInactive(); // come back without stealing focus
      }
    });

    startActiveWindowWatcher((info) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      mainWindow.webContents.send('system:active-app-change', info);
    });

    // Register global hotkey if configured (default Ctrl+Shift+N)
    const hotkey = stored.settings?.globalHotkey ?? 'Ctrl+Shift+N';
    if (hotkey) {
      registerAppHotkey(hotkey);
    }

    powerMonitor.on('resume', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('power:resume');
      }
      refreshWindowRendering();
    });
    powerMonitor.on('unlock-screen', refreshWindowRendering);
    screen.on('display-metrics-changed', refreshWindowRendering);
    screen.on('display-added', refreshWindowRendering);
    screen.on('display-removed', refreshWindowRendering);

    // If the graphics process crashes (common after sleep), reload the UI instead of staying broken
    app.on('child-process-gone', (_e, details) => {
      if (details.type === 'GPU' && mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.reload();
      }
    });

    nativeTheme.on('updated', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(
          'theme:os-changed',
          nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
        );
      }
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    stopFullscreenWatcher();
    stopActiveWindowWatcher();
    destroyTray();
  });
}

// IPC Handlers
ipcMain.handle('settings:get', async () => {
  return loadStoredData().settings;
});

ipcMain.handle('settings:save', async (_event, partialSettings) => {
  const data = loadStoredData();
  data.settings = { ...(data.settings || {}), ...(partialSettings || {}) };
  return saveStoredData(data);
});

ipcMain.handle('data:get', async () => {
  return loadStoredData();
});

ipcMain.handle('data:save', async (_event, data) => {
  return saveStoredData(data);
});

// Bounds of the small character window, remembered while a panel is open so that
// opening/closing panels (even quickly, e.g. on double-click) never makes the character drift.
let compactBounds: ReturnType<BrowserWindow['getBounds']> | null = null;

ipcMain.handle('window:set-size', (_event, width: number, height: number) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const current = mainWindow.getBounds();
  const isCompact = width <= 330;
  if (!isCompact && !compactBounds) compactBounds = { ...current };
  const ref = compactBounds ?? current;
  const display = screen.getDisplayMatching(ref);
  const wa = display.workArea;

  const targetW = Math.min(Math.round(width), Math.max(280, wa.width - 12));
  const targetH = Math.min(Math.round(height), Math.max(320, wa.height - 12));

  // Keep the bottom-right corner of the compact window anchored
  const anchorRight = ref.x + ref.width;
  const anchorBottom = ref.y + ref.height;
  let nextX = anchorRight - targetW;
  let nextY = anchorBottom - targetH;
  if (isCompact && compactBounds) {
    // back to the small window: restore exactly where it was
    nextX = compactBounds.x;
    nextY = compactBounds.y;
    compactBounds = null;
  } else {
    nextX = Math.max(wa.x, Math.min(nextX, wa.x + wa.width - targetW));
    nextY = Math.max(wa.y, Math.min(nextY, wa.y + wa.height - targetH));
  }

  mainWindow.setBounds({
    x: Math.round(nextX),
    y: Math.round(nextY),
    width: targetW,
    height: targetH,
  });
});

ipcMain.handle('window:set-always-on-top', (_event, flag: boolean) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setAlwaysOnTop(flag, flag ? 'screen-saver' : 'normal');
  }
});

ipcMain.handle('window:set-click-through', (_event, enabled: boolean) => {
  setClickThroughState(Boolean(enabled));
});

// Used by the UI: empty transparent areas let the mouse pass through to the apps behind Wino.
// (Does not touch the tray's "click-through" checkbox.)
ipcMain.handle('window:set-ignore-mouse', (_event, ignore: boolean) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
  }
});

ipcMain.handle('window:minimize-to-taskbar', () => {
  hideMainWindow();
});

ipcMain.handle('window:minimize-to-tray', () => {
  hideMainWindow();
});

ipcMain.handle('window:restore', () => {
  showMainWindow();
});

// --- Custom drag: lets the user grab the 3D character itself and move the window anywhere ---
ipcMain.handle('window:drag-start', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  isDraggingWindow = true;
  dragStartBounds = mainWindow.getBounds();
  return { x: dragStartBounds.x, y: dragStartBounds.y };
});

ipcMain.on('window:drag-move', (_event, dx: number, dy: number) => {
  if (!mainWindow || mainWindow.isDestroyed() || !dragStartBounds) return;
  // setBounds with a fixed width/height avoids window growing on high-DPI monitors
  mainWindow.setBounds({
    x: Math.round(dragStartBounds.x + dx),
    y: Math.round(dragStartBounds.y + dy),
    width: dragStartBounds.width,
    height: dragStartBounds.height,
  });
});

ipcMain.handle('window:drag-end', () => {
  compactBounds = null;
  isDraggingWindow = false;
  dragStartBounds = null;
  snapAndSavePosition();
});

ipcMain.handle('hotkey:set', (_event, shortcut: string) => {
  return registerAppHotkey(shortcut);
});

ipcMain.handle('app:set-language', (_event, lang: string) => {
  setMainLang(lang, app.getLocale());
  refreshTrayLanguage();
  applyUserTasks();
  return true;
});

ipcMain.handle('displays:list', () => {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, idx) => ({
    id: d.id,
    label: d.label || `${t('نمایشگر')} ${idx + 1}`,
    bounds: d.workArea,
    isPrimary: d.id === primaryId,
  }));
});

ipcMain.handle('displays:move-to', (_event, displayId: number) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const target = screen.getAllDisplays().find((d) => d.id === displayId);
  if (!target) return;

  const bounds = mainWindow.getBounds();
  const wa = target.workArea;
  const nextX = wa.x + wa.width - bounds.width - 24;
  const nextY = wa.y + wa.height - bounds.height - 16;

  mainWindow.setPosition(Math.round(nextX), Math.round(nextY));
});

ipcMain.handle('system:idle-time', () => {
  return powerMonitor.getSystemIdleTime();
});

ipcMain.handle('theme:get', () => {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
});

ipcMain.handle('shell:open-external', async (_event, url: string) => {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      await shell.openExternal(url);
    }
  } catch {
    // ignore invalid URLs
  }
});

// ---------------- Pro: device id + online activation ----------------
let cachedDeviceId: string | null = null;

function readWindowsMachineGuid(): Promise<string | null> {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null);
    execFile(
      'reg',
      ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'],
      { timeout: 5000, windowsHide: true },
      (err, stdout) => {
        if (err) return resolve(null);
        const m = /MachineGuid\s+REG_SZ\s+(\S+)/i.exec(String(stdout));
        resolve(m ? m[1] : null);
      }
    );
  });
}

async function getDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;
  let raw = await readWindowsMachineGuid();
  if (!raw && process.platform === 'linux') {
    try {
      raw = fs.readFileSync('/etc/machine-id', 'utf8').trim() || null;
    } catch {
      raw = null;
    }
  }
  if (!raw) {
    // Fallback: a random id saved once next to the app data.
    const file = path.join(app.getPath('userData'), 'device.id');
    try {
      raw = fs.readFileSync(file, 'utf8').trim() || null;
    } catch {
      raw = null;
    }
    if (!raw) {
      raw = crypto.randomUUID();
      try {
        fs.writeFileSync(file, raw, 'utf8');
      } catch {
        // ignore
      }
    }
  }
  cachedDeviceId = crypto.createHash('sha256').update('wino-device-v1:' + raw).digest('hex');
  return cachedDeviceId;
}

ipcMain.handle('pro:device-id', () => getDeviceId());

// The request is made from the main process (no CORS problems).
ipcMain.handle('pro:activate-request', async (_event, url: string, body: unknown) => {
  try {
    const parsed = new URL(String(url));
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { ok: false, error: 'server' };
    const res = await fetch(parsed.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(15000),
    });
    const text = (await res.text()).slice(0, 16384);
    try {
      const json = JSON.parse(text);
      return json && typeof json === 'object' ? json : { ok: false, error: 'server' };
    } catch {
      return { ok: false, error: 'server' };
    }
  } catch {
    return { ok: false, error: 'network' };
  }
});

ipcMain.handle('models:save', (_event, fileName: string, bytes: Uint8Array) => {
  try {
    const modelsDir = path.join(app.getPath('userData'), 'custom-models');
    fs.mkdirSync(modelsDir, { recursive: true });
    const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(modelsDir, safeName);
    fs.writeFileSync(filePath, Buffer.from(bytes));
    return filePath;
  } catch (err) {
    console.error('Failed to save custom 3D model', err);
    return null;
  }
});

ipcMain.handle('models:delete', (_event, fileName: string) => {
  try {
    const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(app.getPath('userData'), 'custom-models', safeName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('models:find-builtin', (_event, candidates: string[]) => {
  const dirs = [
    path.join(__dirname, '../dist/models/character'),
    path.join(__dirname, '../public/models/character'),
  ];
  for (const name of candidates || []) {
    const safe = path.basename(name);
    for (const dir of dirs) {
      if (fs.existsSync(path.join(dir, safe))) {
        return safe;
      }
    }
  }
  return null;
});

ipcMain.handle('mode:set', (_event, mode: string) => {
  const data = loadStoredData();
  data.settings = { ...(data.settings || {}), currentMode: mode };
  saveStoredData(data);
});

ipcMain.handle('notification:show', (_event, options) => {
  showWindowsNotification(options);
});

ipcMain.handle('startup:set', (_event, autoLaunch: boolean) => {
  app.setLoginItemSettings({
    openAtLogin: autoLaunch,
    path: app.getPath('exe'),
  });
  return true;
});

ipcMain.handle('app:quit', () => {
  isQuitting = true;
  destroyTray();
  app.quit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Keep alive in tray on Windows
  }
});
