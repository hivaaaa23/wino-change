import { detectDefaultLanguage } from './lang';
import { AppSettings, StoredData, ThemePreset, BehaviorProfile } from '../types/settings';
import {
  ReminderItem,
  DailyActivity,
  DayOfWeek,
  DailyStats,
  CountdownEvent,
  PinnedShortcut,
  MemoryEventItem,
  MemoryEventKind,
} from '../types/reminders';
import { CharacterPose } from '../components/Character/CharacterFallback';
import { toggleEquipWithSlot } from './accessories';
import { proService } from './pro';

const STORAGE_KEY = 'nova_desktop_buddy_data_v1';

export const ALL_DAYS: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

// تاریخ «محلی» (نه UTC) تا روز دقیقاً نیمه‌شب خودت عوض شود
function localIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayIsoDate(): string {
  return localIso(new Date());
}

const MAX_STATS_HISTORY = 120;

function hasActivity(s: DailyStats): boolean {
  return (
    (s.waterCount || 0) +
      (s.eyeBreaksCount || 0) +
      (s.stretchCount || 0) +
      (s.focusMinutes || 0) +
      (s.completedCount || 0) +
      (s.activeMinutes || 0) +
      (s.breaksCount || 0) +
      (s.tasksCompletedCount || 0) >
    0
  );
}

/** آمار یک روز گذشته را به سابقه اضافه می‌کند (اگر فعالیتی داشته). */
function archiveStats(history: DailyStats[], prev: DailyStats | undefined): DailyStats[] {
  const list = Array.isArray(history) ? history.filter((h) => h && typeof h.date === 'string') : [];
  if (!prev || !prev.date || prev.date === getTodayIsoDate() || !hasActivity(prev)) return list;
  const without = list.filter((h) => h.date !== prev.date);
  return [...without, prev].sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_STATS_HISTORY);
}

export function getDefaultDailyStats(): DailyStats {
  return {
    date: getTodayIsoDate(),
    waterCount: 0,
    eyeBreaksCount: 0,
    stretchCount: 0,
    focusMinutes: 0,
    completedCount: 0,
    activeMinutes: 0,
    breaksCount: 0,
    tasksCompletedCount: 0,
    tasksTotalCount: 0,
  };
}

export function isoDaysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localIso(d);
}

export function addDaysIsoDate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return localIso(d);
}

function pruneMemoryEvents(list: unknown): MemoryEventItem[] {
  if (!Array.isArray(list)) return [];
  const cutoffIso = isoDaysAgo(14);
  return list
    .filter(
      (m): m is MemoryEventItem =>
        Boolean(m) &&
        typeof m.id === 'string' &&
        typeof m.title === 'string' &&
        typeof m.date === 'string' &&
        (!m.followedUp || m.date >= cutoffIso)
    )
    .slice(-40);
}

/** Streak counts only if it was extended today or yesterday; otherwise it is broken (0). */
export function getActiveStreak(settings: { breakStreak?: number; lastStreakDate?: string }): number {
  const last = settings.lastStreakDate;
  if (!last) return 0;
  if (last === getTodayIsoDate() || last === isoDaysAgo(1)) return settings.breakStreak || 0;
  return 0;
}

export const DEFAULT_REMINDERS: ReminderItem[] = [
  {
    id: 'eye-care-1',
    category: 'eye-care',
    title: 'Screen Eye Break',
    titleFa: 'استراحت چشم‌ها',
    message: 'Focus your eyes on something far away for 20 seconds.',
    messageFa: 'چشمات رو ۲۰ ثانیه به چیزی دور بدوز.',
    enabled: true,
    type: 'interval',
    intervalMinutes: 25,
    daysOfWeek: [...ALL_DAYS],
    nextScheduledAt: Date.now() + 25 * 60 * 1000,
    soundEnabled: true,
    soundType: 'chime',
    pose: 'wave',
  },
  {
    id: 'hydration-1',
    category: 'hydration',
    title: 'Water Refresh',
    titleFa: 'نوشیدن آب',
    message: 'Time for a refreshing glass of water to keep your body energized.',
    messageFa: 'وقت یه لیوان آبه. بدنت بهش نیاز داره.',
    enabled: true,
    type: 'interval',
    intervalMinutes: 45,
    daysOfWeek: [...ALL_DAYS],
    nextScheduledAt: Date.now() + 45 * 60 * 1000,
    soundEnabled: true,
    soundType: 'water',
    pose: 'drink',
  },
  {
    id: 'movement-1',
    category: 'movement',
    title: 'Neck & Shoulders Stretch',
    titleFa: 'کشش گردن و شانه',
    message: 'Slowly turn your neck left and right, 10 seconds each side.',
    messageFa: 'گردنت رو آروم به چپ و راست بچرخون، هر طرف ۱۰ ثانیه.',
    enabled: true,
    type: 'interval',
    intervalMinutes: 90,
    daysOfWeek: [...ALL_DAYS],
    nextScheduledAt: Date.now() + 90 * 60 * 1000,
    soundEnabled: true,
    soundType: 'gentle',
    pose: 'wave',
  },
  {
    id: 'study-break-1',
    category: 'study-break',
    title: 'Study Session Break',
    titleFa: 'استراحت درس و تمرکز',
    message: 'Great focus block. Step away from your desk for a few minutes.',
    messageFa: 'این بخش مطالعه تموم شد. چند دقیقه استراحت کن.',
    enabled: true,
    type: 'timer',
    intervalMinutes: 25,
    daysOfWeek: [...ALL_DAYS],
    nextScheduledAt: Date.now() + 25 * 60 * 1000,
    soundEnabled: true,
    soundType: 'bell',
    pose: 'study',
  },
  {
    id: 'sleep-1',
    category: 'sleep',
    title: 'Time for Bed',
    titleFa: 'زمان خواب و استراحت',
    message: "It's getting late. Put the screen away and ease into a good night's rest.",
    messageFa: 'دیروقته. بهتره کارت رو جمع کنی و بخوابی.',
    enabled: true,
    type: 'scheduled',
    scheduledTime: '23:00',
    daysOfWeek: [...ALL_DAYS],
    nextScheduledAt: calculateNextDailyTime('23:00'),
    soundEnabled: true,
    soundType: 'harp',
    pose: 'sleep',
  },
  {
    id: 'routine-morning-1',
    category: 'daily-routine',
    title: 'Morning Check-in',
    titleFa: 'شروع صبح',
    message: 'Good morning. Take a deep breath and start your day smoothly.',
    messageFa: 'صبح بخیر. روز خوبی داشته باشی.',
    enabled: true,
    type: 'scheduled',
    scheduledTime: '08:30',
    daysOfWeek: [...ALL_DAYS],
    nextScheduledAt: calculateNextDailyTime('08:30'),
    soundEnabled: true,
    soundType: 'chime',
    pose: 'wave',
  },
];

export const DEFAULT_DAILY_ACTIVITIES: DailyActivity[] = [];

const LEGACY_DEFAULT_ACTIVITY_IDS = new Set([
  'act-water-1',
  'act-move-1',
  'act-study-1',
]);

export const DEFAULT_PINNED_SHORTCUTS: PinnedShortcut[] = [];

export const DEFAULT_COUNTDOWN_EVENTS: CountdownEvent[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  launchOnStartup: false,
  alwaysOnTop: true,
  startMinimized: false,
  characterVisible: true,
  appearOnlyOnReminder: false,
  characterPosition: { x: 0, y: 0 },
  characterScale: 1.0,
  characterOpacity: 1.0,
  language: detectDefaultLanguage(),
  edgeSnapping: true,
  clickThroughEnabled: false,
  hoverAutoFade: true,
  globalHotkey: 'CommandOrControl+Shift+N',

  themePreset: 'deepSea',
  colorMode: 'auto',
  personalityTone: 'friendly',
  ageProfile: 'student',
  lightingMood: 'studio',

  followCursor: true,
  idleVariety: true,
  doubleClickReaction: true,
  typingReaction: true,
  autoSleepEnabled: true,
  autoSleepMinutes: 5,
  occasionEffects: true,
  accessoriesUnlocked: [],
  accessoriesEquipped: [],
  totalPomodoros: 0,

  smartIdleDetection: true,
  batteryAlertsEnabled: true,
  batteryAlertThreshold: 20,
  smartDndActive: false,
  autoQuietFullscreen: true,
  smartAppReaction: true,
  breakStreak: 0,
  lastStreakDate: '',

  dailyStudyGoalHours: 6,
  lastGoalRewardDate: '',
  winarCoins: 0,
  taskBoardVisible: false,
  syncThemeWithOutfit: true,

  currentMode: 'normal',
  notificationsGlobalEnabled: true,
  snoozeDurationMinutes: 5,
  notificationSoundsEnabled: true,
  defaultSoundType: 'chime',
  masterVolume: 0.6,
  speechBubbleEnabled: true,
  speechBubbleDurationSeconds: 8,

  studyDurationMinutes: 25,
  breakDurationMinutes: 5,
  studyTimerRunning: false,
  studyTimeRemainingSeconds: 25 * 60,
  studyPhase: 'study',
  ambientSound: 'none',
  ambientVolume: 0.35,
  pomodoroVisualStyle: 'classic',

  modelTransforms: {
    rotationY: 0,
    zoomMultiplier: 1.0,
    brightness: 1.0,
  },
  customModelAssignments: {},
  characterHueDeg: 0,
};

function parseTimeHHmm(timeHHmm: string): { h: number; m: number } {
  const ascii = (timeHHmm || '09:00')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
  const [hoursStr, minutesStr] = ascii.split(':');
  const h = parseInt(hoursStr, 10);
  const m = parseInt(minutesStr, 10);
  return {
    h: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 9,
    m: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
  };
}

export function calculateInitialScheduledTime(timeHHmm: string): number {
  const { h, m } = parseTimeHHmm(timeHHmm);
  const target = new Date();
  target.setHours(h, m, 0, 0);

  const now = Date.now();
  if (target.getTime() <= now) {
    // If user selected the current HH:mm minute, trigger right away instead of skipping 24 hours
    if (now - target.getTime() < 60 * 1000) {
      return now + 1000;
    }
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

export function calculateNextDailyTime(timeHHmm: string): number {
  const { h, m } = parseTimeHHmm(timeHHmm);
  const target = new Date();
  target.setHours(h, m, 0, 0);

  if (target.getTime() <= Date.now() + 5000) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

function normalizeThemePreset(preset: unknown): ThemePreset {
  const valid: ThemePreset[] = ['deepSea', 'slate', 'sky', 'amber', 'violet', 'rose'];
  if (typeof preset === 'string' && valid.includes(preset as ThemePreset)) {
    return preset as ThemePreset;
  }
  return 'deepSea';
}

const VALID_POSES = new Set<CharacterPose>([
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
]);

function normalizeCharacterPose(pose: unknown): CharacterPose {
  if (typeof pose === 'string' && VALID_POSES.has(pose as CharacterPose)) {
    return pose as CharacterPose;
  }
  if (pose === 'sit_relax' || pose === 'sitting_relaxed') return 'sitting_hands_clasped';
  if (pose === 'sitting_hand_on_chin') return 'thinking';
  if (pose === 'hand_on_cheek' || pose === 'cute_cheeks') return 'shy';
  if (pose === 'tablet_stats' || pose === 'card_close') return 'cheer';
  if (pose === 'shield' || pose === 'error_card' || pose === 'salute') return 'wave';
  if (pose === 'stretch' || pose === 'backpack') return 'idle';
  return 'idle';
}

class StorageService {
  private data: StoredData;
  private listeners = new Set<() => void>();

  constructor() {
    this.data = this.loadLocal();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  private loadLocal(): StoredData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const pos = parsed.settings?.characterPosition;
        const isWeirdPos =
          !pos ||
          (pos.x === 40 && pos.y === 70) ||
          (pos.x === 300 && pos.y === 220) ||
          Math.abs(pos.x || 0) > 800 ||
          Math.abs(pos.y || 0) > 650;
        const validPos = isWeirdPos ? { x: 0, y: 0 } : pos;

        const today = getTodayIsoDate();
        const storedStats: DailyStats =
          parsed.dailyStats && parsed.dailyStats.date === today
            ? parsed.dailyStats
            : getDefaultDailyStats();
        const storedStatsHistory = archiveStats(parsed.statsHistory, parsed.dailyStats);

        const loadedActivities: DailyActivity[] = Array.isArray(parsed.dailyActivities)
          ? parsed.dailyActivities.filter(
              (a: DailyActivity) => a && !LEGACY_DEFAULT_ACTIVITY_IDS.has(a.id)
            )
          : DEFAULT_DAILY_ACTIVITIES;
        if (storedStats.tasksTotalCount === undefined) {
          storedStats.tasksTotalCount = loadedActivities.length;
          storedStats.tasksCompletedCount = loadedActivities.filter((a) => a.completed).length;
        }

        // Filter out any legacy nova-care.app shortcuts automatically
        const filteredShortcuts = Array.isArray(parsed.pinnedShortcuts)
          ? parsed.pinnedShortcuts.filter(
              (s: PinnedShortcut) => !String(s.url || '').includes('nova-care.app')
            )
          : DEFAULT_PINNED_SHORTCUTS;

        return {
          version: 3,
          settings: {
            ...DEFAULT_SETTINGS,
            ...parsed.settings,
            themePreset: normalizeThemePreset(parsed.settings?.themePreset),
            modelTransforms: {
              ...DEFAULT_SETTINGS.modelTransforms,
              ...(parsed.settings?.modelTransforms || {}),
            },
            customModelAssignments: parsed.settings?.customModelAssignments || {},
            characterPosition: validPos,
            characterVisible: true,
            currentMode: 'normal',
            studyTimerRunning: false,
            language: parsed.settings?.language === 'en' || parsed.settings?.language === 'fa' ? parsed.settings.language : detectDefaultLanguage(),
          },
          reminders:
            Array.isArray(parsed.reminders) && parsed.reminders.length > 0
              ? (parsed.reminders as ReminderItem[]).map((r) => {
                  const normalizedPose = normalizeCharacterPose(r.pose);
                  if (
                    r.enabled &&
                    r.type === 'scheduled' &&
                    r.scheduledTime &&
                    !r.oneOff &&
                    typeof r.nextScheduledAt === 'number' &&
                    r.nextScheduledAt < Date.now() - 45 * 60 * 1000
                  ) {
                    return {
                      ...r,
                      pose: normalizedPose,
                      nextScheduledAt: calculateNextDailyTime(r.scheduledTime),
                    };
                  }
                  return r.pose === normalizedPose ? r : { ...r, pose: normalizedPose };
                })
              : DEFAULT_REMINDERS,
          dailyActivities: loadedActivities,
          pinnedFocusTaskId:
            typeof parsed.pinnedFocusTaskId === 'string' ? parsed.pinnedFocusTaskId : null,
          quickTimers: Array.isArray(parsed.quickTimers) ? parsed.quickTimers : [],
          countdownEvents: Array.isArray(parsed.countdownEvents)
            ? parsed.countdownEvents
            : DEFAULT_COUNTDOWN_EVENTS,
          memoryEvents: pruneMemoryEvents(parsed.memoryEvents),
          behaviorProfile: {
            categorySnoozes: parsed.behaviorProfile?.categorySnoozes || {},
            categoryCompletes: parsed.behaviorProfile?.categoryCompletes || {},
            preferredActiveHours: parsed.behaviorProfile?.preferredActiveHours || {},
            lastAdaptiveNoteAt: parsed.behaviorProfile?.lastAdaptiveNoteAt,
          },
          pinnedShortcuts: filteredShortcuts,
          microGoal: typeof parsed.microGoal === 'string' ? parsed.microGoal : '',
          scratchpad: typeof parsed.scratchpad === 'string' ? parsed.scratchpad : '',
          dailyStats: storedStats,
          statsHistory: storedStatsHistory,
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
      }
    } catch {
      // ignore
    }

    return {
      version: 3,
      settings: DEFAULT_SETTINGS,
      reminders: DEFAULT_REMINDERS,
      dailyActivities: DEFAULT_DAILY_ACTIVITIES,
      pinnedFocusTaskId: null,
      quickTimers: [],
      countdownEvents: DEFAULT_COUNTDOWN_EVENTS,
      memoryEvents: [],
      behaviorProfile: {
        categorySnoozes: {},
        categoryCompletes: {},
        preferredActiveHours: {},
      },
      pinnedShortcuts: DEFAULT_PINNED_SHORTCUTS,
      microGoal: '',
      scratchpad: '',
      dailyStats: getDefaultDailyStats(),
      statsHistory: [],
      history: [],
    };
  }

  getData(): StoredData {
    return this.data;
  }

  saveData(partial: Partial<StoredData>) {
    this.data = {
      ...this.data,
      ...partial,
      settings: {
        ...this.data.settings,
        ...(partial.settings || {}),
        modelTransforms: {
          ...this.data.settings.modelTransforms,
          ...(partial.settings?.modelTransforms || {}),
        },
      },
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // storage full or disabled
    }

    if (window.novaDesktop?.saveStoredData) {
      window.novaDesktop.saveStoredData(this.data);
    }

    this.notify();
  }

  saveSettings(settings: Partial<AppSettings>) {
    this.saveData({
      settings: {
        ...this.data.settings,
        ...settings,
        modelTransforms: {
          ...this.data.settings.modelTransforms,
          ...(settings.modelTransforms || {}),
        },
      },
    });
  }

  saveReminders(reminders: ReminderItem[]) {
    this.saveData({ reminders });
  }

  saveActivities(dailyActivities: DailyActivity[]) {
    const today = getTodayIsoDate();
    const rolledOver = this.data.dailyStats.date !== today;
    const base = rolledOver ? getDefaultDailyStats() : this.data.dailyStats;
    const tasksCompletedCount = dailyActivities.filter((a) => a.completed).length;
    const tasksTotalCount = dailyActivities.length;
    this.saveData({
      dailyActivities,
      dailyStats: {
        ...base,
        tasksCompletedCount,
        tasksTotalCount,
      },
      ...(rolledOver
        ? { statsHistory: archiveStats(this.data.statsHistory, this.data.dailyStats) }
        : {}),
    });
  }

  incrementDailyStat(field: keyof Omit<DailyStats, 'date'>, amount = 1) {
    const today = getTodayIsoDate();
    const rolledOver = this.data.dailyStats.date !== today;
    const base = rolledOver ? getDefaultDailyStats() : this.data.dailyStats;
    this.saveData({
      dailyStats: {
        ...base,
        [field]: (base[field] || 0) + amount,
      },
      ...(rolledOver
        ? { statsHistory: archiveStats(this.data.statsHistory, this.data.dailyStats) }
        : {}),
    });
  }

  /** Record one real break. The 2nd break of a day extends the "regular breaks" streak. */
  recordBreak() {
    this.incrementDailyStat('breaksCount', 1);
    const today = getTodayIsoDate();
    const { settings, dailyStats } = this.data;
    if ((dailyStats.breaksCount || 0) >= 2 && settings.lastStreakDate !== today) {
      const continues = settings.lastStreakDate === isoDaysAgo(1);
      this.saveSettings({
        breakStreak: continues ? (settings.breakStreak || 0) + 1 : 1,
        lastStreakDate: today,
      });
    }
  }

  addWinarCoins(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const current = this.data.settings.winarCoins || 0;
    this.saveSettings({ winarCoins: current + Math.round(amount) });
  }

  /** اعطای وینار بابت تکمیل کار روزانه (حداکثر یک‌بار در روز برای هر کار) */
  awardDailyTaskWinar(taskId: string, amount = 4): number {
    const today = getTodayIsoDate();
    const { settings } = this.data;
    const prevDate = settings.winarRewardedDate;
    const prevIds = prevDate === today && Array.isArray(settings.winarRewardedTaskIds)
      ? settings.winarRewardedTaskIds
      : [];
    if (prevIds.includes(taskId)) return 0;
    const nextCoins = (settings.winarCoins || 0) + Math.round(amount);
    this.saveSettings({
      winarCoins: nextCoins,
      winarRewardedDate: today,
      winarRewardedTaskIds: [...prevIds, taskId].slice(-80),
    });
    return Math.round(amount);
  }

  /** پوشیدن/درآوردن اکسسوری با رعایت محل نصب (اسلات) و دسترسی رایگان دو سازنده */
  toggleEquipAccessory(accessoryId: string, allowMultiSlots: boolean, isFounder = false) {
    const founderFree = isFounder || proService.getSnapshot().isFounder;
    const unlocked = this.data.settings.accessoriesUnlocked || [];
    const equipped = this.data.settings.accessoriesEquipped || [];
    const nextUnlocked =
      founderFree && !unlocked.includes(accessoryId) ? [...unlocked, accessoryId] : unlocked;
    const nextEquipped = toggleEquipWithSlot(equipped, accessoryId, allowMultiSlots || founderFree);
    this.saveSettings({
      accessoriesUnlocked: nextUnlocked,
      accessoriesEquipped: nextEquipped,
    });
  }

  unlockAccessoryWithWinar(
    accessoryId: string,
    cost: number,
    isFounder = false
  ): { ok: boolean; error?: 'insufficient' | 'owned' } {
    const founderFree = isFounder || proService.getSnapshot().isFounder;
    const unlocked = this.data.settings.accessoriesUnlocked || [];
    if (unlocked.includes(accessoryId)) {
      return { ok: false, error: 'owned' };
    }
    const balance = this.data.settings.winarCoins || 0;
    const effectiveCost = founderFree ? 0 : Math.max(0, cost);
    if (!founderFree && balance < effectiveCost) {
      return { ok: false, error: 'insufficient' };
    }
    const equipped = this.data.settings.accessoriesEquipped || [];
    const nextEquipped = toggleEquipWithSlot(equipped, accessoryId, true);
    this.saveSettings({
      winarCoins: balance - effectiveCost,
      accessoriesUnlocked: [...unlocked, accessoryId],
      accessoriesEquipped: nextEquipped,
    });
    return { ok: true };
  }

  /** ثبت دقیقه مطالعه، بررسی رسیدن به هدف روزانه و اعطای سکه وینار */
  recordStudyMinutesAndCheckGoal(minutes: number): {
    coinsEarned: number;
    goalReachedNow: boolean;
  } {
    const mins = Math.max(1, Math.round(minutes));
    this.incrementDailyStat('focusMinutes', mins);
    let coinsEarned = Math.max(4, Math.round(mins / 5) * 2); // e.g., 25m -> 10 winar, 50m -> 20 winar
    let goalReachedNow = false;

    const today = getTodayIsoDate();
    const { settings, dailyStats } = this.data;
    const targetMinutes = Math.max(60, Math.round((settings.dailyStudyGoalHours || 6) * 60));
    const loggedMinutes = dailyStats.focusMinutes || 0;

    if (loggedMinutes >= targetMinutes && settings.lastGoalRewardDate !== today) {
      coinsEarned += 30;
      goalReachedNow = true;
      this.saveSettings({
        winarCoins: (settings.winarCoins || 0) + coinsEarned,
        lastGoalRewardDate: today,
      });
    } else {
      this.addWinarCoins(coinsEarned);
    }
    return { coinsEarned, goalReachedNow };
  }

  addHistory(reminderId: string, title: string, action: 'completed' | 'snoozed' | 'dismissed') {
    const item = {
      id: 'hist-' + Date.now(),
      reminderId,
      title,
      timestamp: Date.now(),
      action,
    };
    const updated = [item, ...this.data.history].slice(0, 50);
    this.saveData({ history: updated });
  }

  addMemoryEvent(input: {
    title: string;
    date: string;
    time?: string;
    kind: MemoryEventKind;
  }): MemoryEventItem {
    const cleanTitle = input.title.trim();
    const current = Array.isArray(this.data.memoryEvents) ? this.data.memoryEvents : [];
    const duplicate = current.find(
      (m) => m.title === cleanTitle && m.date === input.date && (m.time || '') === (input.time || '')
    );
    if (duplicate) return duplicate;

    const item: MemoryEventItem = {
      id: 'mem-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      title: cleanTitle,
      date: input.date,
      time: input.time,
      kind: input.kind,
      completed: false,
      followedUp: false,
      remindedOnDay: false,
      createdAt: Date.now(),
    };
    const next = pruneMemoryEvents([...current, item]);
    this.saveData({ memoryEvents: next });
    return item;
  }

  markMemoryFollowedUp(id: string) {
    const current = Array.isArray(this.data.memoryEvents) ? this.data.memoryEvents : [];
    this.saveData({
      memoryEvents: current.map((m) => (m.id === id ? { ...m, followedUp: true } : m)),
    });
  }

  markMemoryRemindedOnDay(id: string) {
    const current = Array.isArray(this.data.memoryEvents) ? this.data.memoryEvents : [];
    this.saveData({
      memoryEvents: current.map((m) => (m.id === id ? { ...m, remindedOnDay: true } : m)),
    });
  }

  deleteMemoryEvent(id: string) {
    const current = Array.isArray(this.data.memoryEvents) ? this.data.memoryEvents : [];
    this.saveData({
      memoryEvents: current.filter((m) => m.id !== id),
    });
  }

  recordBehaviorSignal(kind: 'snooze' | 'complete' | 'active_hour', key: string): BehaviorProfile {
    const bp: BehaviorProfile = {
      categorySnoozes: { ...(this.data.behaviorProfile?.categorySnoozes || {}) },
      categoryCompletes: { ...(this.data.behaviorProfile?.categoryCompletes || {}) },
      preferredActiveHours: { ...(this.data.behaviorProfile?.preferredActiveHours || {}) },
      lastAdaptiveNoteAt: this.data.behaviorProfile?.lastAdaptiveNoteAt,
    };

    if (kind === 'snooze') {
      bp.categorySnoozes[key] = (bp.categorySnoozes[key] || 0) + 1;
    } else if (kind === 'complete') {
      bp.categorySnoozes[key] = 0;
      bp.categoryCompletes[key] = (bp.categoryCompletes[key] || 0) + 1;
    } else if (kind === 'active_hour') {
      bp.preferredActiveHours[key] = (bp.preferredActiveHours[key] || 0) + 1;
    }

    this.saveData({ behaviorProfile: bp });
    return bp;
  }

  markAdaptiveAdjustmentNoted() {
    const bp: BehaviorProfile = {
      categorySnoozes: { ...(this.data.behaviorProfile?.categorySnoozes || {}) },
      categoryCompletes: { ...(this.data.behaviorProfile?.categoryCompletes || {}) },
      preferredActiveHours: { ...(this.data.behaviorProfile?.preferredActiveHours || {}) },
      lastAdaptiveNoteAt: Date.now(),
    };
    this.saveData({ behaviorProfile: bp });
  }

  resetToDefaults() {
    this.data = {
      version: 3,
      settings: DEFAULT_SETTINGS,
      reminders: DEFAULT_REMINDERS,
      dailyActivities: DEFAULT_DAILY_ACTIVITIES,
      quickTimers: [],
      countdownEvents: DEFAULT_COUNTDOWN_EVENTS,
      memoryEvents: [],
      behaviorProfile: {
        categorySnoozes: {},
        categoryCompletes: {},
        preferredActiveHours: {},
      },
      pinnedShortcuts: DEFAULT_PINNED_SHORTCUTS,
      microGoal: '',
      scratchpad: '',
      dailyStats: getDefaultDailyStats(),
      statsHistory: [],
      history: [],
    };
    this.saveData(this.data);
  }

  exportDataJson(): string {
    return JSON.stringify(this.data, null, 2);
  }

  importDataJson(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.settings && Array.isArray(parsed.reminders)) {
        this.saveData({
          version: 3,
          settings: {
            ...DEFAULT_SETTINGS,
            ...parsed.settings,
            themePreset: normalizeThemePreset(parsed.settings?.themePreset),
            language: parsed.settings?.language === 'en' || parsed.settings?.language === 'fa' ? parsed.settings.language : detectDefaultLanguage(),
          },
          reminders: parsed.reminders,
          dailyActivities: Array.isArray(parsed.dailyActivities)
            ? parsed.dailyActivities
            : DEFAULT_DAILY_ACTIVITIES,
          quickTimers: Array.isArray(parsed.quickTimers) ? parsed.quickTimers : [],
          countdownEvents: Array.isArray(parsed.countdownEvents) ? parsed.countdownEvents : [],
          memoryEvents: pruneMemoryEvents(parsed.memoryEvents),
          pinnedShortcuts: Array.isArray(parsed.pinnedShortcuts)
            ? parsed.pinnedShortcuts
            : DEFAULT_PINNED_SHORTCUTS,
          microGoal: typeof parsed.microGoal === 'string' ? parsed.microGoal : '',
          scratchpad: typeof parsed.scratchpad === 'string' ? parsed.scratchpad : '',
          dailyStats: parsed.dailyStats || getDefaultDailyStats(),
          statsHistory: archiveStats(parsed.statsHistory, undefined),
          history: Array.isArray(parsed.history) ? parsed.history : [],
        });
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }
}

export const storageService = new StorageService();
