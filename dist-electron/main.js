"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.showMainWindow = showMainWindow;
exports.hideMainWindow = hideMainWindow;
exports.toggleMainWindow = toggleMainWindow;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const crypto_1 = __importDefault(require("crypto"));
const child_process_1 = require("child_process");
const tray_1 = require("./tray");
const strings_1 = require("./strings");
const storage_1 = require("./storage");
const notifications_1 = require("./notifications");
const fullscreenWatcher_1 = require("./fullscreenWatcher");
const activeWindowWatcher_1 = require("./activeWindowWatcher");
let mainWindow = null;
let registeredHotkey = null;
let isSnapping = false;
let isDraggingWindow = false;
let dragStartBounds = null;
const isDev = process.env.NODE_ENV !== 'production' && !electron_1.app.isPackaged;
function normalizeAccelerator(shortcut) {
    return shortcut
        .trim()
        .replace(/\bCtrl\b/gi, 'CommandOrControl')
        .replace(/\s+/g, '');
}
let isQuitting = false;
let autoHiddenByFullscreen = false;
function notifyVisibility(visible) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('tray:visibility-change', visible);
    }
}
// Always bring Wino back, even if the window was hidden, minimized or (by accident) destroyed.
function showMainWindow() {
    if (!mainWindow || mainWindow.isDestroyed()) {
        createWindow();
        return;
    }
    autoHiddenByFullscreen = false;
    if (mainWindow.isMinimized())
        mainWindow.restore();
    mainWindow.show();
    const stored = (0, storage_1.loadStoredData)();
    if (stored.settings?.alwaysOnTop ?? true) {
        mainWindow.setAlwaysOnTop(true, 'screen-saver');
    }
    mainWindow.moveTop();
    mainWindow.focus();
    notifyVisibility(true);
}
// We HIDE (not minimize): transparent frameless windows on Windows often fail to restore from minimize.
function hideMainWindow() {
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    mainWindow.hide();
}
function toggleMainWindow() {
    if (!mainWindow || mainWindow.isDestroyed()) {
        createWindow();
        return;
    }
    if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
        hideMainWindow();
    }
    else {
        showMainWindow();
    }
}
function syncTransparentSurface() {
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    try {
        mainWindow.setBackgroundColor('#00000000');
        const b = mainWindow.getBounds();
        mainWindow.setBounds({ x: b.x, y: b.y, width: b.width + 1, height: b.height });
        mainWindow.setBounds(b);
        mainWindow.webContents.invalidate();
    }
    catch {
        // ignore
    }
}
// After sleep / screen lock / monitor change, Windows can leave a transparent window
// "stuck" with a red or black frame (the GPU surface is lost). Force Windows to repaint it.
function refreshWindowRendering() {
    const run = () => {
        if (!mainWindow || mainWindow.isDestroyed())
            return;
        try {
            syncTransparentSurface();
            if (mainWindow.isVisible()) {
                // hide/show makes Windows rebuild the transparent surface from scratch
                mainWindow.hide();
                mainWindow.showInactive();
                if ((0, storage_1.loadStoredData)().settings?.alwaysOnTop ?? true) {
                    mainWindow.setAlwaysOnTop(true, 'screen-saver');
                }
            }
        }
        catch {
            // ignore
        }
    };
    setTimeout(run, 1200);
    setTimeout(run, 4000); // second pass: some GPUs need more time to wake up
}
function snapAndSavePosition() {
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    const bounds = mainWindow.getBounds();
    const display = electron_1.screen.getDisplayMatching(bounds);
    const wa = display.workArea;
    const data = (0, storage_1.loadStoredData)();
    let nextX = bounds.x;
    let nextY = bounds.y;
    if (data.settings?.edgeSnapping !== false) {
        const snapThreshold = 22;
        if (Math.abs(bounds.x - wa.x) < snapThreshold) {
            nextX = wa.x;
        }
        else if (Math.abs(bounds.x + bounds.width - (wa.x + wa.width)) < snapThreshold) {
            nextX = wa.x + wa.width - bounds.width;
        }
        if (Math.abs(bounds.y - wa.y) < snapThreshold) {
            nextY = wa.y;
        }
        else if (Math.abs(bounds.y + bounds.height - (wa.y + wa.height)) < snapThreshold) {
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
    (0, storage_1.saveStoredData)(data);
}
function registerAppHotkey(shortcut) {
    try {
        if (registeredHotkey) {
            electron_1.globalShortcut.unregister(registeredHotkey);
            registeredHotkey = null;
        }
        if (!shortcut || !shortcut.trim())
            return true;
        const acc = normalizeAccelerator(shortcut);
        const ok = electron_1.globalShortcut.register(acc, () => {
            toggleMainWindow();
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('hotkey:triggered');
            }
        });
        if (ok) {
            registeredHotkey = acc;
        }
        return ok;
    }
    catch {
        return false;
    }
}
function setClickThroughState(enabled) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setIgnoreMouseEvents(enabled, { forward: true });
    }
    (0, tray_1.updateTrayClickThrough)(enabled);
}
function resolveAppIconPath() {
    const resPath = process.resourcesPath || '';
    const candidates = [
        path_1.default.join(__dirname, '../build/icon.ico'),
        path_1.default.join(__dirname, '../public/favicon.ico'),
        path_1.default.join(__dirname, '../public/icon.png'),
        path_1.default.join(resPath, 'build/icon.ico'),
        path_1.default.join(resPath, 'public/favicon.ico'),
        path_1.default.join(resPath, 'public/icon.png'),
        path_1.default.join(resPath, 'app.asar.unpacked/build/icon.ico'),
    ];
    return candidates.find((p) => p && fs_1.default.existsSync(p));
}
function applyUserTasks() {
    if (process.platform !== 'win32')
        return;
    electron_1.app.setUserTasks([
        {
            program: process.execPath,
            arguments: '--show-wino',
            iconPath: process.execPath,
            iconIndex: 0,
            title: (0, strings_1.t)('نمایش وینو'),
            description: (0, strings_1.t)('بازگرداندن وینو روی دسکتاپ'),
        },
        {
            program: process.execPath,
            arguments: '--focus-mode',
            iconPath: process.execPath,
            iconIndex: 0,
            title: (0, strings_1.t)('شروع تایمر مطالعه'),
            description: (0, strings_1.t)('باز کردن تنظیم تایمر مطالعه'),
        },
        {
            program: process.execPath,
            arguments: '--open-settings',
            iconPath: process.execPath,
            iconIndex: 0,
            title: (0, strings_1.t)('تنظیمات'),
            description: (0, strings_1.t)('باز کردن پنجره تنظیمات وینو'),
        },
    ]);
}
function createWindow() {
    const primaryDisplay = electron_1.screen.getPrimaryDisplay();
    const wa = primaryDisplay.workArea;
    const stored = (0, storage_1.loadStoredData)();
    const savedPos = stored.settings?.characterPosition;
    const hasValidSavedPos = savedPos &&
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
    mainWindow = new electron_1.BrowserWindow({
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
            preload: path_1.default.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            backgroundThrottling: false,
        },
    });
    if (appIconPath && process.platform === 'win32') {
        try {
            mainWindow.setIcon(appIconPath);
        }
        catch {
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
        if (!mainWindow || mainWindow.isDestroyed())
            return;
        mainWindow.setBackgroundColor('#00000000');
        if (!stored.settings?.startMinimized) {
            mainWindow.show();
            mainWindow.moveTop();
            if (process.platform === 'win32') {
                setTimeout(syncTransparentSurface, 400);
                setTimeout(syncTransparentSurface, 1600);
            }
        }
    });
    // Safety fallback in case ready-to-show is delayed on cold Windows startup
    setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
            mainWindow.setBackgroundColor('#00000000');
            if (!stored.settings?.startMinimized) {
                mainWindow.show();
                mainWindow.moveTop();
                if (process.platform === 'win32') {
                    setTimeout(syncTransparentSurface, 500);
                }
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
    }
    else {
        mainWindow.loadFile(path_1.default.join(__dirname, '../dist/index.html'));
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
        if (mainWindow && !mainWindow.isDestroyed())
            mainWindow.webContents.reload();
    });
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
    // Native moves (e.g. Win+Arrow): snap + save. Our own drag uses drag-end below.
    mainWindow.on('moved', () => {
        if (isSnapping || isDraggingWindow)
            return;
        snapAndSavePosition();
    });
    // Closing the window (Alt+F4, taskbar > Close) quits the app completely.
    // (The "hide" button / tray menu still hide it to the tray without quitting.)
    mainWindow.on('close', () => {
        if (!isQuitting) {
            isQuitting = true;
            (0, tray_1.destroyTray)();
            electron_1.app.quit();
        }
    });
    mainWindow.on('hide', () => {
        notifyVisibility(false);
    });
    // Initialize System Tray
    (0, tray_1.setupTray)(mainWindow, (enabled) => {
        setClickThroughState(enabled);
    }, {
        show: showMainWindow,
        hide: hideMainWindow,
        toggle: toggleMainWindow,
        quit: () => {
            isQuitting = true;
            (0, tray_1.destroyTray)();
            electron_1.app.quit();
        },
    });
}
// Single instance lock
const gotTheLock = electron_1.app.requestSingleInstanceLock();
if (!gotTheLock) {
    electron_1.app.quit();
}
else {
    electron_1.app.on('second-instance', (_event, argv) => {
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
    electron_1.app.whenReady().then(() => {
        electron_1.app.setAppUserModelId('com.wino.desktop');
        (0, strings_1.setMainLang)((0, storage_1.loadStoredData)().settings?.language, electron_1.app.getLocale());
        applyUserTasks();
        const stored = (0, storage_1.loadStoredData)();
        if (stored.settings?.launchOnStartup) {
            electron_1.app.setLoginItemSettings({
                openAtLogin: true,
                path: electron_1.app.getPath('exe'),
            });
        }
        createWindow();
        // While a movie/game/presentation is fullscreen: tell the UI (it silences reminders)
        // and hide the always-on-top character so it never covers the screen.
        (0, fullscreenWatcher_1.startFullscreenWatcher)((fullscreen) => {
            if (!mainWindow || mainWindow.isDestroyed())
                return;
            mainWindow.webContents.send('system:fullscreen-change', fullscreen);
            const enabled = (0, storage_1.loadStoredData)().settings?.autoQuietFullscreen !== false;
            if (!enabled)
                return;
            if (fullscreen && mainWindow.isVisible()) {
                autoHiddenByFullscreen = true;
                hideMainWindow();
            }
            else if (!fullscreen && autoHiddenByFullscreen) {
                autoHiddenByFullscreen = false;
                mainWindow.showInactive(); // come back without stealing focus
            }
        });
        (0, activeWindowWatcher_1.startActiveWindowWatcher)((info) => {
            if (!mainWindow || mainWindow.isDestroyed())
                return;
            mainWindow.webContents.send('system:active-app-change', info);
        });
        // Register global hotkey if configured (default Ctrl+Shift+N)
        const hotkey = stored.settings?.globalHotkey ?? 'Ctrl+Shift+N';
        if (hotkey) {
            registerAppHotkey(hotkey);
        }
        electron_1.powerMonitor.on('resume', () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('power:resume');
            }
            refreshWindowRendering();
        });
        electron_1.powerMonitor.on('unlock-screen', refreshWindowRendering);
        electron_1.screen.on('display-metrics-changed', refreshWindowRendering);
        electron_1.screen.on('display-added', refreshWindowRendering);
        electron_1.screen.on('display-removed', refreshWindowRendering);
        // If the graphics process crashes (common after sleep), reload the UI instead of staying broken
        electron_1.app.on('child-process-gone', (_e, details) => {
            if (details.type === 'GPU' && mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.reload();
            }
        });
        electron_1.nativeTheme.on('updated', () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('theme:os-changed', electron_1.nativeTheme.shouldUseDarkColors ? 'dark' : 'light');
            }
        });
        electron_1.app.on('activate', () => {
            if (electron_1.BrowserWindow.getAllWindows().length === 0) {
                createWindow();
            }
        });
    });
    electron_1.app.on('before-quit', () => {
        isQuitting = true;
    });
    electron_1.app.on('will-quit', () => {
        electron_1.globalShortcut.unregisterAll();
        (0, fullscreenWatcher_1.stopFullscreenWatcher)();
        (0, activeWindowWatcher_1.stopActiveWindowWatcher)();
        (0, tray_1.destroyTray)();
    });
}
// IPC Handlers
electron_1.ipcMain.handle('settings:get', async () => {
    return (0, storage_1.loadStoredData)().settings;
});
electron_1.ipcMain.handle('settings:save', async (_event, partialSettings) => {
    const data = (0, storage_1.loadStoredData)();
    data.settings = { ...(data.settings || {}), ...(partialSettings || {}) };
    return (0, storage_1.saveStoredData)(data);
});
electron_1.ipcMain.handle('data:get', async () => {
    return (0, storage_1.loadStoredData)();
});
electron_1.ipcMain.handle('data:save', async (_event, data) => {
    return (0, storage_1.saveStoredData)(data);
});
electron_1.ipcMain.handle('window:set-size', (_event, width, height) => {
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    const bounds = mainWindow.getBounds();
    const display = electron_1.screen.getDisplayMatching(bounds);
    const wa = display.workArea;
    const targetW = Math.min(Math.round(width), Math.max(280, wa.width - 12));
    const targetH = Math.min(Math.round(height), Math.max(320, wa.height - 12));
    // Keep bottom-right corner anchored while guaranteed inside display workArea
    const anchorRight = bounds.x + bounds.width;
    const anchorBottom = bounds.y + bounds.height;
    const nextX = Math.max(wa.x, Math.min(anchorRight - targetW, wa.x + wa.width - targetW));
    const nextY = Math.max(wa.y, Math.min(anchorBottom - targetH, wa.y + wa.height - targetH));
    mainWindow.setBounds({
        x: Math.round(nextX),
        y: Math.round(nextY),
        width: targetW,
        height: targetH,
    });
});
electron_1.ipcMain.handle('window:set-always-on-top', (_event, flag) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setAlwaysOnTop(flag, flag ? 'screen-saver' : 'normal');
    }
});
electron_1.ipcMain.handle('window:set-click-through', (_event, enabled) => {
    setClickThroughState(Boolean(enabled));
});
// Used by the UI: empty transparent areas let the mouse pass through to the apps behind Wino.
// (Does not touch the tray's "click-through" checkbox.)
electron_1.ipcMain.handle('window:set-ignore-mouse', (_event, ignore) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
    }
});
electron_1.ipcMain.handle('window:minimize-to-taskbar', () => {
    hideMainWindow();
});
electron_1.ipcMain.handle('window:minimize-to-tray', () => {
    hideMainWindow();
});
electron_1.ipcMain.handle('window:restore', () => {
    showMainWindow();
});
// --- Custom drag: lets the user grab the 3D character itself and move the window anywhere ---
electron_1.ipcMain.handle('window:drag-start', () => {
    if (!mainWindow || mainWindow.isDestroyed())
        return null;
    isDraggingWindow = true;
    dragStartBounds = mainWindow.getBounds();
    return { x: dragStartBounds.x, y: dragStartBounds.y };
});
electron_1.ipcMain.on('window:drag-move', (_event, dx, dy) => {
    if (!mainWindow || mainWindow.isDestroyed() || !dragStartBounds)
        return;
    // setBounds with a fixed width/height avoids window growing on high-DPI monitors
    mainWindow.setBounds({
        x: Math.round(dragStartBounds.x + dx),
        y: Math.round(dragStartBounds.y + dy),
        width: dragStartBounds.width,
        height: dragStartBounds.height,
    });
});
electron_1.ipcMain.handle('window:drag-end', () => {
    isDraggingWindow = false;
    dragStartBounds = null;
    snapAndSavePosition();
});
electron_1.ipcMain.handle('hotkey:set', (_event, shortcut) => {
    return registerAppHotkey(shortcut);
});
electron_1.ipcMain.handle('app:set-language', (_event, lang) => {
    (0, strings_1.setMainLang)(lang, electron_1.app.getLocale());
    (0, tray_1.refreshTrayLanguage)();
    applyUserTasks();
    return true;
});
electron_1.ipcMain.handle('displays:list', () => {
    const primaryId = electron_1.screen.getPrimaryDisplay().id;
    return electron_1.screen.getAllDisplays().map((d, idx) => ({
        id: d.id,
        label: d.label || `${(0, strings_1.t)('نمایشگر')} ${idx + 1}`,
        bounds: d.workArea,
        isPrimary: d.id === primaryId,
    }));
});
electron_1.ipcMain.handle('displays:move-to', (_event, displayId) => {
    if (!mainWindow || mainWindow.isDestroyed())
        return;
    const target = electron_1.screen.getAllDisplays().find((d) => d.id === displayId);
    if (!target)
        return;
    const bounds = mainWindow.getBounds();
    const wa = target.workArea;
    const nextX = wa.x + wa.width - bounds.width - 24;
    const nextY = wa.y + wa.height - bounds.height - 16;
    mainWindow.setPosition(Math.round(nextX), Math.round(nextY));
});
electron_1.ipcMain.handle('system:idle-time', () => {
    return electron_1.powerMonitor.getSystemIdleTime();
});
electron_1.ipcMain.handle('theme:get', () => {
    return electron_1.nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
});
electron_1.ipcMain.handle('shell:open-external', async (_event, url) => {
    try {
        const parsed = new URL(url);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            await electron_1.shell.openExternal(url);
        }
    }
    catch {
        // ignore invalid URLs
    }
});
// ---------------- Pro: device id + online activation ----------------
let cachedDeviceId = null;
function readWindowsMachineGuid() {
    return new Promise((resolve) => {
        if (process.platform !== 'win32')
            return resolve(null);
        (0, child_process_1.execFile)('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { timeout: 5000, windowsHide: true }, (err, stdout) => {
            if (err)
                return resolve(null);
            const m = /MachineGuid\s+REG_SZ\s+(\S+)/i.exec(String(stdout));
            resolve(m ? m[1] : null);
        });
    });
}
async function getDeviceId() {
    if (cachedDeviceId)
        return cachedDeviceId;
    let raw = await readWindowsMachineGuid();
    if (!raw && process.platform === 'linux') {
        try {
            raw = fs_1.default.readFileSync('/etc/machine-id', 'utf8').trim() || null;
        }
        catch {
            raw = null;
        }
    }
    if (!raw) {
        // Fallback: a random id saved once next to the app data.
        const file = path_1.default.join(electron_1.app.getPath('userData'), 'device.id');
        try {
            raw = fs_1.default.readFileSync(file, 'utf8').trim() || null;
        }
        catch {
            raw = null;
        }
        if (!raw) {
            raw = crypto_1.default.randomUUID();
            try {
                fs_1.default.writeFileSync(file, raw, 'utf8');
            }
            catch {
                // ignore
            }
        }
    }
    cachedDeviceId = crypto_1.default.createHash('sha256').update('wino-device-v1:' + raw).digest('hex');
    return cachedDeviceId;
}
electron_1.ipcMain.handle('pro:device-id', () => getDeviceId());
// The request is made from the main process (no CORS problems).
electron_1.ipcMain.handle('pro:activate-request', async (_event, url, body) => {
    try {
        const parsed = new URL(String(url));
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:')
            return { ok: false, error: 'server' };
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
        }
        catch {
            return { ok: false, error: 'server' };
        }
    }
    catch {
        return { ok: false, error: 'network' };
    }
});
electron_1.ipcMain.handle('models:save', (_event, fileName, bytes) => {
    try {
        const modelsDir = path_1.default.join(electron_1.app.getPath('userData'), 'custom-models');
        fs_1.default.mkdirSync(modelsDir, { recursive: true });
        const safeName = path_1.default.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = path_1.default.join(modelsDir, safeName);
        fs_1.default.writeFileSync(filePath, Buffer.from(bytes));
        return filePath;
    }
    catch (err) {
        console.error('Failed to save custom 3D model', err);
        return null;
    }
});
electron_1.ipcMain.handle('models:delete', (_event, fileName) => {
    try {
        const safeName = path_1.default.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = path_1.default.join(electron_1.app.getPath('userData'), 'custom-models', safeName);
        if (fs_1.default.existsSync(filePath)) {
            fs_1.default.unlinkSync(filePath);
        }
        return true;
    }
    catch {
        return false;
    }
});
electron_1.ipcMain.handle('models:find-builtin', (_event, candidates) => {
    const dirs = [
        path_1.default.join(__dirname, '../dist/models/character'),
        path_1.default.join(__dirname, '../public/models/character'),
    ];
    for (const name of candidates || []) {
        const safe = path_1.default.basename(name);
        for (const dir of dirs) {
            if (fs_1.default.existsSync(path_1.default.join(dir, safe))) {
                return safe;
            }
        }
    }
    return null;
});
electron_1.ipcMain.handle('mode:set', (_event, mode) => {
    const data = (0, storage_1.loadStoredData)();
    data.settings = { ...(data.settings || {}), currentMode: mode };
    (0, storage_1.saveStoredData)(data);
});
electron_1.ipcMain.handle('notification:show', (_event, options) => {
    (0, notifications_1.showWindowsNotification)(options);
});
electron_1.ipcMain.handle('startup:set', (_event, autoLaunch) => {
    electron_1.app.setLoginItemSettings({
        openAtLogin: autoLaunch,
        path: electron_1.app.getPath('exe'),
    });
    return true;
});
electron_1.ipcMain.handle('app:quit', () => {
    isQuitting = true;
    (0, tray_1.destroyTray)();
    electron_1.app.quit();
});
electron_1.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        // Keep alive in tray on Windows
    }
});
