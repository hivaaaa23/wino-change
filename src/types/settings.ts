import {
  BuddyMode,
  ReminderItem,
  DailyActivity,
  QuickTimerItem,
  CountdownEvent,
  PinnedShortcut,
  DailyStats,
  SoundType,
  MemoryEventItem,
} from './reminders';

export type ThemePreset = 'deepSea' | 'slate' | 'sky' | 'amber' | 'violet' | 'rose';
export type ColorMode = 'auto' | 'light' | 'dark';
export type PersonalityTone = 'friendly' | 'minimal' | 'energetic';
export type AgeProfile = 'teen' | 'student' | 'adult';
export type LightingMood = 'studio' | 'daylight' | 'warm' | 'night';
export type AmbientSoundType = 'none' | 'rain' | 'cafe' | 'whitenoise';
export type PomodoroVisualStyle = 'classic' | 'liquid' | 'ring' | 'blocks' | 'plant';

export interface CustomModelMapping {
  pose: string;
  fileName: string;
  modelId: string;
}

export interface ModelTransformSettings {
  rotationY: number; // -180 to 180 degrees
  zoomMultiplier: number; // 0.6 to 1.6
  brightness: number; // 0.6 to 1.6
}

export interface AppSettings {
  // General & Window
  launchOnStartup: boolean;
  alwaysOnTop: boolean;
  startMinimized: boolean;
  characterVisible: boolean;
  appearOnlyOnReminder?: boolean;
  characterPosition: { x: number; y: number };
  characterScale: number; // 0.75 to 1.4
  characterOpacity: number; // 0.35 to 1.0
  language: 'en' | 'fa';
  edgeSnapping: boolean;
  clickThroughEnabled: boolean;
  hoverAutoFade: boolean;
  globalHotkey: string;
  preferredDisplayId?: number;

  // Appearance & Theme
  themePreset: ThemePreset;
  customAccentColor?: string;
  colorMode: ColorMode;
  personalityTone: PersonalityTone;
  ageProfile?: AgeProfile;
  lightingMood: LightingMood;

  // Living Character Behavior
  followCursor: boolean;
  idleVariety: boolean;
  doubleClickReaction: boolean;
  typingReaction?: boolean;
  autoSleepEnabled?: boolean; // Wino falls asleep when the computer is untouched for a while
  autoSleepMinutes?: number;
  occasionEffects?: boolean; // Iranian occasion props (watermelon on Yalda, sabzeh on Nowruz, confetti)
  accessoriesUnlocked?: string[]; // rewards earned with streaks / pomodoros
  accessoriesEquipped?: string[];
  totalPomodoros?: number;

  // Windows Smart Awareness
  smartIdleDetection: boolean;
  batteryAlertsEnabled: boolean;
  batteryAlertThreshold?: number; // 10 to 95 percent
  smartDndActive: boolean;
  autoQuietFullscreen: boolean; // auto-silence + hide when a fullscreen app (movie/game) is running
  smartAppReaction?: boolean; // gentle reaction to active Windows app (coding/study vs social)
  breakStreak: number; // consecutive days with regular breaks
  lastStreakDate: string; // YYYY-MM-DD of last streak update

  // Study Goal, Task Board & Winar Coins
  dailyStudyGoalHours?: number; // 1 to 14 hours
  lastGoalRewardDate?: string; // YYYY-MM-DD
  winarCoins?: number; // earned currency for Winar shop
  winarRewardedDate?: string; // YYYY-MM-DD
  winarRewardedTaskIds?: string[]; // task IDs that already granted today's Winar reward
  taskBoardVisible?: boolean; // floating task board behind/beside Wino
  syncThemeWithOutfit?: boolean; // keep opened windows harmonized with Wino coat color

  // Modes & Notifications
  currentMode: BuddyMode;
  notificationsGlobalEnabled: boolean;
  snoozeDurationMinutes: number;
  notificationSoundsEnabled: boolean;
  defaultSoundType: SoundType;
  customSoundDataUrl?: string;
  customSoundName?: string;
  masterVolume: number; // 0 to 1
  speechBubbleEnabled: boolean;
  speechBubbleDurationSeconds: number;

  // Study Timer & Ambient Sound
  studyDurationMinutes: number;
  breakDurationMinutes: number;
  studyTimerRunning: boolean;
  studyTimeRemainingSeconds: number;
  studyPhase: 'study' | 'break';
  ambientSound: AmbientSoundType;
  ambientVolume: number;
  pomodoroVisualStyle?: PomodoroVisualStyle;

  // 3D Studio Customization
  modelTransforms: ModelTransformSettings;
  customModelAssignments: Record<string, { modelId: string; fileName: string }>;
  characterHueDeg?: number; // -180..180 degree live GPU hue shift (0 = original blue GLB, -108 = emerald green)
}

export interface BehaviorProfile {
  categorySnoozes: Record<string, number>;
  categoryCompletes: Record<string, number>;
  preferredActiveHours: Record<string, number>;
  lastAdaptiveNoteAt?: number;
}

export interface StoredData {
  version: number;
  settings: AppSettings;
  reminders: ReminderItem[];
  dailyActivities: DailyActivity[];
  pinnedFocusTaskId?: string | null;
  quickTimers: QuickTimerItem[];
  countdownEvents: CountdownEvent[];
  memoryEvents?: MemoryEventItem[];
  behaviorProfile?: BehaviorProfile;
  pinnedShortcuts: PinnedShortcut[];
  microGoal: string;
  scratchpad: string;
  dailyStats: DailyStats;
  /** آمار روزهای گذشته (برای گزارش و نمودار پرو) */
  statsHistory: DailyStats[];
  history: Array<{
    id: string;
    reminderId: string;
    title: string;
    timestamp: number;
    action: 'completed' | 'snoozed' | 'dismissed';
  }>;
}
