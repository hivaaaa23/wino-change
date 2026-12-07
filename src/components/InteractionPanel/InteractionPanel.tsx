import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  CheckCircle2,
  Circle,
  Settings as SettingsIcon,
  Clock,
  Sparkles,
  BookOpen,
  Footprints,
  Droplets,
  Wind,
  BarChart3,
  Timer,
  StickyNote,
  BellOff,
  Play,
  Pause,
  Trash2,
  Plus,
  Target,
  Calendar,
  Box,
  Upload,
  RotateCcw,
  Eye,
  EyeOff,
  Activity,
  Volume2,
  VolumeX,
  MessageSquare,
  Sun,
  Moon,
  Laptop,
  Pin,
  MousePointerClick,
  Lock,
  Crown,
  BellRing,
  ListPlus,
  Brain,
  Wand2,
  ClipboardPaste,
  Coins,
  ClipboardList,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  ReminderItem,
  DailyActivity,
  DailyStats,
  TaskPriority,
  BuddyMode,
  QuickTimerItem,
  CountdownEvent,
  PinnedShortcut,
  MemoryEventItem,
} from '../../types/reminders';
import {
  AppSettings,
  PersonalityTone,
  ThemePreset,
  ColorMode,
  AgeProfile,
} from '../../types/settings';
import { ActiveAppCategory } from '../../types/electron';
import { Language, getTranslation, getGreetingByTone } from '../../services/i18n';
import {
  ThemePalette,
  THEME_PALETTES,
  CHARACTER_SKIN_PRESETS,
  hexToCoatHueDeg,
  coatHueDegToHex,
} from '../../services/themes';
import { FREE_THEMES } from '../../services/proConfig';
import { schedulerEngine } from '../../services/scheduler';
import { soundEngine } from '../../services/audio';
import { modelStore, StoredCustomModel } from '../../services/modelStore';
import { tr, getDir, pickText, getLang } from '../../services/lang';
import { formatJalaliDate, toPersianDigits } from '../../services/jalali';
import { getTodayJalaliOccasion, getOccasionText } from '../../services/jalaliOccasions';
import { calculateInitialScheduledTime } from '../../services/storage';
import {
  parseSmartInput,
  extractSmartRemindersFromNotes,
  formatParsedBadge,
} from '../../services/smartTaskParser';
import { getPriorityMeta } from '../TaskBoard/FloatingTaskBoard';

interface InteractionPanelProps {
  isOpen: boolean;
  isStudyBarActive?: boolean;
  onClose: () => void;
  settings: AppSettings;
  isPro?: boolean;
  language: Language;
  currentMode: BuddyMode;
  personalityTone: PersonalityTone;
  smartDndActive: boolean;
  customModelAssignments?: Record<string, { modelId: string; fileName: string }>;
  palette?: ThemePalette;
  dailyStudyMinutes?: number;
  statsHistory?: DailyStats[];
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenPro?: (notice?: string) => void;
  onSetMode: (mode: BuddyMode) => void;
  onOpenStudySetup: () => void;
  onToggleSmartDnd: () => void;
  reminders: ReminderItem[];
  activities: DailyActivity[];
  pinnedFocusTaskId?: string | null;
  activeAppCategory?: ActiveAppCategory;
  quickTimers: QuickTimerItem[];
  countdownEvents: CountdownEvent[];
  pinnedShortcuts: PinnedShortcut[];
  microGoal: string;
  scratchpad: string;
  onUpdateMicroGoal: (goal: string) => void;
  onUpdateScratchpad: (text: string) => void;
  onAddQuickTimer: (label: string, minutes: number) => void;
  onToggleQuickTimer: (id: string) => void;
  onDeleteQuickTimer: (id: string) => void;
  onAddActivity: (title: string, time: string, priority?: TaskPriority) => void;
  onAddSmartTasks?: (
    rawText: string,
    options?: { onlyActionable?: boolean; priority?: TaskPriority }
  ) => number;
  onCycleActivityPriority?: (id: string) => void;
  onApplyAgeAutoRoutine?: () => void;
  memoryEvents?: MemoryEventItem[];
  onDeleteMemoryEvent?: (id: string) => void;
  onDeleteActivity: (id: string) => void;
  onToggleActivity: (id: string) => void;
  onPinFocusTask?: (id: string | null) => void;
  onAddTimedReminder: (title: string, timeOrMinutes: string, mode: 'scheduled' | 'interval') => void;
  onDeleteReminder?: (id: string) => void;
  onAssignCustomModel: (poseKey: string, model: { modelId: string; fileName: string } | null) => void;
  continuousSittingMinutes: number;
  onResetSittingTimer: () => void;
  onOpenDeskCare: (mode: 'eye' | 'stretch') => void;
  onOpenBreathing: () => void;
  onOpenSummary: () => void;
  onOpenSettings: () => void;
  onHideCharacter: () => void;
  onOpenUrl: (url: string) => void;
}

export const InteractionPanel: React.FC<InteractionPanelProps> = ({
  isOpen,
  isStudyBarActive = false,
  onClose,
  settings,
  isPro = false,
  language,
  currentMode,
  personalityTone,
  smartDndActive,
  customModelAssignments = {},
  palette = THEME_PALETTES.deepSea,
  dailyStudyMinutes = 0,
  statsHistory = [],
  onUpdateSettings,
  onOpenPro,
  onSetMode,
  onOpenStudySetup,
  onToggleSmartDnd,
  reminders,
  activities,
  pinnedFocusTaskId = null,
  activeAppCategory = 'neutral',
  quickTimers,
  countdownEvents,
  pinnedShortcuts,
  microGoal,
  scratchpad,
  onUpdateMicroGoal,
  onUpdateScratchpad,
  onAddQuickTimer,
  onToggleQuickTimer,
  onDeleteQuickTimer,
  onAddActivity,
  onAddSmartTasks,
  onCycleActivityPriority,
  onApplyAgeAutoRoutine,
  memoryEvents = [],
  onDeleteMemoryEvent,
  onDeleteActivity,
  onToggleActivity,
  onPinFocusTask,
  onAddTimedReminder,
  onDeleteReminder,
  onAssignCustomModel,
  continuousSittingMinutes,
  onResetSittingTimer,
  onOpenDeskCare,
  onOpenBreathing,
  onOpenSummary,
  onOpenSettings,
  onHideCharacter,
  onOpenUrl,
}) => {
  const t = getTranslation(language);
  const [subTab, setSubTab] = useState<'main' | 'timers' | 'model3d' | 'notes'>('main');

  // Offline smart task creator (supports natural 1-line OR pasted multi-line schedules)
  const [newTaskTitle, setNewTaskTitle] = useState<string>('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('medium');
  const [isMultilineTask, setIsMultilineTask] = useState<boolean>(false);
  const [smartFeedback, setSmartFeedback] = useState<string | null>(null);

  // Quick timer creator
  const [timerLabel, setTimerLabel] = useState<string>('');
  const [timerMinutes, setTimerMinutes] = useState<number>(10);

  // Quick scheduled reminder creator (defaults to 5 minutes from now)
  const [remTitle, setRemTitle] = useState<string>('');
  const [remTimeEdited, setRemTimeEdited] = useState<boolean>(false);
  const [remTime, setRemTime] = useState<string>(() => {
    const d = new Date(Date.now() + 5 * 60 * 1000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [remFeedback, setRemFeedback] = useState<string | null>(null);

  // Automatic non-manual reminder composer + notes extractor
  const [autoRemText, setAutoRemText] = useState<string>('');
  const [showManualTime, setShowManualTime] = useState<boolean>(false);
  const [autoRoutineDone, setAutoRoutineDone] = useState<boolean>(false);
  const [notesExtractedFeedback, setNotesExtractedFeedback] = useState<string | null>(null);

  // Direct 3D model uploader state
  const [uploadedModels, setUploadedModels] = useState<Array<Omit<StoredCustomModel, 'buffer'>>>([]);
  const [isDraggingGlb, setIsDraggingGlb] = useState<boolean>(false);
  const [modelStatusMsg, setModelStatusMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen && subTab === 'model3d') {
      modelStore.listModels().then(setUploadedModels);
    }
    if (isOpen && subTab === 'timers' && !remTimeEdited && !remTitle.trim()) {
      const d = new Date(Date.now() + 5 * 60 * 1000);
      setRemTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    }
  }, [isOpen, subTab, remTimeEdited, remTitle]);

  const smartPreview = React.useMemo(
    () => (newTaskTitle.trim() ? parseSmartInput(newTaskTitle) : []),
    [newTaskTitle]
  );

  const autoRemPreview = React.useMemo(
    () => (autoRemText.trim() ? parseSmartInput(autoRemText) : []),
    [autoRemText]
  );

  const notesSmartMatches = React.useMemo(
    () => (scratchpad.trim() ? extractSmartRemindersFromNotes(scratchpad) : []),
    [scratchpad]
  );

  if (!isOpen) return null;

  const now = new Date();
  const timeString = now.toLocaleTimeString(getLang() === 'en' ? 'en-US' : 'fa-IR', { hour: '2-digit', minute: '2-digit' });
  const dateString =
    getLang() === 'fa'
      ? formatJalaliDate(now, { withWeekday: true, withYear: true })
      : now.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });

  const upcoming = reminders
    .filter((r) => r.enabled && r.nextScheduledAt > Date.now())
    .sort((a, b) => a.nextScheduledAt - b.nextScheduledAt)[0];

  const getMinutesRemaining = (targetTime: number) =>
    Math.max(0, Math.round((targetTime - Date.now()) / (60 * 1000)));

  const completedCount = activities.filter((a) => a.completed).length;
  const totalCount = activities.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const nearestEvent = countdownEvents
    .map((ev) => {
      const target = new Date(ev.targetDate + 'T00:00:00').getTime();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return {
        ...ev,
        daysLeft: Math.ceil((target - today.getTime()) / (1000 * 60 * 60 * 24)),
      };
    })
    .filter((ev) => ev.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];

  const handleActivityCheck = (id: string, currentlyCompleted: boolean) => {
    onToggleActivity(id);
    if (!currentlyCompleted) {
      confetti({
        particleCount: 28,
        spread: 55,
        origin: { y: 0.36 },
        colors: palette.confettiColors,
      });
    }
  };

  const handleCreateTask = () => {
    const raw = newTaskTitle.trim();
    if (!raw) return;
    if (onAddSmartTasks) {
      const count = onAddSmartTasks(raw, { priority: newTaskPriority });
      if (count > 0) {
        const timedCount = smartPreview.filter((p) => p.mode !== 'task_only').length;
        setSmartFeedback(
          timedCount > 0
            ? tr('{n} مورد با زمان‌بندی خودکار ثبت شد.', { n: count })
            : tr('{n} مورد ثبت شد و در حافظه وینو ماند.', { n: count })
        );
        setTimeout(() => setSmartFeedback(null), 4200);
      }
    } else {
      onAddActivity(raw, tr('امروز'), newTaskPriority);
    }
    setNewTaskTitle('');
    setIsMultilineTask(false);
    soundEngine.playClick(0.25);
  };

  const handleGlbUpload = async (file: File) => {
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
      setModelStatusMsg(tr("فقط فایل .glb یا .gltf پشتیبانی می‌شود."));
      return;
    }
    try {
      const saved = await modelStore.saveModel(file);
      const list = await modelStore.listModels();
      setUploadedModels(list);
      onAssignCustomModel('default', { modelId: saved.id, fileName: saved.fileName });
      setModelStatusMsg(tr('مدل «{name}» روی کاراکتر گوشه صفحه اعمال شد.', { name: saved.fileName }));
      soundEngine.playSuccess(0.35);
      setTimeout(() => setModelStatusMsg(null), 4000);
    } catch {
      setModelStatusMsg(tr("خطا در خواندن فایل سه‌بعدی."));
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const queuedCount = schedulerEngine.getQueuedCount();
  const activeDefaultModel = customModelAssignments['default'];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 10 }}
        transition={{ type: 'spring', stiffness: 350, damping: 28 }}
        dir={getDir()}
        className="fixed right-4 sm:right-[244px] bottom-4 w-[395px] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-262px)] z-50 select-none"
      >
        <div
          className={`bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-xl rounded-3xl border ${palette.borderClass} text-[#0D1B2A] dark:text-[#E0E1DD] flex flex-col overflow-hidden max-h-[min(88vh,560px)]`}
          style={{ boxShadow: 'none' }}
        >
          {/* Header with subtle dynamic theme tint */}
          <div
            className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-[#2B405B]/60"
            style={{
              background: `linear-gradient(135deg, ${palette.primaryHex}18, ${palette.secondaryHex}0e, transparent)`,
            }}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center border"
                style={{
                  color: palette.primaryHex,
                  backgroundColor: `${palette.primaryHex}2a`,
                  borderColor: `${palette.primaryHex}35`,
                }}
              >
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-semibold">{t.appName}</h3>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[9.5px] font-bold tabular-nums">
                    <Coins className="w-2.5 h-2.5 text-amber-500" />
                    <span>{getLang() === 'fa' ? toPersianDigits(settings.winarCoins ?? 0) : (settings.winarCoins ?? 0)}</span>
                  </span>
                </div>
                <p className="text-[10px] text-[#2F63A0] dark:text-[#6F94C2] font-mono tabular-nums">
                  {dateString} · {timeString}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onUpdateSettings({ taskBoardVisible: !settings.taskBoardVisible })}
                title={tr('نمایش تخته کارها کنار وینو')}
                className={`px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border ${
                  settings.taskBoardVisible
                    ? 'text-white border-transparent'
                    : 'border-transparent text-[#2F63A0] dark:text-[#6F94C2] hover:bg-slate-200/70 dark:hover:bg-[#1B263B]'
                }`}
                style={settings.taskBoardVisible ? { backgroundColor: palette.primaryHex } : undefined}
              >
                <ClipboardList className="w-3 h-3" />
                <span>{tr('تخته کار')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onHideCharacter();
                }}
                title={tr("مخفی کردن سریع")}
                className="px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 text-[#2F63A0] dark:text-[#6F94C2] hover:bg-slate-200/70 dark:hover:bg-[#1B263B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <EyeOff className="w-3 h-3" />
                <span>{tr("مخفی")}</span>
              </button>

              <button
                type="button"
                onClick={onToggleSmartDnd}
                className={`px-2 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  smartDndActive
                    ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-300/60'
                    : 'text-[#2F63A0] dark:text-[#6F94C2] hover:bg-slate-200/70 dark:hover:bg-[#1B263B]'
                }`}
              >
                <BellOff className="w-3 h-3" />
                <span>{smartDndActive ? tr('جلسه ({n})', { n: queuedCount }) : tr("حالت جلسه")}</span>
              </button>

              <button
                onClick={onClose}
                className="p-1 rounded-xl text-[#6F94C2] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] hover:bg-slate-200/70 dark:hover:bg-[#1B263B] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 4-Tab Navigation */}
          <div className="shrink-0 px-4 pt-2.5 pb-2 border-b border-slate-200/80 dark:border-[#2B405B]/60">
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100/90 dark:bg-[#142235] rounded-xl text-[10.5px] font-medium">
              {([
                { id: 'main' as const, label: tr("همراه"), icon: <Sparkles className="w-3 h-3" />, accent: palette.primaryHex },
                {
                  id: 'timers' as const,
                  label: `${tr('تایمر')}${quickTimers.some((q) => q.running) ? ` (${quickTimers.filter((q) => q.running).length})` : ''}`,
                  icon: <Timer className="w-3 h-3" />,
                  accent: '#D99A2B',
                },
                { id: 'model3d' as const, label: tr("مدل ۳ بعدی"), icon: <Box className="w-3 h-3" />, accent: '#7C5CE0' },
                { id: 'notes' as const, label: tr("یادداشت"), icon: <StickyNote className="w-3 h-3" />, accent: '#1FA37F' },
              ]).map((tb) => {
                const active = subTab === tb.id;
                return (
                  <button
                    key={tb.id}
                    type="button"
                    onClick={() => setSubTab(tb.id)}
                    className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap border ${
                      active
                        ? 'shadow-sm font-semibold'
                        : 'border-transparent text-[#2F63A0] dark:text-[#6F94C2] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD]'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: `${tb.accent}2a`,
                            borderColor: `${tb.accent}45`,
                            color: tb.accent,
                          }
                        : undefined
                    }
                  >
                    <span style={{ color: tb.accent }}>{tb.icon}</span>
                    <span>{tb.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto min-h-0 px-4 py-3">
          {/* TAB 1: MAIN COMPANION & TASKS */}
          {subTab === 'main' && (
            <div className="space-y-2.5">
              {/* Compact Greeting + Jalali Occasion + Nearest Event + Live App Awareness */}
              {(() => {
                const occ = getTodayJalaliOccasion(now, settings.ageProfile || 'student');
                return (
                  <div
                    className="p-2.5 rounded-2xl border space-y-1"
                    style={{
                      backgroundColor: `${palette.primaryHex}12`,
                      borderColor: `${palette.primaryHex}32`,
                    }}
                  >
                    <p className="text-xs leading-relaxed font-medium">
                      {getGreetingByTone(personalityTone, settings.ageProfile || 'student')}
                    </p>
                    {occ && (
                      <div className="flex items-center gap-1.5 text-[10.5px] pt-1 border-t border-black/5 dark:border-white/5 text-amber-700 dark:text-amber-300 font-medium">
                        <span>{occ.emoji}</span>
                        <span className="truncate">
                          {getOccasionText(occ, 'title')}: {getOccasionText(occ, 'greeting')}
                        </span>
                      </div>
                    )}
                    {settings.smartAppReaction !== false && activeAppCategory !== 'neutral' && (
                      <div className="flex items-center gap-1.5 text-[10px] pt-1 border-t border-black/5 dark:border-white/5 text-[#2F63A0] dark:text-[#6F94C2]">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            activeAppCategory === 'focus' ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                        <span>
                          {activeAppCategory === 'focus'
                            ? tr('در حال کار یا مطالعه متمرکز هستی')
                            : tr('فضای شبکه اجتماعی/تفریح فعاله')}
                        </span>
                      </div>
                    )}
                    {nearestEvent && (
                      <div className="flex items-center gap-1.5 text-[10px] pt-1 border-t border-black/5 dark:border-white/5 text-[#2F63A0] dark:text-[#6F94C2]">
                        <Calendar className="w-3 h-3 shrink-0" style={{ color: palette.primaryHex }} />
                        <span className="truncate">
                          {nearestEvent.title}:{' '}
                          <strong>
                            {nearestEvent.daysLeft === 0 ? tr("امروز") : tr('{n} روز مانده', { n: nearestEvent.daysLeft })}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Micro-Goal Single Line Input */}
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70">
                <Target className="w-3.5 h-3.5 shrink-0 text-[#E0507A]" />
                <input
                  type="text"
                  value={microGoal}
                  onChange={(e) => onUpdateMicroGoal(e.target.value)}
                  placeholder={tr("هدف فعلی...")}
                  className="w-full bg-transparent text-[11px] placeholder:text-[#6F94C2] focus:outline-none"
                />
              </div>

              {/* Continuous Sitting Guard (for heavy computer users) */}
              <div className="px-2.5 py-2 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="text-[#2F63A0] dark:text-[#6F94C2]">
                    {tr('نشستن پیوسته:')}{' '}
                    <strong className="font-mono tabular-nums text-[#0D1B2A] dark:text-[#E0E1DD]">
                      {tr('{n} دقیقه', { n: continuousSittingMinutes })}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetSittingTimer();
                      soundEngine.playClick(0.25);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-medium hover:opacity-85 cursor-pointer"
                    style={{
                      color: '#D99A2B',
                      backgroundColor: 'rgba(217, 154, 43, 0.12)',
                      borderColor: 'rgba(217, 154, 43, 0.32)',
                    }}
                  >
                    <Footprints className="w-3 h-3" />
                    <span>{tr("بلند شدم")}</span>
                  </button>
                </div>
                <div className="w-full h-1 rounded-full bg-slate-200 dark:bg-[#0B1522] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.round((continuousSittingMinutes / 90) * 100))}%`,
                      backgroundColor:
                        continuousSittingMinutes >= 75
                          ? '#E0507A'
                          : continuousSittingMinutes >= 50
                            ? '#D99A2B'
                            : '#1FA37F',
                    }}
                  />
                </div>
              </div>

              {/* Quick Actions tailored for heavy computer users */}
              <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenStudySetup();
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-[#3B82E0]/14 dark:bg-[#3B82E0]/20 hover:bg-[#3B82E0]/15 border border-[#3B82E0]/20 font-medium transition-colors cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-lg bg-[#3B82E0]/15 flex items-center justify-center">
                    <BookOpen className="w-3.5 h-3.5 text-[#3B82E0] dark:text-[#7DB2FF]" />
                  </span>
                  <span>{tr("مطالعه")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDeskCare('eye');
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-emerald-500/8 dark:bg-emerald-500/12 hover:bg-emerald-500/15 border border-emerald-500/20 font-medium transition-colors cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                    <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </span>
                  <span>{tr("چشم ۲۰-۲۰")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDeskCare('stretch');
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-orange-500/8 dark:bg-orange-500/12 hover:bg-orange-500/15 border border-orange-500/20 font-medium transition-colors cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-lg bg-orange-500/15 flex items-center justify-center">
                    <Activity className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                  </span>
                  <span>{tr("کشش میز")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playWaterDrop(0.4);
                    schedulerEngine.testTrigger('hydration-1');
                    onClose();
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-sky-500/8 dark:bg-sky-500/12 hover:bg-sky-500/15 border border-sky-500/20 font-medium transition-colors cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-lg bg-sky-500/15 flex items-center justify-center">
                    <Droplets className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  </span>
                  <span>{tr("آب")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBreathing();
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-teal-500/8 dark:bg-teal-500/12 hover:bg-teal-500/15 border border-teal-500/20 font-medium transition-colors cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-lg bg-teal-500/15 flex items-center justify-center">
                    <Wind className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  </span>
                  <span>{tr("تنفس")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSummary();
                  }}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl bg-[#7C5CE0]/14 dark:bg-[#7C5CE0]/20 hover:bg-[#7C5CE0]/15 border border-[#7C5CE0]/20 font-medium transition-colors cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-lg bg-[#7C5CE0]/15 flex items-center justify-center">
                    <BarChart3 className="w-3.5 h-3.5 text-[#7C5CE0] dark:text-[#B7A4FF]" />
                  </span>
                  <span>{tr("آمار امروز")}</span>
                </button>
              </div>

              {/* Daily Study Goal & 7-Day Mini Chart */}
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                {(() => {
                  const goalHrs = settings.dailyStudyGoalHours ?? 6;
                  const goalMins = Math.max(60, Math.round(goalHrs * 60));
                  const pct = Math.min(100, Math.round((dailyStudyMinutes / goalMins) * 100));
                  const doneHrs = +(dailyStudyMinutes / 60).toFixed(1);
                  const recent = [...statsHistory.slice(-6), { date: 'today', focusMinutes: dailyStudyMinutes }];
                  const maxBar = Math.max(goalMins, ...recent.map((r) => r.focusMinutes || 0), 30);
                  return (
                    <>
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="font-semibold text-[#1B263B] dark:text-[#E0E1DD]">
                          {tr('هدف مطالعه امروز')}
                        </span>
                        <span className="font-mono tabular-nums font-bold" style={{ color: palette.primaryHex }}>
                          {doneHrs} / {goalHrs} {tr('ساعت')} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#0B1522] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: palette.primaryHex }}
                        />
                      </div>
                      <div className="flex items-end gap-1 h-7 pt-1" dir="ltr">
                        {recent.map((d, idx) => {
                          const hPct = Math.max(10, Math.round(((d.focusMinutes || 0) / maxBar) * 100));
                          const isToday = idx === recent.length - 1;
                          return (
                            <div
                              key={d.date + idx}
                              title={`${d.focusMinutes || 0}m`}
                              className="flex-1 rounded-t-sm transition-all"
                              style={{
                                height: `${hPct}%`,
                                backgroundColor: isToday ? palette.primaryHex : `${palette.primaryHex}55`,
                              }}
                            />
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Next Upcoming Reminder */}
              {upcoming && (
                <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border bg-teal-500/12 border-teal-500/30 text-teal-600 dark:text-teal-400">
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium truncate">{pickText(upcoming, 'title')}</p>
                      <p className="text-[10px] text-[#2F63A0] dark:text-[#6F94C2] tabular-nums">
                        {t.panel.nextReminderIn} {getMinutesRemaining(upcoming.nextScheduledAt)}{' '}
                        {t.settings.minutes}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Today's Tasks with Clean Add & Delete */}
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#1B263B] dark:text-[#E0E1DD]">
                    {t.panel.todayCare}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ taskBoardVisible: !settings.taskBoardVisible })}
                      className="text-[9.5px] font-medium hover:underline cursor-pointer"
                      style={{ color: palette.primaryHex }}
                    >
                      {settings.taskBoardVisible ? tr('بستن تخته') : tr('نمایش تخته کنار وینو')}
                    </button>
                    <span
                      className="text-[10px] font-mono tabular-nums font-medium"
                      style={{ color: palette.primaryHex }}
                    >
                      {completedCount}/{totalCount} ({progressPercent}%)
                    </span>
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#0B1522] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%`, backgroundColor: palette.primaryHex }}
                  />
                </div>

                {/* Offline Smart Input (1-line casual sentence OR multi-line pasted plan) */}
                <div className="space-y-1.5">
                  <div className="flex items-start gap-1.5">
                    {isMultilineTask ? (
                      <textarea
                        rows={3}
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder={tr('چند خط برنامه بنویس یا پیست کن (مثلاً فردا ساعت ۴ امتحان ریاضی، هر ۲ ساعت آب)...')}
                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522] border border-slate-200/90 dark:border-[#2B405B]/80 text-[11px] leading-relaxed focus:outline-none resize-none"
                      />
                    ) : (
                      <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCreateTask();
                        }}
                        placeholder={tr('طبیعی بنویس (مثلاً فردا ۴ امتحان ریاضی)...')}
                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522] border border-slate-200/90 dark:border-[#2B405B]/80 text-[11px] focus:outline-none"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setIsMultilineTask((v) => !v)}
                      title={tr('حالت چندخطی / پیست برنامه')}
                      className={`p-1.5 rounded-xl border shrink-0 cursor-pointer transition-colors ${
                        isMultilineTask
                          ? 'text-white border-transparent'
                          : 'bg-white dark:bg-[#0B1522] border-slate-200/90 dark:border-[#2B405B]/80 text-[#2F63A0] dark:text-[#6F94C2]'
                      }`}
                      style={isMultilineTask ? { backgroundColor: palette.primaryHex } : undefined}
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateTask}
                      className="px-2.5 py-1.5 rounded-xl text-white shrink-0 cursor-pointer hover:opacity-90 flex items-center justify-center"
                      style={{ backgroundColor: palette.primaryHex }}
                      title={tr("افزودن کار")}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 pt-0.5">
                    <span className="text-[10px] text-[#415A77] dark:text-[#778DA9]">
                      {tr('اولویت:')}
                    </span>
                    {(['high', 'medium', 'low'] as TaskPriority[]).map((pr) => {
                      const meta = getPriorityMeta(pr);
                      const active = newTaskPriority === pr;
                      return (
                        <button
                          key={pr}
                          type="button"
                          onClick={() => setNewTaskPriority(pr)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9.5px] font-medium border cursor-pointer transition-all ${
                            active
                              ? meta.badgeClass
                              : 'bg-white/80 dark:bg-[#0B1522]/70 border-slate-200/70 dark:border-[#2B405B]/60 text-[#6F94C2]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          <span>
                            {pr === 'high' ? tr('زیاد') : pr === 'low' ? tr('کم') : tr('متوسط')}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {smartPreview.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 px-2 py-1 rounded-lg bg-white/80 dark:bg-[#0B1522]/80 border border-slate-200/70 dark:border-[#2B405B]/60 text-[10px] text-[#2F63A0] dark:text-[#9BB0C9]">
                      <Brain className="w-3 h-3 shrink-0" style={{ color: palette.primaryHex }} />
                      {smartPreview.length === 1 ? (
                        <span className="truncate">
                          {formatParsedBadge(smartPreview[0], getLang())}
                        </span>
                      ) : (
                        <span>
                          {tr('{n} مورد خودکار تشخیص داده شد', { n: smartPreview.length })}
                        </span>
                      )}
                    </div>
                  )}

                  {smartFeedback && (
                    <p className="text-[10px] font-medium px-1" style={{ color: palette.primaryHex }}>
                      {smartFeedback}
                    </p>
                  )}
                </div>

                <div className="space-y-1 max-h-28 overflow-y-auto pl-0.5">
                  {activities.length === 0 ? (
                    <p className="text-[11px] text-center text-[#6F94C2] py-2">
                      {tr("هنوز کاری ثبت نشده است.")}
                    </p>
                  ) : (
                    activities.map((act) => {
                      const isPinned = pinnedFocusTaskId === act.id && !act.completed;
                      const pMeta = getPriorityMeta(act.priority || 'medium');
                      return (
                        <div
                          key={act.id}
                          className={`group w-full flex items-center justify-between p-1.5 px-2 rounded-xl transition-all ${
                            act.completed
                              ? 'bg-slate-200/50 dark:bg-[#0B1522]/50 text-[#6F94C2]'
                              : isPinned
                                ? 'bg-amber-50/90 dark:bg-amber-950/30 border border-amber-400/50'
                                : 'bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleActivityCheck(act.id, act.completed)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-right cursor-pointer"
                          >
                            {act.completed ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5 shrink-0"
                                style={{ color: palette.primaryHex }}
                              />
                            ) : (
                              <Circle className="w-3.5 h-3.5 text-[#6F94C2] shrink-0" />
                            )}
                            <span className={`w-2 h-2 rounded-full shrink-0 ${pMeta.dotClass}`} />
                            <span
                              className={`text-[11px] truncate ${act.completed ? 'line-through' : 'font-medium'}`}
                            >
                              {pickText(act, 'title')}
                            </span>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            {onCycleActivityPriority && !act.completed && (
                              <button
                                type="button"
                                onClick={() => onCycleActivityPriority(act.id)}
                                title={tr('تغییر اولویت')}
                                className={`px-1.5 py-0.5 rounded-md border text-[8.5px] font-medium cursor-pointer ${pMeta.badgeClass}`}
                              >
                                {act.priority === 'high' ? tr('زیاد') : act.priority === 'low' ? tr('کم') : tr('متوسط')}
                              </button>
                            )}
                            {!act.completed && onPinFocusTask && (
                              <button
                                type="button"
                                onClick={() => onPinFocusTask(isPinned ? null : act.id)}
                                className={`p-0.5 rounded transition-opacity cursor-pointer ${
                                  isPinned
                                    ? 'opacity-100 text-amber-600 dark:text-amber-400'
                                    : 'opacity-0 group-hover:opacity-100 text-[#6F94C2] hover:text-amber-600'
                                }`}
                                title={isPinned ? tr('برداشتن سنجاق از صفحه') : tr('سنجاق روی صفحه')}
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteActivity(act.id)}
                              className="opacity-0 group-hover:opacity-100 p-0.5 text-[#E0507A] hover:bg-[#E0507A]/10 rounded transition-opacity cursor-pointer"
                              title={tr("حذف")}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {memoryEvents.filter((m) => !m.followedUp).length > 0 && (
                  <div className="pt-1.5 border-t border-slate-200/70 dark:border-[#2B405B]/60 space-y-1">
                    <div className="flex items-center gap-1 text-[10px] text-[#2F63A0] dark:text-[#6F94C2]">
                      <Brain className="w-3 h-3" style={{ color: palette.primaryHex }} />
                      <span>{tr('حافظه هوشمند وینو (پیگیری خودکار):')}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {memoryEvents
                        .filter((m) => !m.followedUp)
                        .slice(-4)
                        .map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/60 text-[10px]"
                          >
                            <span className="truncate max-w-[140px]">{m.title}</span>
                            {onDeleteMemoryEvent && (
                              <button
                                type="button"
                                onClick={() => onDeleteMemoryEvent(m.id)}
                                className="text-[#6F94C2] hover:text-rose-500 cursor-pointer"
                                title={tr('حذف')}
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Essential Quick Settings directly in the normal panel */}
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#1B263B] dark:text-[#E0E1DD]">
                      {tr('تنظیمات سریع')}
                    </span>
                    {onOpenPro && (
                      <button
                        type="button"
                        onClick={() => onOpenPro()}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 cursor-pointer"
                      >
                        <Crown className="w-2.5 h-2.5" />
                        <span>{tr('پرو')}</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {(['fa', 'en'] as const).map((lng) => (
                      <button
                        key={lng}
                        type="button"
                        onClick={() => onUpdateSettings({ language: lng })}
                        className={`px-2 py-0.5 rounded-lg text-[9.5px] font-medium border cursor-pointer transition-colors ${
                          settings.language === lng
                            ? 'text-white border-transparent'
                            : 'bg-white dark:bg-[#0B1522] border-slate-200/80 dark:border-[#2B405B]/70 text-[#2F63A0] dark:text-[#6F94C2]'
                        }`}
                        style={
                          settings.language === lng
                            ? { backgroundColor: palette.primaryHex }
                            : undefined
                        }
                      >
                        {lng === 'fa' ? 'فارسی' : 'EN'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        notificationSoundsEnabled: !settings.notificationSoundsEnabled,
                      })
                    }
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      {settings.notificationSoundsEnabled ? (
                        <Volume2 className="w-3.5 h-3.5 text-[#7C5CE0] dark:text-[#B3A0F5]" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5 text-[#6F94C2]" />
                      )}
                      <span>{tr('صدای اعلان')}</span>
                    </span>
                    <span
                      className="text-[9.5px] font-semibold"
                      style={{
                        color: settings.notificationSoundsEnabled ? '#7C5CE0' : '#6F94C2',
                      }}
                    >
                      {settings.notificationSoundsEnabled ? tr('روشن') : tr('خاموش')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ speechBubbleEnabled: !settings.speechBubbleEnabled })
                    }
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <MessageSquare
                        className={`w-3.5 h-3.5 ${settings.speechBubbleEnabled ? 'text-[#14A89B] dark:text-[#4FD3C4]' : 'text-[#6F94C2]'}`}
                      />
                      <span>{tr('حباب پیام')}</span>
                    </span>
                    <span
                      className="text-[9.5px] font-semibold"
                      style={{
                        color: settings.speechBubbleEnabled ? '#14A89B' : '#6F94C2',
                      }}
                    >
                      {settings.speechBubbleEnabled ? tr('روشن') : tr('خاموش')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !settings.alwaysOnTop;
                      onUpdateSettings({ alwaysOnTop: next });
                      window.novaDesktop?.setAlwaysOnTop?.(next);
                    }}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Pin
                        className={`w-3.5 h-3.5 ${settings.alwaysOnTop ? 'text-[#D99A2B] dark:text-[#F0B955]' : 'text-[#6F94C2]'}`}
                      />
                      <span>{tr('رو پنجره‌ها')}</span>
                    </span>
                    <span
                      className="text-[9.5px] font-semibold"
                      style={{
                        color: settings.alwaysOnTop ? '#D99A2B' : '#6F94C2',
                      }}
                    >
                      {settings.alwaysOnTop ? tr('فعال') : tr('خاموش')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !settings.clickThroughEnabled;
                      onUpdateSettings({ clickThroughEnabled: next });
                      window.novaDesktop?.setClickThrough?.(next);
                    }}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <MousePointerClick
                        className={`w-3.5 h-3.5 ${settings.clickThroughEnabled ? 'text-[#E0507A] dark:text-[#F08CA6]' : 'text-[#6F94C2]'}`}
                      />
                      <span>{tr('عبور موس')}</span>
                    </span>
                    <span
                      className="text-[9.5px] font-semibold"
                      style={{
                        color: settings.clickThroughEnabled ? '#E0507A' : '#6F94C2',
                      }}
                    >
                      {settings.clickThroughEnabled ? tr('فعال') : tr('خاموش')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        appearOnlyOnReminder: !settings.appearOnlyOnReminder,
                      })
                    }
                    className="col-span-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <BellRing
                        className="w-3.5 h-3.5"
                        style={{
                          color: settings.appearOnlyOnReminder ? palette.primaryHex : '#6F94C2',
                        }}
                      />
                      <span>{tr('نمایش کاراکتر فقط هنگام اعلان')}</span>
                    </span>
                    <span
                      className="text-[9.5px] font-semibold"
                      style={{
                        color: settings.appearOnlyOnReminder ? palette.primaryHex : '#6F94C2',
                      }}
                    >
                      {settings.appearOnlyOnReminder ? tr('فعال') : tr('خاموش')}
                    </span>
                  </button>
                </div>

                {/* Quick Age Behavior Profile */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-[#2B405B]/60">
                  <span className="text-[10px] text-[#2F63A0] dark:text-[#6F94C2]">
                    {tr('رفتار و حرکات:')}
                  </span>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'teen', label: tr('نوجوان') },
                        { id: 'student', label: tr('جوان') },
                        { id: 'adult', label: tr('بزرگسال') },
                      ] as Array<{ id: AgeProfile; label: string }>
                    ).map((opt) => {
                      const active = (settings.ageProfile || 'student') === opt.id;
                      const locked = opt.id === 'adult' && !isPro;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onOpenPro?.(tr('حالت بزرگسال (چهره بالغ) مخصوص نسخه‌ی پروئه.'));
                              return;
                            }
                            onUpdateSettings({ ageProfile: opt.id });
                            soundEngine.playClick(0.2);
                          }}
                          className={`px-2 py-0.5 rounded-lg text-[9.5px] font-medium border cursor-pointer transition-colors inline-flex items-center gap-1 ${
                            active
                              ? 'text-white border-transparent'
                              : 'bg-white dark:bg-[#0B1522] border-slate-200/80 dark:border-[#2B405B]/70 text-[#2F63A0] dark:text-[#6F94C2]'
                          }`}
                          style={active ? { backgroundColor: palette.primaryHex } : undefined}
                        >
                          {locked && <Lock className="w-2.5 h-2.5 text-amber-500" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Compact instant coat color bar + manual color picker box */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-[#2B405B]/60">
                  <span className="text-[10px] text-[#2F63A0] dark:text-[#6F94C2]">
                    {tr('رنگ کاراکتر:')}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {CHARACTER_SKIN_PRESETS.map((skin) => {
                      const active = (settings.characterHueDeg ?? 0) === skin.hueDeg;
                      return (
                        <button
                          key={skin.id}
                          type="button"
                          title={tr(skin.nameFa)}
                          onClick={() => {
                            onUpdateSettings({ characterHueDeg: skin.hueDeg });
                            soundEngine.playClick(0.2);
                          }}
                          className={`w-4 h-4 rounded-full cursor-pointer transition-transform border ${
                            active
                              ? 'scale-125 ring-2 ring-offset-1 ring-[#1D4ED8] dark:ring-offset-[#132133] border-white'
                              : 'border-black/20 hover:scale-110'
                          }`}
                          style={{ backgroundColor: skin.swatchHex }}
                        />
                      );
                    })}
                    <input
                      type="color"
                      title={tr('انتخاب رنگ دلخواه')}
                      value={coatHueDegToHex(settings.characterHueDeg ?? 0)}
                      onChange={(e) =>
                        onUpdateSettings({ characterHueDeg: hexToCoatHueDeg(e.target.value) })
                      }
                      className="w-5 h-5 rounded-md border border-slate-300 dark:border-[#415A77] cursor-pointer bg-transparent p-0"
                    />
                  </div>
                </div>

                {/* Quick Theme Swatches + Light/Dark/Auto */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-[#2B405B]/60">
                  <div className="flex items-center gap-1.5">
                    {(Object.keys(THEME_PALETTES) as ThemePreset[]).map((presetKey) => {
                      const p = THEME_PALETTES[presetKey];
                      const active = settings.themePreset === presetKey && !settings.customAccentColor;
                      const locked = !isPro && !FREE_THEMES.includes(presetKey);
                      return (
                        <button
                          key={presetKey}
                          type="button"
                          title={tr(p.nameFa)}
                          onClick={() =>
                            locked
                              ? onOpenPro?.(tr('این تم مخصوص نسخه‌ی پروئه.'))
                              : onUpdateSettings({
                                  themePreset: presetKey,
                                  customAccentColor: undefined,
                                })
                          }
                          className={`relative w-4 h-4 rounded-full cursor-pointer transition-transform ${
                            active ? 'scale-125 ring-2 ring-offset-1 ring-slate-400 dark:ring-slate-500' : 'opacity-85 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: p.primaryHex }}
                        >
                          {locked && (
                            <Lock className="w-2 h-2 text-white absolute inset-0 m-auto drop-shadow" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-200/70 dark:bg-[#0B1522]">
                    {([
                      { id: 'auto' as ColorMode, icon: <Laptop className="w-3 h-3" />, title: tr('هماهنگ با ویندوز') },
                      { id: 'light' as ColorMode, icon: <Sun className="w-3 h-3" />, title: tr('روشن') },
                      { id: 'dark' as ColorMode, icon: <Moon className="w-3 h-3" />, title: tr('تیره') },
                    ]).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        title={m.title}
                        onClick={() => onUpdateSettings({ colorMode: m.id })}
                        className={`p-1 rounded-md cursor-pointer transition-colors ${
                          settings.colorMode === m.id
                            ? 'bg-white dark:bg-[#132133] shadow-sm'
                            : 'text-[#6F94C2]'
                        }`}
                        style={settings.colorMode === m.id ? { color: palette.primaryHex } : undefined}
                      >
                        {m.icon}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {pinnedShortcuts.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {pinnedShortcuts.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => onOpenUrl(sc.url)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 text-[10px] font-medium cursor-pointer"
                    >
                      <span>{sc.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: QUICK CORNER TIMERS & TIMED REMINDER */}
          {subTab === 'timers' && (
            <div className="space-y-3">
              {/* 1-click presets */}
              <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                {[
                  { label: tr("۵ دقیقه"), mins: 5 },
                  { label: tr("۱۰ دقیقه"), mins: 10 },
                  { label: tr("۱۵ دقیقه"), mins: 15 },
                  { label: tr("۳۰ دقیقه"), mins: 30 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      onAddQuickTimer(tr('تایمر {n} دقیقه‌ای', { n: preset.mins }), preset.mins);
                      soundEngine.playClick(0.25);
                    }}
                    className="py-1.5 px-1 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 hover:opacity-85 border border-slate-200/80 dark:border-[#2B405B]/70 font-medium transition-opacity cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Custom Countdown Timer */}
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={timerLabel}
                    onChange={(e) => setTimerLabel(e.target.value)}
                    placeholder={tr("عنوان تایمر...")}
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    max="300"
                    value={timerMinutes}
                    onChange={(e) =>
                      setTimerMinutes(Math.max(1, parseInt(e.target.value || '1', 10)))
                    }
                    className="w-16 px-2 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-mono tabular-nums text-center focus:outline-none"
                  />
                  <span className="text-[10px] text-[#2F63A0] dark:text-[#6F94C2]">{tr("د")}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAddQuickTimer(
                      timerLabel.trim() || tr('تایمر {n} دقیقه‌ای', { n: timerMinutes }),
                      timerMinutes
                    );
                    setTimerLabel('');
                    soundEngine.playClick(0.25);
                  }}
                  className="w-full py-1.5 rounded-xl text-white text-[11px] font-medium flex items-center justify-center gap-1 shadow-sm transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: palette.primaryHex }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr("شروع تایمر معکوس")}</span>
                </button>
              </div>

              {/* Active Timers List */}
              {quickTimers.length > 0 && (
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {quickTimers.map((qt) => (
                    <div
                      key={qt.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium truncate">{qt.label}</p>
                        <p
                          className="text-xs font-mono tabular-nums font-semibold"
                          style={{ color: palette.primaryHex }}
                        >
                          {formatTimer(qt.remainingSeconds)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleQuickTimer(qt.id)}
                          className="p-1.5 rounded-lg bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 hover:opacity-80 cursor-pointer"
                        >
                          {qt.running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteQuickTimer(qt.id)}
                          className="p-1.5 rounded-lg text-[#E0507A] hover:bg-[#E0507A]/10 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Smart Non-Manual Auto Reminder & Age Routine Card */}
              <div className="p-2.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
                    <span>{tr('ثبت هوشمند اعلان (غیردستی)')}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowManualTime((v) => !v)}
                    className="text-[10px] text-[#2F63A0] dark:text-[#6F94C2] hover:underline cursor-pointer"
                  >
                    {showManualTime ? tr('بستن ساعت دستی') : tr('تنظیم ساعت دستی')}
                  </button>
                </div>

                {/* Natural language / multi-line / clipboard smart reminder composer */}
                <div className="space-y-1.5">
                  <textarea
                    rows={2}
                    value={autoRemText}
                    onChange={(e) => setAutoRemText(e.target.value)}
                    placeholder={tr('بنویس یا پیست کن (مثلاً: هر شب ۱۰ کتاب؛ روزهای زوج ۵ ورزش؛ ۳۰ دقیقه دیگه تماس)...')}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] leading-relaxed focus:outline-none resize-none"
                  />

                  {autoRemPreview.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {autoRemPreview.slice(0, 4).map((item, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/90 dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 text-[10px]"
                        >
                          <Clock className="w-2.5 h-2.5 shrink-0" style={{ color: palette.primaryHex }} />
                          <span className="truncate max-w-[200px]">
                            {formatParsedBadge(item, getLang())}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const txt = autoRemText.trim();
                        if (!txt || !onAddSmartTasks) return;
                        const count = onAddSmartTasks(txt);
                        setAutoRemText('');
                        setRemFeedback(
                          count > 0
                            ? tr('{n} یادآور به‌صورت خودکار زمان‌بندی شد.', { n: count })
                            : tr('این مورد از قبل در یادآورها ثبت شده بود.')
                        );
                        setTimeout(() => setRemFeedback(null), 4500);
                      }}
                      disabled={!autoRemText.trim()}
                      className="flex-1 py-1.5 rounded-xl text-white text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 transition-opacity"
                      style={{ backgroundColor: palette.primaryHex }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{tr('افزودن خودکار')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const clip = (await navigator.clipboard.readText()).trim();
                          if (!clip) return;
                          setAutoRemText(clip);
                          const extracted = extractSmartRemindersFromNotes(clip);
                          if (extracted.length > 0 && onAddSmartTasks) {
                            const count = onAddSmartTasks(clip, { onlyActionable: true });
                            if (count > 0) {
                              setAutoRemText('');
                              setRemFeedback(
                                tr('{n} اعلان از متن کلیپ‌بورد خودکار استخراج و ثبت شد.', { n: count })
                              );
                              setTimeout(() => setRemFeedback(null), 5000);
                            }
                          }
                        } catch {
                          setRemFeedback(tr('متن برنامه‌ات را داخل کادر بالا پیست کن تا خودکار ثبت شود.'));
                          setTimeout(() => setRemFeedback(null), 4000);
                        }
                      }}
                      title={tr('خواندن و تشخیص خودکار از کلیپ‌بورد')}
                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 text-[10.5px] font-medium flex items-center gap-1 hover:opacity-85 cursor-pointer shrink-0"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
                      <span>{tr('از کلیپ‌بورد')}</span>
                    </button>
                  </div>

                  {onApplyAgeAutoRoutine && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyAgeAutoRoutine();
                        setAutoRoutineDone(true);
                        setRemFeedback(tr('ریتم هوشمند استراحت، آب و خواب متناسب با سن شما تنظیم شد.'));
                        setTimeout(() => {
                          setAutoRoutineDone(false);
                          setRemFeedback(null);
                        }, 4500);
                      }}
                      className="w-full py-1.5 px-2.5 rounded-xl border text-[10.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: `${palette.primaryHex}12`,
                        borderColor: `${palette.primaryHex}38`,
                        color: palette.primaryHex,
                      }}
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>
                        {autoRoutineDone
                          ? tr('برنامه هوشمند فعال شد ✓')
                          : tr('چیدمان خودکار اعلان‌ها متناسب با سن ({age})', {
                              age:
                                settings.ageProfile === 'teen'
                                  ? tr('نوجوان')
                                  : settings.ageProfile === 'adult'
                                    ? tr('بزرگسال')
                                    : tr('جوان'),
                            })}
                      </span>
                    </button>
                  )}
                </div>

                {/* Optional Manual HH:mm Fallback */}
                {showManualTime &&
                  (() => {
                    const submitScheduledReminder = () => {
                      const cleanTitle = remTitle.trim() || tr('یادآور ساعت {time}', { time: remTime });
                      onAddTimedReminder(cleanTitle, remTime, 'scheduled');
                      const targetTs = calculateInitialScheduledTime(remTime);
                      const minsLeft = Math.max(0, Math.round((targetTs - Date.now()) / 60000));
                      const periodFa = (() => {
                        const hh = parseInt((remTime || '09:00').split(':')[0], 10);
                        if (hh < 12) return 'صبح';
                        if (hh < 16) return 'ظهر';
                        if (hh < 19) return 'عصر';
                        return 'شب';
                      })();
                      setRemFeedback(
                        getLang() === 'fa'
                          ? `یادآور «${cleanTitle}» برای ساعت ${toPersianDigits(remTime)} (${periodFa}) ثبت شد — حدود ${toPersianDigits(minsLeft)} دقیقه دیگر`
                          : tr('یادآور «{title}» برای ساعت {time} ثبت شد.', {
                              title: cleanTitle,
                              time: remTime,
                            })
                      );
                      setTimeout(() => setRemFeedback(null), 5000);
                      setRemTitle('');
                      setRemTimeEdited(false);
                      soundEngine.playSuccess(0.3);
                    };

                    const [hhStr, mmStr] = (remTime || '21:00').split(':');
                    const hhNum = parseInt(hhStr, 10) || 0;
                    const mmNum = parseInt(mmStr, 10) || 0;
                    const targetAt = calculateInitialScheduledTime(remTime);
                    const diffMins = Math.max(0, Math.round((targetAt - Date.now()) / 60000));
                    const periodLabel =
                      hhNum < 12 ? 'صبح' : hhNum < 16 ? 'ظهر' : hhNum < 19 ? 'عصر' : 'شب';

                    return (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-[#2B405B]/60 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={remTitle}
                            onChange={(e) => setRemTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') submitScheduledReminder();
                            }}
                            placeholder={tr("عنوان یادآور...")}
                            className="flex-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] focus:outline-none"
                          />
                          <input
                            type="time"
                            dir="ltr"
                            value={remTime}
                            onChange={(e) => {
                              setRemTime(e.target.value);
                              setRemTimeEdited(true);
                            }}
                            className="w-[96px] shrink-0 px-2 py-1.5 rounded-xl bg-white dark:bg-[#0B1522]/90 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-mono tabular-nums text-center focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={submitScheduledReminder}
                            className="px-3 py-1.5 rounded-xl text-white text-[11px] font-medium cursor-pointer"
                            style={{ backgroundColor: palette.primaryHex }}
                          >
                            {tr("ثبت")}
                          </button>
                        </div>
                        {getLang() === 'fa' && (
                          <p className="text-[10px] text-[#2F63A0] dark:text-[#6F94C2] tabular-nums">
                            ساعت ۲۴ساعته: <strong>{toPersianDigits(`${String(hhNum).padStart(2, '0')}:${String(mmNum).padStart(2, '0')}`)} ({periodLabel})</strong> ·{' '}
                            {diffMins <= 0
                              ? 'هم‌اکنون فعال می‌شود'
                              : diffMins >= 60
                                ? `تا ${toPersianDigits(Math.floor(diffMins / 60))} ساعت و ${toPersianDigits(diffMins % 60)} دقیقه دیگر`
                                : `تا ${toPersianDigits(diffMins)} دقیقه دیگر`}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                {remFeedback && (
                  <p className="text-[10.5px] font-medium" style={{ color: palette.primaryHex }}>
                    {remFeedback}
                  </p>
                )}

                {reminders.filter((r) => r.category === 'custom' && r.enabled).length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto pt-1.5 border-t border-slate-200/80 dark:border-[#2B405B]/60">
                    {reminders
                      .filter((r) => r.category === 'custom' && r.enabled)
                      .map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between px-2 py-1 rounded-lg bg-white dark:bg-[#0B1522]/90 border border-slate-200/60 dark:border-[#2B405B]/50 text-[10.5px]"
                        >
                          <span className="truncate font-medium">{pickText(r, 'title')}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono tabular-nums text-[#6F94C2]">
                              {r.scheduledTime || tr('{n}د', { n: r.intervalMinutes ?? 0 })}
                            </span>
                            {onDeleteReminder && (
                              <button
                                type="button"
                                onClick={() => onDeleteReminder(r.id)}
                                className="p-0.5 text-[#E0507A] hover:bg-[#E0507A]/10 rounded cursor-pointer"
                                title={tr("حذف یادآور")}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: DIRECT 3D MODEL COLOR & UPLOADER */}
          {subTab === 'model3d' && (
            <div className="space-y-3">
              {/* Zero-Size Live Character Color Recolor Card */}
              <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold">{tr('تغییر رنگ کاراکتر وینو')}</span>
                  {(settings.characterHueDeg ?? 0) !== 0 && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ characterHueDeg: 0 })}
                      className="text-[10px] text-[#6F94C2] hover:underline cursor-pointer"
                    >
                      {tr('بازگشت به آبی اصلی')}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {CHARACTER_SKIN_PRESETS.map((skin) => {
                    const currentHue = settings.characterHueDeg ?? 0;
                    const active = currentHue === skin.hueDeg;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ characterHueDeg: skin.hueDeg });
                          soundEngine.playClick(0.2);
                        }}
                        className={`px-2 py-1.5 rounded-xl border text-[10.5px] flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          active
                            ? 'bg-white dark:bg-[#0B1522] font-semibold shadow-sm'
                            : 'bg-white/60 dark:bg-[#0B1522]/60 border-slate-200/70 dark:border-[#2B405B]/60'
                        }`}
                        style={active ? { borderColor: skin.swatchHex, color: skin.swatchHex } : undefined}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: skin.swatchHex }}
                        />
                        <span className="truncate">{tr(skin.nameFa)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[10.5px] font-medium text-[#2F63A0] dark:text-[#6F94C2]">
                    {tr('انتخاب مستقیم رنگ (باکس رنگ):')}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={coatHueDegToHex(settings.characterHueDeg ?? 0)}
                      onChange={(e) =>
                        onUpdateSettings({ characterHueDeg: hexToCoatHueDeg(e.target.value) })
                      }
                      className="w-8 h-7 rounded-lg border border-slate-300 dark:border-[#415A77] cursor-pointer bg-transparent"
                    />
                    <span className="font-mono tabular-nums text-[10.5px]" dir="ltr">
                      {coatHueDegToHex(settings.characterHueDeg ?? 0).toUpperCase()}
                    </span>
                  </div>
                </div>

                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-[#2F63A0] dark:text-[#6F94C2]">
                    <span>{tr('طیف رنگ دلخواه (تنظیم آزاد)')}</span>
                    <span className="font-mono tabular-nums" dir="ltr">
                      {settings.characterHueDeg ?? 0}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="5"
                    value={settings.characterHueDeg ?? 0}
                    onChange={(e) =>
                      onUpdateSettings({ characterHueDeg: parseInt(e.target.value, 10) })
                    }
                    className="w-full h-1.5 rounded-lg cursor-pointer"
                    style={{
                      background:
                        'linear-gradient(90deg, #059669, #0891B2, #1D4ED8, #6D28D9, #DB2777, #D97706, #059669)',
                      accentColor: palette.primaryHex,
                    }}
                  />
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingGlb(true);
                }}
                onDragLeave={() => setIsDraggingGlb(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingGlb(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleGlbUpload(file);
                }}
                className={`p-4 rounded-2xl border-2 border-dashed text-center space-y-2.5 transition-colors ${
                  isDraggingGlb
                    ? 'border-current'
                    : 'bg-slate-50/90 dark:bg-[#132133]/85 border-slate-300/80 dark:border-[#2B405B]'
                }`}
                style={
                  isDraggingGlb
                    ? {
                        backgroundColor: `${palette.primaryHex}2a`,
                        borderColor: palette.primaryHex,
                      }
                    : undefined
                }
              >
                <Box className="w-7 h-7 mx-auto" style={{ color: palette.primaryHex }} />
                <p className="text-xs font-semibold">{tr("مدل سه‌بعدی خودت را اضافه کن")}</p>
                <p className="text-[10.5px] text-[#2F63A0] dark:text-[#6F94C2]">
                  {tr("فایل .glb را بکش اینجا رها کن تا همین‌جا در گوشه صفحه نمایش داده بشه")}
                </p>
                <label
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-white text-[11px] font-medium cursor-pointer hover:opacity-90 shadow-sm"
                  style={{ backgroundColor: palette.primaryHex }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{tr("انتخاب فایل .glb / .gltf")}</span>
                  <input
                    type="file"
                    accept=".glb,.gltf"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleGlbUpload(file);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {modelStatusMsg && (
                <p
                  className="text-[11px] text-center font-medium"
                  style={{ color: palette.primaryHex }}
                >
                  {modelStatusMsg}
                </p>
              )}

              {activeDefaultModel && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px]">
                  <span className="truncate font-mono" dir="ltr">
                    {activeDefaultModel.fileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAssignCustomModel('default', null)}
                    className="inline-flex items-center gap-1 text-[10.5px] text-[#E0507A] hover:underline shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{tr("بازگشت به پیش‌فرض")}</span>
                  </button>
                </div>
              )}

              {uploadedModels.length > 0 && (
                <div className="space-y-1 max-h-28 overflow-y-auto">
                  {uploadedModels.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px]"
                    >
                      <span className="truncate font-mono" dir="ltr">
                        {m.fileName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onAssignCustomModel('default', {
                              modelId: m.id,
                              fileName: m.fileName,
                            })
                          }
                          className="px-2 py-0.5 rounded-lg text-white text-[10px] cursor-pointer"
                          style={{ backgroundColor: palette.primaryHex }}
                        >
                          {tr("نمایش")}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await modelStore.deleteModel(m.id, m.fileName);
                            setUploadedModels(await modelStore.listModels());
                            if (activeDefaultModel?.modelId === m.id) {
                              onAssignCustomModel('default', null);
                            }
                          }}
                          className="p-1 text-[#E0507A] hover:bg-[#E0507A]/10 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: QUICK SCRATCHPAD */}
          {subTab === 'notes' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-[#2F63A0] dark:text-[#6F94C2]">
                <span>{tr("یادداشت سریع")}</span>
                {scratchpad && (
                  <button
                    type="button"
                    onClick={() => onUpdateScratchpad('')}
                    className="text-[#E0507A] hover:underline text-[10px] cursor-pointer"
                  >
                    {tr("پاک کردن")}
                  </button>
                )}
              </div>
              <textarea
                rows={6}
                value={scratchpad}
                onChange={(e) => onUpdateScratchpad(e.target.value)}
                placeholder={tr("یادداشت یا پیام برنامه خودت رو اینجا بنویس یا پیست کن (وینو زمان‌ها و امتحان‌ها رو خودکار پیدا می‌کنه)...")}
                className="w-full p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 text-xs leading-relaxed placeholder:text-[#6F94C2] focus:outline-none resize-none"
              />

              {notesSmartMatches.length > 0 && onAddSmartTasks && (
                <button
                  type="button"
                  onClick={() => {
                    const added = onAddSmartTasks(scratchpad, { onlyActionable: true });
                    setNotesExtractedFeedback(
                      added > 0
                        ? tr('{n} اعلان/رویداد از یادداشت استخراج و ثبت شد.', { n: added })
                        : tr('این موارد قبلاً ثبت شده‌اند.')
                    );
                    setTimeout(() => setNotesExtractedFeedback(null), 4000);
                  }}
                  className="w-full py-2 px-3 rounded-xl text-white text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{ backgroundColor: palette.primaryHex }}
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>
                    {tr('{n} زمان/اعلان در یادداشت پیدا شد — ثبت خودکار همه', {
                      n: notesSmartMatches.length,
                    })}
                  </span>
                </button>
              )}

              {notesExtractedFeedback && (
                <p className="text-[10.5px] font-medium text-center" style={{ color: palette.primaryHex }}>
                  {notesExtractedFeedback}
                </p>
              )}
            </div>
          )}

          </div>

          {/* Clean Footer */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-2.5 border-t border-slate-200/80 dark:border-[#2B405B]/60 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] text-[#2F63A0] dark:text-[#6F94C2]">
                {tr('حالت:')} {t.modes[currentMode]}
              </span>
              <button
                type="button"
                onClick={() => onSetMode(currentMode === 'quiet' ? 'normal' : 'quiet')}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                  currentMode === 'quiet'
                    ? 'shadow-sm font-semibold'
                    : 'bg-slate-50/90 dark:bg-[#132133]/85 border-slate-200/80 dark:border-[#2B405B]/70 text-[#2F63A0] dark:text-[#6F94C2]'
                }`}
                style={
                  currentMode === 'quiet'
                    ? {
                        color: palette.primaryHex,
                        backgroundColor: `${palette.primaryHex}2a`,
                        borderColor: `${palette.primaryHex}45`,
                      }
                    : undefined
                }
              >
                {currentMode === 'quiet' ? tr("لغو سکوت") : tr("حالت بی‌صدا")}
              </button>
            </div>

            <span className="text-[9.5px] text-slate-400 dark:text-slate-500 hidden sm:inline truncate">
              {tr('ساخته شده توسط تیم زاویه صفر')}
            </span>

            <button
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium transition-opacity hover:opacity-80 cursor-pointer shrink-0"
              style={{ color: palette.primaryHex }}
            >
              <SettingsIcon className="w-3.5 h-3.5" />
              <span>{tr("تنظیمات کامل")}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
