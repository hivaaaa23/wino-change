import { app } from 'electron';
import fs from 'fs';
import path from 'path';

function getStoragePath(): string {
  const userDataDir = app.getPath('userData');
  return path.join(userDataDir, 'nova-desktop-data.json');
}

export function loadStoredData(): Record<string, any> {
  try {
    const filePath = getStoragePath();
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Failed to read desktop data file', err);
  }

  return {
    version: 1,
    settings: {
      alwaysOnTop: true,
      launchOnStartup: false,
      currentMode: 'normal',
      characterVisible: true,
      characterPosition: { x: 0, y: 0 },
      characterScale: 1.0,
      language: 'fa',
    },
    reminders: [],
    history: [],
  };
}

export function saveStoredData(data: unknown): boolean {
  try {
    const filePath = getStoragePath();
    const tempPath = `${filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempPath, filePath);
    return true;
  } catch (err) {
    console.error('Failed to save desktop data file', err);
    return false;
  }
}
