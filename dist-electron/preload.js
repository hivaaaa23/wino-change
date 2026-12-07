"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld('novaDesktop', {
    isElectron: true,
    getSettings: () => electron_1.ipcRenderer.invoke('settings:get'),
    saveSettings: (settings) => electron_1.ipcRenderer.invoke('settings:save', settings),
    getStoredData: () => electron_1.ipcRenderer.invoke('data:get'),
    saveStoredData: (data) => electron_1.ipcRenderer.invoke('data:save', data),
    setAlwaysOnTop: (flag) => electron_1.ipcRenderer.invoke('window:set-always-on-top', flag),
    setWindowSize: (w, h) => electron_1.ipcRenderer.invoke('window:set-size', w, h),
    dragStart: () => electron_1.ipcRenderer.invoke('window:drag-start'),
    dragMove: (dx, dy) => electron_1.ipcRenderer.send('window:drag-move', dx, dy),
    dragEnd: () => electron_1.ipcRenderer.invoke('window:drag-end'),
    setLanguage: (lang) => electron_1.ipcRenderer.invoke('app:set-language', lang),
    setClickThrough: (enabled) => electron_1.ipcRenderer.invoke('window:set-click-through', enabled),
    setIgnoreMouse: (ignore) => electron_1.ipcRenderer.invoke('window:set-ignore-mouse', ignore),
    setGlobalHotkey: (shortcut) => electron_1.ipcRenderer.invoke('hotkey:set', shortcut),
    getDisplays: () => electron_1.ipcRenderer.invoke('displays:list'),
    moveToDisplay: (displayId) => electron_1.ipcRenderer.invoke('displays:move-to', displayId),
    getSystemIdleTime: () => electron_1.ipcRenderer.invoke('system:idle-time'),
    getOsTheme: () => electron_1.ipcRenderer.invoke('theme:get'),
    openExternal: (url) => electron_1.ipcRenderer.invoke('shell:open-external', url),
    saveCustomModel: (fileName, bytes) => electron_1.ipcRenderer.invoke('models:save', fileName, bytes),
    deleteCustomModel: (fileName) => electron_1.ipcRenderer.invoke('models:delete', fileName),
    findBuiltInModel: (candidates) => electron_1.ipcRenderer.invoke('models:find-builtin', candidates),
    setMode: (mode) => electron_1.ipcRenderer.invoke('mode:set', mode),
    minimizeToTaskbar: () => electron_1.ipcRenderer.invoke('window:minimize-to-taskbar'),
    minimizeToTray: () => electron_1.ipcRenderer.invoke('window:minimize-to-tray'),
    restoreFromTray: () => electron_1.ipcRenderer.invoke('window:restore'),
    showNotification: (options) => electron_1.ipcRenderer.invoke('notification:show', options),
    setStartup: (enabled) => electron_1.ipcRenderer.invoke('startup:set', enabled),
    getDeviceId: () => electron_1.ipcRenderer.invoke('pro:device-id'),
    proActivateRequest: (url, body) => electron_1.ipcRenderer.invoke('pro:activate-request', url, body),
    quitApp: () => electron_1.ipcRenderer.invoke('app:quit'),
    onNotificationAction: (callback) => {
        const handler = (_e, action, reminderId) => callback(action, reminderId);
        electron_1.ipcRenderer.on('notification:action', handler);
        return () => electron_1.ipcRenderer.removeListener('notification:action', handler);
    },
    onPowerResume: (callback) => {
        const handler = () => callback();
        electron_1.ipcRenderer.on('power:resume', handler);
        return () => electron_1.ipcRenderer.removeListener('power:resume', handler);
    },
    onModeChanged: (callback) => {
        const handler = (_e, mode) => callback(mode);
        electron_1.ipcRenderer.on('tray:mode-change', handler);
        return () => electron_1.ipcRenderer.removeListener('tray:mode-change', handler);
    },
    onHotkeyTriggered: (callback) => {
        const handler = () => callback();
        electron_1.ipcRenderer.on('hotkey:triggered', handler);
        return () => electron_1.ipcRenderer.removeListener('hotkey:triggered', handler);
    },
    onOsThemeChanged: (callback) => {
        const handler = (_e, theme) => callback(theme);
        electron_1.ipcRenderer.on('theme:os-changed', handler);
        return () => electron_1.ipcRenderer.removeListener('theme:os-changed', handler);
    },
    onClickThroughChanged: (callback) => {
        const handler = (_e, enabled) => callback(enabled);
        electron_1.ipcRenderer.on('tray:click-through-change', handler);
        return () => electron_1.ipcRenderer.removeListener('tray:click-through-change', handler);
    },
    onVisibilityChanged: (callback) => {
        const handler = (_e, visible) => callback(visible);
        electron_1.ipcRenderer.on('tray:visibility-change', handler);
        return () => electron_1.ipcRenderer.removeListener('tray:visibility-change', handler);
    },
    onFullscreenChanged: (callback) => {
        const handler = (_e, active) => callback(active);
        electron_1.ipcRenderer.on('system:fullscreen-change', handler);
        return () => electron_1.ipcRenderer.removeListener('system:fullscreen-change', handler);
    },
    onActiveAppChanged: (callback) => {
        const handler = (_e, info) => callback(info);
        electron_1.ipcRenderer.on('system:active-app-change', handler);
        return () => electron_1.ipcRenderer.removeListener('system:active-app-change', handler);
    },
    onOpenSettings: (callback) => {
        const handler = () => callback();
        electron_1.ipcRenderer.on('tray:open-settings', handler);
        return () => electron_1.ipcRenderer.removeListener('tray:open-settings', handler);
    },
});
