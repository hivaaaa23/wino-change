"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupTray = setupTray;
exports.refreshTrayLanguage = refreshTrayLanguage;
exports.updateTrayClickThrough = updateTrayClickThrough;
exports.destroyTray = destroyTray;
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const strings_1 = require("./strings");
let tray = null;
let trayWindow = null;
let onClickThroughToggleCb = null;
let clickThroughChecked = false;
let quietModeChecked = false;
let actions = null;
function getTrayIcon() {
    const resPath = process.resourcesPath || '';
    const possiblePaths = [
        path_1.default.join(__dirname, '../build/icon.ico'),
        path_1.default.join(__dirname, '../public/favicon.ico'),
        path_1.default.join(__dirname, '../public/icon.png'),
        path_1.default.join(resPath, 'build/icon.ico'),
        path_1.default.join(resPath, 'public/favicon.ico'),
        path_1.default.join(resPath, 'public/icon.png'),
    ];
    for (const p of possiblePaths) {
        try {
            const img = electron_1.nativeImage.createFromPath(p);
            if (!img.isEmpty())
                return img;
        }
        catch {
            // try next
        }
    }
    return electron_1.nativeImage.createEmpty();
}
function buildContextMenu() {
    if (!tray)
        return;
    const template = [
        {
            label: (0, strings_1.t)('نمایش وینو'),
            click: () => actions?.show(),
        },
        {
            label: (0, strings_1.t)('مخفی‌سازی در سینی ویندوز'),
            click: () => actions?.hide(),
        },
        { type: 'separator' },
        {
            label: (0, strings_1.t)('حالت عبور موس (Click-Through)'),
            type: 'checkbox',
            checked: clickThroughChecked,
            click: (item) => {
                clickThroughChecked = item.checked;
                if (onClickThroughToggleCb) {
                    onClickThroughToggleCb(item.checked);
                }
                if (trayWindow && !trayWindow.isDestroyed()) {
                    trayWindow.webContents.send('tray:click-through-change', item.checked);
                }
            },
        },
        {
            label: (0, strings_1.t)('حالت بی‌صدا'),
            type: 'checkbox',
            checked: quietModeChecked,
            click: (item) => {
                quietModeChecked = item.checked;
                if (trayWindow && !trayWindow.isDestroyed()) {
                    trayWindow.webContents.send('tray:mode-change', item.checked ? 'quiet' : 'normal');
                }
            },
        },
        { type: 'separator' },
        {
            label: (0, strings_1.t)('خروج کامل از برنامه'),
            click: () => {
                if (actions) {
                    actions.quit();
                }
                else {
                    destroyTray();
                    electron_1.app.quit();
                }
            },
        },
    ];
    tray.setContextMenu(electron_1.Menu.buildFromTemplate(template));
}
function setupTray(mainWindow, onClickThroughToggle, trayActions) {
    trayWindow = mainWindow;
    actions = trayActions || null;
    onClickThroughToggleCb = onClickThroughToggle || null;
    if (tray) {
        buildContextMenu();
        return;
    }
    const icon = getTrayIcon();
    tray = new electron_1.Tray(icon);
    tray.setToolTip((0, strings_1.t)('وینو · Wino'));
    buildContextMenu();
    const toggleShowWindow = () => actions?.toggle();
    tray.on('click', toggleShowWindow);
    tray.on('double-click', toggleShowWindow);
}
function refreshTrayLanguage() {
    if (tray)
        tray.setToolTip((0, strings_1.t)('وینو · Wino'));
    buildContextMenu();
}
function updateTrayClickThrough(enabled) {
    clickThroughChecked = enabled;
    buildContextMenu();
}
function destroyTray() {
    if (tray) {
        tray.destroy();
        tray = null;
    }
}
