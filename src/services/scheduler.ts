import { ReminderItem, DayOfWeek, BuddyMode, QuickTimerItem } from '../types/reminders';
import { AgeProfile, PersonalityTone } from '../types/settings';
import {
  storageService,
  calculateNextDailyTime,
  getTodayIsoDate,
  isoDaysAgo,
} from './storage';
import { getMemoryFollowUpCopy } from './i18n';
import { soundEngine } from './audio';
import { tr, pickText } from './lang';
import { proService } from './pro';

export type NotificationListener = (reminder: ReminderItem) => void;

class SchedulerEngine {
  private timer: number | null = null;
  private listeners: Set<NotificationListener> = new Set();
  private lastTickTime: number = Date.now();
  private startupTime: number = Date.now();
  private lastUserActivityTime: number = Date.now();
  private continuousActiveStartTime: number = Date.now();
  private hasPromptedStudyBuddy: boolean = false;
  private hasPromptedLateNight: boolean = false;
  private hasAlertedLowBattery: boolean = false;
  private hasAlertedFullBattery: boolean = false;
  private hasAlertedLongStreak: boolean = false;
  private lastFatigueAlertAt: number = 0;
  private sittingResetListeners: Set<(ts: number) => void> = new Set();
  private queuedReminders: ReminderItem[] = [];
  private nativeIdleSec: number = 0; // real OS idle time (mouse/keyboard anywhere on the PC)
  private wasAway: boolean = false;
  private fullscreenActive: boolean = false;
  private activeSecondsAcc: number = 0;
  private tickCount: number = 0;
  private lastAutoReminderAt: number = 0;
  private static readonly MIN_GAP_MS = 12 * 60 * 1000; // never two auto-reminders closer than this
  private static readonly AWAY_SECONDS = 5 * 60; // 5 min idle = a real break
  private static readonly IDLE_QUIET_SECONDS = 3 * 60; // nobody at the desk: don't pop up

  constructor() {
    this.start();
    this.setupVisibilityAndWakeListeners();
    this.setupIdleAndBatteryListeners();
    this.setupFullscreenListener();
  }

  /** Run something at most once per calendar day (survives app restarts). */
  private oncePerDay(key: string): boolean {
    const today = new Date().toDateString();
    try {
      if (localStorage.getItem('wino-once-' + key) === today) return false;
      localStorage.setItem('wino-once-' + key, today);
    } catch {
      // storage unavailable: fall through and allow
    }
    return true;
  }

  private setupFullscreenListener() {
    window.novaDesktop?.onFullscreenChanged?.((active) => {
      this.fullscreenActive = active;
      const { settings } = storageService.getData();
      if (!active && !settings.smartDndActive) {
        // Movie/game finished: give one short summary instead of many popups
        setTimeout(() => this.flushQueuedReminders(), 1500);
      }
    });
  }

  private isQuietNow(): boolean {
    const { settings } = storageService.getData();
    return (
      Boolean(settings.smartDndActive) ||
      (this.fullscreenActive && settings.autoQuietFullscreen !== false)
    );
  }

  public subscribe(listener: NotificationListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public subscribeSittingReset(listener: (ts: number) => void): () => void {
    this.sittingResetListeners.add(listener);
    return () => this.sittingResetListeners.delete(listener);
  }

  public resetContinuousSitting() {
    const now = Date.now();
    this.continuousActiveStartTime = now;
    this.hasAlertedLongStreak = false;
    this.lastFatigueAlertAt = 0;
    this.sittingResetListeners.forEach((fn) => fn(now));
  }

  public getBehavioralEnergyState(continuousMinutesOverride?: number): 'fresh' | 'focused' | 'fatigued' | 'late-night' {
    const hour = new Date().getHours();
    if (hour >= 23 || hour < 5) return 'late-night';
    const mins =
      continuousMinutesOverride ?? Math.max(0, Math.floor((Date.now() - this.continuousActiveStartTime) / 60000));
    if (mins >= 85 || (hour >= 14 && hour <= 16 && mins >= 50)) return 'fatigued';
    if (mins >= 25) return 'focused';
    return 'fresh';
  }

  public getQueuedCount(): number {
    return this.queuedReminders.length;
  }

  public getQueuedReminders(): ReminderItem[] {
    return [...this.queuedReminders];
  }

  public flushQueuedReminders() {
    if (this.queuedReminders.length === 0) return;
    const count = this.queuedReminders.length;
    const titles = this.queuedReminders.map((q) => pickText(q, 'title')).slice(0, 3).join(tr("، "));
    this.queuedReminders = [];

    const summaryPrompt: ReminderItem = {
      id: 'dnd-summary-' + Date.now(),
      category: 'daily-routine',
      title: 'Missed Reminders Summary',
      titleFa: tr("خلاصه یادآوری‌های زمان جلسه"),
      message: `You had ${count} reminder(s) while Do Not Disturb was active.`,
      messageFa: tr('وقتی مشغول بودی {count} یادآوری جمع شد ({titles}). هر وقت وقت کردی بهشون برس.', {
        count,
        titles: titles + (count > 3 ? tr(' و ...') : ''),
      }),
      enabled: true,
      type: 'timer',
      daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      nextScheduledAt: Date.now(),
      soundEnabled: true,
      soundType: 'chime',
      pose: 'cheer',
    };
    this.emitReminder(summaryPrompt, storageService.getData().settings.currentMode, true);
  }

  private start() {
    if (this.timer) return;
    this.lastTickTime = Date.now();
    this.timer = window.setInterval(() => this.tick(), 1000);
  }

  public stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private setupVisibilityAndWakeListeners() {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.handleWakeFromSleep();
      }
    });

    window.addEventListener('focus', () => {
      this.handleWakeFromSleep();
    });

    if (window.novaDesktop?.onPowerResume) {
      window.novaDesktop.onPowerResume(() => {
        this.handleWakeFromSleep();
      });
    }
  }

  private setupIdleAndBatteryListeners() {
    const hasNativeIdle = Boolean(window.novaDesktop?.getSystemIdleTime);
    const markActive = () => {
      if (hasNativeIdle) return; // DOM events only see the Wino window; native idle is accurate
      const now = Date.now();
      // If user was away for > 10 minutes, reset movement timer gently
      if (now - this.lastUserActivityTime >= 10 * 60 * 1000) {
        this.onUserReturnedFromBreak();
      }
      this.lastUserActivityTime = now;
    };

    window.addEventListener('mousemove', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('pointerdown', markActive, { passive: true });

    // Monitor laptop battery if supported by Chromium / Electron
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
      }>;
    };

    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((battery) => {
          const checkBattery = () => {
            const { settings } = storageService.getData();
            if (!settings.batteryAlertsEnabled || settings.smartDndActive) return;

            const thresholdPct = Math.min(95, Math.max(10, settings.batteryAlertThreshold ?? 20));
            const thresholdLevel = thresholdPct / 100;
            const currentPct = Math.round(battery.level * 100);

            if (!battery.charging && battery.level <= thresholdLevel && !this.hasAlertedLowBattery) {
              this.hasAlertedLowBattery = true;
              this.hasAlertedFullBattery = false;
              this.triggerCustomMessage(
                tr("هشدار شارژ باتری"),
                tr('شارژ لپ‌تاپ به {n} درصد رسیده. بهتره شارژر رو وصل کنی تا کارت وسط راه قطع نشه.', { n: currentPct }),
                'wave',
                'gentle'
              );
            } else if (battery.charging && battery.level >= 0.99 && !this.hasAlertedFullBattery) {
              this.hasAlertedFullBattery = true;
              this.hasAlertedLowBattery = false;
              this.triggerCustomMessage(
                tr("شارژ باتری کامل شد"),
                tr("باتری لپ‌تاپ کامل پر شد. برای سلامت باتری می‌تونی شارژر رو جدا کنی."),
                'wave',
                'chime'
              );
            } else if (battery.charging && battery.level < 0.9) {
              this.hasAlertedFullBattery = false;
            } else if (!battery.charging && battery.level > Math.min(0.98, thresholdLevel + 0.08)) {
              this.hasAlertedLowBattery = false;
            }
          };

          battery.addEventListener('levelchange', checkBattery);
          battery.addEventListener('chargingchange', checkBattery);
        })
        .catch(() => {
          // battery API unavailable
        });
    }
  }

  private onUserReturnedFromBreak() {
    const data = storageService.getData();
    if (!data.settings.smartIdleDetection) return;

    this.continuousActiveStartTime = Date.now();
    this.hasAlertedLongStreak = false;
    this.lastFatigueAlertAt = 0;
    this.sittingResetListeners.forEach((fn) => fn(this.continuousActiveStartTime));
    storageService.recordBreak();
    storageService.addWinarCoins(6);

    // The user already rested / got up by themselves: restart movement & eye timers silently
    const updated = data.reminders.map((r) => {
      if ((r.category === 'movement' || r.category === 'eye-care') && r.enabled && r.intervalMinutes) {
        return {
          ...r,
          nextScheduledAt: Date.now() + r.intervalMinutes * 60 * 1000,
        };
      }
      return r;
    });
    storageService.saveReminders(updated);

    if (!this.isQuietNow() && data.settings.currentMode !== 'quiet') {
      this.triggerCustomMessage(
        tr('خوش اومدی'),
        tr('آخیش، حالا با انرژی برگشتیم!'),
        'cheer',
        'chime'
      );
    }
  }

  private handleWakeFromSleep() {
    const now = Date.now();
    const elapsedSeconds = Math.round((now - this.lastTickTime) / 1000);
    this.lastTickTime = now;

    if (elapsedSeconds > 120) {
      const data = storageService.getData();
      let missedCount = 0;

      const updated = data.reminders.map((r) => {
        if (r.enabled && r.nextScheduledAt < now) {
          missedCount++;
          if (r.type === 'interval' && r.intervalMinutes) {
            return {
              ...r,
              nextScheduledAt: now + (missedCount * 30 + 15) * 1000,
            };
          } else if (r.type === 'scheduled' && r.scheduledTime) {
            const missedByMs = now - r.nextScheduledAt;
            return {
              ...r,
              // If the reminder time just passed (within 45 min) while asleep/throttled, fire immediately instead of skipping to tomorrow
              nextScheduledAt:
                missedByMs <= 45 * 60 * 1000
                  ? now + 1000
                  : calculateNextDailyTime(r.scheduledTime),
            };
          }
        }
        return r;
      });

      storageService.saveReminders(updated);
      this.continuousActiveStartTime = now;
      this.hasAlertedLongStreak = false;
      this.lastFatigueAlertAt = 0;
      this.sittingResetListeners.forEach((fn) => fn(now));
    }
  }

  private getCurrentDayOfWeek(): DayOfWeek {
    const dayIndex = new Date().getDay();
    const map: Record<number, DayOfWeek> = {
      0: 'sun',
      1: 'mon',
      2: 'tue',
      3: 'wed',
      4: 'thu',
      5: 'fri',
      6: 'sat',
    };
    return map[dayIndex] || 'mon';
  }

  private async checkSystemIdleNative() {
    if (!window.novaDesktop?.getSystemIdleTime) return;
    try {
      const idleSec = await window.novaDesktop.getSystemIdleTime();
      this.nativeIdleSec = idleSec;
      const { settings } = storageService.getData();
      if (!settings.smartIdleDetection) return;

      if (idleSec >= SchedulerEngine.AWAY_SECONDS) {
        this.wasAway = true;
      } else if (this.wasAway && idleSec < 20) {
        // Was away >= 5 min and just touched the mouse/keyboard: a real break happened
        this.wasAway = false;
        this.onUserReturnedFromBreak();
      }
    } catch {
      // ignore
    }
  }

  private tick() {
    const now = Date.now();
    this.lastTickTime = now;
    const data = storageService.getData();
    const { settings, reminders, quickTimers } = data;

    // 1. Tick Quick Corner Timers (independent of notificationsGlobalEnabled so manual alarms always fire!)
    if (Array.isArray(quickTimers) && quickTimers.some((qt) => qt.running)) {
      let timersChanged = false;
      const completedLabels: string[] = [];

      const nextQuickTimers: QuickTimerItem[] = quickTimers.map((qt) => {
        if (!qt.running) return qt;
        timersChanged = true;
        if (qt.remainingSeconds <= 1) {
          completedLabels.push(qt.label);
          return { ...qt, remainingSeconds: 0, running: false };
        }
        return { ...qt, remainingSeconds: qt.remainingSeconds - 1 };
      });

      if (timersChanged) {
        storageService.saveData({ quickTimers: nextQuickTimers });
      }

      completedLabels.forEach((label) => {
        this.triggerCustomMessage(
          tr('پایان تایمر: {label}', { label }),
          tr('زمان تایمر «{label}» تموم شد.', { label }),
          'cheer',
          settings.defaultSoundType || 'bell'
        );
      });
    }

    // Count time actually spent at the computer (for the daily report)
    this.tickCount++;
    if (this.tickCount % 5 === 0) {
      this.checkSystemIdleNative();
    }
    if (this.nativeIdleSec < 120) {
      this.activeSecondsAcc++;
      if (this.activeSecondsAcc >= 60) {
        this.activeSecondsAcc = 0;
        storageService.incrementDailyStat('activeMinutes', 1);
        const nowMin = new Date().getMinutes();
        if (nowMin === 0 || nowMin === 30) {
          storageService.recordBehaviorSignal('active_hour', String(new Date().getHours()));
        }
      }
    }

    if (this.tickCount === 8 || this.tickCount % 60 === 0) {
      this.checkProTrialAndNudge();
    }

    if (this.tickCount === 12 || this.tickCount % 300 === 0) {
      this.checkMemoryFollowUps();
    }

    if (!settings.notificationsGlobalEnabled) return;

    // 3. Continuous activity behavioral fatigue check (age-adaptive threshold, repeats every 45m if still sitting)
    const fatigueMinutes =
      settings.ageProfile === 'teen' ? 45 : settings.ageProfile === 'adult' ? 60 : 55;
    const elapsedSittingMs = now - this.continuousActiveStartTime;
    const elapsedSittingMins = Math.floor(elapsedSittingMs / 60000);
    const repeatGapMs = 45 * 60 * 1000;
    const dueFirstOrRepeat =
      !this.lastFatigueAlertAt || now - this.lastFatigueAlertAt >= repeatGapMs;
    if (
      elapsedSittingMs >= fatigueMinutes * 60 * 1000 &&
      dueFirstOrRepeat &&
      this.nativeIdleSec < SchedulerEngine.IDLE_QUIET_SECONDS &&
      settings.currentMode !== 'quiet'
    ) {
      this.hasAlertedLongStreak = true;
      this.lastFatigueAlertAt = now;
      this.lastAutoReminderAt = now;
      const age = settings.ageProfile || 'student';
      const fatigueMsg =
        age === 'teen'
          ? tr('{n} دقیقه است که بدون وقفه پای سیستمی! یه چرخی بزن، آب بخور و به چشمات استراحت بده.', {
              n: elapsedSittingMins,
            })
          : age === 'adult'
            ? tr('{n} دقیقه کار پیوسته پشت سیستم داشتید؛ چند دقیقه فاصله از نمایشگر به تمرکز و سلامت شما کمک می‌کند.', {
                n: elapsedSittingMins,
              })
            : tr('{n} دقیقه است که بدون وقفه پشت سیستمی! چند دقیقه بلند شو و یه استراحت کوتاه کن.', {
                n: elapsedSittingMins,
              });
      this.triggerCustomMessage(
        tr('استراحت دست و ذهن'),
        fatigueMsg,
        'sitting_hands_clasped',
        'gentle'
      );
    }

    // 4. Late-night check-in (between 00:30 and 04:00)
    const hour = new Date().getHours();
    const minute = new Date().getMinutes();
    if (
      !this.hasPromptedLateNight &&
      (hour >= 1 && hour < 4 || (hour === 0 && minute >= 30)) &&
      settings.currentMode !== 'quiet' &&
      this.oncePerDay('late-night')
    ) {
      this.hasPromptedLateNight = true;
      this.triggerCustomMessage(
        tr("دیروقت شده"),
        tr("ساعت از نیمه‌شب گذشته. بهتره کم‌کم سیستم رو ببندی و استراحت کنی."),
        'sleep',
        'harp'
      );
    }

    // 5. 10-minute Study Buddy invitation
    if (
      !this.hasPromptedStudyBuddy &&
      now - this.startupTime >= 10 * 60 * 1000 &&
      settings.currentMode === 'normal' &&
      !this.isQuietNow() &&
      this.nativeIdleSec < 60 &&
      this.oncePerDay('study-buddy')
    ) {
      this.hasPromptedStudyBuddy = true;
      this.triggerStudyBuddyPrompt();
    }

    const currentMode = settings.currentMode;
    const currentDay = this.getCurrentDayOfWeek();
    let didUpdateReminders = false;

    const updatedReminders = reminders.map((reminder) => {
      if (!reminder.enabled) return reminder;
      if (reminder.daysOfWeek && !reminder.daysOfWeek.includes(currentDay)) return reminder;
      if (reminder.snoozedUntil && reminder.snoozedUntil > now) return reminder;

      if (currentMode === 'quiet' && reminder.category !== 'sleep') return reminder;
      if (
        currentMode === 'focus' &&
        reminder.category !== 'study-break' &&
        reminder.category !== 'custom'
      ) {
        return reminder;
      }

      if (reminder.nextScheduledAt <= now) {
        // Nobody at the desk: don't pop up for periodic reminders
        if (reminder.type === 'interval' && this.nativeIdleSec >= SchedulerEngine.IDLE_QUIET_SECONDS) {
          return reminder;
        }

        // Spread periodic health auto-reminders out; user scheduled & custom alarms ALWAYS fire on time
        const exempt =
          reminder.type === 'scheduled' ||
          reminder.category === 'custom' ||
          reminder.category === 'sleep' ||
          reminder.category === 'study-break';
        if (!exempt && now - this.lastAutoReminderAt < SchedulerEngine.MIN_GAP_MS) {
          didUpdateReminders = true;
          return {
            ...reminder,
            nextScheduledAt:
              this.lastAutoReminderAt + SchedulerEngine.MIN_GAP_MS + Math.floor(Math.random() * 120000),
          };
        }
        if (!exempt) {
          this.lastAutoReminderAt = now;
        }
        this.triggerReminder(reminder, settings.currentMode);
        didUpdateReminders = true;

        let nextTime = now + 30 * 60 * 1000;
        let nextEnabled: boolean = reminder.enabled;
        if (reminder.oneOff) {
          nextEnabled = false;
        } else if (reminder.type === 'interval' && reminder.intervalMinutes) {
          nextTime = now + reminder.intervalMinutes * 60 * 1000;
        } else if (reminder.type === 'scheduled' && reminder.scheduledTime) {
          nextTime = calculateNextDailyTime(reminder.scheduledTime);
        } else if (reminder.type === 'timer' && reminder.intervalMinutes) {
          nextTime = now + reminder.intervalMinutes * 60 * 1000;
        }

        return {
          ...reminder,
          enabled: nextEnabled,
          lastTriggeredAt: now,
          nextScheduledAt: nextTime,
          snoozedUntil: undefined,
        };
      }

      return reminder;
    });

    if (didUpdateReminders) {
      storageService.saveReminders(updatedReminders);
    }
  }

  private checkProTrialAndNudge() {
    const { settings } = storageService.getData();
    if (settings.currentMode === 'quiet' || this.isQuietNow()) return;
    const status = proService.checkTrialAndNudge();
    if (!status) return;

    const idPrefix = status === 'trial_ended' ? 'pro-trial-ended-' : 'pro-nudge-';
    const messageFa =
      status === 'trial_ended'
        ? tr('دوره آزمایشی ۳ روزه‌ات تموم شد. برای ادامه، پرو رو فعال کن: ماهانه ۱۰۰ هزار تومان یا ۳ ماهه ۲۵۰ هزار تومان.')
        : tr('نمی‌خوای نرم‌افزارت رو پرو کنی؟ اشتراک ۳ ماهه فقط ۲۵۰ هزار تومان.');

    const item: ReminderItem = {
      id: idPrefix + Date.now(),
      category: 'custom',
      title: tr('نسخه‌ی پرو وینو'),
      titleFa: tr('نسخه‌ی پرو وینو'),
      message: messageFa,
      messageFa,
      enabled: true,
      type: 'timer',
      daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      nextScheduledAt: Date.now(),
      soundEnabled: true,
      soundType: 'chime',
      pose: 'cheer',
    };
    this.emitReminder(item, settings.currentMode);
  }

  private checkMemoryFollowUps() {
    const data = storageService.getData();
    const { settings } = data;
    if (
      !settings.notificationsGlobalEnabled ||
      !settings.speechBubbleEnabled ||
      settings.currentMode === 'quiet' ||
      this.isQuietNow() ||
      this.nativeIdleSec >= SchedulerEngine.IDLE_QUIET_SECONDS
    ) {
      return;
    }

    const events = Array.isArray(data.memoryEvents) ? data.memoryEvents : [];
    if (events.length === 0) return;

    const ageProfile: AgeProfile = settings.ageProfile || 'student';
    const yesterday = isoDaysAgo(1);
    const twoDaysAgo = isoDaysAgo(2);
    const today = getTodayIsoDate();

    const priorityRank = (kind: string) =>
      kind === 'exam' ? 4 : kind === 'meeting' ? 3 : kind === 'study' ? 2 : 1;

    // 1. Follow up on yesterday's (or 2 days ago) remembered event/exam/task
    const pastCandidate = events
      .filter((ev) => !ev.followedUp && (ev.date === yesterday || ev.date === twoDaysAgo))
      .sort((a, b) => priorityRank(b.kind) - priorityRank(a.kind))[0];

    if (pastCandidate && this.oncePerDay('memory-past-' + pastCandidate.id)) {
      storageService.markMemoryFollowedUp(pastCandidate.id);
      const copy = getMemoryFollowUpCopy(pastCandidate, ageProfile, true);
      const rem: ReminderItem = {
        id: 'memory-followup-' + pastCandidate.id,
        category: 'daily-routine',
        title: copy.title,
        titleFa: copy.title,
        message: copy.message,
        messageFa: copy.message,
        enabled: true,
        type: 'timer',
        daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
        nextScheduledAt: Date.now(),
        soundEnabled: true,
        soundType: 'chime',
        pose: copy.pose,
      };
      this.emitReminder(rem, settings.currentMode);
      return;
    }

    // 2. Gentle same-day check-in for events created earlier (e.g. yesterday for today)
    const todayCandidate = events
      .filter(
        (ev) =>
          ev.date === today &&
          !ev.remindedOnDay &&
          !ev.followedUp &&
          Date.now() - ev.createdAt > 30 * 60 * 1000
      )
      .sort((a, b) => priorityRank(b.kind) - priorityRank(a.kind))[0];

    if (todayCandidate && this.oncePerDay('memory-today-' + todayCandidate.id)) {
      storageService.markMemoryRemindedOnDay(todayCandidate.id);
      const copy = getMemoryFollowUpCopy(todayCandidate, ageProfile, false);
      const rem: ReminderItem = {
        id: 'memory-today-' + todayCandidate.id,
        category: 'daily-routine',
        title: copy.title,
        titleFa: copy.title,
        message: copy.message,
        messageFa: copy.message,
        enabled: true,
        type: 'timer',
        daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
        nextScheduledAt: Date.now(),
        soundEnabled: true,
        soundType: 'chime',
        pose: copy.pose,
      };
      this.emitReminder(rem, settings.currentMode);
    }
  }

  private formatMovementByTone(tone: PersonalityTone, ageProfile: AgeProfile = 'student'): string {
    if (ageProfile === 'adult') {
      return tone === 'minimal'
        ? tr('گردنت رو آروم به چپ و راست بچرخون، هر طرف ۱۰ ثانیه.')
        : tr('دو دقیقه استراحت کوتاه و نرمش آرام گردن و شانه برای حفظ تمرکز پیشنهاد می‌شود.');
    }
    if (ageProfile === 'teen') {
      const teenPools = [
        tr('پاشو یه نرمش باحال بزن و شانه‌هات رو تکون بده تا انرژیت برگرده!'),
        tr('وقت حرکته. دو دقیقه قدم بزن، تمرکزت بهتر می‌شه.'),
      ];
      return teenPools[Math.floor(Math.random() * teenPools.length)];
    }

    const pools: Record<PersonalityTone, string[]> = {
      friendly: [
        tr('گردنت رو آروم به چپ و راست بچرخون، هر طرف ۱۰ ثانیه.'),
        tr('شانه‌هات رو بالا بیار و رها کن، ۵ بار.'),
        tr('یه دقیقه کمر و شونه‌هات رو کش بده.'),
      ],
      minimal: [
        tr('گردنت رو آروم به چپ و راست بچرخون، هر طرف ۱۰ ثانیه.'),
        tr('شانه‌هات رو بالا بیار و رها کن، ۵ بار.'),
      ],
      energetic: [
        tr('شانه‌هات رو بالا بیار و رها کن، ۵ بار.'),
        tr('گردنت رو آروم به چپ و راست بچرخون، هر طرف ۱۰ ثانیه.'),
        tr('وقت حرکته. دو دقیقه قدم بزن، تمرکزت بهتر می‌شه.'),
      ],
    };
    const list = pools[tone] || pools.friendly;
    return list[Math.floor(Math.random() * list.length)];
  }

  private triggerReminder(reminder: ReminderItem, mode: BuddyMode) {
    const settings = storageService.getData().settings;

    const activeReminder = { ...reminder };
    if (reminder.category === 'movement') {
      const movementMessage = this.formatMovementByTone(
        settings.personalityTone || 'friendly',
        settings.ageProfile || 'student'
      );
      activeReminder.messageFa = movementMessage;
      activeReminder.message = movementMessage;
    }

    // Queue reminder if Smart Do-Not-Disturb (Meeting/Movie mode) is enabled
    if (this.isQuietNow()) {
      this.queuedReminders.push(activeReminder);
      return;
    }

    this.emitReminder(activeReminder, mode);
  }

  private emitReminder(activeReminder: ReminderItem, mode: BuddyMode, forceSound = false) {
    const settings = storageService.getData().settings;
    const soundToUse = activeReminder.soundType || settings.defaultSoundType || 'chime';

    if (
      (forceSound || (settings.notificationSoundsEnabled && activeReminder.soundEnabled)) &&
      mode !== 'quiet'
    ) {
      soundEngine.playBuddyVoiceChirp(Math.min(0.42, settings.masterVolume));
      if (!activeReminder.id.startsWith('instant-') && !activeReminder.id.startsWith('pro-')) {
        soundEngine.playSoundByType(
          settings.defaultSoundType === 'custom' && settings.customSoundDataUrl
            ? 'custom'
            : soundToUse,
          settings.masterVolume,
          settings.customSoundDataUrl
        );
      }
    }

    // Show the system (Windows) notification only when Wino's own bubble can't be seen,
    // so the user never gets two notifications for the same reminder.
    const bubbleVisible =
      settings.characterVisible !== false &&
      settings.speechBubbleEnabled !== false &&
      !(typeof document !== 'undefined' && document.hidden);
    if (!bubbleVisible && !activeReminder.id.startsWith('pro-') && mode !== 'quiet') {
      window.novaDesktop?.showNotification?.({
        title: pickText(activeReminder, 'title') || tr('یادآور وینو'),
        body: pickText(activeReminder, 'message') || '',
        category: activeReminder.category,
      });
    }

    this.listeners.forEach((fn) => fn(activeReminder));
  }

  public triggerCustomMessage(
    titleFa: string,
    messageFa: string,
    pose: ReminderItem['pose'] = 'cheer',
    soundType: ReminderItem['soundType'] = 'chime'
  ) {
    const { settings } = storageService.getData();
    const custom: ReminderItem = {
      id: 'instant-' + Date.now(),
      category: 'custom',
      title: titleFa,
      titleFa,
      message: messageFa,
      messageFa,
      enabled: true,
      type: 'timer',
      daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      nextScheduledAt: Date.now(),
      soundEnabled: true,
      soundType,
      pose,
    };

    if (this.isQuietNow()) {
      this.queuedReminders.push(custom);
      return;
    }

    this.emitReminder(custom, settings.currentMode);
  }

  public testTrigger(reminderId: string) {
    const data = storageService.getData();
    const target = data.reminders.find((r) => r.id === reminderId) || data.reminders[0];
    if (target) {
      this.emitReminder(target, data.settings.currentMode, true);
    }
  }

  public triggerDailySummary() {
    const { dailyStats, settings } = storageService.getData();
    const am = dailyStats.activeMinutes || 0;
    const sitting =
      am >= 60
        ? tr('{h} ساعت و {m} دقیقه', { h: Math.floor(am / 60), m: am % 60 })
        : tr('{n} دقیقه', { n: am });
    const msg = tr(
      'امروز {sitting} پشت سیستم بودی و {breaks} بار استراحت کردی. {water} بار آب، {stretch} حرکت بدنی و {focus} دقیقه تمرکز ثبت شد.',
      {
        sitting,
        breaks: dailyStats.breaksCount || 0,
        water: dailyStats.waterCount,
        stretch: dailyStats.stretchCount,
        focus: dailyStats.focusMinutes,
      }
    );
    const summary: ReminderItem = {
      id: 'daily-summary-' + Date.now(),
      category: 'daily-routine',
      title: tr("گزارش امروز"),
      titleFa: tr("گزارش امروز"),
      message: msg,
      messageFa: msg,
      enabled: true,
      type: 'timer',
      daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      nextScheduledAt: Date.now(),
      soundEnabled: true,
      soundType: 'chime',
      pose: 'cheer',
    };
    this.emitReminder(summary, settings.currentMode);
  }

  public triggerStudyBuddyPrompt() {
    const studyPrompt: ReminderItem = {
      id: 'study-buddy-auto-' + Date.now(),
      category: 'study-break',
      title: 'Study Buddy Ready',
      titleFa: tr("همراه مطالعه آماده است"),
      message: "I've got my book open. Would you like to start a focused study session?",
      messageFa: tr("من کتابم رو باز کردم. دوست داری با هم یه بخش مطالعه و تمرکز رو شروع کنیم؟"),
      enabled: true,
      type: 'timer',
      daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      nextScheduledAt: Date.now(),
      soundEnabled: true,
      soundType: 'bell',
      pose: 'study',
    };
    this.triggerReminder(studyPrompt, storageService.getData().settings.currentMode);
  }


  public snoozeReminder(reminderId: string, minutes: number = 5) {
    const data = storageService.getData();
    const now = Date.now();
    const target = data.reminders.find((r) => r.id === reminderId);
    let adaptiveWidened = false;

    const updated = data.reminders.map((r) => {
      if (r.id === reminderId) {
        let nextInterval = r.intervalMinutes;
        if (
          r.type === 'interval' &&
          r.intervalMinutes &&
          ['hydration', 'eye-care', 'movement'].includes(r.category)
        ) {
          const bp = storageService.recordBehaviorSignal('snooze', r.category);
          if ((bp.categorySnoozes[r.category] || 0) >= 2 && r.intervalMinutes < 120) {
            nextInterval = Math.min(120, r.intervalMinutes + 15);
            bp.categorySnoozes[r.category] = 0;
            adaptiveWidened = true;
          }
        }
        return {
          ...r,
          intervalMinutes: nextInterval,
          snoozedUntil: now + minutes * 60 * 1000,
        };
      }
      return r;
    });
    storageService.saveReminders(updated);
    storageService.addHistory(reminderId, tr("تعویق انداخته شد"), 'snoozed');

    if (
      adaptiveWidened &&
      target &&
      now - (data.behaviorProfile?.lastAdaptiveNoteAt || 0) > 6 * 60 * 60 * 1000
    ) {
      storageService.markAdaptiveAdjustmentNoted();
      window.setTimeout(() => {
        this.triggerCustomMessage(
          tr('تنظیم هوشمند ریتم'),
          tr('متوجه شدم الان تمرکزت بالاست؛ فاصله یادآوری «{title}» رو خودکار بیشتر کردم تا کمتر مزاحمت بشم.', {
            title: pickText(target, 'title'),
          }),
          'thinking',
          'gentle'
        );
      }, 1500);
    }
  }

  public completeReminder(reminderId: string) {
    const data = storageService.getData();
    const now = Date.now();
    const target = data.reminders.find((r) => r.id === reminderId);

    const updated = data.reminders.map((r) => {
      if (r.id === reminderId) {
        let nextTime = now + 30 * 60 * 1000;
        if (r.type === 'interval' && r.intervalMinutes) {
          nextTime = now + r.intervalMinutes * 60 * 1000;
        } else if (r.type === 'scheduled' && r.scheduledTime) {
          nextTime = calculateNextDailyTime(r.scheduledTime);
        }
        return {
          ...r,
          completedToday: true,
          lastTriggeredAt: now,
          nextScheduledAt: nextTime,
          snoozedUntil: undefined,
        };
      }
      return r;
    });

    storageService.saveReminders(updated);
    storageService.incrementDailyStat('completedCount', 1);
    if (target) {
      storageService.recordBehaviorSignal('complete', target.category);
    }

    if (target && ['hydration', 'eye-care', 'movement'].includes(target.category)) {
      storageService.recordBreak();
      storageService.addWinarCoins(5);
    }

    if (target?.category === 'hydration') {
      storageService.incrementDailyStat('waterCount', 1);
    } else if (target?.category === 'eye-care') {
      storageService.incrementDailyStat('eyeBreaksCount', 1);
    } else if (target?.category === 'movement') {
      storageService.incrementDailyStat('stretchCount', 1);
    }

    storageService.addHistory(reminderId, (target ? pickText(target, 'title') : '') || tr("تکمیل شد"), 'completed');
    soundEngine.playSuccess(data.settings.masterVolume);
  }

  public requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      return Promise.resolve('denied' as NotificationPermission);
    }
    return Notification.requestPermission();
  }
}

export const schedulerEngine = new SchedulerEngine();
