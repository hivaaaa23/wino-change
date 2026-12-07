import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Sliders,
  Bell,
  Box,
  Database,
  Palette,
  Volume2,
  Download,
  Upload,
  Check,
  RotateCcw,
  Sparkles,
  Plus,
  Trash2,
  Calendar,
  Monitor,
  Sun,
  Moon,
  Laptop,
  BookOpen,
  Crown,
  Lock,
  RefreshCw,
  BatteryCharging,
  Target,
} from 'lucide-react';
import {
  AppSettings,
  ThemePreset,
  ColorMode,
  PersonalityTone,
  AgeProfile,
  LightingMood,
  PomodoroVisualStyle,
} from '../../types/settings';
import {
  ReminderItem,
  DayOfWeek,
  SoundType,
  CountdownEvent,
  PinnedShortcut,
} from '../../types/reminders';
import { DisplayInfo } from '../../types/electron';
import { Language, getTranslation } from '../../services/i18n';
import { soundEngine } from '../../services/audio';
import {
  THEME_PALETTES,
  ThemePalette,
  CHARACTER_SKIN_PRESETS,
  hexToCoatHueDeg,
  coatHueDegToHex,
} from '../../services/themes';
import { modelStore, StoredCustomModel } from '../../services/modelStore';
import { CharacterPose } from '../Character/CharacterFallback';
import { schedulerEngine } from '../../services/scheduler';
import { calculateInitialScheduledTime } from '../../services/storage';
import { tr, getDir, pickText, getLang } from '../../services/lang';
import { usePro } from '../../services/pro';
import {
  FREE_THEMES,
  FREE_POSES,
  FREE_CUSTOM_REMINDER_LIMIT,
  FREE_TIMER_STYLES,
} from '../../services/proConfig';
import { ProGate } from '../Pro/ProGate';
import { ProPanel } from '../Pro/ProPanel';
import { WinarShop } from '../Pro/WinarShop';
import { JalaliDatePicker } from '../Common/JalaliDatePicker';
import { formatJalaliDate, toPersianDigits } from '../../services/jalali';
import { APP_VERSION, checkForWinoUpdate, UpdateCheckResult } from '../../services/updater';

interface SettingsModalProps {
  isOpen: boolean;
  isStudyBarActive?: boolean;
  onClose: () => void;
  settings: AppSettings;
  reminders: ReminderItem[];
  countdownEvents: CountdownEvent[];
  pinnedShortcuts: PinnedShortcut[];
  language: Language;
  palette: ThemePalette;
  onUpdateSettings: (settings: Partial<AppSettings>) => void;
  onUpdateReminders: (reminders: ReminderItem[]) => void;
  onUpdateEvents: (events: CountdownEvent[]) => void;
  onUpdateShortcuts: (shortcuts: PinnedShortcut[]) => void;
  onResetDefaults: () => void;
  onExportData: () => void;
  onImportData: (json: string) => boolean;
  onTestPose: (pose: CharacterPose) => void;
  onResetPosition?: () => void;
  /** Opens the settings directly on the Pro tab (used by locked features elsewhere). */
  initialTab?: { tab: 'pro'; notice?: string; n: number } | null;
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  accentColor: string;
}> = ({ checked, onChange, accentColor }) => (
  <button
    type="button"
    role="switch"
    dir="ltr"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer"
    style={{ backgroundColor: checked ? accentColor : 'rgba(119, 141, 169, 0.35)' }}
  >
    <span
      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
        checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
      }`}
    />
  </button>
);

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  isStudyBarActive = false,
  onClose,
  settings,
  reminders,
  countdownEvents,
  language,
  palette,
  onUpdateSettings,
  onUpdateReminders,
  onUpdateEvents,
  onResetDefaults,
  onExportData,
  onImportData,
  onTestPose,
  onResetPosition,
  initialTab,
}) => {
  const t = getTranslation(language);
  const [activeTab, setActiveTab] = useState<
    'general' | 'appearance' | 'character' | 'reminders' | 'data' | 'pro'
  >('general');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [reminderSavedMsg, setReminderSavedMsg] = useState<string | null>(null);

  // Custom 3D Models state
  const [uploadedModels, setUploadedModels] = useState<Array<Omit<StoredCustomModel, 'buffer'>>>([]);
  const [assignPose, setAssignPose] = useState<string>('default');
  const [modelUploadMsg, setModelUploadMsg] = useState<string | null>(null);
  const [isDraggingModel, setIsDraggingModel] = useState<boolean>(false);

  // Electron Displays state
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);

  // Pro (paid) features
  const pro = usePro();
  const isPro = pro.active;
  const [proNotice, setProNotice] = useState<string | null>(null);
  const goPro = (message?: string) => {
    setProNotice(message || null);
    setActiveTab('pro');
  };
  const customReminderCount = reminders.filter((r) => r.category === 'custom').length;
  const isLockedPose = (id: string) => !isPro && !FREE_POSES.includes(id);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab.tab);
      setProNotice(initialTab.notice || null);
    }
  }, [isOpen, initialTab]);

  // New Custom Reminder Form
  const [newRemTitle, setNewRemTitle] = useState('');
  const [newRemMessage, setNewRemMessage] = useState('');
  const [newRemType, setNewRemType] = useState<'interval' | 'scheduled'>('interval');
  const [newRemInterval, setNewRemInterval] = useState(60);
  const [newRemTime, setNewRemTime] = useState('14:00');
  const [newRemPose, setNewRemPose] = useState<CharacterPose>('cheer');

  // New Countdown Event Form
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');

  // Custom interval toggle (prevents duplicate "60" numeric input beside preset pills)
  const [customIntervalOpenId, setCustomIntervalOpenId] = useState<string | null>(null);

  // Online update checker state
  const [updateChecking, setUpdateChecking] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    modelStore.listModels().then(setUploadedModels);
    if (window.novaDesktop?.getDisplays) {
      window.novaDesktop.getDisplays().then(setDisplays).catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleReminderToggle = (id: string) => {
    const updated = reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    onUpdateReminders(updated);
  };

  const handleIntervalChange = (id: string, minutes: number) => {
    const updated = reminders.map((r) =>
      r.id === id
        ? {
            ...r,
            intervalMinutes: minutes,
            nextScheduledAt: Date.now() + minutes * 60 * 1000,
          }
        : r
    );
    onUpdateReminders(updated);
  };

  const handleTimeChange = (id: string, timeStr: string) => {
    const nextAt = calculateInitialScheduledTime(timeStr);
    const updated = reminders.map((r) =>
      r.id === id
        ? {
            ...r,
            scheduledTime: timeStr,
            nextScheduledAt: nextAt,
            snoozedUntil: undefined,
          }
        : r
    );
    onUpdateReminders(updated);
  };

  const handleReminderMessageChange = (id: string, text: string) => {
    // Edit the text of the language currently shown (Persian field or English field)
    const field = getLang() === 'en' ? 'message' : 'messageFa';
    const updated = reminders.map((r) => (r.id === id ? { ...r, [field]: text } : r));
    onUpdateReminders(updated);
  };

  const handleAddCustomReminder = () => {
    const fallbackTitle =
      newRemType === 'scheduled'
        ? newRemTitle.trim() || newRemMessage.trim() || tr('یادآور ساعت {time}', { time: newRemTime })
        : newRemTitle.trim();
    if (!fallbackTitle) return;
    if (!isPro && customReminderCount >= FREE_CUSTOM_REMINDER_LIMIT) {
      goPro(
        tr('در نسخه‌ی رایگان فقط {n} یادآور سفارشی می‌تونی داشته باشی.', {
          n: FREE_CUSTOM_REMINDER_LIMIT,
        })
      );
      return;
    }
    const allDays: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    const now = Date.now();

    const nextAt =
      newRemType === 'scheduled'
        ? calculateInitialScheduledTime(newRemTime)
        : now + newRemInterval * 60 * 1000;

    const msg = newRemMessage.trim() || fallbackTitle;
    const item: ReminderItem = {
      id: 'custom-' + Date.now(),
      category: 'custom',
      title: fallbackTitle,
      titleFa: fallbackTitle,
      message: msg,
      messageFa: msg,
      enabled: true,
      type: newRemType,
      intervalMinutes: newRemType === 'interval' ? newRemInterval : undefined,
      scheduledTime: newRemType === 'scheduled' ? newRemTime : undefined,
      daysOfWeek: allDays,
      nextScheduledAt: nextAt,
      soundEnabled: true,
      soundType: settings.defaultSoundType || 'chime',
      pose: newRemPose,
    };

    onUpdateReminders([...reminders, item]);
    const minsLeft = Math.max(0, Math.round((nextAt - now) / 60000));
    setReminderSavedMsg(
      newRemType === 'scheduled'
        ? tr('یادآور ساعت {time} ثبت شد.', { time: newRemTime })
        : tr('یادآور هر {n} دقیقه تنظیم شد.', { n: Math.max(1, minsLeft) })
    );
    setTimeout(() => setReminderSavedMsg(null), 4000);
    setNewRemTitle('');
    setNewRemMessage('');
    soundEngine.playSuccess(0.3);
  };

  const handleDeleteReminder = (id: string) => {
    onUpdateReminders(reminders.filter((r) => r.id !== id));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const success = onImportData(content);
      setImportStatus(success ? tr("داده‌ها بازیابی شد.") : tr("فایل نامعتبر است."));
      setTimeout(() => setImportStatus(null), 3500);
    };
    reader.readAsText(file);
  };

  const handleModelFileProcess = async (file: File) => {
    if (!isPro) {
      goPro(tr("مدل سه‌بعدی دلخواه مخصوص نسخه‌ی پروئه."));
      return;
    }
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setModelUploadMsg(tr("فقط فرمت .glb یا .gltf پشتیبانی می‌شود."));
      return;
    }

    try {
      const saved = await modelStore.saveModel(file);
      const nextList = await modelStore.listModels();
      setUploadedModels(nextList);

      const nextAssignments = {
        ...(settings.customModelAssignments || {}),
        [assignPose]: { modelId: saved.id, fileName: saved.fileName },
      };
      onUpdateSettings({ customModelAssignments: nextAssignments });
      setModelUploadMsg(tr('مدل «{name}» روی کاراکتر اعمال شد.', { name: saved.fileName }));
      soundEngine.playSuccess(0.35);
      setTimeout(() => setModelUploadMsg(null), 3500);
    } catch {
      setModelUploadMsg(tr("خطا در ذخیره مدل سه‌بعدی."));
    }
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setImportStatus(tr("حجم فایل صوتی باید کمتر از ۲ مگابایت باشد."));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onUpdateSettings({
        defaultSoundType: 'custom',
        customSoundDataUrl: reader.result as string,
        customSoundName: file.name,
      });
      soundEngine.playCustomAudio(reader.result as string, settings.masterVolume);
    };
    reader.readAsDataURL(file);
  };

  const poses: Array<{ id: CharacterPose; label: string }> = [
    { id: 'idle', label: tr("آرام و آماده") },
    { id: 'wave', label: tr("سلام و دست") },
    { id: 'star', label: tr("ستاره درخشان") },
    { id: 'cheer', label: tr("تشویق و خوشحال") },
    { id: 'shy', label: tr("خجالتی") },
    { id: 'thinking', label: tr("در حال فکر") },
    { id: 'sitting_hands_clasped', label: tr("نشسته آرام") },
    { id: 'study', label: tr("مطالعه") },
    { id: 'reading', label: tr("کتاب خواندن") },
    { id: 'drink', label: tr("نوشیدن آب") },
    { id: 'tablet_love', label: tr("تبلت قلب") },
    { id: 'sleep', label: tr("خوابیده") },
  ];

  const tabs: Array<{
    id: typeof activeTab;
    label: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    { id: 'general', label: tr("عمومی"), icon: <Sliders className="w-3.5 h-3.5" />, accent: palette.primaryHex },
    { id: 'appearance', label: tr("ظاهر و صدا"), icon: <Palette className="w-3.5 h-3.5" />, accent: '#9E6270' },
    { id: 'character', label: tr("مدل ۳ بعدی"), icon: <Box className="w-3.5 h-3.5" />, accent: '#6D688F' },
    { id: 'reminders', label: tr("یادآورها"), icon: <Bell className="w-3.5 h-3.5" />, accent: '#3D7A74' },
    { id: 'data', label: tr("داده‌ها"), icon: <Database className="w-3.5 h-3.5" />, accent: '#4A7C9B' },
    { id: 'pro', label: tr("پرو"), icon: <Crown className="w-3.5 h-3.5" />, accent: '#B08448' },
  ];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        dir={getDir()}
        className={`fixed right-4 sm:right-[244px] bottom-4 w-[520px] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-262px)] max-h-[min(88vh,600px)] z-50 select-none bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-xl rounded-3xl border ${palette.borderClass} text-[#0D1B2A] dark:text-[#E0E1DD] overflow-hidden flex flex-col`}
        style={{ boxShadow: 'none' }}
      >
          {/* Header with subtle dynamic theme tint */}
          <div
            className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-[#2B405B]/60"
            style={{
              background:
                activeTab === 'pro'
                  ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(217, 119, 6, 0.08), transparent)'
                  : `linear-gradient(135deg, ${palette.primaryHex}18, ${palette.secondaryHex}0e, transparent)`,
            }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center border"
                style={{
                  color: activeTab === 'pro' ? '#D97706' : palette.primaryHex,
                  backgroundColor:
                    activeTab === 'pro' ? 'rgba(245, 158, 11, 0.16)' : `${palette.primaryHex}18`,
                  borderColor:
                    activeTab === 'pro' ? 'rgba(245, 158, 11, 0.35)' : `${palette.primaryHex}35`,
                }}
              >
                {activeTab === 'pro' ? <Crown className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
              </div>
              <h2 className="text-xs sm:text-sm font-semibold">{t.settings.title}</h2>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#778DA9] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] hover:bg-slate-200/70 dark:hover:bg-[#1B263B] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Tab Bar */}
          <div className="px-5 pt-3 pb-2.5 border-b border-slate-200/80 dark:border-[#2B405B]/60">
            <div className="grid grid-cols-6 gap-1 p-1 rounded-2xl bg-slate-100/90 dark:bg-[#142235]">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const isProTab = tab.id === 'pro';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-1.5 px-1 rounded-xl text-[11px] font-medium flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer border ${
                      isActive
                        ? 'shadow-sm font-semibold'
                        : isProTab
                          ? 'border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/15'
                          : 'border-transparent text-[#415A77] dark:text-[#778DA9] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD]'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: `${tab.accent}18`,
                            borderColor: `${tab.accent}45`,
                            color: tab.accent,
                          }
                        : undefined
                    }
                  >
                    <span style={{ color: isActive || isProTab ? tab.accent : tab.accent }}>{tab.icon}</span>
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Content */}
          <div className="p-5 overflow-y-auto flex-1 space-y-3.5 text-xs">
            {activeTab === 'pro' && <ProPanel palette={palette} notice={proNotice} />}

            {/* TAB 1: GENERAL & WINDOWS */}
            {activeTab === 'general' && (
              <div className="space-y-2.5">
                <div className="rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 divide-y divide-slate-200/70 dark:divide-[#2B405B]/60">
                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">Language / زبان</span>
                    <div className="flex items-center gap-1">
                      {(['fa', 'en'] as const).map((lng) => (
                        <button
                          key={lng}
                          type="button"
                          onClick={() => onUpdateSettings({ language: lng })}
                          className={`px-3 py-1 rounded-xl text-[11px] font-medium cursor-pointer transition-colors ${
                            settings.language === lng
                              ? 'text-white'
                              : 'bg-white/80 dark:bg-[#0D1B2A] text-[#415A77] dark:text-[#778DA9]'
                          }`}
                          style={
                            settings.language === lng ? { backgroundColor: palette.primaryHex } : undefined
                          }
                        >
                          {lng === 'fa' ? 'فارسی' : 'English'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("اجرای خودکار با ویندوز")}</span>
                    <ToggleSwitch
                      checked={settings.launchOnStartup}
                      onChange={(checked) => {
                        onUpdateSettings({ launchOnStartup: checked });
                        window.novaDesktop?.setStartup?.(checked);
                      }}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("همیشه بالای پنجره‌ها")}</span>
                    <ToggleSwitch
                      checked={settings.alwaysOnTop}
                      onChange={(checked) => {
                        onUpdateSettings({ alwaysOnTop: checked });
                        window.novaDesktop?.setAlwaysOnTop?.(checked);
                      }}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <div>
                      <span className="font-medium">{tr("حالت عبور موس (Click-Through)")}</span>
                      <span className="mx-2 text-[10px] text-[#778DA9]">{tr("کلید Alt")}</span>
                    </div>
                    <ToggleSwitch
                      checked={settings.clickThroughEnabled}
                      onChange={(checked) => {
                        onUpdateSettings({ clickThroughEnabled: checked });
                        window.novaDesktop?.setClickThrough?.(checked);
                      }}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("کم‌رنگ شدن خودکار زیر ماوس")}</span>
                    <ToggleSwitch
                      checked={settings.hoverAutoFade !== false}
                      onChange={(checked) => onUpdateSettings({ hoverAutoFade: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("چسبیدن خودکار به لبه‌های صفحه")}</span>
                    <ToggleSwitch
                      checked={settings.edgeSnapping}
                      onChange={(checked) => onUpdateSettings({ edgeSnapping: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("تشخیص هوشمند استراحت و بی‌تحرکی")}</span>
                    <ToggleSwitch
                      checked={settings.smartIdleDetection}
                      onChange={(checked) => onUpdateSettings({ smartIdleDetection: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("بی‌صدا شدن خودکار در حالت تمام‌صفحه (فیلم و بازی)")}</span>
                    <ToggleSwitch
                      checked={settings.autoQuietFullscreen !== false}
                      onChange={(checked) => onUpdateSettings({ autoQuietFullscreen: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("واکنش هوشمند به برنامه فعال ویندوز (کد / شبکه اجتماعی)")}</span>
                    <ToggleSwitch
                      checked={settings.smartAppReaction !== false}
                      onChange={(checked) => onUpdateSettings({ smartAppReaction: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="px-4 py-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium flex items-center gap-1.5">
                        <BatteryCharging className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
                        <span>{tr("هشدار باتری لپ‌تاپ")}</span>
                      </span>
                      <ToggleSwitch
                        checked={settings.batteryAlertsEnabled}
                        onChange={(checked) => onUpdateSettings({ batteryAlertsEnabled: checked })}
                        accentColor={palette.primaryHex}
                      />
                    </div>
                    {settings.batteryAlertsEnabled && (
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] text-[#415A77] dark:text-[#778DA9]">
                          {tr('درصد هشدار دستی (وقتی شارژ به این حد رسید):')}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="range"
                            min="10"
                            max="95"
                            step="5"
                            value={settings.batteryAlertThreshold ?? 20}
                            onChange={(e) =>
                              onUpdateSettings({ batteryAlertThreshold: parseInt(e.target.value, 10) })
                            }
                            className="w-24 h-1.5 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                            style={{ accentColor: palette.primaryHex }}
                          />
                          <span
                            className="w-10 text-center font-mono tabular-nums text-[11px] font-bold"
                            style={{ color: palette.primaryHex }}
                          >
                            {getLang() === 'fa'
                              ? `${toPersianDigits(settings.batteryAlertThreshold ?? 20)}٪`
                              : `${settings.batteryAlertThreshold ?? 20}%`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Daily Study Goal Setting */}
                <div className="px-4 py-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 shrink-0" style={{ color: palette.primaryHex }} />
                    <div>
                      <span className="font-medium block">{tr('هدف مطالعه روزانه (ساعت)')}</span>
                      <span className="text-[10px] text-[#778DA9]">
                        {tr('دقایق پومودورو به‌طور خودکار در این هدف ثبت می‌شود.')}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min="1"
                      max="14"
                      value={settings.dailyStudyGoalHours ?? 6}
                      onChange={(e) =>
                        onUpdateSettings({
                          dailyStudyGoalHours: Math.min(
                            14,
                            Math.max(1, parseInt(e.target.value || '6', 10))
                          ),
                        })
                      }
                      className="w-16 px-2 py-1 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-center font-mono tabular-nums text-xs focus:outline-none"
                    />
                    <span className="text-[11px] text-[#415A77] dark:text-[#778DA9]">{tr('ساعت')}</span>
                  </div>
                </div>

                {/* Granular Character & Bubble Controls */}
                <div className="rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 divide-y divide-slate-200/70 dark:divide-[#2B405B]/60">
                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("نمایش کاراکتر روی صفحه")}</span>
                    <ToggleSwitch
                      checked={settings.characterVisible !== false}
                      onChange={(checked) => onUpdateSettings({ characterVisible: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <div>
                      <span className="font-medium block">{tr("نمایش کاراکتر فقط هنگام اعلان و یادآور")}</span>
                      <span className="text-[10px] text-[#778DA9]">
                        {tr("در حالت عادی پنهان می‌ماند و هنگام یادآور یا تایمر ظاهر می‌شود.")}
                      </span>
                    </div>
                    <ToggleSwitch
                      checked={!!settings.appearOnlyOnReminder}
                      onChange={(checked) => onUpdateSettings({ appearOnlyOnReminder: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <div className="flex items-center justify-between px-4 py-3">
                    <span className="font-medium">{tr("نمایش حباب پیام کاراکتر")}</span>
                    <ToggleSwitch
                      checked={settings.speechBubbleEnabled !== false}
                      onChange={(checked) => onUpdateSettings({ speechBubbleEnabled: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  {settings.speechBubbleEnabled !== false && (
                    <div className="px-4 py-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{tr("مدت نمایش پیام کاراکتر")}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#778DA9]">
                          {tr('{n} ثانیه', { n: settings.speechBubbleDurationSeconds || 8 })}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="4"
                        max="15"
                        step="1"
                        value={settings.speechBubbleDurationSeconds || 8}
                        onChange={(e) =>
                          onUpdateSettings({
                            speechBubbleDurationSeconds: parseInt(e.target.value, 10),
                          })
                        }
                        className="w-full h-1.5 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                        style={{ accentColor: palette.primaryHex }}
                      />
                    </div>
                  )}

                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <span className="font-medium">{tr("مدت زمان تعویق یادآورها")}</span>
                    <div className="flex items-center gap-1">
                      {[3, 5, 10, 15].map((mins) => {
                        const active = (settings.snoozeDurationMinutes || 5) === mins;
                        return (
                          <button
                            key={mins}
                            type="button"
                            onClick={() => onUpdateSettings({ snoozeDurationMinutes: mins })}
                            className={`px-2 py-0.5 rounded-lg border text-[10.5px] font-mono tabular-nums cursor-pointer ${
                              active
                                ? 'text-white border-transparent font-semibold'
                                : 'bg-white dark:bg-[#0D1B2A] border-[#778DA9]/25 dark:border-[#415A77]/45'
                            }`}
                            style={active ? { backgroundColor: palette.primaryHex } : undefined}
                          >
                            {tr('{n}د', { n: mins })}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Global Shortcut */}
                <div className="px-4 py-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center justify-between">
                  <span className="font-medium">{tr("کلید میانبر نمایش / مخفی")}</span>
                  <select
                    value={settings.globalHotkey}
                    onChange={(e) => {
                      onUpdateSettings({ globalHotkey: e.target.value });
                      window.novaDesktop?.setGlobalHotkey?.(e.target.value);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 font-mono text-[11px] focus:outline-none"
                    dir="ltr"
                  >
                    <option value="CommandOrControl+Shift+N">Ctrl + Shift + N</option>
                    <option value="CommandOrControl+Alt+N">Ctrl + Alt + N</option>
                    <option value="Alt+Space">Alt + Space</option>
                  </select>
                </div>

                {displays.length > 1 && (
                  <div className="px-4 py-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                    <div className="flex items-center gap-1.5 font-medium">
                      <Monitor className="w-4 h-4" style={{ color: palette.primaryHex }} />
                      <span>{tr("انتخاب نمایشگر")}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {displays.map((d, idx) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            onUpdateSettings({ preferredDisplayId: d.id });
                            window.novaDesktop?.moveToDisplay?.(d.id);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-[11px] cursor-pointer"
                        >
                          {tr('مانیتور {n}', { n: idx + 1 })}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* App Update Checker (Online) */}
                <div className="px-4 py-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-medium block">
                        {tr('نسخه برنامه:')} <span className="font-mono" dir="ltr">v{APP_VERSION}</span>
                      </span>
                      <span className="text-[10px] text-[#778DA9]">
                        {tr('وقتی به اینترنت وصل باشی می‌تونی نسخه جدید رو بررسی کنی.')}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={updateChecking}
                      onClick={async () => {
                        setUpdateChecking(true);
                        const res = await checkForWinoUpdate();
                        setUpdateChecking(false);
                        setUpdateInfo(res);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white text-[11px] font-medium cursor-pointer disabled:opacity-50 shrink-0"
                      style={{ backgroundColor: palette.primaryHex }}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${updateChecking ? 'animate-spin' : ''}`} />
                      <span>{updateChecking ? tr('در حال بررسی...') : tr('بررسی نسخه جدید')}</span>
                    </button>
                  </div>

                  {updateInfo && (
                    <div className="text-[11px] pt-1 border-t border-slate-200/70 dark:border-[#2B405B]/60 flex items-center justify-between gap-2">
                      {!updateInfo.online ? (
                        <span className="text-amber-600 dark:text-amber-400">
                          {tr('اتصال اینترنت برقرار نیست.')}
                        </span>
                      ) : updateInfo.hasUpdate ? (
                        <>
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {tr('نسخه جدید {v} منتشر شده است!', { v: updateInfo.latestVersion })}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const url = updateInfo.downloadUrl || 'http://wino-buddy-desktop.ir/';
                              if (window.novaDesktop?.openExternal) window.novaDesktop.openExternal(url);
                              else window.open(url, '_blank', 'noopener,noreferrer');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10.5px] font-medium cursor-pointer"
                          >
                            {tr('دریافت نسخه جدید')}
                          </button>
                        </>
                      ) : (
                        <span className="text-[#415A77] dark:text-[#778DA9]">
                          {tr('شما از آخرین نسخه وینو استفاده می‌کنید.')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: APPEARANCE, THEMES & SOUND */}
            {activeTab === 'appearance' && (
              <div className="space-y-3">
                {/* Theme Presets */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-3">
                  <p className="font-semibold">{tr("تم رنگی")}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(Object.keys(THEME_PALETTES) as ThemePreset[]).map((presetKey) => {
                      const p = THEME_PALETTES[presetKey];
                      const active = settings.themePreset === presetKey && !settings.customAccentColor;
                      return (
                        <button
                          key={presetKey}
                          type="button"
                          onClick={() =>
                            !isPro && !FREE_THEMES.includes(presetKey)
                              ? goPro(tr("این تم مخصوص نسخه‌ی پروئه."))
                              : onUpdateSettings({ themePreset: presetKey, customAccentColor: undefined })
                          }
                          className={`p-2 rounded-xl border text-right flex items-center gap-2 transition-all cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-[#0D1B2A] shadow-sm font-semibold'
                              : 'bg-white/60 dark:bg-[#0D1B2A]/60 border-[#778DA9]/25 dark:border-[#415A77]/40'
                          }`}
                          style={active ? { borderColor: p.primaryHex } : undefined}
                        >
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: p.primaryHex }}
                          />
                          <span className="text-[11px] truncate">{tr(p.nameFa)}</span>
                          {!isPro && !FREE_THEMES.includes(presetKey) && (
                            <Lock className="w-3 h-3 ms-auto text-[#778DA9] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#778DA9]/20 dark:border-[#415A77]/40">
                    <div>
                      <span className="text-[11px] font-medium block">{tr('هماهنگی خودکار تم پنجره‌ها با لباس وینو')}</span>
                      <span className="text-[10px] text-[#778DA9]">
                        {tr('رنگ پنجره با رنگ لباس وینو هماهنگ می‌شود.')}
                      </span>
                    </div>
                    <ToggleSwitch
                      checked={settings.syncThemeWithOutfit !== false}
                      onChange={(checked) => onUpdateSettings({ syncThemeWithOutfit: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  <ProGate locked={!isPro} onUnlock={() => goPro(tr("رنگ سفارشی مخصوص نسخه‌ی پروئه."))}>
                  <div className="flex items-center justify-between pt-2 border-t border-[#778DA9]/20 dark:border-[#415A77]/40">
                    <span className="text-[11px] text-[#415A77] dark:text-[#778DA9]">
                      {tr("رنگ سفارشی:")}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.customAccentColor || palette.primaryHex}
                        onChange={(e) => onUpdateSettings({ customAccentColor: e.target.value })}
                        className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent"
                      />
                      {settings.customAccentColor && (
                        <button
                          type="button"
                          onClick={() => onUpdateSettings({ customAccentColor: undefined })}
                          className="text-[10px] text-[#415A77] dark:text-[#778DA9] hover:underline cursor-pointer"
                        >
                          {tr("حذف")}
                        </button>
                      )}
                    </div>
                  </div>
                  </ProGate>
                </div>

                {/* Color Mode */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                  <p className="font-semibold">{tr("حالت روشنایی")}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'auto', label: tr("هماهنگ با ویندوز"), icon: <Laptop className="w-3.5 h-3.5" /> },
                        { id: 'light', label: tr("روشن"), icon: <Sun className="w-3.5 h-3.5" /> },
                        { id: 'dark', label: tr("تیره"), icon: <Moon className="w-3.5 h-3.5" /> },
                      ] as Array<{ id: ColorMode; label: string; icon: React.ReactNode }>
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onUpdateSettings({ colorMode: mode.id })}
                        className={`py-2 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                          settings.colorMode === mode.id
                            ? 'text-white border-transparent shadow-sm'
                            : 'bg-white/80 dark:bg-[#0D1B2A]/80 border-[#778DA9]/25 dark:border-[#415A77]/40'
                        }`}
                        style={
                          settings.colorMode === mode.id
                            ? { backgroundColor: palette.primaryHex }
                            : undefined
                        }
                      >
                        {mode.icon}
                        <span>{mode.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Size & Opacity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{tr("اندازه کاراکتر")}</span>
                      <span dir="ltr" className="font-mono tabular-nums text-[11px] text-[#415A77] dark:text-[#778DA9]">
                        {Math.round(settings.characterScale * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.75"
                      max="1.4"
                      step="0.05"
                      value={settings.characterScale}
                      onChange={(e) => onUpdateSettings({ characterScale: parseFloat(e.target.value) })}
                      className="w-full h-1 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                      style={{ accentColor: palette.primaryHex }}
                    />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{tr("شفافیت")}</span>
                      <span dir="ltr" className="font-mono tabular-nums text-[11px] text-[#415A77] dark:text-[#778DA9]">
                        {Math.round((settings.characterOpacity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.35"
                      max="1"
                      step="0.05"
                      value={settings.characterOpacity ?? 1}
                      onChange={(e) =>
                        onUpdateSettings({ characterOpacity: parseFloat(e.target.value) })
                      }
                      className="w-full h-1 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                      style={{ accentColor: palette.primaryHex }}
                    />
                  </div>
                </div>

                {/* Personality Tone */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                  <p className="font-semibold">{tr("لحن پیام‌ها")}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'friendly', label: tr("صمیمی") },
                        { id: 'minimal', label: tr("مختصر") },
                        { id: 'energetic', label: tr("پرانرژی") },
                      ] as Array<{ id: PersonalityTone; label: string }>
                    ).map((tone) => (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => onUpdateSettings({ personalityTone: tone.id })}
                        className={`py-2 px-2 rounded-xl border text-[11px] font-medium transition-all cursor-pointer ${
                          settings.personalityTone === tone.id
                            ? 'text-white border-transparent shadow-sm'
                            : 'bg-white/80 dark:bg-[#0D1B2A]/80 border-[#778DA9]/25 dark:border-[#415A77]/40'
                        }`}
                        style={
                          settings.personalityTone === tone.id
                            ? { backgroundColor: palette.primaryHex }
                            : undefined
                        }
                      >
                        {tone.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sound & Custom Chime */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4" style={{ color: palette.primaryHex }} />
                      <span className="font-semibold">{tr("صدای یادآور")}</span>
                    </div>
                    <ToggleSwitch
                      checked={settings.notificationSoundsEnabled}
                      onChange={(checked) => onUpdateSettings({ notificationSoundsEnabled: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>

                  {settings.notificationSoundsEnabled && (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'chime', label: tr("زنگ ملایم") },
                            { id: 'piano', label: tr("پیانو") },
                            { id: 'water', label: tr("قطره آب") },
                            { id: 'gentle', label: tr("زنگ تمرکز") },
                            { id: 'harp', label: tr("چنگ") },
                          ] as Array<{ id: SoundType; label: string }>
                        ).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              onUpdateSettings({ defaultSoundType: s.id });
                              soundEngine.playSoundByType(s.id, settings.masterVolume);
                            }}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] cursor-pointer ${
                              settings.defaultSoundType === s.id
                                ? 'text-white border-transparent'
                                : 'bg-white/80 dark:bg-[#0D1B2A]/80 border-[#778DA9]/25 dark:border-[#415A77]/40'
                            }`}
                            style={
                              settings.defaultSoundType === s.id
                                ? { backgroundColor: palette.primaryHex }
                                : undefined
                            }
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                        <div className="flex items-center gap-1.5 min-w-0 max-w-full">
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/85 dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-[11px] cursor-pointer hover:opacity-85 max-w-full min-w-0">
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {settings.customSoundName || tr("انتخاب صدای دلخواه (.mp3 / .wav)")}
                            </span>
                            <input
                              type="file"
                              accept="audio/*"
                              onChange={handleCustomAudioUpload}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => soundEngine.playBuddyVoiceChirp(settings.masterVolume)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-[11px] cursor-pointer hover:opacity-85 shrink-0"
                          >
                            <Volume2 className="w-3 h-3" style={{ color: palette.primaryHex }} />
                            <span>{tr("تست صدای کاراکتر")}</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-2 min-w-0 w-full sm:w-44 shrink-0">
                          <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={settings.masterVolume}
                            onChange={(e) =>
                              onUpdateSettings({ masterVolume: parseFloat(e.target.value) })
                            }
                            className="flex-1 min-w-0 w-full h-1 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                            style={{ accentColor: palette.primaryHex }}
                          />
                          <span
                            dir="ltr"
                            className="text-[11px] font-mono tabular-nums text-[#415A77] dark:text-[#778DA9] w-10 text-left shrink-0"
                          >
                            {Math.round(settings.masterVolume * 100)}%
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Pomodoro Filling Visual Style */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>{tr("حالت پرشدن تایمر")}</span>
                    </span>
                    {!isPro && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                        {tr("پرو")}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {(
                      [
                        { id: 'classic', label: tr('ساده') },
                        { id: 'liquid', label: tr('موج مایع') },
                        { id: 'ring', label: tr('حلقه نوری') },
                        { id: 'blocks', label: tr('بلوک تمرکز') },
                        { id: 'plant', label: tr('رشد جوانه') },
                      ] as Array<{ id: PomodoroVisualStyle; label: string }>
                    ).map((opt) => {
                      const locked = !isPro && !FREE_TIMER_STYLES.includes(opt.id);
                      const currentStyle = settings.pomodoroVisualStyle || 'classic';
                      const active = currentStyle === opt.id && !locked;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              goPro(tr('حالت‌های انیمیشنی تایمر پومودورو مخصوص نسخه‌ی پروئه.'));
                              return;
                            }
                            onUpdateSettings({ pomodoroVisualStyle: opt.id });
                          }}
                          className={`py-1.5 px-2 rounded-xl border text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                            active
                              ? 'text-white border-transparent font-medium'
                              : 'bg-white/80 dark:bg-[#0D1B2A]/80 border-[#778DA9]/25 dark:border-[#415A77]/40'
                          }`}
                          style={active ? { backgroundColor: palette.primaryHex } : undefined}
                        >
                          {locked && <Lock className="w-2.5 h-2.5 shrink-0 text-amber-500" />}
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: 3D MODEL STUDIO */}
            {activeTab === 'character' && (
              <div className="space-y-3">
                {/* Zero-Size Live Character Color Recoloring */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{tr('رنگ کاراکتر وینو (بدون افزایش حجم)')}</span>
                    {(settings.characterHueDeg ?? 0) !== 0 && (
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ characterHueDeg: 0 })}
                        className="text-[10.5px] text-[#415A77] dark:text-[#778DA9] hover:underline cursor-pointer"
                      >
                        {tr('آبی اصلی')}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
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
                          className={`py-1.5 px-2 rounded-xl border text-[10.5px] flex items-center justify-center gap-1 cursor-pointer transition-all ${
                            active
                              ? 'bg-white dark:bg-[#0D1B2A] font-semibold shadow-sm'
                              : 'bg-white/75 dark:bg-[#0D1B2A]/75 border-[#778DA9]/25 dark:border-[#415A77]/40'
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
                    <span className="text-[10.5px] font-medium text-[#415A77] dark:text-[#778DA9]">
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
                    <div className="flex items-center justify-between text-[10.5px] text-[#415A77] dark:text-[#778DA9]">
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

                {/* Winar Shop & Streak Rewards */}
                <WinarShop
                  palette={palette}
                  isPro={isPro}
                  isFounder={pro.isFounder}
                  ageProfile={settings.ageProfile || 'student'}
                />

                {/* Direct 3D Model Uploader */}
                <ProGate locked={!isPro} onUnlock={() => goPro(tr("مدل سه‌بعدی دلخواه مخصوص نسخه‌ی پروئه."))}>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingModel(true);
                  }}
                  onDragLeave={() => setIsDraggingModel(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingModel(false);
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleModelFileProcess(f);
                  }}
                  className={`p-4 rounded-2xl border-2 border-dashed transition-all space-y-3 ${
                    isDraggingModel
                      ? 'bg-[#415A77]/15 border-[#415A77]'
                      : 'bg-slate-50/90 dark:bg-[#132133]/85 border-slate-300/80 dark:border-[#2B405B]/80'
                  }`}
                >
                  <p className="font-semibold">{tr("افزودن مستقیم مدل سه‌بعدی (.glb / .gltf)")}</p>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={assignPose}
                      onChange={(e) => setAssignPose(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-[11px] focus:outline-none"
                    >
                      <option value="default">{tr("کل کاراکتر (پیش‌فرض گوشه صفحه)")}</option>
                      {poses.map((p) => (
                        <option key={p.id} value={p.id}>
                          {tr('حالت:')} {p.label}
                        </option>
                      ))}
                    </select>

                    <label
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-white text-[11px] font-medium shadow-sm cursor-pointer hover:opacity-90"
                      style={{ backgroundColor: palette.primaryHex }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{tr("انتخاب فایل .glb")}</span>
                      <input
                        type="file"
                        accept=".glb,.gltf"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleModelFileProcess(f);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {modelUploadMsg && (
                    <p className="text-[11px] font-medium" style={{ color: palette.primaryHex }}>
                      {modelUploadMsg}
                    </p>
                  )}

                  {uploadedModels.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#778DA9]/25 dark:border-[#415A77]/40">
                      {uploadedModels.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/85 dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/40 text-[11px]"
                        >
                          <span className="truncate font-mono tabular-nums" dir="ltr">
                            {m.fileName} ({Math.round(m.sizeBytes / 1024)} KB)
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateSettings({
                                  customModelAssignments: {
                                    ...(settings.customModelAssignments || {}),
                                    [assignPose]: { modelId: m.id, fileName: m.fileName },
                                  },
                                });
                              }}
                              className="px-2 py-0.5 rounded-lg text-white text-[10px] cursor-pointer"
                              style={{ backgroundColor: palette.primaryHex }}
                            >
                              {tr("اعمال")}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await modelStore.deleteModel(m.id, m.fileName);
                                const next = await modelStore.listModels();
                                setUploadedModels(next);
                                const cleaned: typeof settings.customModelAssignments = {};
                                Object.entries(settings.customModelAssignments || {}).forEach(
                                  ([poseKey, val]) => {
                                    if (val.modelId !== m.id) cleaned[poseKey] = val;
                                  }
                                );
                                onUpdateSettings({ customModelAssignments: cleaned });
                              }}
                              className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                </ProGate>

                {/* Live Camera (Pro) + Lighting Mood Presets (Always Interactive) */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-3">
                  <div className="space-y-1.5">
                    <span className="font-semibold block">{tr("حالت نورپردازی کاراکتر")}</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'studio', label: tr("استودیویی") },
                          { id: 'daylight', label: tr("نور روز") },
                          { id: 'warm', label: tr("گرم") },
                          { id: 'night', label: tr("شبانه") },
                        ] as Array<{ id: LightingMood; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            onUpdateSettings({ lightingMood: m.id });
                            soundEngine.playClick(0.2);
                          }}
                          className={`py-1.5 rounded-xl border text-[10.5px] font-medium cursor-pointer transition-all ${
                            (settings.lightingMood || 'studio') === m.id
                              ? 'text-white border-transparent shadow-sm'
                              : 'bg-white/80 dark:bg-[#0D1B2A]/80 border-[#778DA9]/25 dark:border-[#415A77]/40 hover:border-[#778DA9]/50'
                          }`}
                          style={
                            (settings.lightingMood || 'studio') === m.id
                              ? { backgroundColor: palette.primaryHex }
                              : undefined
                          }
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ProGate locked={!isPro} onUnlock={() => goPro(tr("زوم، چرخش و روشنایی مخصوص نسخه‌ی پروئه."))}>
                    <div className="pt-2 border-t border-slate-200/70 dark:border-[#2B405B]/60 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{tr("زاویه و بزرگ‌نمایی")}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              modelTransforms: { rotationY: 0, zoomMultiplier: 1.0, brightness: 1.0 },
                            })
                          }
                          className="text-[10px] text-[#415A77] dark:text-[#778DA9] hover:underline cursor-pointer"
                        >
                          {tr("بازنشانی")}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <div className="flex justify-between text-[10.5px] mb-1">
                            <span>{tr("چرخش")}</span>
                            <span className="font-mono tabular-nums">
                              {settings.modelTransforms.rotationY}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min="-180"
                            max="180"
                            step="5"
                            value={settings.modelTransforms.rotationY}
                            onChange={(e) =>
                              onUpdateSettings({
                                modelTransforms: {
                                  ...settings.modelTransforms,
                                  rotationY: parseInt(e.target.value, 10),
                                },
                              })
                            }
                            className="w-full h-1 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                            style={{ accentColor: palette.primaryHex }}
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10.5px] mb-1">
                            <span>{tr("بزرگ‌نمایی")}</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(settings.modelTransforms.zoomMultiplier * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0.6"
                            max="1.6"
                            step="0.05"
                            value={settings.modelTransforms.zoomMultiplier}
                            onChange={(e) =>
                              onUpdateSettings({
                                modelTransforms: {
                                  ...settings.modelTransforms,
                                  zoomMultiplier: parseFloat(e.target.value),
                                },
                              })
                            }
                            className="w-full h-1 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                            style={{ accentColor: palette.primaryHex }}
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10.5px] mb-1">
                            <span>{tr("روشنایی")}</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(settings.modelTransforms.brightness * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min="0.6"
                            max="1.6"
                            step="0.05"
                            value={settings.modelTransforms.brightness}
                            onChange={(e) =>
                              onUpdateSettings({
                                modelTransforms: {
                                  ...settings.modelTransforms,
                                  brightness: parseFloat(e.target.value),
                                },
                              })
                            }
                            className="w-full h-1 bg-[#778DA9]/30 rounded-lg cursor-pointer"
                            style={{ accentColor: palette.primaryHex }}
                          />
                        </div>
                      </div>
                    </div>
                  </ProGate>
                </div>

                {/* Age-Based Behavior & Kinematics */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
                  <div>
                    <p className="font-semibold">{tr("رفتارشناسی و حرکات متناسب با سن")}</p>
                    <p className="text-[10.5px] text-[#415A77] dark:text-[#778DA9]">
                      {tr("شدت حرکات سه‌بعدی، حالت چهره و لحن پیام‌های کاراکتر را تنظیم می‌کند.")}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'teen', label: tr('نوجوان (پرانرژی)') },
                        { id: 'student', label: tr('دانشجو / جوان') },
                        { id: 'adult', label: tr('بزرگسال (آرام)') },
                      ] as Array<{ id: AgeProfile; label: string }>
                    ).map((prof) => {
                      const active = (settings.ageProfile || 'student') === prof.id;
                      const locked = prof.id === 'adult' && !isPro;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              goPro(tr('حالت بزرگسال (چهره بالغ) مخصوص نسخه‌ی پروئه.'));
                              return;
                            }
                            onUpdateSettings({ ageProfile: prof.id });
                            soundEngine.playClick(0.2);
                          }}
                          className={`py-2 px-2 rounded-xl border text-[11px] font-medium transition-all cursor-pointer inline-flex items-center justify-center gap-1 ${
                            active
                              ? 'text-white border-transparent shadow-sm'
                              : 'bg-white/80 dark:bg-[#0D1B2A]/80 border-[#778DA9]/25 dark:border-[#415A77]/40'
                          }`}
                          style={active ? { backgroundColor: palette.primaryHex } : undefined}
                        >
                          {locked && <Lock className="w-3 h-3 text-amber-500 shrink-0" />}
                          <span>{prof.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Behaviors */}
                <div className="rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 divide-y divide-slate-200/70 dark:divide-[#2B405B]/60">
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span>{tr("چرخش به سمت موس")}</span>
                    <ToggleSwitch
                      checked={settings.followCursor}
                      onChange={(checked) => onUpdateSettings({ followCursor: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span>{tr("تغییر حالت بیکاری")}</span>
                    <ToggleSwitch
                      checked={settings.idleVariety}
                      onChange={(checked) => onUpdateSettings({ idleVariety: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span>{tr("واکنش دوکلیک")}</span>
                    <ToggleSwitch
                      checked={settings.doubleClickReaction}
                      onChange={(checked) => onUpdateSettings({ doubleClickReaction: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span>{tr("هماهنگی ریتم کاراکتر با تایپ و کار")}</span>
                    <ToggleSwitch
                      checked={settings.typingReaction !== false}
                      onChange={(checked) => onUpdateSettings({ typingReaction: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span>{tr("خواب خودکار وقتی سیستم بیکاره")}</span>
                    <div className="flex items-center gap-2">
                      {settings.autoSleepEnabled !== false && (
                        <select
                          value={settings.autoSleepMinutes ?? 5}
                          onChange={(e) =>
                            onUpdateSettings({ autoSleepMinutes: parseInt(e.target.value, 10) })
                          }
                          className="px-2 py-1 rounded-lg bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-[11px] focus:outline-none"
                        >
                          {[2, 5, 10, 15, 30].map((m) => (
                            <option key={m} value={m}>
                              {tr('{n} دقیقه', { n: m })}
                            </option>
                          ))}
                        </select>
                      )}
                      <ToggleSwitch
                        checked={settings.autoSleepEnabled !== false}
                        onChange={(checked) => onUpdateSettings({ autoSleepEnabled: checked })}
                        accentColor={palette.primaryHex}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span>{tr("جلوه‌های مناسبت‌های ایرانی (یلدا، نوروز و ...)")}</span>
                    <ToggleSwitch
                      checked={settings.occasionEffects !== false}
                      onChange={(checked) => onUpdateSettings({ occasionEffects: checked })}
                      accentColor={palette.primaryHex}
                    />
                  </div>
                </div>

                {onResetPosition && (
                  <div className="px-4 py-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center justify-between">
                    <span className="font-medium">{tr("جایگاه پیش‌فرض کنار تسک‌بار")}</span>
                    <button
                      type="button"
                      onClick={() => onResetPosition()}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      style={{ color: palette.primaryHex }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{tr("بازنشانی جایگاه")}</span>
                    </button>
                  </div>
                )}

                {/* Pose Tester */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2">
                  <p className="font-semibold">{tr("تست حالت‌های کاراکتر")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {poses.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          if (isLockedPose(p.id)) {
                            goPro(tr("این حالت مخصوص نسخه‌ی پروئه."));
                            return;
                          }
                          onTestPose(p.id);
                          soundEngine.playClick(0.2);
                        }}
                        className="px-2.5 py-1 rounded-xl bg-white/85 dark:bg-[#0D1B2A]/85 hover:opacity-85 border border-[#778DA9]/25 dark:border-[#415A77]/40 transition-opacity text-[10.5px] cursor-pointer inline-flex items-center gap-1"
                      >
                        {isLockedPose(p.id) && <Lock className="w-2.5 h-2.5 text-[#778DA9]" />}
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: REMINDERS, STUDY DURATIONS & EVENTS */}
            {activeTab === 'reminders' && (
              <div className="space-y-3.5">
                {/* Study & Break Duration Settings */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
                  <p className="font-semibold flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
                    <span>{tr("تنظیم مدت زمان مطالعه و استراحت")}</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span>{tr("مدت مطالعه (دقیقه)")}</span>
                      <input
                        type="number"
                        min="5"
                        max="180"
                        value={settings.studyDurationMinutes}
                        onChange={(e) =>
                          onUpdateSettings({
                            studyDurationMinutes: Math.min(
                              180,
                              Math.max(5, parseInt(e.target.value || '25', 10))
                            ),
                          })
                        }
                        className="w-20 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-center font-mono tabular-nums focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>{tr("مدت استراحت (دقیقه)")}</span>
                      <input
                        type="number"
                        min="1"
                        max="60"
                        value={settings.breakDurationMinutes}
                        onChange={(e) =>
                          onUpdateSettings({
                            breakDurationMinutes: Math.min(
                              60,
                              Math.max(1, parseInt(e.target.value || '5', 10))
                            ),
                          })
                        }
                        className="w-20 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-center font-mono tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Create Custom Reminder */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
                    <span>{tr("افزودن یادآور جدید")}</span>
                    {!isPro && (
                      <span className="ms-auto text-[10px] font-mono tabular-nums text-[#415A77] dark:text-[#778DA9]">
                        {customReminderCount}/{FREE_CUSTOM_REMINDER_LIMIT}
                      </span>
                    )}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newRemTitle}
                      onChange={(e) => setNewRemTitle(e.target.value)}
                      placeholder={tr("عنوان یادآور...")}
                      className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-xs focus:outline-none"
                    />
                    <select
                      value={newRemType}
                      onChange={(e) => setNewRemType(e.target.value as 'interval' | 'scheduled')}
                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-[11px] focus:outline-none"
                    >
                      <option value="interval">{tr("تکرار دقیقه‌ای")}</option>
                      <option value="scheduled">{tr("ساعت مشخص")}</option>
                    </select>

                    {newRemType === 'interval' ? (
                      <input
                        type="number"
                        min="5"
                        max="720"
                        value={newRemInterval}
                        onChange={(e) =>
                          setNewRemInterval(Math.max(5, parseInt(e.target.value || '30', 10)))
                        }
                        className="w-20 px-2 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-xs font-mono tabular-nums text-center focus:outline-none"
                      />
                    ) : (
                      <input
                        type="time"
                        dir="ltr"
                        value={newRemTime}
                        onChange={(e) => setNewRemTime(e.target.value)}
                        className="w-[96px] shrink-0 px-2 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-xs font-mono tabular-nums text-center focus:outline-none"
                      />
                    )}
                  </div>

                  {newRemType === 'scheduled' && getLang() === 'fa' && (() => {
                    const [hhStr, mmStr] = (newRemTime || '14:00').split(':');
                    const hhNum = parseInt(hhStr, 10) || 0;
                    const mmNum = parseInt(mmStr, 10) || 0;
                    const period = hhNum < 12 ? 'صبح' : hhNum < 16 ? 'ظهر' : hhNum < 19 ? 'عصر' : 'شب';
                    return (
                      <p className="text-[10.5px] text-[#415A77] dark:text-[#778DA9] tabular-nums">
                        ساعت ۲۴ساعته: <strong>{toPersianDigits(`${String(hhNum).padStart(2, '0')}:${String(mmNum).padStart(2, '0')}`)} ({period})</strong>
                      </p>
                    );
                  })()}

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newRemMessage}
                      onChange={(e) => setNewRemMessage(e.target.value)}
                      placeholder={tr("متن پیام...")}
                      className="flex-1 min-w-[140px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-xs focus:outline-none"
                    />
                    <select
                      value={newRemPose}
                      onChange={(e) => setNewRemPose(e.target.value as CharacterPose)}
                      className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/30 dark:border-[#415A77]/50 text-[11px] focus:outline-none"
                    >
                      {poses.map((p) => (
                        <option key={p.id} value={p.id} disabled={isLockedPose(p.id)}>
                          {isLockedPose(p.id) ? '🔒 ' : ''}
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddCustomReminder}
                      className="px-3.5 py-1.5 rounded-xl text-white font-medium text-xs cursor-pointer shrink-0"
                      style={{ backgroundColor: palette.primaryHex }}
                    >
                      {tr("افزودن")}
                    </button>
                  </div>

                  {reminderSavedMsg && (
                    <p
                      className="text-[11px] font-medium"
                      style={{ color: palette.primaryHex }}
                    >
                      {reminderSavedMsg}
                    </p>
                  )}
                </div>

                {/* Existing Reminders */}
                <div className="space-y-2">
                  {reminders.map((r) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{pickText(r, 'title')}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onTestPose(r.pose || 'cheer');
                              schedulerEngine.testTrigger(r.id);
                            }}
                            className={`px-2 py-0.5 rounded-lg ${palette.softBg} ${palette.softText} text-[10px] font-medium cursor-pointer`}
                          >
                            {tr("تست")}
                          </button>
                          {r.category === 'custom' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteReminder(r.id)}
                              className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <ToggleSwitch
                            checked={r.enabled}
                            onChange={() => handleReminderToggle(r.id)}
                            accentColor={palette.primaryHex}
                          />
                        </div>
                      </div>

                      <input
                        type="text"
                        value={pickText(r, 'message')}
                        onChange={(e) => handleReminderMessageChange(r.id, e.target.value)}
                        className="w-full px-2.5 py-1 rounded-xl bg-white/85 dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/45 text-[11px] focus:outline-none"
                      />

                      {r.type === 'interval' && (() => {
                        const presets = [20, 45, 60, 90];
                        const isCustomOpen =
                          customIntervalOpenId === r.id || !presets.includes(r.intervalMinutes || 45);
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#415A77] dark:text-[#778DA9]">
                            <span>{tr("تکرار هر:")}</span>
                            <div className="flex flex-wrap items-center gap-1">
                              {presets.map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    handleIntervalChange(r.id, m);
                                    setCustomIntervalOpenId(null);
                                  }}
                                  className={`px-2 py-0.5 rounded-md font-mono tabular-nums cursor-pointer ${
                                    r.intervalMinutes === m
                                      ? 'text-white font-semibold'
                                      : 'bg-white/80 dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/40'
                                  }`}
                                  style={
                                    r.intervalMinutes === m
                                      ? { backgroundColor: palette.primaryHex }
                                      : undefined
                                  }
                                >
                                  {tr('{n}د', { n: m })}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomIntervalOpenId((prev) => (prev === r.id ? null : r.id))
                                }
                                title={tr('مدت دلخواه')}
                                className={`px-2 py-0.5 rounded-md cursor-pointer inline-flex items-center justify-center ${
                                  isCustomOpen
                                    ? 'text-white font-semibold'
                                    : 'bg-white/80 dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/40'
                                }`}
                                style={isCustomOpen ? { backgroundColor: palette.primaryHex } : undefined}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                              {isCustomOpen && (
                                <input
                                  type="number"
                                  min="5"
                                  max="360"
                                  value={r.intervalMinutes || 45}
                                  onChange={(e) =>
                                    handleIntervalChange(
                                      r.id,
                                      Math.max(5, parseInt(e.target.value || '30', 10))
                                    )
                                  }
                                  className="w-12 px-1 py-0.5 rounded bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/40 text-center font-mono tabular-nums text-[11px] focus:outline-none"
                                />
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {r.type === 'scheduled' && (
                        <div className="flex items-center justify-between text-[11px] text-[#415A77] dark:text-[#778DA9]">
                          <span>{tr("ساعت مشخص:")}</span>
                          <input
                            type="time"
                            dir="ltr"
                            value={r.scheduledTime || '23:00'}
                            onChange={(e) => handleTimeChange(r.id, e.target.value)}
                            className="w-[96px] px-2 py-0.5 rounded bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/40 font-mono tabular-nums text-[11px] text-center focus:outline-none"
                          />
                        </div>
                      )}

                      {/* Per-reminder Sound & Reaction Pose */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-[#2B405B]/55 text-[10.5px] text-[#415A77] dark:text-[#778DA9]">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateReminders(
                                reminders.map((item) =>
                                  item.id === r.id
                                    ? { ...item, soundEnabled: item.soundEnabled === false }
                                    : item
                                )
                              )
                            }
                            className={`px-2 py-0.5 rounded-lg border cursor-pointer ${
                              r.soundEnabled !== false
                                ? 'bg-white dark:bg-[#0D1B2A] border-[#778DA9]/25 dark:border-[#415A77]/45'
                                : 'bg-slate-200/60 dark:bg-[#0B1522] opacity-70 border-transparent'
                            }`}
                          >
                            {r.soundEnabled !== false ? tr("با صدا") : tr("بی‌صدا")}
                          </button>
                          {r.soundEnabled !== false && (
                            <select
                              value={r.soundType || settings.defaultSoundType || 'chime'}
                              onChange={(e) => {
                                const nextSound = e.target.value as SoundType;
                                onUpdateReminders(
                                  reminders.map((item) =>
                                    item.id === r.id ? { ...item, soundType: nextSound } : item
                                  )
                                );
                                soundEngine.playSoundByType(
                                  nextSound,
                                  settings.masterVolume,
                                  settings.customSoundDataUrl
                                );
                              }}
                              className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/45 text-[10.5px] focus:outline-none"
                            >
                              <option value="chime">{tr("زنگ ملایم")}</option>
                              <option value="piano">{tr("پیانو")}</option>
                              <option value="water">{tr("قطره آب")}</option>
                              <option value="gentle">{tr("زنگ تمرکز")}</option>
                              <option value="harp">{tr("چنگ")}</option>
                            </select>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <span>{tr("ژست واکنش:")}</span>
                          <select
                            value={r.pose || 'cheer'}
                            onChange={(e) => {
                              const nextPose = e.target.value as CharacterPose;
                              if (isLockedPose(nextPose)) {
                                goPro(tr("این حالت مخصوص نسخه‌ی پروئه."));
                                return;
                              }
                              onUpdateReminders(
                                reminders.map((item) =>
                                  item.id === r.id ? { ...item, pose: nextPose } : item
                                )
                              );
                            }}
                            className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#0D1B2A] border border-[#778DA9]/25 dark:border-[#415A77]/45 text-[10.5px] focus:outline-none"
                          >
                            {poses.map((p) => (
                              <option key={p.id} value={p.id} disabled={isLockedPose(p.id)}>
                                {isLockedPose(p.id) ? '🔒 ' : ''}
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Countdown Events */}
                <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-2.5">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#9E6270]" />
                    <span>{tr("رویدادها و ددلاین‌ها")}</span>
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newEventTitle}
                        onChange={(e) => setNewEventTitle(e.target.value)}
                        placeholder={tr("نام رویداد...")}
                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-xs focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newEventTitle.trim() || !newEventDate) return;
                          onUpdateEvents([
                            ...countdownEvents,
                            {
                              id: 'ev-' + Date.now(),
                              title: newEventTitle.trim(),
                              targetDate: newEventDate,
                            },
                          ]);
                          setNewEventTitle('');
                          setNewEventDate('');
                        }}
                        disabled={!newEventTitle.trim() || !newEventDate}
                        className="px-3.5 py-1.5 rounded-xl text-white text-xs font-medium cursor-pointer hover:opacity-90 disabled:opacity-50 shrink-0"
                        style={{ backgroundColor: '#9E6270' }}
                      >
                        {tr("ثبت")}
                      </button>
                    </div>
                    <JalaliDatePicker
                      value={newEventDate}
                      onChange={setNewEventDate}
                      accentColor="#9E6270"
                    />
                  </div>
                  {countdownEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/85 dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px]"
                    >
                      <span>
                        {ev.title} ·{' '}
                        <span className="tabular-nums text-[#415A77] dark:text-[#778DA9]">
                          {getLang() === 'fa'
                            ? formatJalaliDate(ev.targetDate, { withYear: true })
                            : ev.targetDate}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEvents(countdownEvents.filter((item) => item.id !== ev.id))
                        }
                        className="text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: DATA ONLY (NO PROFILE OR INSTALL CLUTTER) */}
            {activeTab === 'data' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-3">
                    <p className="font-semibold">{tr("پشتیبان‌گیری از داده‌ها")}</p>
                    <button
                      type="button"
                      onClick={onExportData}
                      className="w-full py-2 rounded-xl text-white font-medium flex items-center justify-center gap-1.5 shadow-sm cursor-pointer hover:opacity-90"
                      style={{ backgroundColor: palette.primaryHex }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{tr("ذخیره فایل JSON")}</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-3">
                    <p className="font-semibold">{tr("بازیابی داده‌ها")}</p>
                    <label className="w-full py-2 rounded-xl bg-white dark:bg-[#0D1B2A] hover:opacity-90 border border-[#778DA9]/30 dark:border-[#415A77]/50 font-medium flex items-center justify-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{tr("انتخاب فایل JSON")}</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {importStatus && (
                  <p className="text-center font-medium" style={{ color: palette.primaryHex }}>
                    {importStatus}
                  </p>
                )}

                <div className="pt-2 border-t border-[#778DA9]/20 dark:border-[#415A77]/40 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={onResetDefaults}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.settings.resetDefaults}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2 rounded-xl text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: palette.primaryHex }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{tr("ذخیره و بستن")}</span>
                  </button>
                </div>
              </div>
            )}
        </div>
        <div className="shrink-0 px-5 py-2 border-t border-slate-200/70 dark:border-[#2B405B]/50 text-center text-[10px] text-slate-400 dark:text-slate-500">
          {tr('ساخته شده توسط تیم زاویه صفر')}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
