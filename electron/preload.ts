import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('novaDesktop', {
  isElectron: true,
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings: unknown) => ipcRenderer.invoke('settings:save', settings),
  getStoredData: () => ipcRenderer.invoke('data:get'),
  saveStoredData: (data: unknown) => ipcRenderer.invoke('data:save', data),
  setAlwaysOnTop: (flag: boolean) => ipcRenderer.invoke('window:set-always-on-top', flag),
  setWindowSize: (w: number, h: number) => ipcRenderer.invoke('window:set-size', w, h),
  dragStart: () => ipcRenderer.invoke('window:drag-start'),
  dragMove: (dx: number, dy: number) => ipcRenderer.send('window:drag-move', dx, dy),
  dragEnd: () => ipcRenderer.invoke('window:drag-end'),
  setLanguage: (lang: string) => ipcRenderer.invoke('app:set-language', lang),
  setClickThrough: (enabled: boolean) => ipcRenderer.invoke('window:set-click-through', enabled),
  setIgnoreMouse: (ignore: boolean) => ipcRenderer.invoke('window:set-ignore-mouse', ignore),
  setGlobalHotkey: (shortcut: string) => ipcRenderer.invoke('hotkey:set', shortcut),
  getDisplays: () => ipcRenderer.invoke('displays:list'),
  moveToDisplay: (displayId: number) => ipcRenderer.invoke('displays:move-to', displayId),
  getSystemIdleTime: () => ipcRenderer.invoke('system:idle-time'),
  getOsTheme: () => ipcRenderer.invoke('theme:get'),
  openExternal: (url: string) => ipcRenderer.invoke('shell:open-external', url),
  saveCustomModel: (fileName: string, bytes: Uint8Array) =>
    ipcRenderer.invoke('models:save', fileName, bytes),
  deleteCustomModel: (fileName: string) => ipcRenderer.invoke('models:delete', fileName),
  findBuiltInModel: (candidates: string[]) => ipcRenderer.invoke('models:find-builtin', candidates),
  setMode: (mode: string) => ipcRenderer.invoke('mode:set', mode),
  minimizeToTaskbar: () => ipcRenderer.invoke('window:minimize-to-taskbar'),
  minimizeToTray: () => ipcRenderer.invoke('window:minimize-to-tray'),
  restoreFromTray: () => ipcRenderer.invoke('window:restore'),
  showNotification: (options: unknown) => ipcRenderer.invoke('notification:show', options),
  setStartup: (enabled: boolean) => ipcRenderer.invoke('startup:set', enabled),
  getDeviceId: () => ipcRenderer.invoke('pro:device-id'),
  proActivateRequest: (url: string, body: unknown) =>
    ipcRenderer.invoke('pro:activate-request', url, body),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  onNotificationAction: (callback: (action: string, reminderId: string) => void) => {
    const handler = (_e: unknown, action: string, reminderId: string) =>
      callback(action, reminderId);
    ipcRenderer.on('notification:action', handler);
    return () => ipcRenderer.removeListener('notification:action', handler);
  },
  onPowerResume: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('power:resume', handler);
    return () => ipcRenderer.removeListener('power:resume', handler);
  },
  onModeChanged: (callback: (mode: string) => void) => {
    const handler = (_e: unknown, mode: string) => callback(mode);
    ipcRenderer.on('tray:mode-change', handler);
    return () => ipcRenderer.removeListener('tray:mode-change', handler);
  },
  onHotkeyTriggered: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('hotkey:triggered', handler);
    return () => ipcRenderer.removeListener('hotkey:triggered', handler);
  },
  onOsThemeChanged: (callback: (theme: 'dark' | 'light') => void) => {
    const handler = (_e: unknown, theme: 'dark' | 'light') => callback(theme);
    ipcRenderer.on('theme:os-changed', handler);
    return () => ipcRenderer.removeListener('theme:os-changed', handler);
  },
  onClickThroughChanged: (callback: (enabled: boolean) => void) => {
    const handler = (_e: unknown, enabled: boolean) => callback(enabled);
    ipcRenderer.on('tray:click-through-change', handler);
    return () => ipcRenderer.removeListener('tray:click-through-change', handler);
  },
  onVisibilityChanged: (callback: (visible: boolean) => void) => {
    const handler = (_e: unknown, visible: boolean) => callback(visible);
    ipcRenderer.on('tray:visibility-change', handler);
    return () => ipcRenderer.removeListener('tray:visibility-change', handler);
  },
  onFullscreenChanged: (callback: (active: boolean) => void) => {
    const handler = (_e: unknown, active: boolean) => callback(active);
    ipcRenderer.on('system:fullscreen-change', handler);
    return () => ipcRenderer.removeListener('system:fullscreen-change', handler);
  },
  onActiveAppChanged: (callback: (info: unknown) => void) => {
    const handler = (_e: unknown, info: unknown) => callback(info);
    ipcRenderer.on('system:active-app-change', handler);
    return () => ipcRenderer.removeListener('system:active-app-change', handler);
  },
  onOpenSettings: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('tray:open-settings', handler);
    return () => ipcRenderer.removeListener('tray:open-settings', handler);
  },
});
