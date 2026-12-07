import { Notification } from 'electron';
import path from 'path';

interface NotificationOptions {
  title: string;
  body: string;
  category?: string;
}

export function showWindowsNotification(options: NotificationOptions) {
  if (!Notification.isSupported()) return;

  const iconPath = path.join(__dirname, '../public/icon.png');
  const notif = new Notification({
    title: options.title,
    body: options.body,
    icon: iconPath,
    silent: false,
  });

  notif.show();
}
