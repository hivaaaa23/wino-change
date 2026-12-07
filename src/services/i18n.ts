import { AgeProfile, PersonalityTone } from '../types/settings';
import { MemoryEventItem } from '../types/reminders';
import { CharacterPose } from '../components/Character/CharacterFallback';
import { toPersianDigits } from './jalali';
import { getLang, tr } from './lang';

export type Language = 'en' | 'fa';

export const translations = {
  en: {
    appName: 'Wino',
    tagline: 'Your calm daily companion',
    modes: {
      normal: 'Normal Mode',
      quiet: 'Quiet Mode',
      focus: 'Focus Mode',
      hidden: 'Hidden Mode',
    },
    modeDescriptions: {
      normal: 'Gentle presence, all reminders active',
      quiet: 'Minimal movement, sounds muted, non-essential paused',
      focus: 'Study timer active, zero interruptions',
      hidden: 'Minimized to system tray, scheduling in background',
    },
    categories: {
      'eye-care': 'Eye Care',
      hydration: 'Hydration',
      movement: 'Body Movement',
      'study-break': 'Study Break',
      sleep: 'Sleep & Bedtime',
      'daily-routine': 'Daily Routine',
      custom: 'Custom Reminder',
    },
    actions: {
      complete: 'Complete',
      markDone: 'Mark Done',
      snooze: 'Snooze 5m',
      dismiss: 'Dismiss',
      settings: 'Settings',
      start: 'Start',
      pause: 'Pause',
      reset: 'Reset',
      save: 'Save',
      cancel: 'Cancel',
      add: 'Add Reminder',
      export: 'Export Data',
      import: 'Import Data',
      testSound: 'Test Sound',
      showBuddy: 'Show Buddy',
      hideBuddy: 'Hide to Tray',
    },
    panel: {
      todayCare: 'Today\'s care',
      upcoming: 'Next reminder',
      noUpcoming: 'No active reminders left.',
      allCompleted: 'All tasks done.',
      greetings: {
        morning: 'Good morning.',
        afternoon: 'Hello.',
        evening: 'Good evening.',
        night: 'It\'s late, time to rest.',
      },
      nextReminderIn: 'Next reminder in',
    },
    settings: {
      title: 'Wino settings',
      generalTab: 'General & system',
      appearanceTab: 'Appearance & sound',
      remindersTab: 'Reminders',
      characterTab: '3D model',
      dataTab: 'Data',
      alwaysOnTop: 'Always on top',
      launchStartup: 'Launch with Windows',
      speechBubble: 'Show message bubble',
      bubbleDuration: 'Message duration',
      soundEnabled: 'Reminder sound',
      volume: 'Volume',
      characterSize: 'Character size',
      snoozeTime: 'Snooze length',
      minutes: 'min',
      seconds: 'sec',
      resetDefaults: 'Reset to defaults',
      exportDesc: 'Save settings and tasks to a JSON file',
      importDesc: 'Restore from a JSON backup file',
    },
    reminders: {
      intervalLabel: 'Repeat every',
      timeLabel: 'Time',
      enabled: 'Enabled',
      disabled: 'Disabled',
    },
    tray: {
      title: 'Wino',
      status: 'Enabled',
      exit: 'Exit',
    },
  },
  fa: {
    appName: 'وینو',
    tagline: 'همراه دسکتاپ',
    modes: {
      normal: 'عادی',
      quiet: 'بی‌صدا',
      focus: 'تمرکز',
      hidden: 'پنهان',
    },
    modeDescriptions: {
      normal: 'حضور عادی و یادآورهای فعال',
      quiet: 'حرکات کم و صدای خاموش',
      focus: 'حالت مطالعه بدون مزاحمت',
      hidden: 'پنهان در سینی ویندوز',
    },
    categories: {
      'eye-care': 'استراحت چشم',
      hydration: 'آب',
      movement: 'تحرک',
      'study-break': 'مطالعه',
      sleep: 'خواب',
      'daily-routine': 'برنامه روزانه',
      custom: 'شخصی',
    },
    actions: {
      complete: 'انجام شد',
      markDone: 'ثبت',
      snooze: '۵ دقیقه بعد',
      dismiss: 'بستن',
      settings: 'تنظیمات',
      start: 'شروع',
      pause: 'توقف',
      reset: 'بازنشانی',
      save: 'ذخیره',
      cancel: 'لغو',
      add: 'افزودن',
      export: 'خروجی JSON',
      import: 'بازیابی JSON',
      testSound: 'تست صدا',
      showBuddy: 'نمایش کاراکتر',
      hideBuddy: 'مخفی در سینی',
    },
    panel: {
      todayCare: 'کارهای امروز',
      upcoming: 'یادآور بعدی',
      noUpcoming: 'یادآور فعالی نیست.',
      allCompleted: 'همه کارها انجام شد.',
      greetings: {
        morning: 'صبح بخیر.',
        afternoon: 'سلام. حواست به استراحتت باشه.',
        evening: 'غروب بخیر.',
        night: 'دیروقته، کم‌کم استراحت کن.',
      },
      nextReminderIn: 'یادآور بعدی تا',
    },
    settings: {
      title: 'تنظیمات وینو',
      generalTab: 'عمومی',
      appearanceTab: 'ظاهر و صدا',
      remindersTab: 'یادآورها',
      characterTab: 'مدل سه‌بعدی',
      dataTab: 'داده‌ها',
      alwaysOnTop: 'همیشه بالای پنجره‌ها',
      launchStartup: 'اجرای خودکار با ویندوز',
      speechBubble: 'نمایش حباب پیام',
      bubbleDuration: 'مدت نمایش پیام',
      soundEnabled: 'صدای زنگ یادآور',
      volume: 'میزان صدا',
      characterSize: 'اندازه کاراکتر',
      snoozeTime: 'مدت تعویق',
      minutes: 'دقیقه',
      seconds: 'ثانیه',
      resetDefaults: 'بازنشانی به پیش‌فرض',
      exportDesc: 'ذخیره داده‌ها و تنظیمات در فایل JSON',
      importDesc: 'بازیابی داده‌ها از فایل JSON',
    },
    reminders: {
      intervalLabel: 'تکرار هر',
      timeLabel: 'ساعت',
      enabled: 'فعال',
      disabled: 'غیرفعال',
    },
    tray: {
      title: 'وینو · Wino',
      status: 'فعال',
      exit: 'خروج',
    },
  },
};

export function getTranslation(lang: Language) {
  return translations[lang] || translations.fa;
}

export function getTimeBasedGreeting(
  hour = new Date().getHours(),
  ageProfile: AgeProfile = 'student'
): string {
  if (ageProfile === 'teen') {
    if (hour >= 5 && hour < 11) return tr('سلام رفیق! امروز قراره بترکونیم، چه برنامه‌ای داریم؟');
    if (hour >= 11 && hour < 15) return tr('ظهر بخیر! وسط کار یه استراحت کوتاه یادت نره.');
    if (hour >= 15 && hour < 19) return tr('عصر بخیر! نصف روز رو عالی اومدی.');
    if (hour >= 19 && hour <= 23) return tr('شب بخیر رفیق! امروز کلی جلو افتادی.');
    return tr('هنوز بیداری؟ گوشی و سیستم رو ببند که فردا سرحال باشی!');
  }

  if (ageProfile === 'adult') {
    if (hour >= 5 && hour < 11) return tr('صبح بخیر. برنامه و اولویت‌های امروزتان چیست؟');
    if (hour >= 11 && hour < 15) return tr('ظهر بخیر. فراموش نکنید چند دقیقه استراحت کنید.');
    if (hour >= 15 && hour < 19) return tr('عصر بخیر. خسته نباشید، نیمه روز را پشت سر گذاشتید.');
    if (hour >= 19 && hour <= 23) return tr('شب بخیر. خسته نباشید و اوقات آرامی داشته باشید.');
    return tr('وقت استراحت رسیده است؛ برای فردای پربازده بهتر است استراحت کنید.');
  }

  if (hour >= 5 && hour < 11) {
    return tr('صبح بخیر! امروز چه برنامه‌ای داریم؟');
  }
  if (hour >= 11 && hour < 15) {
    return tr('ظهر بخیر! یادت نره یه استراحت کوتاه بکنی.');
  }
  if (hour >= 15 && hour < 19) {
    return tr('عصر بخیر! نصف روز رو گذروندی، آفرین.');
  }
  if (hour >= 19 && hour <= 23) {
    return tr('شب بخیر! امشب هم خوب کار کردی.');
  }
  return tr('هنوز بیداری؟ بهتره زودتر بخوابی تا فردا سرحال باشی.');
}

export function getGreetingByTone(
  tone: PersonalityTone,
  ageProfile: AgeProfile = 'student'
): string {
  const hour = new Date().getHours();
  if (tone === 'minimal') {
    if (hour >= 5 && hour < 11) return tr('صبح بخیر! امروز چه برنامه‌ای داریم؟');
    if (hour >= 11 && hour < 15) return tr('ظهر بخیر!');
    if (hour >= 15 && hour < 19) return tr('عصر بخیر!');
    if (hour >= 19) return tr('شب بخیر!');
    return tr('هنوز بیداری؟ بهتره زودتر بخوابی تا فردا سرحال باشی.');
  }
  return getTimeBasedGreeting(hour, ageProfile);
}

export function getMemoryFollowUpCopy(
  event: MemoryEventItem,
  ageProfile: AgeProfile = 'student',
  isPastEvent = true
): { title: string; message: string; pose: CharacterPose } {
  const titleText = event.title;
  const timeSuffix = event.time
    ? getLang() === 'fa'
      ? ` (${toPersianDigits(event.time)})`
      : ` (${event.time})`
    : '';

  if (isPastEvent) {
    if (event.kind === 'exam') {
      return {
        title: tr('پیگیری امتحان دیروز'),
        pose: 'cheer',
        message:
          ageProfile === 'adult'
            ? tr('امیدوارم آزمون «{title}» دیروزتان به خوبی سپری شده باشد.', { title: titleText })
            : ageProfile === 'teen'
              ? tr('امیدوارم امتحان «{title}» دیروزت عالی بوده باشه! چطور دادی رفیق؟', { title: titleText })
              : tr('امیدوارم امتحان «{title}» دیروزت خوب بوده باشه! خسته نباشی.', { title: titleText }),
      };
    }

    if (event.kind === 'meeting') {
      return {
        title: tr('پیگیری برنامه دیروز'),
        pose: 'wave',
        message:
          ageProfile === 'adult'
            ? tr('امیدوارم جلسه «{title}» دیروزتان نتیجه‌بخش بوده باشد.', { title: titleText })
            : tr('برنامه «{title}» دیروزت چطور پیش رفت؟', { title: titleText }),
      };
    }

    if (event.kind === 'study') {
      return {
        title: tr('ادامه مسیر مطالعه'),
        pose: 'reading',
        message:
          ageProfile === 'adult'
            ? tr('مطالعه «{title}» دیروز انجام شد؟ امروز هم با هم ادامه دهیم؟', { title: titleText })
            : tr('مطالعه «{title}» دیروزت خوب پیش رفت؟ امروز ادامه‌اش بدیم؟', { title: titleText }),
      };
    }

    return {
      title: tr('یادآوری از دیروز'),
      pose: 'thinking',
      message:
        ageProfile === 'adult'
          ? tr('کارِ «{title}» دیروز به سرانجام رسید؟ در صورت نیاز امروز پیگیری‌اش کنیم.', { title: titleText })
          : tr('کارِ «{title}» دیروزت انجام شد؟ اگر مونده می‌تونیم امروز جمعش کنیم.', { title: titleText }),
    };
  }

  // Same-day reminder check-in
  if (event.kind === 'exam') {
    return {
      title: tr('آمادگی برای امروز'),
      pose: 'study',
      message:
        ageProfile === 'adult'
          ? tr('امروز آزمون «{title}»{time} را دارید؛ آرزوی موفقیت می‌کنم.', {
              title: titleText,
              time: timeSuffix,
            })
          : tr('امروز امتحان «{title}»{time} رو داری؛ نفس عمیق بکش، کامل آماده‌ای!', {
              title: titleText,
              time: timeSuffix,
            }),
    };
  }

  return {
    title: tr('برنامه امروز'),
    pose: 'wave',
    message:
      ageProfile === 'adult'
        ? tr('یادتان نرود امروز «{title}»{time} در برنامه است.', {
            title: titleText,
            time: timeSuffix,
          })
        : tr('یادت نره امروز «{title}»{time} رو داری؛ حواسم بهت هست!', {
            title: titleText,
            time: timeSuffix,
          }),
  };
}
