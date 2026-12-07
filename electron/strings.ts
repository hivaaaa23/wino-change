// Texts used by the main process (tray menu, Windows jump list). The UI itself is translated in src/services/en.ts.
export type Lang = 'fa' | 'en';

const EN: Record<string, string> = {
  'نمایش وینو': 'Show Wino',
  'مخفی‌سازی در سینی ویندوز': 'Hide to system tray',
  'حالت عبور موس (Click-Through)': 'Click-through mode',
  'حالت بی‌صدا': 'Quiet mode',
  'خروج کامل از برنامه': 'Quit Wino completely',
  'وینو · Wino': 'Wino',
  'بازگرداندن وینو روی دسکتاپ': 'Bring Wino back to the desktop',
  'شروع تایمر مطالعه': 'Start study timer',
  'باز کردن تنظیم تایمر مطالعه': 'Open the study timer setup',
  'تنظیمات': 'Settings',
  'باز کردن پنجره تنظیمات وینو': 'Open Wino settings',
  'نمایشگر': 'Display',
};

let current: Lang = 'fa';

export function setMainLang(l: string | undefined, systemLocale = 'fa') {
  current = l === 'en' || l === 'fa' ? l : systemLocale.toLowerCase().startsWith('fa') ? 'fa' : 'en';
}

export function getMainLang(): Lang {
  return current;
}

export function t(fa: string): string {
  return current === 'en' ? EN[fa] ?? fa : fa;
}
