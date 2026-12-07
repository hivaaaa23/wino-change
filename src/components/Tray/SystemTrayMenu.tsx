import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Eye,
  EyeOff,
  VolumeX,
  Volume2,
  Clock,
  Settings as SettingsIcon,
  LogOut,
  Target,
  Sparkles,
  RotateCcw,
  BellOff,
  MousePointerClick,
  Wind,
  BarChart3,
} from 'lucide-react';
import { BuddyMode } from '../../types/reminders';
import { Language, getTranslation } from '../../services/i18n';
import { ThemePalette, THEME_PALETTES } from '../../services/themes';
import { tr, getDir } from '../../services/lang';

interface SystemTrayMenuProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  currentMode: BuddyMode;
  characterVisible: boolean;
  smartDndActive?: boolean;
  clickThroughEnabled?: boolean;
  palette?: ThemePalette;
  onToggleVisibility: () => void;
  onSetMode: (mode: BuddyMode) => void;
  onToggleSmartDnd?: () => void;
  onToggleClickThrough?: () => void;
  onOpenBreathing?: () => void;
  onOpenSummary?: () => void;
  onOpenSettings: () => void;
  onOpenUpcoming: () => void;
  onResetPosition?: () => void;
  onExit: () => void;
}

export const SystemTrayMenu: React.FC<SystemTrayMenuProps> = ({
  isOpen,
  onClose,
  language,
  currentMode,
  characterVisible,
  smartDndActive = false,
  clickThroughEnabled = false,
  palette = THEME_PALETTES.deepSea,
  onToggleVisibility,
  onSetMode,
  onToggleSmartDnd,
  onToggleClickThrough,
  onOpenBreathing,
  onOpenSummary,
  onOpenSettings,
  onOpenUpcoming,
  onResetPosition,
  onExit,
}) => {
  const t = getTranslation(language);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div data-solid className="fixed inset-0 z-50" onClick={onClose}>
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          dir={getDir()}
          className={`absolute bottom-14 right-6 w-60 bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-xl rounded-2xl shadow-none border ${palette.borderClass} text-[#0D1B2A] dark:text-[#E0E1DD] text-xs select-none overflow-hidden`}
        >
          {/* Header */}
          <div
            className="px-3.5 py-2.5 border-b border-slate-200/80 dark:border-[#2B405B]/60 flex items-center justify-between"
            style={{
              background: `linear-gradient(135deg, ${palette.primaryHex}18, ${palette.secondaryHex}0e, transparent)`,
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold" style={{ color: palette.primaryHex }}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.tray.title}</span>
            </div>
            <span className="text-[10px] font-medium text-[#778DA9]">
              {t.modes[currentMode]}
            </span>
          </div>

          {/* Menu Items */}
          <div className="space-y-0.5 p-2">
            {onResetPosition && (
              <button
                onClick={() => {
                  onResetPosition();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-sky-500" />
                <span>{tr("جایگاه اصلی کاراکتر")}</span>
              </button>
            )}

            <button
              onClick={() => {
                onToggleVisibility();
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
            >
              {characterVisible ? (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  <span>{t.actions.hideBuddy}</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{t.actions.showBuddy}</span>
                </>
              )}
            </button>

            <button
              onClick={() => {
                onOpenUpcoming();
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-[#4F6D8E] dark:text-[#8CA8C7]" />
              <span>{tr("پنل کاراکتر")}</span>
            </button>

            {onToggleSmartDnd && (
              <button
                onClick={() => {
                  onToggleSmartDnd();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <BellOff className="w-3.5 h-3.5 text-amber-500" />
                  <span>{tr("حالت جلسه")}</span>
                </div>
                {smartDndActive && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                    {tr("فعال")}
                  </span>
                )}
              </button>
            )}

            {onToggleClickThrough && (
              <button
                onClick={() => {
                  onToggleClickThrough();
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <MousePointerClick
                    className={`w-3.5 h-3.5 ${clickThroughEnabled ? 'text-[#9E6270]' : 'text-[#9E6270]/75'}`}
                  />
                  <span>{tr("عبور موس")}</span>
                </div>
                {clickThroughEnabled && (
                  <span className="text-[10px] font-medium text-[#9E6270]">{tr("فعال")}</span>
                )}
              </button>
            )}

            <button
              onClick={() => {
                onSetMode(currentMode === 'quiet' ? 'normal' : 'quiet');
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
            >
              {currentMode === 'quiet' ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#6D688F] dark:text-[#9792B5]" />
                  <span>{tr("خروج از بی‌صدا")}</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#6D688F]/80 dark:text-[#9792B5]" />
                  <span>{t.modes.quiet}</span>
                </>
              )}
            </button>

            <button
              onClick={() => {
                onSetMode(currentMode === 'focus' ? 'normal' : 'focus');
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 text-orange-500" />
              <span>{t.modes.focus}</span>
            </button>

            {(onOpenBreathing || onOpenSummary) && (
              <div className="my-1 border-t border-slate-200/80 dark:border-[#2B405B]/60" />
            )}

            {onOpenBreathing && (
              <button
                onClick={() => {
                  onOpenBreathing();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
              >
                <Wind className="w-3.5 h-3.5 text-teal-500" />
                <span>{tr("تنفس ۳۰ ثانیه‌ای")}</span>
              </button>
            )}

            {onOpenSummary && (
              <button
                onClick={() => {
                  onOpenSummary();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#6D688F] dark:text-[#A5A0C4]" />
                <span>{tr("خلاصه امروز")}</span>
              </button>
            )}

            <div className="my-1 border-t border-slate-200/80 dark:border-[#2B405B]/60" />

            <button
              onClick={() => {
                onOpenSettings();
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-[#132133] transition-colors cursor-pointer"
            >
              <SettingsIcon className="w-3.5 h-3.5 text-amber-500" />
              <span>{t.actions.settings}</span>
            </button>

            <div className="my-1 border-t border-slate-200/80 dark:border-[#2B405B]/60" />

            <button
              onClick={() => {
                onExit();
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.tray.exit}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
