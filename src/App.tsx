import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import {
  Timer,
  Target,
  EyeOff,
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  BookOpen,
  Coffee,
  X,
  Pin,
  CheckCircle2,
  BellRing,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { CharacterViewport } from './components/Character/CharacterViewport';
import { CharacterPose } from './components/Character/CharacterFallback';
import { SpeechBubble } from './components/SpeechBubble/SpeechBubble';
import { InteractionPanel } from './components/InteractionPanel/InteractionPanel';
import { StudyTimerPanel } from './components/FocusMode/StudyTimerPanel';
import { PomodoroVisual } from './components/FocusMode/PomodoroVisual';
import { BreathingModal } from './components/FocusMode/BreathingModal';
import { DeskCareModal } from './components/FocusMode/DeskCareModal';
import { DailySummaryModal } from './components/Stats/DailySummaryModal';
import { SettingsModal } from './components/Settings/SettingsModal';
import { SystemTrayMenu } from './components/Tray/SystemTrayMenu';
import { FloatingTaskBoard } from './components/TaskBoard/FloatingTaskBoard';
import {
  storageService,
  calculateInitialScheduledTime,
  getActiveStreak,
  getTodayIsoDate,
  ALL_DAYS,
} from './services/storage';
import { schedulerEngine } from './services/scheduler';
import { soundEngine } from './services/audio';
import { getThemePalette } from './services/themes';
import { getGreetingByTone, getTimeBasedGreeting } from './services/i18n';
import {
  parseSmartInput,
  extractSmartRemindersFromNotes,
  computeDateTimeTimestamp,
} from './services/smartTaskParser';
import { AppSettings, StoredData } from './types/settings';
import { ActiveAppCategory } from './types/electron';
import {
  ReminderItem,
  BuddyMode,
  QuickTimerItem,
  DailyActivity,
  TaskPriority,
  CountdownEvent,
} from './types/reminders';
import { tr, getDir, setLang, getLang, pickText } from './services/lang';
import { toPersianDigits } from './services/jalali';
import { getTodayJalaliOccasion, getOccasionText } from './services/jalaliOccasions';
import { usePro } from './services/pro';
import { earnedAccessoryIds, accessoryName, limitEquipped, toggleEquipWithSlot } from './services/accessories';
import { FREE_THEMES, FREE_TIMER_STYLES } from './services/proConfig';
import { checkForWinoUpdate } from './services/updater';

function formatShortTimer(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/** Iranian occasion of today -> special resting pose (watermelon / sabzeh / confetti). */
function getOccasionPose(): CharacterPose | null {
  let ageProfile: StoredData['settings']['ageProfile'] = 'student';
  try {
    const s = storageService.getData().settings;
    if (s.occasionEffects === false) return null;
    ageProfile = s.ageProfile || 'student';
  } catch {
    // ignore storage issue
  }
  const occ = getTodayJalaliOccasion(new Date(), ageProfile);
  if (!occ) return null;
  if (occ.key === 'yalda') return 'yalda';
  if (/^(nowruz|sizdah|year-end|esfand-end)/.test(occ.key)) return 'nowruz';
  return 'festive';
}

function getNormalRestPose(): CharacterPose {
  return getOccasionPose() ?? 'idle';
}

function getRestingPose(mode: BuddyMode): CharacterPose {
  if (mode === 'focus') return 'study';
  if (mode === 'quiet') return 'sleep';
  return getNormalRestPose();
}

export default function App() {
  const [data, setData] = useState<StoredData>(storageService.getData());
  // Set the active language BEFORE children render, so every tr() call uses it
  setLang(data.settings.language);
  const {
    settings,
    reminders,
    dailyActivities,
    quickTimers,
    countdownEvents,
    pinnedShortcuts,
    microGoal,
    scratchpad,
    dailyStats,
  } = data;

  // Active UI modal states
  const [isInteractionOpen, setIsInteractionOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isStudyTimerOpen, setIsStudyTimerOpen] = useState<boolean>(false);
  const [isBreathingOpen, setIsBreathingOpen] = useState<boolean>(false);
  const [isDeskCareOpen, setIsDeskCareOpen] = useState<boolean>(false);
  const [deskCareMode, setDeskCareMode] = useState<'eye' | 'stretch'>('eye');
  const [isSummaryOpen, setIsSummaryOpen] = useState<boolean>(false);
  const [isTrayMenuOpen, setIsTrayMenuOpen] = useState<boolean>(false);

  // Study Mode compact & expanded timer state (lives in App so compact bar sits right under 3D character)
  const [studyPhase, setStudyPhase] = useState<'study' | 'break'>('study');
  const [studySecondsLeft, setStudySecondsLeft] = useState<number>(
    (settings.studyDurationMinutes || 25) * 60
  );
  const [studyRunning, setStudyRunning] = useState<boolean>(false);
  const [pomodoroCount, setPomodoroCount] = useState<number>(0);

  // Active notification / bubble state
  const [activeReminder, setActiveReminder] = useState<ReminderItem | null>(null);
  const [greetingMessage, setGreetingMessage] = useState<string | null>(null);
  const [currentPose, setCurrentPose] = useState<CharacterPose>(() =>
    getRestingPose(settings.currentMode)
  );

  // Alt-key hold & hover state for quick-hide + hover auto-fade
  const [altHeld, setAltHeld] = useState<boolean>(false);
  const [isCharacterHovered, setIsCharacterHovered] = useState<boolean>(false);
  const [activeAppCategory, setActiveAppCategory] = useState<ActiveAppCategory>('neutral');
  const [isTypingActive, setIsTypingActive] = useState<boolean>(false);

  // Continuous desk sitting session tracker
  const [sittingStartAt, setSittingStartAt] = useState<number>(Date.now());
  const [continuousSittingMinutes, setContinuousSittingMinutes] = useState<number>(0);

  // Draggable character coordinates (browser fallback; Electron uses OS window drag)
  const clampBrowserPos = (pos: { x: number; y: number }) => {
    if (typeof window === 'undefined') return pos;
    const minX = -Math.max(0, window.innerWidth - 244);
    const minY = -Math.max(0, window.innerHeight - 268);
    return {
      x: Math.min(0, Math.max(minX, Number.isFinite(pos.x) ? pos.x : 0)),
      y: Math.min(0, Math.max(minY, Number.isFinite(pos.y) ? pos.y : 0)),
    };
  };
  const [position, setPosition] = useState<{ x: number; y: number }>(() =>
    clampBrowserPos(settings.characterPosition || { x: 0, y: 0 })
  );

  const bubbleTimeoutRef = useRef<number | null>(null);
  const autoSleepRef = useRef<boolean>(false);
  const activeReminderRef = useRef<ReminderItem | null>(null);
  activeReminderRef.current = activeReminder;
  const currentModeRef = useRef<BuddyMode>(settings.currentMode);
  currentModeRef.current = settings.currentMode;
  const studyTotalRef = useRef<number>((settings.studyDurationMinutes || 25) * 60);
  const midpointShownRef = useRef<boolean>(false);
  const lastWakeGreetAtRef = useRef<number>(0);
  const summonedByReminderRef = useRef<boolean>(false);
  const anyModalOpenRef = useRef<boolean>(false);

  const streak = getActiveStreak(settings);

  const isElectron = typeof window !== 'undefined' && Boolean(window.novaDesktop?.isElectron);
  // ---- Pro (paid) features: without Pro, these settings fall back to the free defaults ----
  const pro = usePro();
  const isPro = pro.active;
  const effectiveTheme =
    isPro || FREE_THEMES.includes(settings.themePreset) ? settings.themePreset : 'deepSea';
  const effectiveHueDeg = settings.characterHueDeg ?? 0;
  const palette = getThemePalette(
    effectiveTheme,
    isPro ? settings.customAccentColor : undefined,
    effectiveHueDeg,
    settings.syncThemeWithOutfit !== false
  );
  const effectiveLighting = settings.lightingMood || 'studio';
  const effectiveTransforms = isPro
    ? settings.modelTransforms
    : { rotationY: 0, zoomMultiplier: 1.0, brightness: 1.0 };
  const effectiveModelAssignments = isPro ? settings.customModelAssignments : {};
  const effectiveTimerStyle =
    isPro || FREE_TIMER_STYLES.includes(settings.pomodoroVisualStyle || 'classic')
      ? settings.pomodoroVisualStyle || 'classic'
      : 'classic';
  const effectiveAgeProfile =
    !isPro && settings.ageProfile === 'adult' ? 'student' : settings.ageProfile || 'student';

  const [settingsTabRequest, setSettingsTabRequest] = useState<
    { tab: 'pro'; notice?: string; n: number } | null
  >(null);
  const openProSettings = (notice?: string) => {
    setSettingsTabRequest({ tab: 'pro', notice, n: Date.now() });
    setIsInteractionOpen(false);
    setIsDeskCareOpen(false);
    setIsBreathingOpen(false);
    setIsSummaryOpen(false);
    setIsStudyTimerOpen(false);
    setIsSettingsOpen(true);
  };

  const restoreRestingPose = () => {
    setCurrentPose(getRestingPose(currentModeRef.current));
  };

  const showGreetingBubble = (
    msg: string,
    pose: CharacterPose = 'wave',
    durationMs = 6000
  ) => {
    if (activeReminderRef.current) return;
    if (
      storageService.getData().settings.notificationSoundsEnabled &&
      currentModeRef.current !== 'quiet'
    ) {
      soundEngine.playBuddyVoiceChirp(
        Math.min(0.45, storageService.getData().settings.masterVolume ?? 0.65)
      );
    }
    setCurrentPose(pose);
    setGreetingMessage(msg);
    if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
    bubbleTimeoutRef.current = window.setTimeout(() => {
      setGreetingMessage(null);
      restoreRestingPose();
    }, durationMs);
  };

  // Show time-based + Iranian Jalali occasion greeting when app opens or laptop wakes
  useEffect(() => {
    const pickStartupGreeting = (): { msg: string; pose: CharacterPose } => {
      const s = storageService.getData().settings;
      const occ = getTodayJalaliOccasion(new Date(), s.ageProfile || 'student');
      if (occ) {
        const key = `wino_occ_${getTodayIsoDate()}_${occ.key}_${s.ageProfile || 'student'}`;
        try {
          if (!localStorage.getItem(key)) {
            localStorage.setItem(key, '1');
            return { msg: getOccasionText(occ, 'greeting'), pose: 'cheer' };
          }
        } catch {
          // ignore storage issue
        }
      }
      return { msg: getTimeBasedGreeting(undefined, s.ageProfile || 'student'), pose: 'wave' };
    };

    const tId = window.setTimeout(() => {
      const s = storageService.getData().settings;
      if (s.currentMode === 'normal' && s.speechBubbleEnabled && !s.appearOnlyOnReminder) {
        lastWakeGreetAtRef.current = Date.now();
        const picked = pickStartupGreeting();
        showGreetingBubble(picked.msg, picked.pose, 7000);
      }
    }, 1200);

    const unsubWake = window.novaDesktop?.onPowerResume?.(() => {
      const now = Date.now();
      if (now - lastWakeGreetAtRef.current < 60000) return;
      const s = storageService.getData().settings;
      if (s.currentMode === 'normal' && s.speechBubbleEnabled && !s.appearOnlyOnReminder) {
        lastWakeGreetAtRef.current = now;
        const picked = pickStartupGreeting();
        showGreetingBubble(picked.msg, picked.pose, 6500);
      }
    });

    return () => {
      clearTimeout(tId);
      unsubWake?.();
    };
  }, []);

  // Online update check when connected to internet
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const res = await checkForWinoUpdate();
      if (res.hasUpdate) {
        schedulerEngine.triggerCustomMessage(
          tr('نسخه جدید وینو ({v})', { v: res.latestVersion }),
          tr('نسخه جدید {v} منتشر شده! برای دریافت به تنظیمات > بررسی نسخه یا سایت wino-buddy-desktop.ir سر بزن.', {
            v: res.latestVersion,
          }),
          'cheer',
          'chime'
        );
      }
    }, 4500);
    return () => clearTimeout(timer);
  }, []);

  // Auto sleep: when nobody touches the computer for a while Wino falls asleep,
  // and wakes up (with a small hello) on the first mouse / keyboard activity.
  useEffect(() => {
    let lastDomInput = Date.now();
    const onInput = () => {
      lastDomInput = Date.now();
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, onInput, { passive: true }));

    const tick = async () => {
      const st = storageService.getData().settings;
      let idleSec = (Date.now() - lastDomInput) / 1000;
      try {
        if (window.novaDesktop?.getSystemIdleTime) {
          idleSec = await window.novaDesktop.getSystemIdleTime();
        }
      } catch {
        // fall back to in-window activity
      }
      const limit = Math.max(1, st.autoSleepMinutes ?? 5) * 60;
      const busy = Boolean(activeReminderRef.current) || anyModalOpenRef.current;

      if (!autoSleepRef.current) {
        if (
          st.autoSleepEnabled !== false &&
          st.currentMode === 'normal' &&
          !busy &&
          idleSec >= limit
        ) {
          autoSleepRef.current = true;
          if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
          setGreetingMessage(null);
          setCurrentPose('sleep');
        }
        return;
      }

      // currently auto-sleeping
      if (busy || st.currentMode !== 'normal' || st.autoSleepEnabled === false) {
        autoSleepRef.current = false;
        if (!busy && st.currentMode === 'normal') restoreRestingPose();
        return;
      }
      if (idleSec < 3) {
        autoSleepRef.current = false;
        const hellos = [
          tr('سلام! خوش برگشتی 😊'),
          tr('آخی، بیدار شدم! بریم سراغ کارامون؟'),
          tr('سلام دوباره! چه خبر؟'),
        ];
        showGreetingBubble(hellos[Math.floor(Math.random() * hellos.length)], 'wave', 4500);
      }
    };

    const id = window.setInterval(() => {
      void tick();
    }, 4000);
    return () => {
      window.clearInterval(id);
      events.forEach((e) => window.removeEventListener(e, onInput));
    };
  }, []);

  // Rewards: unlock accessories with the break streak / finished pomodoros
  useEffect(() => {
    const st = storageService.getData().settings;
    const earned = earnedAccessoryIds(streak, st.totalPomodoros ?? 0);
    const have = st.accessoriesUnlocked ?? [];
    const fresh = earned.filter((id) => !have.includes(id));
    if (fresh.length === 0) return;
    let nextEquipped = st.accessoriesEquipped ?? [];
    for (const id of fresh) {
      if (isPro || nextEquipped.length === 0) {
        nextEquipped = toggleEquipWithSlot(nextEquipped, id, isPro);
      }
    }
    storageService.saveSettings({
      accessoriesUnlocked: [...have, ...fresh],
      accessoriesEquipped: nextEquipped,
    });
    const names = fresh.map((id) => accessoryName(id)).join(tr('، '));
    const t = window.setTimeout(() => {
      if (!activeReminderRef.current) {
        showGreetingBubble(tr('جایزه‌ی تازه باز شد: {names}! 🎉', { names }), 'cheer', 7500);
      }
    }, 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streak, settings.totalPomodoros]);

  // Live Windows active app awareness + rhythmic typing/work sync
  useEffect(() => {
    let localTypingTimer: number | null = null;
    let socialStartAt = 0;
    let lastFocusGreetAt = 0;
    let lastSocialNudgeAt = 0;

    const onLocalKey = () => {
      if (storageService.getData().settings.typingReaction === false) return;
      setIsTypingActive(true);
      if (localTypingTimer) clearTimeout(localTypingTimer);
      localTypingTimer = window.setTimeout(() => setIsTypingActive(false), 1800);
    };
    window.addEventListener('keydown', onLocalKey, { passive: true });

    const unsubApp = window.novaDesktop?.onActiveAppChanged?.((info) => {
      const latestSettings = storageService.getData().settings;
      const typingAllowed = latestSettings.typingReaction !== false;
      setIsTypingActive(Boolean(info.isActiveInput && typingAllowed));
      setActiveAppCategory(info.category);

      if (
        latestSettings.smartAppReaction === false ||
        latestSettings.currentMode === 'quiet' ||
        latestSettings.smartDndActive ||
        !latestSettings.speechBubbleEnabled
      ) {
        return;
      }

      const now = Date.now();
      if (activeReminderRef.current) return;
      if (info.category === 'focus') {
        socialStartAt = 0;
        if (latestSettings.currentMode === 'normal' && now - lastFocusGreetAt > 25 * 60 * 1000) {
          lastFocusGreetAt = now;
          setCurrentPose('study');
          setGreetingMessage(tr('دیدم مشغول کار و تمرکز شدی؛ من ساکت و آماده کنارتم.'));
          if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
          bubbleTimeoutRef.current = window.setTimeout(() => {
            setGreetingMessage(null);
            restoreRestingPose();
          }, 5500);
        }
      } else if (info.category === 'social') {
        if (!socialStartAt) socialStartAt = now;
        const isStudying = latestSettings.currentMode === 'focus' && studyRunning;
        const threshold = isStudying ? 45 * 1000 : 5 * 60 * 1000;
        const cooldown = isStudying ? 4 * 60 * 1000 : 18 * 60 * 1000;
        if (now - socialStartAt >= threshold && now - lastSocialNudgeAt >= cooldown) {
          lastSocialNudgeAt = now;
          socialStartAt = now;
          setCurrentPose('wave');
          setGreetingMessage(
            isStudying
              ? tr('تایمر تمرکز روشنه؛ برگردیم سراغ کار اصلی؟')
              : tr('یه یادآوری دوستانه: مواظب تایم کارت باش.')
          );
          if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
          bubbleTimeoutRef.current = window.setTimeout(() => {
            setGreetingMessage(null);
            restoreRestingPose();
          }, 6000);
        }
      } else {
        socialStartAt = 0;
      }
    });

    return () => {
      window.removeEventListener('keydown', onLocalKey);
      if (localTypingTimer) clearTimeout(localTypingTimer);
      unsubApp?.();
    };
  }, [studyRunning]);

  // Sync reactive updates from storageService
  useEffect(() => {
    return storageService.subscribe(() => {
      setData(storageService.getData());
    });
  }, []);

  // Track continuous sitting minutes behind the computer and keep synced with scheduler break resets
  useEffect(() => {
    const updateMinutes = () => {
      setContinuousSittingMinutes(Math.max(0, Math.floor((Date.now() - sittingStartAt) / 60000)));
    };
    updateMinutes();
    const id = window.setInterval(updateMinutes, 30000);
    const unsubReset = schedulerEngine.subscribeSittingReset((ts) => {
      setSittingStartAt(ts);
      setContinuousSittingMinutes(0);
    });
    return () => {
      window.clearInterval(id);
      unsubReset();
    };
  }, [sittingStartAt]);

  // Refresh resting occasion pose if user switches age profile or toggles occasion effects
  useEffect(() => {
    if (!activeReminderRef.current && !greetingMessage) {
      setCurrentPose(getRestingPose(settings.currentMode));
    }
  }, [settings.ageProfile, settings.occasionEffects, settings.currentMode, greetingMessage]);

  // Study duration sync while paused
  useEffect(() => {
    if (!studyRunning) {
      const nextSecs =
        studyPhase === 'study'
          ? (settings.studyDurationMinutes || 25) * 60
          : (settings.breakDurationMinutes || 5) * 60;
      if (studyPhase === 'study') {
        studyTotalRef.current = nextSecs;
        midpointShownRef.current = false;
      }
      setStudySecondsLeft(nextSecs);
    }
  }, [settings.studyDurationMinutes, settings.breakDurationMinutes, studyPhase, studyRunning]);

  // Study ambient sound controller
  useEffect(() => {
    const ambient = settings.ambientSound || 'none';
    const vol = settings.ambientVolume ?? 0.35;
    if (studyRunning && settings.currentMode === 'focus' && ambient !== 'none') {
      soundEngine.startAmbient(ambient, vol);
    } else {
      soundEngine.stopAmbient();
    }
  }, [studyRunning, settings.ambientSound, settings.currentMode]);

  useEffect(() => {
    soundEngine.setAmbientVolume(settings.ambientVolume ?? 0.35);
  }, [settings.ambientVolume]);

  // Study countdown 1-second tick
  useEffect(() => {
    if (!studyRunning) return;
    const timer = window.setInterval(() => {
      setStudySecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [studyRunning]);

  // Pomodoro midpoint encouragement, 4-session cycle & post-break reaction
  useEffect(() => {
    if (!studyRunning) return;

    if (studyPhase === 'study') {
      const total = studyTotalRef.current || (settings.studyDurationMinutes || 25) * 60;
      const midpointThreshold = total === 1500 ? 13 * 60 : Math.floor(total / 2);

      if (
        !midpointShownRef.current &&
        studySecondsLeft > 0 &&
        studySecondsLeft <= midpointThreshold &&
        total >= 120
      ) {
        midpointShownRef.current = true;
        showGreetingBubble(tr('نصف راه رو رفتی، ادامه بده!'), 'study', 6000);
        return;
      }

      if (studySecondsLeft <= 0) {
        soundEngine.playGentleBell(0.8);
        const studyMins = settings.studyDurationMinutes || 25;
        const studyReward = storageService.recordStudyMinutesAndCheckGoal(studyMins);
        confetti({
          particleCount: 42,
          spread: 65,
          origin: { y: 0.34 },
          colors: palette.confettiColors,
        });

        const nextCount = pomodoroCount + 1;
        setPomodoroCount(nextCount);
        storageService.saveSettings({
          totalPomodoros: (storageService.getData().settings.totalPomodoros ?? 0) + 1,
        });
        const isLongBreak = nextCount % 4 === 0;
        const breakMins = isLongBreak ? 20 : settings.breakDurationMinutes || 5;

        const baseBreakMsg = isLongBreak
          ? tr('چهار جلسه تموم شد، حالا یه استراحت ۲۰ دقیقه‌ای حقته.')
          : breakMins === 5
            ? tr('آفرین! وقت استراحت ۵ دقیقه‌ست.')
            : tr('آفرین! وقت استراحت {n} دقیقه‌ست.', { n: breakMins });

        const breakMsg = studyReward.goalReachedNow
          ? tr('آفرین! به هدف مطالعه روزانه‌ات رسیدی! (+{c} سکه وینار)', {
              c: studyReward.coinsEarned,
            })
          : `${baseBreakMsg} (+${getLang() === 'fa' ? toPersianDigits(studyReward.coinsEarned) : studyReward.coinsEarned} ${tr('وینار')})`;

        showGreetingBubble(breakMsg, 'cheer', 7000);
        midpointShownRef.current = false;
        setStudyPhase('break');
        setStudySecondsLeft(breakMins * 60);
      }
    } else if (studySecondsLeft <= 0) {
      soundEngine.playChime(0.7);
      const nextStudySec = (settings.studyDurationMinutes || 25) * 60;
      studyTotalRef.current = nextStudySec;
      midpointShownRef.current = false;
      setStudyPhase('study');
      setStudyRunning(false);
      soundEngine.stopAmbient();
      setStudySecondsLeft(nextStudySec);
      showGreetingBubble(tr('آخیش، حالا با انرژی برگشتیم!'), 'cheer', 6000);
    }
  }, [
    studySecondsLeft,
    studyRunning,
    studyPhase,
    pomodoroCount,
    settings.studyDurationMinutes,
    settings.breakDurationMinutes,
    palette.confettiColors,
  ]);

  const handleResetSittingTimer = () => {
    if (continuousSittingMinutes >= 20) {
      storageService.addWinarCoins(6);
    }
    schedulerEngine.resetContinuousSitting();
    setSittingStartAt(Date.now());
    setContinuousSittingMinutes(0);
    showGreetingBubble(tr('آخیش، حالا با انرژی برگشتیم!'), 'cheer', 5500);
  };

  // --- Drag the character (and so the whole window) anywhere on screen ---
  const dragRef = useRef<{
    startX: number;
    startY: number;
    moved: boolean;
    pending: boolean;
    raf: number | null;
  } | null>(null);
  const suppressClickRef = useRef<boolean>(false);

  const handleCharacterPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isElectron || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return; // let the "hide" button work
    const bridge = window.novaDesktop;
    if (!bridge?.dragStart || !bridge.dragMove || !bridge.dragEnd) return;

    const state = {
      startX: e.screenX,
      startY: e.screenY,
      moved: false,
      pending: false,
      raf: null as number | null,
    };
    dragRef.current = state;
    let lastDx = 0;
    let lastDy = 0;

    const ready = bridge.dragStart();

    const onMove = (ev: PointerEvent) => {
      const dx = ev.screenX - state.startX;
      const dy = ev.screenY - state.startY;
      if (!state.moved && Math.hypot(dx, dy) < 4) return; // tiny wiggle = still a click
      state.moved = true;
      lastDx = dx;
      lastDy = dy;
      if (state.raf === null) {
        state.raf = requestAnimationFrame(() => {
          state.raf = null;
          bridge.dragMove?.(lastDx, lastDy);
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (state.raf !== null) cancelAnimationFrame(state.raf);
      if (state.moved) {
        bridge.dragMove?.(lastDx, lastDy);
        suppressClickRef.current = true; // the click that follows a drag is not a real click
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
      ready.finally(() => bridge.dragEnd?.());
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleHideCharacter = () => {
    soundEngine.playClick(0.2);
    if (isElectron && window.novaDesktop?.minimizeToTaskbar) {
      window.novaDesktop.minimizeToTaskbar();
    } else {
      updateSettings({ characterVisible: false });
    }
  };

  // State updates & persistence helper
  const updateSettings = (partial: Partial<AppSettings>) => {
    storageService.saveSettings(partial);
  };

  // Keep UI language (texts, direction, tray menu) in sync with the setting
  useEffect(() => {
    window.novaDesktop?.setLanguage?.(settings.language);
  }, [settings.language]);

  // Sync light/dark/auto theme class on <html>
  useEffect(() => {
    let cleanupOsListener: (() => void) | undefined;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = async () => {
      let isDark = false;
      if (settings.colorMode === 'dark') {
        isDark = true;
      } else if (settings.colorMode === 'light') {
        isDark = false;
      } else {
        if (window.novaDesktop?.getOsTheme) {
          try {
            const osTheme = await window.novaDesktop.getOsTheme();
            isDark = osTheme === 'dark';
          } catch {
            isDark = mediaQuery.matches;
          }
        } else {
          isDark = mediaQuery.matches;
        }
      }
      document.documentElement.classList.toggle('dark', isDark);
    };

    applyTheme();

    const handleMediaChange = () => {
      if (settings.colorMode === 'auto') applyTheme();
    };
    mediaQuery.addEventListener('change', handleMediaChange);

    if (window.novaDesktop?.onOsThemeChanged) {
      cleanupOsListener = window.novaDesktop.onOsThemeChanged((osTheme) => {
        if (settings.colorMode === 'auto') {
          document.documentElement.classList.toggle('dark', osTheme === 'dark');
        }
      });
    }

    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      if (cleanupOsListener) cleanupOsListener();
    };
  }, [settings.colorMode]);

  // Listen to Alt key, Escape close, & Ctrl+Shift+N hotkey
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        setAltHeld(true);
      }
      if (e.key === 'Escape') {
        setIsSettingsOpen(false);
        setIsInteractionOpen(false);
        setIsStudyTimerOpen(false);
        setIsBreathingOpen(false);
        setIsDeskCareOpen(false);
        setIsSummaryOpen(false);
        setIsTrayMenuOpen(false);
        restoreRestingPose();
      }
      if (!isElectron && e.ctrlKey && e.shiftKey && (e.key === 'N' || e.key === 'n')) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          updateSettings({ characterVisible: !storageService.getData().settings.characterVisible });
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        setAltHeld(false);
      }
    };
    const onBlur = () => setAltHeld(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [isElectron]);

  // Sync effective Click-Through with Electron main window
  const anyModalOpen =
    isInteractionOpen ||
    isSettingsOpen ||
    isStudyTimerOpen ||
    isBreathingOpen ||
    isDeskCareOpen ||
    isSummaryOpen;
  anyModalOpenRef.current = anyModalOpen;
  const effectiveClickThrough = Boolean(settings.clickThroughEnabled) && !altHeld && !anyModalOpen;

  useEffect(() => {
    if (isElectron && window.novaDesktop?.setClickThrough) {
      window.novaDesktop.setClickThrough(effectiveClickThrough);
    }
  }, [effectiveClickThrough, isElectron]);

  // Empty transparent areas of the window let the mouse pass through to the apps behind.
  // Only the character, bubbles and panels catch the mouse.
  useEffect(() => {
    if (!isElectron || !window.novaDesktop?.setIgnoreMouse) return;
    // Full click-through mode (tray option) already handles everything itself.
    if (effectiveClickThrough) return;

    const SOLID_TAGS = new Set(['canvas', 'img', 'button', 'input', 'textarea', 'select', 'a', 'video']);
    const isSolid = (start: Element | null): boolean => {
      for (let n: Element | null = start; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
        if (n.id === 'root') break;
        if ((n as HTMLElement).dataset && (n as HTMLElement).dataset.solid !== undefined) return true;
        if (SOLID_TAGS.has(n.tagName.toLowerCase())) return true;
        const cs = getComputedStyle(n);
        if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') return true;
        if (cs.backgroundImage !== 'none') return true;
      }
      return false;
    };

    let ignoring: boolean | null = null;
    let frame = 0;
    const apply = (ignore: boolean) => {
      if (ignoring === ignore) return;
      ignoring = ignore;
      window.novaDesktop?.setIgnoreMouse?.(ignore);
    };
    const onMove = (e: MouseEvent) => {
      if (e.buttons !== 0) return; // never change while dragging
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        apply(!isSolid(document.elementFromPoint(e.clientX, e.clientY)));
      });
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(frame);
      // leave the window fully clickable when this effect stops
      window.novaDesktop?.setIgnoreMouse?.(false);
    };
  }, [effectiveClickThrough, isElectron]);

  // Subscribe to native Electron tray & taskbar events
  useEffect(() => {
    if (!isElectron || !window.novaDesktop) return;

    const unsubMode = window.novaDesktop.onModeChanged((mode) => {
      const nextMode = mode as BuddyMode;
      if (nextMode === 'focus') {
        handleOpenStudySetup();
      } else {
        setMode(nextMode);
      }
    });

    const unsubClickThrough = window.novaDesktop.onClickThroughChanged?.((enabled) => {
      updateSettings({ clickThroughEnabled: enabled });
    });

    const unsubVisibility = window.novaDesktop.onVisibilityChanged?.((visible) => {
      // When the window is shown again, make sure the character is rendered.
      // Hiding the window must NOT be saved as "character hidden", or it comes back empty.
      if (visible) updateSettings({ characterVisible: true });
    });

    const unsubOpenSettings = window.novaDesktop.onOpenSettings?.(() => {
      setIsInteractionOpen(false);
      setIsDeskCareOpen(false);
      setIsBreathingOpen(false);
      setIsSummaryOpen(false);
      setIsStudyTimerOpen(false);
      setIsSettingsOpen(true);
    });

    return () => {
      unsubMode();
      if (unsubClickThrough) unsubClickThrough();
      if (unsubVisibility) unsubVisibility();
      if (unsubOpenSettings) unsubOpenSettings();
    };
  }, [isElectron]);

  // Gentle casual companion poses every ~1.5 minutes in normal mode (keeps Wino cozy and varied)
  useEffect(() => {
    if (!settings.idleVariety || settings.currentMode !== 'normal') return;

    const casualPoses: Array<{ pose: CharacterPose; ms: number }> = [
      { pose: 'sitting_hands_clasped', ms: 15000 },
      { pose: 'wave', ms: 7000 },
      { pose: 'star', ms: 9000 },
      { pose: 'cheer', ms: 7500 },
      { pose: 'thinking', ms: 12000 },
      { pose: 'shy', ms: 11000 },
      { pose: 'drink', ms: 13000 },
      { pose: 'reading', ms: 14000 },
      { pose: 'tablet_love', ms: 9500 },
    ];
    let resetTimer: number | null = null;
    const interval = window.setInterval(() => {
      if (activeReminder || greetingMessage || anyModalOpen) return;
      if (currentModeRef.current !== 'normal') return;
      const pick = casualPoses[Math.floor(Math.random() * casualPoses.length)];
      setCurrentPose(pick.pose);
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        if (!activeReminderRef.current && currentModeRef.current === 'normal') {
          setCurrentPose(getNormalRestPose());
        }
      }, pick.ms);
    }, 90000);

    return () => {
      clearInterval(interval);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [settings.idleVariety, settings.currentMode, activeReminder, greetingMessage, anyModalOpen]);

  // Subscribe to reminder trigger events
  useEffect(() => {
    const unsubscribe = schedulerEngine.subscribe((reminder) => {
      const latestSettings = storageService.getData().settings;
      if (latestSettings.appearOnlyOnReminder && isElectron) {
        summonedByReminderRef.current = true;
        window.novaDesktop?.restoreFromTray?.();
      }
      setActiveReminder(reminder);
      setGreetingMessage(null);
      setCurrentPose(reminder.pose || 'cheer');

      const baseMs = (settings.speechBubbleDurationSeconds || 8) * 1000;
      const isUserScheduled =
        reminder.type === 'scheduled' || reminder.category === 'custom';
      const displayMs = isUserScheduled ? Math.max(25000, baseMs) : baseMs;

      if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
      bubbleTimeoutRef.current = window.setTimeout(() => {
        setActiveReminder(null);
        restoreRestingPose();
        const cur = storageService.getData().settings;
        if (
          isElectron &&
          cur.appearOnlyOnReminder &&
          summonedByReminderRef.current &&
          !anyModalOpenRef.current &&
          currentModeRef.current !== 'focus'
        ) {
          summonedByReminderRef.current = false;
          window.novaDesktop?.minimizeToTaskbar?.();
        }
      }, displayMs);
    });

    return () => {
      unsubscribe();
      if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
    };
  }, [settings.speechBubbleDurationSeconds, isElectron]);

  // Auto-resize Electron native window cleanly for side-by-side non-overlapping layouts
  useEffect(() => {
    if (!isElectron) return;
    if (isSettingsOpen) {
      window.novaDesktop?.setWindowSize?.(800, 620);
    } else if (isSummaryOpen) {
      window.novaDesktop?.setWindowSize?.(700, 630);
    } else if (isInteractionOpen) {
      window.novaDesktop?.setWindowSize?.(680, 600);
    } else if (isStudyTimerOpen || isBreathingOpen || isDeskCareOpen) {
      window.novaDesktop?.setWindowSize?.(630, 560);
    } else if (settings.taskBoardVisible) {
      window.novaDesktop?.setWindowSize?.(510, 420);
    } else if (settings.currentMode === 'focus') {
      window.novaDesktop?.setWindowSize?.(350, 440);
    } else {
      window.novaDesktop?.setWindowSize?.(350, 410);
    }
  }, [
    isSettingsOpen,
    isInteractionOpen,
    isStudyTimerOpen,
    isBreathingOpen,
    isDeskCareOpen,
    isSummaryOpen,
    settings.taskBoardVisible,
    settings.currentMode,
    isElectron,
  ]);

  const openExternalUrl = (url: string) => {
    if (window.novaDesktop?.openExternal) {
      window.novaDesktop.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // Reset character to home spot
  const handleResetPosition = () => {
    const resetPos = { x: 0, y: 0 };
    setPosition(resetPos);
    updateSettings({ characterPosition: resetPos, characterVisible: true });
    soundEngine.playClick(0.3);
  };

  // Character single click -> toggle InteractionPanel + gentle greeting (preserving focus/quiet pose!)
  const handleCharacterClickNow = () => {
    autoSleepRef.current = false;
    soundEngine.playClick(0.3);
    const opening = !isInteractionOpen;
    setIsInteractionOpen(opening);
    if (opening) {
      setIsDeskCareOpen(false);
      setIsBreathingOpen(false);
      setIsSummaryOpen(false);
      setIsStudyTimerOpen(false);
    }

    if (currentModeRef.current === 'normal') {
      setCurrentPose(opening ? 'wave' : getNormalRestPose());
    } else {
      restoreRestingPose();
    }

    if (!activeReminder && opening) {
      const greet = getGreetingByTone(
        settings.personalityTone || 'friendly',
        settings.ageProfile || 'student'
      );
      if (settings.notificationSoundsEnabled && currentModeRef.current !== 'quiet') {
        soundEngine.playBuddyVoiceChirp(Math.min(0.4, settings.masterVolume ?? 0.65));
      }
      setGreetingMessage(greet);
      if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
      bubbleTimeoutRef.current = window.setTimeout(() => {
        setGreetingMessage(null);
        restoreRestingPose();
      }, 4500);
    }
  };

  // A double-click must not open/close the panel (and resize the window) twice
  const clickTimerRef = useRef<number | null>(null);
  const handleCharacterClick = () => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
      return; // second click of a double-click
    }
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null;
      handleCharacterClickNow();
    }, 230);
  };

  // Character double-click reaction (always returns to mode's resting pose!)
  const handleCharacterDoubleClick = () => {
    autoSleepRef.current = false;
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    if (settings.doubleClickReaction === false) return;
    const reactions: CharacterPose[] = ['cheer', 'wave', 'star', 'thinking'];
    const picked = reactions[Math.floor(Math.random() * reactions.length)];
    soundEngine.playSuccess(Math.min(0.4, settings.masterVolume));
    if (settings.notificationSoundsEnabled && currentModeRef.current !== 'quiet') {
      soundEngine.playBuddyVoiceChirp(Math.min(0.4, settings.masterVolume ?? 0.65));
    }
    setCurrentPose(picked);
    setGreetingMessage(tr("اینجام، حواسم بهت هست."));
    if (bubbleTimeoutRef.current) clearTimeout(bubbleTimeoutRef.current);
    bubbleTimeoutRef.current = window.setTimeout(() => {
      setGreetingMessage(null);
      restoreRestingPose();
    }, 3000);
  };

  const updateReminders = (newReminders: ReminderItem[]) => {
    storageService.saveReminders(newReminders);
  };

  const toggleActivity = (id: string) => {
    const target = dailyActivities.find((a) => a.id === id);
    const updated = dailyActivities.map((act) =>
      act.id === id ? { ...act, completed: !act.completed } : act
    );
    const clearPin = target && !target.completed && data.pinnedFocusTaskId === id;
    storageService.saveActivities(updated);
    if (target && !target.completed) {
      storageService.awardDailyTaskWinar(id, 4);
    }
    if (clearPin) {
      storageService.saveData({ pinnedFocusTaskId: null });
    }
  };

  const handleCycleActivityPriority = (id: string) => {
    const order: TaskPriority[] = ['medium', 'high', 'low'];
    const updated = dailyActivities.map((act) => {
      if (act.id !== id) return act;
      const cur = act.priority || 'medium';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      return { ...act, priority: next };
    });
    storageService.saveActivities(updated);
    soundEngine.playClick(0.2);
  };

  const handlePinFocusTask = (id: string | null) => {
    storageService.saveData({ pinnedFocusTaskId: id });
    soundEngine.playClick(0.25);
  };

  const handleOpenStudySetup = () => {
    setIsInteractionOpen(false);
    setIsDeskCareOpen(false);
    setIsBreathingOpen(false);
    setIsSummaryOpen(false);
    setIsSettingsOpen(false);
    setIsStudyTimerOpen(true);
    soundEngine.playClick(0.25);
  };

  const flushPartialStudyMinutes = () => {
    if (currentModeRef.current !== 'focus' || studyPhase !== 'study') return;
    const total = studyTotalRef.current || (settings.studyDurationMinutes || 25) * 60;
    const elapsedMins = Math.floor((total - studySecondsLeft) / 60);
    if (elapsedMins >= 1) {
      storageService.recordStudyMinutesAndCheckGoal(elapsedMins);
    }
  };

  const setMode = (mode: BuddyMode) => {
    if (currentModeRef.current === 'focus' && mode !== 'focus') {
      flushPartialStudyMinutes();
    }
    // Cancel any pending greeting reset so it cannot overwrite the new resting pose!
    if (bubbleTimeoutRef.current) {
      clearTimeout(bubbleTimeoutRef.current);
      bubbleTimeoutRef.current = null;
    }
    currentModeRef.current = mode;

    updateSettings({
      currentMode: mode,
      characterVisible: mode !== 'hidden',
    });

    if (mode === 'focus') {
      const mins = storageService.getData().settings.studyDurationMinutes || 25;
      const totalSecs = mins * 60;
      studyTotalRef.current = totalSecs;
      midpointShownRef.current = false;
      setCurrentPose('study');
      setStudyPhase('study');
      setStudySecondsLeft(totalSecs);
      setStudyRunning(true);
      setIsStudyTimerOpen(false);
      const startMsg =
        mins === 25
          ? tr('بزن بریم! ۲۵ دقیقه تمرکز کامل. من کنارتم.')
          : tr('بزن بریم! {n} دقیقه تمرکز کامل. من کنارتم.', { n: mins });
      showGreetingBubble(startMsg, 'study', 6000);
    } else if (mode === 'quiet') {
      setStudyRunning(false);
      setIsStudyTimerOpen(false);
      soundEngine.stopAmbient();
      setCurrentPose('sleep');
    } else {
      setStudyRunning(false);
      setIsStudyTimerOpen(false);
      soundEngine.stopAmbient();
      setCurrentPose(getNormalRestPose());
    }
    soundEngine.playClick(0.25);
  };

  const handleToggleStudyRun = () => {
    soundEngine.playClick(0.25);
    setStudyRunning((prev) => {
      const next = !prev;
      if (next && studyPhase === 'study' && studySecondsLeft === studyTotalRef.current) {
        const mins = settings.studyDurationMinutes || 25;
        const startMsg =
          mins === 25
            ? tr('بزن بریم! ۲۵ دقیقه تمرکز کامل. من کنارتم.')
            : tr('بزن بریم! {n} دقیقه تمرکز کامل. من کنارتم.', { n: mins });
        showGreetingBubble(startMsg, 'study', 6000);
      }
      return next;
    });
  };

  const handleResetStudy = () => {
    soundEngine.playClick(0.25);
    flushPartialStudyMinutes();
    setStudyRunning(false);
    soundEngine.stopAmbient();
    const nextSecs =
      studyPhase === 'study'
        ? (settings.studyDurationMinutes || 25) * 60
        : (settings.breakDurationMinutes || 5) * 60;
    if (studyPhase === 'study') {
      studyTotalRef.current = nextSecs;
      midpointShownRef.current = false;
    }
    setStudySecondsLeft(nextSecs);
  };

  const handleToggleSmartDnd = () => {
    const next = !settings.smartDndActive;
    updateSettings({ smartDndActive: next });
    soundEngine.playClick(0.25);
    if (!next) {
      schedulerEngine.flushQueuedReminders();
    }
  };

  const handleAddQuickTimer = (label: string, minutes: number) => {
    const newTimer: QuickTimerItem = {
      id: 'qt-' + Date.now(),
      label,
      durationSeconds: minutes * 60,
      remainingSeconds: minutes * 60,
      running: true,
      createdAt: Date.now(),
    };
    storageService.saveData({
      quickTimers: [newTimer, ...quickTimers].slice(0, 6),
    });
    soundEngine.playClick(0.25);
  };

  const handleToggleQuickTimer = (id: string) => {
    const updated = quickTimers.map((qt) => {
      if (qt.id !== id) return qt;
      if (qt.remainingSeconds <= 0) {
        return { ...qt, remainingSeconds: qt.durationSeconds, running: true };
      }
      return { ...qt, running: !qt.running };
    });
    storageService.saveData({ quickTimers: updated });
  };

  const handleDeleteQuickTimer = (id: string) => {
    storageService.saveData({
      quickTimers: quickTimers.filter((qt) => qt.id !== id),
    });
  };

  const handleAddActivity = (title: string, time: string, priority: TaskPriority = 'medium') => {
    const newAct: DailyActivity = {
      id: 'act-' + Date.now(),
      title,
      titleFa: title,
      time: time || tr("امروز"),
      category: 'custom',
      priority,
      completed: false,
    };
    storageService.saveActivities([...dailyActivities, newAct]);
    storageService.addMemoryEvent({
      title,
      date: getTodayIsoDate(),
      time: /^\d{2}:\d{2}$/.test(time) ? time : undefined,
      kind: 'task',
    });

    // If user entered a specific HH:mm clock time for the task, also schedule a reminder!
    if (/^\d{2}:\d{2}$/.test(time)) {
      const nextAt = calculateInitialScheduledTime(time);
      const taskRem: ReminderItem = {
        id: 'rem-task-' + Date.now(),
        category: 'custom',
        title,
        titleFa: title,
        message: tr('یادآوری کار روزانه: {title}', { title }),
        messageFa: tr('یادآوری کار روزانه: {title}', { title }),
        enabled: true,
        type: 'scheduled',
        scheduledTime: time,
        daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
        nextScheduledAt: nextAt,
        soundEnabled: true,
        soundType: settings.defaultSoundType || 'chime',
        pose: 'wave',
      };
      storageService.saveReminders([...storageService.getData().reminders, taskRem]);
    }
    soundEngine.playClick(0.25);
  };

  const handleAddSmartTasks = (
    rawText: string,
    options?: { onlyActionable?: boolean; priority?: TaskPriority }
  ): number => {
    const parsedList = options?.onlyActionable
      ? extractSmartRemindersFromNotes(rawText)
      : parseSmartInput(rawText);
    if (parsedList.length === 0) return 0;

    const latest = storageService.getData();
    const todayIso = getTodayIsoDate();
    const nextActivities = [...latest.dailyActivities];
    const nextReminders = [...latest.reminders];
    const nextEvents: CountdownEvent[] = [...latest.countdownEvents];
    let seq = Date.now();
    let addedCount = 0;

    for (const parsed of parsedList) {
      seq++;
      const targetDate = parsed.targetDate || todayIso;

      // Record in episodic memory so Wino follows up naturally on the next day
      storageService.addMemoryEvent({
        title: parsed.title,
        date: targetDate,
        time: parsed.scheduledTime,
        kind: parsed.eventKind,
      });

      if (parsed.mode === 'interval' && parsed.intervalMinutes) {
        const duplicateRem = nextReminders.some(
          (r) =>
            r.enabled &&
            r.type === 'interval' &&
            r.title === parsed.title &&
            r.intervalMinutes === parsed.intervalMinutes
        );
        if (!duplicateRem) {
          nextReminders.push({
            id: 'rem-smart-' + seq,
            category: parsed.category === 'study-break' ? 'custom' : parsed.category,
            title: parsed.title,
            titleFa: parsed.title,
            message: parsed.title,
            messageFa: parsed.title,
            enabled: true,
            type: 'interval',
            intervalMinutes: parsed.intervalMinutes,
            daysOfWeek: [...ALL_DAYS],
            nextScheduledAt: Date.now() + parsed.intervalMinutes * 60 * 1000,
            soundEnabled: true,
            soundType: settings.defaultSoundType || 'chime',
            pose: parsed.pose,
          });
          addedCount++;
        }
      } else if (parsed.recurringDaily) {
        const clock = parsed.scheduledTime || '09:00';
        const days = parsed.daysOfWeek && parsed.daysOfWeek.length > 0 ? parsed.daysOfWeek : [...ALL_DAYS];
        const duplicateRem = nextReminders.some(
          (r) =>
            r.enabled &&
            r.type === 'scheduled' &&
            !r.oneOff &&
            r.title === parsed.title &&
            r.scheduledTime === clock
        );
        if (!duplicateRem) {
          nextReminders.push({
            id: 'rem-smart-' + seq,
            category: 'custom',
            title: parsed.title,
            titleFa: parsed.title,
            message: tr('یادت نره: «{title}»', { title: parsed.title }),
            messageFa: tr('یادت نره: «{title}»', { title: parsed.title }),
            enabled: true,
            type: 'scheduled',
            scheduledTime: clock,
            oneOff: false,
            daysOfWeek: days,
            nextScheduledAt: calculateInitialScheduledTime(clock),
            soundEnabled: true,
            soundType: settings.defaultSoundType || 'chime',
            pose: parsed.pose,
          });
          addedCount++;
        }
      } else if (parsed.hasExplicitDate) {
        const clock = parsed.scheduledTime || '09:00';
        const targetTs = Math.max(Date.now() + 2000, computeDateTimeTimestamp(targetDate, clock));
        const duplicateRem = nextReminders.some(
          (r) =>
            r.enabled &&
            r.title === parsed.title &&
            r.targetDate === targetDate &&
            r.scheduledTime === clock
        );
        if (!duplicateRem) {
          nextReminders.push({
            id: 'rem-smart-' + seq,
            category: 'custom',
            title: parsed.title,
            titleFa: parsed.title,
            message: tr('یادت نره: «{title}»', { title: parsed.title }),
            messageFa: tr('یادت نره: «{title}»', { title: parsed.title }),
            enabled: true,
            type: 'scheduled',
            scheduledTime: clock,
            targetDate,
            oneOff: true,
            daysOfWeek: [...ALL_DAYS],
            nextScheduledAt: targetTs,
            soundEnabled: true,
            soundType: settings.defaultSoundType || 'chime',
            pose: parsed.pose,
          });
          addedCount++;
        }

        if (
          (parsed.eventKind === 'exam' || parsed.eventKind === 'meeting' || parsed.eventKind === 'event') &&
          !nextEvents.some((ev) => ev.title === parsed.title && ev.targetDate === targetDate)
        ) {
          nextEvents.push({
            id: 'ev-smart-' + seq,
            title: parsed.title,
            targetDate,
          });
        }
      } else {
        // Same-day task (+ optional clock reminder)
        const duplicateAct = nextActivities.some((a) => a.title === parsed.title && !a.completed);
        if (!duplicateAct && !options?.onlyActionable) {
          nextActivities.push({
            id: 'act-smart-' + seq,
            title: parsed.title,
            titleFa: parsed.title,
            time: parsed.scheduledTime || tr('امروز'),
            category: parsed.category,
            priority: options?.priority || 'medium',
            completed: false,
          });
          addedCount++;
        }
        if (parsed.scheduledTime) {
          const duplicateRem = nextReminders.some(
            (r) =>
              r.enabled &&
              r.title === parsed.title &&
              r.targetDate === todayIso &&
              r.scheduledTime === parsed.scheduledTime
          );
          if (!duplicateRem) {
            nextReminders.push({
              id: 'rem-smart-' + seq,
              category: 'custom',
              title: parsed.title,
              titleFa: parsed.title,
              message: tr('یادت نره: «{title}»', { title: parsed.title }),
              messageFa: tr('یادت نره: «{title}»', { title: parsed.title }),
              enabled: true,
              type: 'scheduled',
              scheduledTime: parsed.scheduledTime,
              targetDate: todayIso,
              oneOff: true,
              daysOfWeek: [...ALL_DAYS],
              nextScheduledAt: calculateInitialScheduledTime(parsed.scheduledTime),
              soundEnabled: true,
              soundType: settings.defaultSoundType || 'chime',
              pose: parsed.pose,
            });
            if (options?.onlyActionable || duplicateAct) addedCount++;
          }
        }
      }
    }

    storageService.saveActivities(nextActivities);
    storageService.saveReminders(nextReminders);
    storageService.saveData({ countdownEvents: nextEvents });
    if (addedCount > 0) {
      soundEngine.playSuccess(Math.min(0.35, settings.masterVolume));
    }
    return addedCount;
  };

  const handleApplyAgeAutoRoutine = () => {
    const age = settings.ageProfile || 'student';
    const preset =
      age === 'teen'
        ? { eye: 20, water: 40, move: 60, study: 25, sleep: '23:00' }
        : age === 'adult'
          ? { eye: 30, water: 60, move: 90, study: 45, sleep: '23:00' }
          : { eye: 25, water: 45, move: 75, study: 35, sleep: '23:30' };

    const now = Date.now();
    const nextReminders = storageService.getData().reminders.map((r) => {
      if (r.category === 'eye-care') {
        return { ...r, enabled: true, intervalMinutes: preset.eye, nextScheduledAt: now + preset.eye * 60000 };
      }
      if (r.category === 'hydration') {
        return { ...r, enabled: true, intervalMinutes: preset.water, nextScheduledAt: now + preset.water * 60000 };
      }
      if (r.category === 'movement') {
        return { ...r, enabled: true, intervalMinutes: preset.move, nextScheduledAt: now + preset.move * 60000 };
      }
      if (r.category === 'study-break') {
        return { ...r, enabled: true, intervalMinutes: preset.study, nextScheduledAt: now + preset.study * 60000 };
      }
      if (r.category === 'sleep') {
        return {
          ...r,
          enabled: true,
          scheduledTime: preset.sleep,
          nextScheduledAt: calculateInitialScheduledTime(preset.sleep),
        };
      }
      return r;
    });

    storageService.saveReminders(nextReminders);
    updateSettings({ studyDurationMinutes: preset.study });
    soundEngine.playSuccess(Math.min(0.4, settings.masterVolume));
  };

  const handleDeleteActivity = (id: string) => {
    storageService.saveActivities(dailyActivities.filter((act) => act.id !== id));
    if (data.pinnedFocusTaskId === id) {
      storageService.saveData({ pinnedFocusTaskId: null });
    }
    soundEngine.playClick(0.2);
  };

  const handleAddTimedReminder = (
    title: string,
    timeOrMinutes: string,
    mode: 'scheduled' | 'interval'
  ) => {
    const mins = Math.max(1, parseInt(timeOrMinutes, 10) || 15);
    const newRem: ReminderItem = {
      id: 'rem-' + Date.now(),
      category: 'custom',
      title,
      titleFa: title,
      message: title,
      messageFa: title,
      enabled: true,
      type: mode,
      scheduledTime: mode === 'scheduled' ? timeOrMinutes : undefined,
      intervalMinutes: mode === 'interval' ? mins : undefined,
      daysOfWeek: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      nextScheduledAt:
        mode === 'scheduled'
          ? calculateInitialScheduledTime(timeOrMinutes)
          : Date.now() + mins * 60 * 1000,
      soundEnabled: true,
      soundType: settings.defaultSoundType || 'chime',
      pose: 'wave',
    };
    storageService.saveReminders([...storageService.getData().reminders, newRem]);
    soundEngine.playClick(0.3);
  };

  const handleAssignCustomModel = (
    poseKey: string,
    model: { modelId: string; fileName: string } | null
  ) => {
    const current = { ...(settings.customModelAssignments || {}) };
    if (model) {
      current[poseKey] = model;
    } else {
      delete current[poseKey];
    }
    updateSettings({ customModelAssignments: current });
    if (model) {
      setCurrentPose((poseKey as CharacterPose) || getRestingPose(currentModeRef.current));
      soundEngine.playSuccess(Math.min(0.4, settings.masterVolume));
    }
  };

  const hideAfterReminderIfConfigured = () => {
    const cur = storageService.getData().settings;
    if (
      isElectron &&
      cur.appearOnlyOnReminder &&
      summonedByReminderRef.current &&
      !anyModalOpenRef.current &&
      currentModeRef.current !== 'focus'
    ) {
      summonedByReminderRef.current = false;
      window.novaDesktop?.minimizeToTaskbar?.();
    }
  };

  const handleCompleteReminder = (id: string) => {
    schedulerEngine.completeReminder(id);
    setActiveReminder(null);
    setCurrentPose('cheer');
    setTimeout(() => {
      restoreRestingPose();
      hideAfterReminderIfConfigured();
    }, 2500);
  };

  const handleSnoozeReminder = (id: string) => {
    schedulerEngine.snoozeReminder(id, settings.snoozeDurationMinutes);
    setActiveReminder(null);
    restoreRestingPose();
    hideAfterReminderIfConfigured();
  };

  const handleDismissBubble = () => {
    setActiveReminder(null);
    setGreetingMessage(null);
    restoreRestingPose();
    hideAfterReminderIfConfigured();
  };

  const handleExportData = () => {
    const json = storageService.exportDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wino-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportData = (json: string) => {
    const success = storageService.importDataJson(json);
    if (success) {
      setData(storageService.getData());
    }
    return success;
  };

  const handleResetDefaults = () => {
    storageService.resetToDefaults();
    setData(storageService.getData());
  };

  // Shortest active/paused quick timer for subtle micro-badge beside character
  const activeQuickTimer = quickTimers
    .filter((qt) => qt.running && qt.remainingSeconds > 0)
    .sort((a, b) => a.remainingSeconds - b.remainingSeconds)[0];

  const isPopupActive = Boolean(
    activeReminder ||
      greetingMessage ||
      anyModalOpen ||
      isTrayMenuOpen ||
      settings.currentMode === 'focus'
  );
  const shouldRenderCharacterBody =
    settings.characterVisible && (!settings.appearOnlyOnReminder || isPopupActive);

  const renderCompanion = () => (
    <>
      {/* Floating 3D Character + Compact Study Timer Under Character + Speech Bubble */}
      {shouldRenderCharacterBody && (
        <motion.div
          drag={!isElectron}
          dragMomentum={false}
          initial={isElectron ? undefined : { x: position.x, y: position.y }}
          animate={isElectron ? undefined : { x: position.x, y: position.y }}
          onDragEnd={(_e, info) => {
            if (!isElectron) {
              let nextX = position.x + info.offset.x;
              let nextY = position.y + info.offset.y;

              if (settings.edgeSnapping !== false) {
                if (Math.abs(nextX) < 22) nextX = 0;
                if (Math.abs(nextY) < 22) nextY = 0;
              }

              const newPos = clampBrowserPos({ x: nextX, y: nextY });
              setPosition(newPos);
              updateSettings({ characterPosition: newPos });
            }
          }}
          className="relative flex flex-col items-center justify-end select-none cursor-grab active:cursor-grabbing shrink-0"
        >
          {/* Pinned Focus Task Floating Chip (preferred) OR Active Micro-Goal */}
          {(() => {
            const pinnedTask = data.pinnedFocusTaskId
              ? dailyActivities.find((a) => a.id === data.pinnedFocusTaskId && !a.completed)
              : undefined;

            if (pinnedTask && !activeReminder && !greetingMessage) {
              return (
                <div
                  dir={getDir()}
                  style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
                  className="mb-1 max-w-[205px] px-2.5 py-1 rounded-xl bg-amber-50/95 dark:bg-[#0D1B2A]/95 backdrop-blur-md border border-amber-400/60 shadow-md flex items-center gap-1.5 text-[10.5px] text-[#0D1B2A] dark:text-[#E0E1DD]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      toggleActivity(pinnedTask.id);
                      confetti({
                        particleCount: 28,
                        spread: 55,
                        origin: { y: 0.36 },
                        colors: palette.confettiColors,
                      });
                      soundEngine.playSuccess(0.35);
                      showGreetingBubble(tr('ایول! کار سنجاق‌شده انجام شد 🎉'), 'cheer', 4000);
                    }}
                    title={tr('تکمیل این کار')}
                    className="text-amber-600 dark:text-amber-400 hover:scale-110 transition-transform cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                  <Pin className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                  <span
                    onClick={() => setIsInteractionOpen(true)}
                    className="truncate font-semibold cursor-pointer flex-1"
                  >
                    {pickText(pinnedTask, 'title')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePinFocusTask(null)}
                    title={tr('برداشتن سنجاق')}
                    className="text-[#778DA9] hover:text-rose-500 cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            }

            if (microGoal && microGoal.trim().length > 0 && !activeReminder && !greetingMessage) {
              return (
                <div
                  dir={getDir()}
                  onClick={() => setIsInteractionOpen(true)}
                  style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
                  className={`mb-1 max-w-[175px] px-2.5 py-0.5 rounded-xl bg-[#E0E1DD]/95 dark:bg-[#0D1B2A]/95 backdrop-blur-md border ${palette.borderClass} shadow-sm flex items-center gap-1.5 text-[10px] text-[#0D1B2A] dark:text-[#E0E1DD] cursor-pointer`}
                >
                  <Target className={`w-3 h-3 shrink-0 ${palette.softText}`} />
                  <span className="truncate">{microGoal}</span>
                </div>
              );
            }
            return null;
          })()}

          {/* Active Quick Timer subtle corner micro-badge */}
          {activeQuickTimer && (
            <div
              dir={getDir()}
              onClick={() => setIsInteractionOpen(true)}
              style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
              className={`mb-1 px-2.5 py-0.5 rounded-xl bg-[#E0E1DD]/95 dark:bg-[#0D1B2A]/95 backdrop-blur-md border ${palette.borderClass} shadow-md flex items-center gap-1.5 text-[10.5px] font-medium text-[#0D1B2A] dark:text-[#E0E1DD] cursor-pointer`}
            >
              <Timer className={`w-3 h-3 ${palette.softText}`} />
              <span className="truncate max-w-[95px]">{activeQuickTimer.label}</span>
              <span className={`font-mono tabular-nums font-bold ${palette.softText}`}>
                {formatShortTimer(activeQuickTimer.remainingSeconds)}
              </span>
            </div>
          )}

          {/* Speech Bubble */}
          {settings.speechBubbleEnabled && !isSettingsOpen && !isStudyTimerOpen && !isBreathingOpen && !isDeskCareOpen && !isSummaryOpen && (
            <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
              <SpeechBubble
                reminder={activeReminder}
                greeting={greetingMessage}
                language={settings.language}
                palette={palette}
                onComplete={handleCompleteReminder}
                onSnooze={handleSnoozeReminder}
                onDismiss={handleDismissBubble}
                onStartStudy={handleOpenStudySetup}
                onOpenPro={() => openProSettings()}
              />
            </div>
          )}

          {/* 3D Character Viewport + Hover Auto-Fade & Quick-Hide */}
          <div
            onMouseEnter={() => setIsCharacterHovered(true)}
            onMouseLeave={() => setIsCharacterHovered(false)}
            onPointerDown={handleCharacterPointerDown}
            onClickCapture={(e) => {
              if (suppressClickRef.current) {
                e.stopPropagation();
                e.preventDefault();
              }
            }}
            onDoubleClickCapture={(e) => {
              if (suppressClickRef.current) e.stopPropagation();
            }}
            className="relative group touch-none"
          >
            {!effectiveClickThrough && !anyModalOpen && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleHideCharacter();
                }}
                title={tr("مخفی کردن سریع")}
                className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 absolute -top-1 left-1 z-20 px-2 py-1 rounded-xl bg-[#0D1B2A]/85 text-[#E0E1DD] border border-[#415A77]/60 text-[10px] font-medium flex items-center gap-1 shadow-md hover:bg-[#1B263B] cursor-pointer"
              >
                <EyeOff className="w-3 h-3" />
                <span>{tr("مخفی")}</span>
              </button>
            )}

            <div
              style={{
                opacity:
                  settings.hoverAutoFade !== false &&
                  isCharacterHovered &&
                  !anyModalOpen &&
                  !altHeld &&
                  !activeReminder &&
                  !greetingMessage
                    ? Math.min(0.32, settings.characterOpacity ?? 1)
                    : (settings.characterOpacity ?? 1),
              }}
              className={`transition-opacity duration-300 ${
                effectiveClickThrough ? 'pointer-events-none' : ''
              }`}
            >
              <CharacterViewport
                pose={currentPose}
                scale={settings.characterScale}
                lightingMood={effectiveLighting}
                followCursor={settings.followCursor !== false}
                modelTransforms={effectiveTransforms}
                customModelAssignments={effectiveModelAssignments}
                auraColor={palette.glowRgba}
                onClick={handleCharacterClick}
                onDoubleClick={handleCharacterDoubleClick}
                isQuietMode={settings.currentMode === 'quiet'}
                isTypingActive={isTypingActive && settings.typingReaction !== false}
                hueDeg={effectiveHueDeg}
                ageProfile={effectiveAgeProfile}
                energyState={schedulerEngine.getBehavioralEnergyState(continuousSittingMinutes)}
                accessories={limitEquipped(
                  (settings.accessoriesEquipped ?? []).filter(
                    (id) => pro.isFounder || (settings.accessoriesUnlocked ?? []).includes(id)
                  ),
                  isPro
                )}
              />
            </div>
          </div>

          {/* Progress feeling: character is happy about regular breaks */}
          {streak >= 2 && isCharacterHovered && !activeReminder && !greetingMessage && !anyModalOpen && (
            <div
              dir={getDir()}
              className={`mt-1 px-2.5 py-0.5 rounded-xl bg-[#E0E1DD]/95 dark:bg-[#0D1B2A]/95 border ${palette.borderClass} text-[10px] ${palette.softText} pointer-events-none`}
            >
              {tr('{n} روز استراحت منظم', { n: streak })}
            </div>
          )}

          {/* Compact Mini Study Timer Bar directly underneath the studying 3D model */}
          {settings.currentMode === 'focus' && (() => {
            const totalBarSeconds =
              studyPhase === 'study'
                ? (settings.studyDurationMinutes || 25) * 60
                : (pomodoroCount > 0 && pomodoroCount % 4 === 0
                    ? 20
                    : settings.breakDurationMinutes || 5) * 60;
            const barProgress = Math.round(
              ((totalBarSeconds - studySecondsLeft) / Math.max(1, totalBarSeconds)) * 100
            );
            return (
            <div
              dir={getDir()}
              style={{
                WebkitAppRegion: 'no-drag',
                boxShadow: 'none',
              } as React.CSSProperties}
              className={`mt-1 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-md border ${palette.borderClass} flex items-center justify-between gap-2 text-[#0D1B2A] dark:text-[#E0E1DD]`}
            >
              <div className="flex items-center gap-1.5">
                {studyPhase === 'study' ? (
                  <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: palette.primaryHex }} />
                ) : (
                  <Coffee className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                )}
                <span
                  className="font-mono tabular-nums text-xs font-semibold tracking-tight"
                  dir="ltr"
                >
                  {formatShortTimer(studySecondsLeft)}
                </span>
                <PomodoroVisual
                  compact
                  styleType={effectiveTimerStyle}
                  progressPercent={barProgress}
                  phase={studyPhase}
                  formattedTime={formatShortTimer(studySecondsLeft)}
                  isRunning={studyRunning}
                  palette={palette}
                />
                <span className="text-[10px] font-medium text-[#415A77] dark:text-[#778DA9] tabular-nums">
                  {getLang() === 'fa'
                    ? `${toPersianDigits((pomodoroCount % 4) + 1)}/۴`
                    : `${(pomodoroCount % 4) + 1}/4`}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleToggleStudyRun}
                  className="p-1 rounded-lg text-white hover:opacity-90 transition-opacity cursor-pointer"
                  style={{ backgroundColor: studyRunning ? '#9C7A54' : palette.primaryHex }}
                  title={studyRunning ? tr("توقف") : tr("شروع")}
                >
                  {studyRunning ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleResetStudy}
                  className="p-1 rounded-lg text-[#415A77] dark:text-[#778DA9] hover:bg-[#E0E1DD]/70 dark:hover:bg-[#1B263B] cursor-pointer"
                  title={tr("شروع مجدد")}
                >
                  <RotateCcw className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsInteractionOpen(false);
                    setIsDeskCareOpen(false);
                    setIsBreathingOpen(false);
                    setIsSummaryOpen(false);
                    setIsStudyTimerOpen((prev) => !prev);
                  }}
                  className={`p-1 rounded-lg transition-colors cursor-pointer ${
                    isStudyTimerOpen
                      ? 'text-white'
                      : 'text-[#415A77] dark:text-[#778DA9] hover:bg-[#E0E1DD]/70 dark:hover:bg-[#1B263B]'
                  }`}
                  style={isStudyTimerOpen ? { backgroundColor: palette.primaryHex } : undefined}
                  title={tr("تنظیم زمان و صدا")}
                >
                  <SlidersHorizontal className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => setMode('normal')}
                  className="p-1 rounded-lg text-[#778DA9] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  title={tr("خروج از حالت مطالعه")}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
            );
          })()}

          {/* Subtle Click-Through hint badge if enabled */}
          {effectiveClickThrough && (
            <div
              dir={getDir()}
              className="mt-1 px-2 py-0.5 rounded-lg bg-black/50 backdrop-blur-md text-[10px] text-white/90 select-none pointer-events-none"
            >
              {tr('عبور موس فعال (کلید Alt برای تعامل)')}
            </div>
          )}
        </motion.div>
      )}

      {/* Floating Prioritized Task Board beside/behind Wino */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <FloatingTaskBoard
          visible={
            Boolean(settings.taskBoardVisible) &&
            !isInteractionOpen &&
            !isSettingsOpen &&
            !isStudyTimerOpen &&
            !isDeskCareOpen &&
            !isBreathingOpen &&
            !isSummaryOpen
          }
          activities={dailyActivities}
          palette={palette}
          onToggleActivity={toggleActivity}
          onClose={() => updateSettings({ taskBoardVisible: false })}
          onOpenFullTasks={() => setIsInteractionOpen(true)}
        />
      </div>

      {/* Side-by-Side Interaction Panel (never overlaps character) */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <InteractionPanel
          isOpen={isInteractionOpen}
          isStudyBarActive={settings.currentMode === 'focus'}
          onClose={() => {
            setIsInteractionOpen(false);
            restoreRestingPose();
          }}
          settings={settings}
          isPro={isPro}
          language={settings.language}
          currentMode={settings.currentMode}
          personalityTone={settings.personalityTone || 'friendly'}
          smartDndActive={Boolean(settings.smartDndActive)}
          customModelAssignments={effectiveModelAssignments}
          palette={palette}
          dailyStudyMinutes={dailyStats.focusMinutes}
          statsHistory={data.statsHistory || []}
          onUpdateSettings={updateSettings}
          onOpenPro={openProSettings}
          onSetMode={setMode}
          onOpenStudySetup={handleOpenStudySetup}
          onToggleSmartDnd={handleToggleSmartDnd}
          reminders={reminders}
          activities={dailyActivities}
          pinnedFocusTaskId={data.pinnedFocusTaskId}
          activeAppCategory={activeAppCategory}
          quickTimers={quickTimers}
          countdownEvents={countdownEvents}
          pinnedShortcuts={pinnedShortcuts}
          microGoal={microGoal}
          scratchpad={scratchpad}
          onUpdateMicroGoal={(goal) => storageService.saveData({ microGoal: goal })}
          onUpdateScratchpad={(text) => storageService.saveData({ scratchpad: text })}
          onAddQuickTimer={handleAddQuickTimer}
          onToggleQuickTimer={handleToggleQuickTimer}
          onDeleteQuickTimer={handleDeleteQuickTimer}
          onAddActivity={handleAddActivity}
          onAddSmartTasks={handleAddSmartTasks}
          onCycleActivityPriority={handleCycleActivityPriority}
          onApplyAgeAutoRoutine={handleApplyAgeAutoRoutine}
          memoryEvents={data.memoryEvents || []}
          onDeleteMemoryEvent={(id) => storageService.deleteMemoryEvent(id)}
          onDeleteActivity={handleDeleteActivity}
          onToggleActivity={toggleActivity}
          onPinFocusTask={handlePinFocusTask}
          onAddTimedReminder={handleAddTimedReminder}
          onDeleteReminder={(id) => updateReminders(reminders.filter((r) => r.id !== id))}
          onAssignCustomModel={handleAssignCustomModel}
          continuousSittingMinutes={continuousSittingMinutes}
          onResetSittingTimer={handleResetSittingTimer}
          onOpenDeskCare={(careMode) => {
            setIsInteractionOpen(false);
            setIsBreathingOpen(false);
            setIsSummaryOpen(false);
            setIsStudyTimerOpen(false);
            setDeskCareMode(careMode);
            setIsDeskCareOpen(true);
          }}
          onOpenBreathing={() => {
            setIsInteractionOpen(false);
            setIsDeskCareOpen(false);
            setIsSummaryOpen(false);
            setIsStudyTimerOpen(false);
            setIsBreathingOpen(true);
          }}
          onOpenSummary={() => {
            setIsInteractionOpen(false);
            setIsDeskCareOpen(false);
            setIsBreathingOpen(false);
            setIsStudyTimerOpen(false);
            setCurrentPose('cheer');
            setIsSummaryOpen(true);
          }}
          onOpenSettings={() => {
            setIsInteractionOpen(false);
            setIsDeskCareOpen(false);
            setIsBreathingOpen(false);
            setIsSummaryOpen(false);
            setIsStudyTimerOpen(false);
            setIsSettingsOpen(true);
          }}
          onHideCharacter={handleHideCharacter}
          onOpenUrl={openExternalUrl}
        />
      </div>

      {/* Expanded Study Timer Customization Panel (Side-by-Side) */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <StudyTimerPanel
          isOpen={isStudyTimerOpen}
          onClose={() => setIsStudyTimerOpen(false)}
          language={settings.language}
          phase={studyPhase}
          secondsRemaining={studySecondsLeft}
          isRunning={studyRunning}
          isStudyModeActive={settings.currentMode === 'focus'}
          isStudyBarActive={settings.currentMode === 'focus'}
          studyDurationMinutes={settings.studyDurationMinutes}
          breakDurationMinutes={settings.breakDurationMinutes}
          ambientSound={settings.ambientSound || 'none'}
          ambientVolume={settings.ambientVolume ?? 0.35}
          pomodoroVisualStyle={effectiveTimerStyle}
          isPro={isPro}
          palette={palette}
          dailyStudyMinutes={dailyStats.focusMinutes}
          dailyStudyGoalHours={settings.dailyStudyGoalHours ?? 6}
          onStartStudySession={() => setMode('focus')}
          onToggleRun={handleToggleStudyRun}
          onReset={handleResetStudy}
          onChangeAmbient={(sound, vol) =>
            updateSettings({ ambientSound: sound, ambientVolume: vol })
          }
          onChangeDurations={(studyMinutes, breakMinutes) =>
            updateSettings({
              studyDurationMinutes: studyMinutes,
              breakDurationMinutes: breakMinutes,
            })
          }
          onChangeVisualStyle={(style) => updateSettings({ pomodoroVisualStyle: style })}
          onUpgradePro={() =>
            openProSettings(tr('حالت‌های انیمیشنی تایمر پومودورو مخصوص نسخه‌ی پروئه.'))
          }
        />
      </div>

      {/* Desk Care Modal (20-20-20 Eye Rest + 30s Desk Stretch) - Side-by-Side */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <DeskCareModal
          isOpen={isDeskCareOpen}
          initialMode={deskCareMode}
          isStudyBarActive={settings.currentMode === 'focus'}
          onClose={() => {
            setIsDeskCareOpen(false);
            restoreRestingPose();
          }}
          onCompleteStretch={handleResetSittingTimer}
          palette={palette}
        />
      </div>

      {/* 30-Second Guided Breathing Exercise - Side-by-Side */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <BreathingModal
          isOpen={isBreathingOpen}
          isStudyBarActive={settings.currentMode === 'focus'}
          onClose={() => {
            setIsBreathingOpen(false);
            restoreRestingPose();
          }}
          palette={palette}
        />
      </div>

      {/* Daily Summary Modal - Side-by-Side */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <DailySummaryModal
          isOpen={isSummaryOpen}
          isStudyBarActive={settings.currentMode === 'focus'}
          onClose={() => {
            setIsSummaryOpen(false);
            restoreRestingPose();
          }}
          stats={dailyStats}
          history={data.statsHistory || []}
          isPro={isPro}
          dailyStudyGoalHours={settings.dailyStudyGoalHours ?? 6}
          onUpgrade={() =>
            openProSettings(tr("گزارش کامل و نمودار مخصوص نسخه‌ی پروئه."))
          }
          streak={streak}
          events={countdownEvents}
          palette={palette}
        />
      </div>

      {/* System Tray Context Menu */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <SystemTrayMenu
          isOpen={isTrayMenuOpen}
          onClose={() => setIsTrayMenuOpen(false)}
          language={settings.language}
          currentMode={settings.currentMode}
          characterVisible={settings.characterVisible}
          smartDndActive={Boolean(settings.smartDndActive)}
          clickThroughEnabled={Boolean(settings.clickThroughEnabled)}
          palette={palette}
          onToggleVisibility={() => {
            updateSettings({ characterVisible: !settings.characterVisible });
          }}
          onSetMode={setMode}
          onToggleSmartDnd={handleToggleSmartDnd}
          onToggleClickThrough={() => {
            updateSettings({ clickThroughEnabled: !settings.clickThroughEnabled });
          }}
          onOpenBreathing={() => setIsBreathingOpen(true)}
          onOpenSummary={() => {
            setCurrentPose('cheer');
            setIsSummaryOpen(true);
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenUpcoming={() => setIsInteractionOpen(true)}
          onResetPosition={handleResetPosition}
          onExit={() => {
            if (window.novaDesktop?.quitApp) {
              window.novaDesktop.quitApp();
            } else {
              updateSettings({ characterVisible: false });
            }
          }}
        />
      </div>

      {/* Full Settings Modal (docked cleanly above Wino with zero dark backdrop) */}
      <div style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <SettingsModal
          isOpen={isSettingsOpen}
          isStudyBarActive={settings.currentMode === 'focus'}
          onClose={() => {
            setIsSettingsOpen(false);
            restoreRestingPose();
          }}
          settings={settings}
          reminders={reminders}
          countdownEvents={countdownEvents}
          pinnedShortcuts={pinnedShortcuts}
          language={settings.language}
          palette={palette}
          onUpdateSettings={updateSettings}
          onUpdateReminders={updateReminders}
          onUpdateEvents={(events) => storageService.saveData({ countdownEvents: events })}
          onUpdateShortcuts={(shortcuts) =>
            storageService.saveData({ pinnedShortcuts: shortcuts })
          }
          onResetDefaults={handleResetDefaults}
          onExportData={handleExportData}
          onImportData={handleImportData}
          onTestPose={(pose) => setCurrentPose(pose)}
          onResetPosition={handleResetPosition}
          initialTab={settingsTabRequest}
        />
      </div>
    </>
  );

  return (
    <div
      className="w-screen h-screen flex flex-col items-end justify-end select-none bg-transparent p-4 overflow-hidden font-sans"
      style={{ background: 'transparent' }}
    >
      {!settings.characterVisible && (
        <button
          onClick={() => updateSettings({ characterVisible: true })}
          className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-2xl bg-[#0D1B2A]/90 backdrop-blur-md text-[#E0E1DD] text-xs hover:bg-[#1B263B] transition-all border border-[#415A77]/60 shadow-lg cursor-pointer"
        >
          {tr('نمایش وینو (Ctrl + Shift + N)')}
        </button>
      )}

      {settings.characterVisible && settings.appearOnlyOnReminder && !shouldRenderCharacterBody && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateSettings({ appearOnlyOnReminder: false })}
            title={tr('نمایش همیشگی کاراکتر')}
            className="px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-[#0B1522]/92 backdrop-blur-md text-[#1B263B] dark:text-[#E0E1DD] text-[11px] font-medium border shadow-md hover:opacity-100 transition-all cursor-pointer"
            style={{ borderColor: `${palette.primaryHex}55` }}
          >
            {tr('نمایش وینو')}
          </button>
          <button
            type="button"
            onClick={() => setIsInteractionOpen(true)}
            title={tr('نمایش کاراکتر فقط هنگام اعلان فعال است — برای باز کردن منو کلیک کن')}
            className="px-3 py-1.5 rounded-xl bg-white/90 dark:bg-[#0B1522]/92 backdrop-blur-md text-[#1B263B] dark:text-[#E0E1DD] text-[11px] font-medium border shadow-md opacity-85 hover:opacity-100 transition-all flex items-center gap-1.5 cursor-pointer"
            style={{ borderColor: `${palette.primaryHex}55` }}
          >
            <BellRing className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
            <span>{tr('آماده اعلان')}</span>
          </button>
        </div>
      )}

      {renderCompanion()}
    </div>
  );
}
