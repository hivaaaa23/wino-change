import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Clock, X, Sparkles, BookOpen } from 'lucide-react';
import { ReminderItem } from '../../types/reminders';
import { Language, getTranslation } from '../../services/i18n';
import { ThemePalette, THEME_PALETTES } from '../../services/themes';
import { tr, getDir, pickText } from '../../services/lang';

interface SpeechBubbleProps {
  reminder: ReminderItem | null;
  greeting?: string | null;
  language: Language;
  palette?: ThemePalette;
  onComplete: (id: string) => void;
  onSnooze: (id: string) => void;
  onDismiss: () => void;
  onStartStudy?: () => void;
  onOpenPro?: () => void;
}

export const SpeechBubble: React.FC<SpeechBubbleProps> = ({
  reminder,
  greeting,
  language,
  palette = THEME_PALETTES.deepSea,
  onComplete,
  onSnooze,
  onDismiss,
  onStartStudy,
  onOpenPro,
}) => {
  const t = getTranslation(language);
  const isRTL = getDir() === 'rtl';

  if (!reminder && !greeting) return null;

  const title = reminder ? pickText(reminder, 'title') : tr("پیام وینو");
  const message = reminder ? pickText(reminder, 'message') : greeting;
  const isProBubble = Boolean(reminder && reminder.id.startsWith('pro-'));

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.88, y: 8 }}
        transition={{ type: 'spring', stiffness: 380, damping: 26 }}
        dir={isRTL ? 'rtl' : 'ltr'}
        className="absolute bottom-full mb-2 right-0 w-72 z-40 select-none"
      >
        <div
          className={`relative bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-md rounded-2xl p-3.5 border ${palette.borderClass} text-[#0D1B2A] dark:text-[#E0E1DD]`}
          style={{ boxShadow: 'none' }}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 mb-1.5 pb-1.5 border-b border-slate-200/80 dark:border-[#2B405B]/60">
            <div
              className="flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: palette.primaryHex }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="truncate">{title}</span>
            </div>
            <button
              onClick={onDismiss}
              className="text-[#6F94C2] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] transition-colors p-0.5 cursor-pointer"
              aria-label={t.actions.dismiss}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Message Content */}
          <p className="text-xs leading-relaxed text-[#1B263B] dark:text-[#E0E1DD]/90 mb-2.5 font-normal">
            {message}
          </p>

          {/* Action Buttons */}
          {reminder && (
            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
              {isProBubble && onOpenPro ? (
                <button
                  type="button"
                  onClick={() => {
                    onDismiss();
                    onOpenPro();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-white rounded-lg shadow-sm transition-all cursor-pointer"
                  style={{ backgroundColor: palette.primaryHex }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{tr("مشاهده و فعال‌سازی پرو")}</span>
                </button>
              ) : (
                <>
                  {reminder.category === 'study-break' && onStartStudy && (
                    <button
                      type="button"
                      onClick={() => {
                        onStartStudy();
                        onComplete(reminder.id);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-white rounded-lg shadow-sm transition-all cursor-pointer"
                      style={{ backgroundColor: palette.secondaryHex }}
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>{tr("شروع مطالعه")}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSnooze(reminder.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1B263B] dark:text-[#E0E1DD] hover:bg-[#E0E1DD]/70 dark:hover:bg-[#1B263B] rounded-lg transition-colors cursor-pointer"
                  >
                    <Clock className="w-3 h-3 text-[#6F94C2]" />
                    <span>{t.actions.snooze}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onComplete(reminder.id)}
                    className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium text-white rounded-lg shadow-sm transition-all cursor-pointer"
                    style={{ backgroundColor: palette.primaryHex }}
                  >
                    <Check className="w-3 h-3" />
                    <span>{t.actions.complete}</span>
                  </button>
                </>
              )}
            </div>
          )}

          {/* Bubble Tail */}
          <div
            className={`absolute -bottom-2 right-16 w-4 h-4 bg-white/95 dark:bg-[#0B1522]/96 border-r border-b ${palette.borderClass} rotate-45`}
          />
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
