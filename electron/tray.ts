import { Tray, Menu, nativeImage, NativeImage, BrowserWindow, app, MenuItemConstructorOptions } from 'electron';
import path from 'path';
import { t } from './strings';

let tray: Tray | null = null;
let trayWindow: BrowserWindow | null = null;
let onClickThroughToggleCb: ((enabled: boolean) => void) | null = null;
let clickThroughChecked = false;
let quietModeChecked = false;
type TrayActions = {
  show: () => void;
  hide: () => void;
  toggle: () => void;
  quit: () => void;
};
let actions: TrayActions | null = null;

function getTrayIcon(): NativeImage {
  const resPath = process.resourcesPath || '';
  const possiblePaths = [
    path.join(__dirname, '../build/icon.ico'),
    path.join(__dirname, '../public/favicon.ico'),
    path.join(__dirname, '../public/icon.png'),
    path.join(resPath, 'build/icon.ico'),
    path.join(resPath, 'public/favicon.ico'),
    path.join(resPath, 'public/icon.png'),
  ];

  for (const p of possiblePaths) {
    try {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    } catch {
      // try next
    }
  }
  return nativeImage.createEmpty();
}

function buildContextMenu() {
  if (!tray) return;

  const template: MenuItemConstructorOptions[] = [
    {
      label: t('نمایش وینو'),
      click: () => actions?.show(),
    },
    {
      label: t('مخفی‌سازی در سینی ویندوز'),
      click: () => actions?.hide(),
    },
    { type: 'separator' },
    {
      label: t('حالت عبور موس (Click-Through)'),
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
      label: t('حالت بی‌صدا'),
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
      label: t('خروج کامل از برنامه'),
      click: () => {
        if (actions) {
          actions.quit();
        } else {
          destroyTray();
          app.quit();
        }
      },
    },
  ];

  tray.setContextMenu(Menu.buildFromTemplate(template));
}

export function setupTray(
  mainWindow: BrowserWindow | null,
  onClickThroughToggle?: (enabled: boolean) => void,
  trayActions?: TrayActions
) {
  trayWindow = mainWindow;
  actions = trayActions || null;
  onClickThroughToggleCb = onClickThroughToggle || null;

  if (tray) {
    buildContextMenu();
    return;
  }

  const icon = getTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip(t('وینو · Wino'));
  buildContextMenu();

  const toggleShowWindow = () => actions?.toggle();

  tray.on('click', toggleShowWindow);
  tray.on('double-click', toggleShowWindow);
}

export function refreshTrayLanguage() {
  if (tray) tray.setToolTip(t('وینو · Wino'));
  buildContextMenu();
}

export function updateTrayClickThrough(enabled: boolean) {
  clickThroughChecked = enabled;
  buildContextMenu();
}

export function destroyTray() {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}
