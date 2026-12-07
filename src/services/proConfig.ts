// ============================================================
//  تنظیمات نسخه‌ی پرو و اطلاعات پشتیبانی
// ============================================================

/**
 * کلید عمومی (Public Key) برای چک‌کردن امضای مجوز پرو.
 * وقتی سرور (هاست) آماده شد، جفت‌کلید واقعی را بساز و «کلید عمومی» را اینجا بگذار
 * (base64 خام ۳۲بایتی Ed25519). کلید خصوصی فقط روی سرور می‌ماند.
 */
export const PRO_PUBLIC_KEY = '';

/** آدرس سایت (فعلاً http؛ بعد از تنظیم SSL به https تغییر یابد). */
export const SITE_URL = 'http://wino-buddy-desktop.ir/';

/** آدرس API فعال‌سازی روی سایت. */
export const PRO_ACTIVATE_URL = 'http://wino-buddy-desktop.ir/api/activate.php';

/** آدرس API حساب کاربری چنددستگاهی (ساخت/ورود). */
export const PRO_ACCOUNT_URL = 'http://wino-buddy-desktop.ir/api/account.php';

/** آدرس بررسی نسخه جدید برنامه. */
export const UPDATE_CHECK_URL = 'http://wino-buddy-desktop.ir/api/version.json';

/** لینک خرید پرو روی سایت. */
export const PRO_BUY_URL = 'http://wino-buddy-desktop.ir/#pro';

/** اطلاعات پشتیبانی */
export const SUPPORT_EMAIL = 'winobuddydesktop@gmail.com';
export const SUPPORT_TELEGRAM = '@winobuddybot';
export const SUPPORT_TELEGRAM_URL = 'https://t.me/winobuddybot';

/** مدت دوره آزمایشی رایگان (روز). */
export const TRIAL_DAYS = 3;

/** هدیه دعوت هر دوست (حداکثر ۳ روز پرو). */
export const REFERRAL_BONUS_DAYS = 3;

/** حداکثر دفعات مجاز استفاده از کد دعوت روی یک دستگاه. */
export const MAX_REFERRAL_USES = 1;

/** فاصله پیام تشویق به خرید بعد از پایان دوره آزمایشی (روز). */
export const PRO_NUDGE_INTERVAL_DAYS = 10;

export interface ProPlanInfo {
  id: 'monthly' | 'quarterly';
  days: number;
  titleFa: string;
  titleEn: string;
  priceFa: string;
  priceEn: string;
  badgeFa?: string;
  badgeEn?: string;
}

/** پلن‌های اشتراک پرو (بدون پلن سالانه). */
export const PRO_PLANS: ProPlanInfo[] = [
  {
    id: 'monthly',
    days: 30,
    titleFa: 'اشتراک ماهانه',
    titleEn: 'Monthly Plan',
    priceFa: '۱۰۰ هزار تومان',
    priceEn: '100,000 Toman',
  },
  {
    id: 'quarterly',
    days: 90,
    titleFa: 'اشتراک ۳ ماهه',
    titleEn: '3-Month Plan',
    priceFa: '۲۵۰ هزار تومان',
    priceEn: '250,000 Toman',
    badgeFa: 'به‌صرفه‌تر',
    badgeEn: 'Best value',
  },
];

/** تعداد یادآور سفارشی که در نسخه‌ی رایگان مجاز است. */
export const FREE_CUSTOM_REMINDER_LIMIT = 3;

/** تم‌های رایگان (بقیه پرو هستند). */
export const FREE_THEMES = ['deepSea', 'slate'];

/** حالت‌های ژست رایگان (همه ژست‌های اصلی همراه رومیزی باز هستند). */
export const FREE_POSES = [
  'idle',
  'wave',
  'star',
  'cheer',
  'shy',
  'thinking',
  'sitting_hands_clasped',
  'study',
  'reading',
  'drink',
  'tablet_love',
  'sleep',
];

/** حالت نورپردازی رایگان (بقیه پرو هستند). */
export const FREE_LIGHTING = 'studio';

/** حالت‌های نمایش تایمر پومودورو رایگان (بقیه پرو هستند). */
export const FREE_TIMER_STYLES = ['classic'];

/** رنگ‌های رایگان کاراکتر وینو (تمام رنگ‌ها فعال هستند). */
export const FREE_SKIN_HUES = [0, -108, -50, 55, 120, 175];

/**
 * هش SHA-256 کدهای اختصاصی دو سازنده (نسخه‌ی پروی مادام‌العمر و آفلاین).
 * متن خام کدها در سورس ذخیره نمی‌شود؛ فقط هش آن‌ها نگهداری می‌شود.
 */
export const FOUNDER_CODE_HASHES: ReadonlyArray<{ id: 'FOUNDER-1' | 'FOUNDER-2'; hash: string }> = [
  {
    id: 'FOUNDER-1',
    hash: '035811feacde91b302758ae962ad07191ff16ce69c83c52bf8d34ca01442ffe7',
  },
  {
    id: 'FOUNDER-2',
    hash: '1079905880cb26280e09a5f698fe261a97658d54e814aafdc56a5032d0b7dd05',
  },
];

