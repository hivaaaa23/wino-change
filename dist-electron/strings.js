"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setMainLang = setMainLang;
exports.getMainLang = getMainLang;
exports.t = t;
const EN = {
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
let current = 'fa';
function setMainLang(l, systemLocale = 'fa') {
    current = l === 'en' || l === 'fa' ? l : systemLocale.toLowerCase().startsWith('fa') ? 'fa' : 'en';
}
function getMainLang() {
    return current;
}
function t(fa) {
    return current === 'en' ? EN[fa] ?? fa : fa;
}
