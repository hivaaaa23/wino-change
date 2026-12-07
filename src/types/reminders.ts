import { CharacterPose } from '../components/Character/CharacterFallback';

export type ReminderCategory =
  | 'eye-care'
  | 'hydration'
  | 'movement'
  | 'study-break'
  | 'sleep'
  | 'daily-routine'
  | 'custom';

export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type SoundType = 'chime' | 'water' | 'gentle' | 'bell' | 'harp' | 'piano' | 'custom';

export interface ReminderItem {
  id: string;
  category: ReminderCategory;
  title: string;
  titleFa: string;
  message: string;
  messageFa: string;
  enabled: boolean;

  // Timing configuration
  type: 'interval' | 'scheduled' | 'timer';
  intervalMinutes?: number; // for eye-care, hydration, movement
  scheduledTime?: string;   // 'HH:mm' for bedtime and daily routines
  targetDate?: string;      // optional YYYY-MM-DD for one-off dated reminders
  oneOff?: boolean;         // disable automatically after firing once
  daysOfWeek: DayOfWeek[];  // which days the reminder triggers

  // State
  lastTriggeredAt?: number;
  nextScheduledAt: number;
  snoozedUntil?: number;
  completedToday?: boolean;

  // Behavior
  soundEnabled: boolean;
  soundType?: SoundType;
  pose: CharacterPose;
}

export type MemoryEventKind = 'exam' | 'meeting' | 'study' | 'task' | 'event';

export interface MemoryEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD (local calendar date)
  time?: string; // HH:mm
  kind: MemoryEventKind;
  completed?: boolean;
  followedUp?: boolean;
  remindedOnDay?: boolean;
  createdAt: number;
}

export type TaskPriority = 'high' | 'medium' | 'low';

export interface DailyActivity {
  id: string;
  title: string;
  titleFa: string;
  time: string;
  category: ReminderCategory;
  priority?: TaskPriority;
  completed: boolean;
  completedAt?: number;
}

export interface QuickTimerItem {
  id: string;
  label: string;
  durationSeconds: number;
  remainingSeconds: number;
  running: boolean;
  createdAt: number;
}

export interface CountdownEvent {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
}

export interface PinnedShortcut {
  id: string;
  label: string;
  url: string;
}

export interface DailyStats {
  date: string; // YYYY-MM-DD
  waterCount: number;
  eyeBreaksCount: number;
  stretchCount: number;
  focusMinutes: number;
  completedCount: number;
  activeMinutes?: number; // minutes actually spent at the computer
  breaksCount?: number; // real breaks (away from the PC) + completed break reminders
  tasksCompletedCount?: number; // daily activities checked off by the user
  tasksTotalCount?: number; // total daily activities planned for that day
}

export type BuddyMode = 'normal' | 'quiet' | 'focus' | 'hidden';
