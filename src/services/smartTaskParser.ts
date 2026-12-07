import { CharacterPose } from '../components/Character/CharacterFallback';
import { DayOfWeek, MemoryEventKind, ReminderCategory } from '../types/reminders';
import { formatJalaliDate, toPersianDigits } from './jalali';
import { tr } from './lang';

export type SmartScheduleMode = 'scheduled' | 'interval' | 'date_event' | 'task_only';

export interface ParsedSmartTask {
  raw: string;
  title: string;
  mode: SmartScheduleMode;
  scheduledTime?: string; // 'HH:mm'
  targetDate?: string; // 'YYYY-MM-DD'
  dateOffsetDays?: number;
  intervalMinutes?: number;
  recurringDaily?: boolean;
  daysOfWeek?: DayOfWeek[];
  category: ReminderCategory;
  eventKind: MemoryEventKind;
  pose: CharacterPose;
  hasExplicitDate: boolean;
}

const ALL_DAYS: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function normalizeText(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toLocalIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeDateTimeTimestamp(targetDateIso: string, timeHHmm?: string): number {
  const [y, m, day] = targetDateIso.split('-').map((n) => parseInt(n, 10));
  const [hh, mm] = (timeHHmm || '09:00').split(':').map((n) => parseInt(n, 10));
  const d = new Date(
    y,
    (m || 1) - 1,
    day || 1,
    Number.isFinite(hh) ? hh : 9,
    Number.isFinite(mm) ? mm : 0,
    0,
    0
  );
  return d.getTime();
}

export function classifyIntent(norm: string): {
  category: ReminderCategory;
  eventKind: MemoryEventKind;
  pose: CharacterPose;
} {
  if (
    /(امتحان|آزمون|کوییز|کویز|میان‌ترم|میان ترم|پایان‌ترم|پایان ترم|کنکور|تست|ارزیابی|\bexam\b|\bquiz\b|\bmidterm\b|\bfinal\b)/i.test(
      norm
    )
  ) {
    return { category: 'custom', eventKind: 'exam', pose: 'study' };
  }
  if (
    /(جلسه|میتینگ|تماس|ارائه|دفاع|قرار|دکتر|دندانپزشک|مصاحبه|کلاس|سمینار|وبینار|\bmeeting\b|\bcall\b|\bappointment\b|\bclass\b|\bpresentation\b)/i.test(
      norm
    )
  ) {
    return { category: 'custom', eventKind: 'meeting', pose: 'wave' };
  }
  if (
    /(مطالعه|درس|فصل|صفحه|جزوه|تمرین|تکلیف|پروژه|مقاله|مرور|کتاب|خلاصه‌برداری|خلاصه برداری|کدنویسی|\bstudy\b|\bread\b|\bhomework\b|\bproject\b)/i.test(
      norm
    )
  ) {
    return { category: 'study-break', eventKind: 'study', pose: 'reading' };
  }
  if (
    /(قرص|دارو|ویتامین|مکمل|شربت|آنتی‌بیوتیک|کپسول|\bpill\b|\bmeds?\b|\bmedicine\b|\bvitamin\b)/i.test(
      norm
    )
  ) {
    return { category: 'daily-routine', eventKind: 'task', pose: 'drink' };
  }
  if (/(آب|نوشیدنی|چای|قهوه|دمنوش|مایعات|\bwater\b|\bdrink\b|\bhydrat)/i.test(norm)) {
    return { category: 'hydration', eventKind: 'task', pose: 'drink' };
  }
  if (/(چشم|پلک|مانیتور|\beye\b)/i.test(norm)) {
    return { category: 'eye-care', eventKind: 'task', pose: 'wave' };
  }
  if (
    /(ورزش|کشش|پیاده‌روی|پیاده روی|نرمش|باشگاه|دویدن|\bstretch\b|\bwalk\b|\bgym\b|\bworkout\b)/i.test(
      norm
    )
  ) {
    return { category: 'movement', eventKind: 'task', pose: 'cheer' };
  }
  if (/(خواب|چرت|استراحت شب|بخوابم|\bsleep\b|\bnap\b|\bbedtime\b)/i.test(norm)) {
    return { category: 'sleep', eventKind: 'event', pose: 'sleep' };
  }
  return { category: 'custom', eventKind: 'task', pose: 'cheer' };
}

function parseRecurrenceRule(norm: string): {
  recurringDaily: boolean;
  daysOfWeek?: DayOfWeek[];
  impliedClock?: string;
  eveningBias?: boolean;
  matchedFragments: string[];
} {
  const matchedFragments: string[] = [];

  const evenDays = norm.match(/(?:روزهای\s*زوج|\beven\s*days\b)/i);
  if (evenDays) {
    matchedFragments.push(evenDays[0]);
    return {
      recurringDaily: true,
      daysOfWeek: ['sat', 'mon', 'wed'],
      matchedFragments,
    };
  }

  const oddDays = norm.match(/(?:روزهای\s*فرد|\bodd\s*days\b)/i);
  if (oddDays) {
    matchedFragments.push(oddDays[0]);
    return {
      recurringDaily: true,
      daysOfWeek: ['sun', 'tue', 'thu'],
      matchedFragments,
    };
  }

  const recurringWeekdays: Array<{ pattern: RegExp; day: DayOfWeek }> = [
    { pattern: /(?:هر\s*یک\s*شنبه|هر\s*یکشنبه|یک\s*شنبه\s*ها|یکشنبه\s*ها|\bevery\s+sunday\b)/i, day: 'sun' },
    { pattern: /(?:هر\s*دو\s*شنبه|هر\s*دوشنبه|دو\s*شنبه\s*ها|دوشنبه\s*ها|\bevery\s+monday\b)/i, day: 'mon' },
    { pattern: /(?:هر\s*سه\s*شنبه|هر\s*سه‌شنبه|سه\s*شنبه\s*ها|سه‌شنبه\s*ها|\bevery\s+tuesday\b)/i, day: 'tue' },
    { pattern: /(?:هر\s*چهار\s*شنبه|هر\s*چهارشنبه|چهار\s*شنبه\s*ها|چهارشنبه\s*ها|\bevery\s+wednesday\b)/i, day: 'wed' },
    { pattern: /(?:هر\s*پنج\s*شنبه|هر\s*پنجشنبه|پنج\s*شنبه\s*ها|پنجشنبه\s*ها|\bevery\s+thursday\b)/i, day: 'thu' },
    { pattern: /(?:هر\s*جمعه|جمعه\s*ها|\bevery\s+friday\b)/i, day: 'fri' },
    { pattern: /(?:هر\s*شنبه|شنبه\s*ها|\bevery\s+saturday\b)/i, day: 'sat' },
  ];
  for (const rw of recurringWeekdays) {
    const m = norm.match(rw.pattern);
    if (m) {
      matchedFragments.push(m[0]);
      return {
        recurringDaily: true,
        daysOfWeek: [rw.day],
        matchedFragments,
      };
    }
  }

  const dailyNight = norm.match(/(?:هر\s*شب|\bevery\s*night\b|\bnightly\b)/i);
  if (dailyNight) {
    matchedFragments.push(dailyNight[0]);
    return {
      recurringDaily: true,
      daysOfWeek: [...ALL_DAYS],
      impliedClock: '22:00',
      eveningBias: true,
      matchedFragments,
    };
  }

  const dailyMorning = norm.match(/(?:هر\s*صبح|\bevery\s*morning\b)/i);
  if (dailyMorning) {
    matchedFragments.push(dailyMorning[0]);
    return { recurringDaily: true, daysOfWeek: [...ALL_DAYS], impliedClock: '08:30', matchedFragments };
  }

  const dailyEvening = norm.match(/(?:هر\s*عصر|\bevery\s*evening\b)/i);
  if (dailyEvening) {
    matchedFragments.push(dailyEvening[0]);
    return {
      recurringDaily: true,
      daysOfWeek: [...ALL_DAYS],
      impliedClock: '17:30',
      eveningBias: true,
      matchedFragments,
    };
  }

  const dailyAny = norm.match(/(?:هر\s*روز|روزانه|\bevery\s*day\b|\bdaily\b)/i);
  if (dailyAny) {
    matchedFragments.push(dailyAny[0]);
    return { recurringDaily: true, daysOfWeek: [...ALL_DAYS], matchedFragments };
  }

  return { recurringDaily: false, matchedFragments };
}

function parseDateExpression(
  norm: string,
  now: Date
): {
  targetDate?: string;
  dateOffsetDays?: number;
  matchedFragments: string[];
  eveningBias: boolean;
} {
  const matchedFragments: string[] = [];
  let dateOffsetDays: number | undefined;
  let eveningBias = false;

  if (/پس\s*فردا/.test(norm)) {
    dateOffsetDays = 2;
    matchedFragments.push('پس فردا', 'پس‌فردا');
  } else if (/(^|\s)(فردا|\btomorrow\b)(\s|$)/i.test(norm)) {
    dateOffsetDays = 1;
    matchedFragments.push('فردا', 'tomorrow');
  } else if (/(^|\s)(امشب|\btonight\b)(\s|$)/i.test(norm)) {
    dateOffsetDays = 0;
    eveningBias = true;
    matchedFragments.push('امشب', 'tonight');
  } else if (/(^|\s)(امروز|\btoday\b)(\s|$)/i.test(norm)) {
    dateOffsetDays = 0;
    matchedFragments.push('امروز', 'today');
  } else {
    const weekdayMap: Array<{ pattern: RegExp; jsDay: number }> = [
      { pattern: /یک\s*شنبه|یکشنبه|\bsunday\b/i, jsDay: 0 },
      { pattern: /دو\s*شنبه|دوشنبه|\bmonday\b/i, jsDay: 1 },
      { pattern: /سه\s*شنبه|سه‌شنبه|\btuesday\b/i, jsDay: 2 },
      { pattern: /چهار\s*شنبه|چهارشنبه|\bwednesday\b/i, jsDay: 3 },
      { pattern: /پنج\s*شنبه|پنجشنبه|\bthursday\b/i, jsDay: 4 },
      { pattern: /(^|\s)(جمعه|\bfriday\b)(\s|$)/i, jsDay: 5 },
      { pattern: /(^|\s)(شنبه|\bsaturday\b)(\s|$)/i, jsDay: 6 },
    ];
    for (const w of weekdayMap) {
      const m = norm.match(w.pattern);
      if (m) {
        const currentDay = now.getDay();
        let diff = (w.jsDay - currentDay + 7) % 7;
        if (diff === 0) diff = 7;
        dateOffsetDays = diff;
        matchedFragments.push(m[0].trim());
        break;
      }
    }
  }

  if (dateOffsetDays === undefined) {
    return { matchedFragments, eveningBias };
  }

  const target = new Date(now);
  target.setDate(target.getDate() + dateOffsetDays);
  return {
    targetDate: toLocalIso(target),
    dateOffsetDays,
    matchedFragments,
    eveningBias,
  };
}

function parseIntervalMinutes(norm: string): { intervalMinutes?: number; matched?: string } {
  const halfHr = norm.match(/(?:هر|every)\s*(?:نیم\s*ساعت|half\s*an?\s*hour)/i);
  if (halfHr) {
    return { intervalMinutes: 30, matched: halfHr[0] };
  }

  const oneHalfHr = norm.match(/(?:هر)\s*(?:یک|یه)\s*ساعت\s*(?:و\s*نیم)?/);
  if (oneHalfHr) {
    const hasHalf = /نیم/.test(oneHalfHr[0]);
    return { intervalMinutes: hasHalf ? 90 : 60, matched: oneHalfHr[0] };
  }

  const numericInterval = norm.match(
    /(?:هر|every)\s*(\d{1,3})\s*(ساعت|دقیقه|د|hours?|hrs?|h|minutes?|mins?|m)(?=\s|$|[.,،!؛;])/i
  );
  if (numericInterval) {
    const val = parseInt(numericInterval[1], 10);
    const unit = numericInterval[2].toLowerCase();
    if (Number.isFinite(val) && val > 0) {
      const isHour = unit.startsWith('ساعت') || unit.startsWith('h');
      const mins = Math.min(720, Math.max(5, isHour ? val * 60 : val));
      return { intervalMinutes: mins, matched: numericInterval[0] };
    }
  }

  return {};
}

function parseClockAndRelativeTime(
  norm: string,
  now: Date,
  dateOffsetDays: number | undefined,
  eveningBias: boolean,
  isRecurring = false
): {
  scheduledTime?: string;
  matchedFragments: string[];
} {
  const matchedFragments: string[] = [];

  // 1. Relative offset: "تا ۳۰ دقیقه دیگه", "یه ساعت دیگه", "یک ساعت و نیم دیگه", "in 20 mins"
  const relOneHalf = norm.match(/(?:تا\s*)?(?:یک|یه)\s*ساعت\s*و\s*نیم\s*(?:دیگه|دیگر|بعد)/i);
  if (relOneHalf) {
    matchedFragments.push(relOneHalf[0]);
    const target = new Date(now.getTime() + 90 * 60 * 1000);
    return {
      scheduledTime: `${String(target.getHours()).padStart(2, '0')}:${String(target.getMinutes()).padStart(2, '0')}`,
      matchedFragments,
    };
  }

  const relMatch = norm.match(
    /(?:تا\s*)?(?:(\d{1,3})\s*(ساعت|دقیقه|hours?|hrs?|minutes?|mins?)\s*(?:دیگه|دیگر|بعد)|(?:یه|یک)\s*(ساعت|ربع)\s*(?:دیگه|دیگر|بعد)|نیم\s*ساعت\s*(?:دیگه|دیگر|بعد)|\bin\s*(\d{1,3})\s*(hours?|hrs?|minutes?|mins?)\b)/i
  );
  if (relMatch) {
    matchedFragments.push(relMatch[0]);
    let addMins = 0;
    if (relMatch[1]) {
      const num = parseInt(relMatch[1], 10);
      const unit = relMatch[2].toLowerCase();
      addMins = unit.startsWith('ساعت') || unit.startsWith('h') ? num * 60 : num;
    } else if (relMatch[3]) {
      addMins = relMatch[3] === 'ساعت' ? 60 : 15;
    } else if (relMatch[4]) {
      const num = parseInt(relMatch[4], 10);
      const unit = relMatch[5].toLowerCase();
      addMins = unit.startsWith('h') ? num * 60 : num;
    } else {
      addMins = 30;
    }
    if (addMins > 0 && addMins <= 720) {
      const target = new Date(now.getTime() + addMins * 60 * 1000);
      const hh = String(target.getHours()).padStart(2, '0');
      const mm = String(target.getMinutes()).padStart(2, '0');
      return { scheduledTime: `${hh}:${mm}`, matchedFragments };
    }
  }

  // 2. Persian/English explicit clock time
  const timePatterns: RegExp[] = [
    /(?:ساعت|حوالی|حدود|راس|رأس|at|@)\s*(\d{1,2})(?::(\d{1,2})|\s*و\s*(نیم|ربع))?\s*(صبح|ظهر|عصر|بعدازظهر|بعد\s*از\s*ظهر|شب|بامداد|am|pm)?/i,
    /\b(\d{1,2}):(\d{2})\s*(صبح|ظهر|عصر|بعدازظهر|شب|am|pm)?/i,
    /\b(\d{1,2})\s*(am|pm)\b/i,
    /(?:^|\s)(\d{1,2})(?::(\d{1,2})|\s*و\s*(نیم|ربع))?\s*(صبح|ظهر|عصر|بعدازظهر|بعد\s*از\s*ظهر|شب|بامداد)(?=\s|$|[.,،!؛;])/i,
    /(?:امشب|صبح|ظهر|عصر|شب)\s*(\d{1,2})(?::(\d{2})|\s*و\s*(نیم|ربع))?/i,
  ];

  for (let idx = 0; idx < timePatterns.length; idx++) {
    const m = norm.match(timePatterns[idx]);
    if (!m) continue;

    let rawHour = parseInt(m[1], 10);
    if (!Number.isFinite(rawHour) || rawHour < 0 || rawHour > 24) continue;
    if (rawHour === 24) rawHour = 0;

    let minute = 0;
    let period = '';

    if (idx === 0 || idx === 3) {
      if (m[2]) minute = parseInt(m[2], 10) || 0;
      else if (m[3] === 'نیم') minute = 30;
      else if (m[3] === 'ربع') minute = 15;
      period = (m[4] || '').toLowerCase().trim();
    } else if (idx === 1) {
      minute = parseInt(m[2], 10) || 0;
      period = (m[3] || '').toLowerCase().trim();
    } else if (idx === 2) {
      period = (m[2] || '').toLowerCase().trim();
    } else {
      if (m[2]) minute = parseInt(m[2], 10) || 0;
      else if (m[3] === 'نیم') minute = 30;
      else if (m[3] === 'ربع') minute = 15;
      if (/امشب|شب/.test(m[0])) period = 'شب';
      else if (/عصر/.test(m[0])) period = 'عصر';
      else if (/ظهر/.test(m[0])) period = 'ظهر';
      else if (/صبح/.test(m[0])) period = 'صبح';
    }

    minute = Math.min(59, Math.max(0, minute));
    let hour = rawHour;

    if (period) {
      if (/عصر|بعدازظهر|بعد\s*از\s*ظهر|شب|pm/.test(period)) {
        if (hour >= 1 && hour <= 11) hour += 12;
      } else if (/ظهر/.test(period)) {
        if (hour >= 1 && hour <= 4) hour += 12;
      } else if (/صبح|بامداد|am/.test(period)) {
        if (hour === 12) hour = 0;
      }
    } else if (eveningBias && hour >= 1 && hour <= 11) {
      hour += 12;
    } else if (!isRecurring && (dateOffsetDays === undefined || dateOffsetDays === 0) && hour >= 1 && hour <= 11) {
      const candidateAm = new Date(now);
      candidateAm.setHours(hour, minute, 0, 0);
      const candidatePm = new Date(now);
      candidatePm.setHours(hour + 12, minute, 0, 0);
      if (
        candidateAm.getTime() < now.getTime() - 2 * 60 * 1000 &&
        candidatePm.getTime() > now.getTime()
      ) {
        hour += 12;
      }
    }

    matchedFragments.push(m[0].trim());
    return {
      scheduledTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      matchedFragments,
    };
  }

  // 3. Implied time-of-day anchors (only if explicitly paired with a time-of-day word like امشب/عصر/صبح/ظهر)
  if (/آخر\s*شب/.test(norm)) {
    matchedFragments.push('آخر شب');
    return { scheduledTime: '22:30', matchedFragments };
  }
  if (/(^|\s)(امشب|\btonight\b)(\s|$)/i.test(norm)) {
    return { scheduledTime: '20:30', matchedFragments };
  }
  if (/(^|\s)(عصر|بعدازظهر|بعد\s*از\s*ظهر)(\s|$)/.test(norm)) {
    matchedFragments.push('عصر', 'بعدازظهر', 'بعد از ظهر');
    return { scheduledTime: '17:00', matchedFragments };
  }
  if (/(^|\s)(ظهر)(\s|$)/.test(norm)) {
    matchedFragments.push('ظهر');
    return { scheduledTime: '13:00', matchedFragments };
  }
  if (/(^|\s)(صبح)(\s|$)/.test(norm) && dateOffsetDays !== undefined) {
    matchedFragments.push('صبح');
    return { scheduledTime: '09:00', matchedFragments };
  }

  return { matchedFragments };
}

function cleanTaskTitle(rawNorm: string, tokensToRemove: string[]): string {
  let cleaned = rawNorm;

  const sorted = [...tokensToRemove].filter(Boolean).sort((a, b) => b.length - a.length);
  for (const tok of sorted) {
    cleaned = cleaned.split(tok).join(' ');
  }

  cleaned = cleaned
    .replace(
      /(?:^|\s)(?:لطفا|لطفاً|یادم\s*بنداز(?:\s*که)?|یادآوری\s*کن(?:\s*که)?|ثبت\s*کن|یه\s*یادآور|بگو\s*که|باید|می‌خوام|میخوام|دارم|بشه|کنم|بکنم|رو|را|در|توی|تو|please|remind\s*me(?:\s*to)?|i\s*have(?:\s*an?)?|schedule)(?=\s|$)/gi,
      ' '
    )
    .replace(/^[\s\-•*،,.:;؛]+|[\s\-•*،,.:;؛]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 2) {
    return rawNorm.replace(/^[\s\-•*0-9.)]+/, '').trim();
  }
  return cleaned;
}

export function parseSmartLine(rawLine: string, now = new Date()): ParsedSmartTask | null {
  const trimmed = rawLine.replace(/^[\s\-•*]+|^\d+[.)]\s*/, '').trim();
  if (!trimmed) return null;

  const norm = normalizeText(trimmed);
  const intent = classifyIntent(norm);
  const { intervalMinutes, matched: intervalMatched } = parseIntervalMinutes(norm);
  const recurrence = parseRecurrenceRule(norm);
  const dateInfo = recurrence.recurringDaily
    ? { targetDate: undefined, dateOffsetDays: undefined, matchedFragments: [], eveningBias: false }
    : parseDateExpression(norm, now);

  const timeInfo = intervalMinutes
    ? { scheduledTime: undefined, matchedFragments: [] }
    : parseClockAndRelativeTime(
        norm,
        now,
        dateInfo.dateOffsetDays,
        Boolean(dateInfo.eveningBias || recurrence.eveningBias),
        recurrence.recurringDaily
      );

  const resolvedClock = timeInfo.scheduledTime || recurrence.impliedClock;

  const tokensToRemove = [
    intervalMatched || '',
    ...recurrence.matchedFragments,
    ...dateInfo.matchedFragments,
    ...timeInfo.matchedFragments,
  ];
  const title = cleanTaskTitle(norm, tokensToRemove);

  const todayIso = toLocalIso(now);
  const hasExplicitDate = Boolean(
    !recurrence.recurringDaily && dateInfo.targetDate && dateInfo.targetDate !== todayIso
  );

  let mode: SmartScheduleMode = 'task_only';
  if (intervalMinutes) {
    mode = 'interval';
  } else if (recurrence.recurringDaily && (resolvedClock || recurrence.daysOfWeek)) {
    mode = 'scheduled';
  } else if (hasExplicitDate && !resolvedClock) {
    mode = 'date_event';
  } else if (resolvedClock) {
    mode = 'scheduled';
  }

  return {
    raw: trimmed,
    title,
    mode,
    scheduledTime: resolvedClock || (recurrence.recurringDaily ? '09:00' : undefined),
    targetDate: dateInfo.targetDate || todayIso,
    dateOffsetDays: dateInfo.dateOffsetDays ?? 0,
    intervalMinutes,
    recurringDaily: recurrence.recurringDaily,
    daysOfWeek: recurrence.daysOfWeek,
    category: intent.category,
    eventKind: intent.eventKind,
    pose: intent.pose,
    hasExplicitDate,
  };
}

/** Parses single sentence, multi-line schedule, OR semicolon-separated clauses. */
export function parseSmartInput(input: string, now = new Date()): ParsedSmartTask[] {
  const chunks = input
    .split(/\r?\n|[؛;]+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedSmartTask[] = [];
  for (const chunk of chunks) {
    const parsed = parseSmartLine(chunk, now);
    if (parsed) results.push(parsed);
  }
  return results;
}

/**
 * Extracts only actionable reminders/events from free-form notes or clipboard text,
 * ignoring plain sentences with no time, interval, date, or event intent.
 */
export function extractSmartRemindersFromNotes(input: string, now = new Date()): ParsedSmartTask[] {
  return parseSmartInput(input, now).filter(
    (item) => item.mode !== 'task_only' || item.eventKind === 'exam' || item.eventKind === 'meeting'
  );
}

export function formatParsedBadge(item: ParsedSmartTask, lang: 'fa' | 'en'): string {
  const parts: string[] = [];
  if (item.mode === 'interval' && item.intervalMinutes) {
    if (lang === 'fa') {
      parts.push(
        item.intervalMinutes >= 60 && item.intervalMinutes % 60 === 0
          ? `هر ${toPersianDigits(item.intervalMinutes / 60)} ساعت`
          : `هر ${toPersianDigits(item.intervalMinutes)} دقیقه`
      );
    } else {
      parts.push(
        item.intervalMinutes >= 60 && item.intervalMinutes % 60 === 0
          ? `Every ${item.intervalMinutes / 60}h`
          : `Every ${item.intervalMinutes}m`
      );
    }
  } else {
    if (item.recurringDaily) {
      if (item.daysOfWeek && item.daysOfWeek.length > 0 && item.daysOfWeek.length < 7) {
        if (item.daysOfWeek.length === 3 && item.daysOfWeek.includes('sat')) {
          parts.push(tr('روزهای زوج'));
        } else if (item.daysOfWeek.length === 3 && item.daysOfWeek.includes('sun')) {
          parts.push(tr('روزهای فرد'));
        } else {
          parts.push(tr('هفتگی'));
        }
      } else {
        parts.push(tr('هر روز'));
      }
    } else if (item.hasExplicitDate && item.targetDate) {
      if (item.dateOffsetDays === 1) {
        parts.push(tr('فردا'));
      } else if (item.dateOffsetDays === 2) {
        parts.push(lang === 'fa' ? 'پس‌فردا' : 'In 2 days');
      } else {
        parts.push(lang === 'fa' ? formatJalaliDate(item.targetDate) : item.targetDate);
      }
    }
    if (item.scheduledTime) {
      parts.push(lang === 'fa' ? `ساعت ${toPersianDigits(item.scheduledTime)}` : item.scheduledTime);
    }
  }

  if (parts.length === 0) {
    parts.push(tr('ثبت در کارهای امروز'));
  }

  return `${item.title} · ${parts.join(' · ')}`;
}
