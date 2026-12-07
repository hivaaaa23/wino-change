import { AppSettings, StoredData } from './settings';
import { BuddyMode } from './reminders';

export interface DisplayInfo {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  isPrimary: boolean;
}

export type ActiveAppCategory = 'focus' | 'social' | 'neutral';

export interface ActiveAppInfo {
  category: ActiveAppCategory;
  appName: string;
  title: string;
  isActiveInput: boolean;
}

export interface NovaDesktopBridge {
  isElectron: boolean;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: Partial<AppSettings>) => Promise<boolean>;
  getStoredData: () => Promise<StoredData>;
  saveStoredData: (data: StoredData) => Promise<boolean>;
  setAlwaysOnTop: (alwaysOnTop: boolean) => Promise<void>;
  setWindowSize?: (width: number, height: number) => Promise<void>;
  dragStart?: () => Promise<{ x: number; y: number } | null>;
  dragMove?: (dx: number, dy: number) => void;
  dragEnd?: () => Promise<void>;
  setLanguage?: (lang: string) => Promise<boolean>;
  setClickThrough?: (enabled: boolean) => Promise<void>;
  setIgnoreMouse?: (ignore: boolean) => Promise<void>;
  setGlobalHotkey?: (shortcut: string) => Promise<boolean>;
  getDisplays?: () => Promise<DisplayInfo[]>;
  moveToDisplay?: (displayId: number) => Promise<void>;
  getSystemIdleTime?: () => Promise<number>;
  getOsTheme?: () => Promise<'dark' | 'light'>;
  openExternal?: (url: string) => Promise<void>;
  saveCustomModel?: (fileName: string, bytes: Uint8Array) => Promise<string | null>;
  deleteCustomModel?: (fileName: string) => Promise<boolean>;
  findBuiltInModel?: (candidates: string[]) => Promise<string | null>;
  setMode: (mode: BuddyMode) => Promise<void>;
  showNotification: (options: {
    title: string;
    body: string;
    icon?: string;
    category?: string;
    actions?: Array<{ action: string; title: string }>;
  }) => Promise<void>;
  minimizeToTaskbar?: () => Promise<void>;
  minimizeToTray: () => Promise<void>;
  restoreFromTray: () => Promise<void>;
  getDeviceId?: () => Promise<string>;
  proActivateRequest?: (url: string, body: unknown) => Promise<{ ok?: boolean; license?: string; error?: string }>;
  quitApp: () => Promise<void>;
  setStartup: (enabled: boolean) => Promise<boolean>;
  onNotificationAction: (callback: (action: string, reminderId: string) => void) => () => void;
  onModeChanged: (callback: (mode: string) => void) => () => void;
  onPowerResume: (callback: () => void) => () => void;
  onHotkeyTriggered?: (callback: () => void) => () => void;
  onOsThemeChanged?: (callback: (theme: 'dark' | 'light') => void) => () => void;
  onClickThroughChanged?: (callback: (enabled: boolean) => void) => () => void;
  onVisibilityChanged?: (callback: (visible: boolean) => void) => () => void;
  onFullscreenChanged?: (callback: (active: boolean) => void) => () => void;
  onActiveAppChanged?: (callback: (info: ActiveAppInfo) => void) => () => void;
  onOpenSettings?: (callback: () => void) => () => void;
}

declare global {
  interface Window {
    novaDesktop?: NovaDesktopBridge;
  }
}
