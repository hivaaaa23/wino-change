import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Clock, Coffee, Flame, Droplets, Eye, Footprints, BookOpen, BarChart3, Calendar, Share2 } from 'lucide-react';
import { DailyStats, CountdownEvent } from '../../types/reminders';
import { ThemePalette } from '../../services/themes';
import { tr, getDir, getLang } from '../../services/lang';
import { formatJalaliDate } from '../../services/jalali';
import { StatsReport, StatsReportLocked } from './StatsReport';
import { ShareReportCardModal } from './ShareReportCardModal';

interface DailySummaryModalProps {
  isOpen: boolean;
  isStudyBarActive?: boolean;
  onClose: () => void;
  stats: DailyStats;
  events: CountdownEvent[];
  palette: ThemePalette;
  streak?: number;
  /** سابقه‌ی آمار روزهای گذشته (برای نمودار پرو) */
  history?: DailyStats[];
  isPro?: boolean;
  onUpgrade?: () => void;
  dailyStudyGoalHours?: number;
}

export const DailySummaryModal: React.FC<DailySummaryModalProps> = ({
  isOpen,
  isStudyBarActive = false,
  onClose,
  stats,
  events,
  palette,
  streak = 0,
  history = [],
  isPro = false,
  onUpgrade,
  dailyStudyGoalHours = 6,
}) => {
  const [isShareOpen, setIsShareOpen] = useState(false);

  if (!isOpen) return null;

  const getDaysUntil = (dateStr: string) => {
    const target = new Date(dateStr + 'T00:00:00').getTime();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((target - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const upcomingEvents = events
    .map((ev) => ({ ...ev, daysLeft: getDaysUntil(ev.targetDate) }))
    .filter((ev) => ev.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 3);

  const am = stats.activeMinutes ?? 0;
  const sitting =
    am >= 60
      ? tr('{h} ساعت و {m} دقیقه', { h: Math.floor(am / 60), m: am % 60 })
      : tr('{n} دقیقه', { n: am });

  const todayDateLabel =
    getLang() === 'fa'
      ? formatJalaliDate(stats.date || new Date(), { withYear: true, withWeekday: true })
      : new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 10 }}
        dir={getDir()}
        className="fixed right-4 sm:right-[244px] bottom-4 w-[430px] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-262px)] max-h-[min(88vh,600px)] overflow-y-auto z-50 select-none rounded-3xl border bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-xl"
        style={{ borderColor: palette.borderHex }}
      >
        <div
          className={`text-[#0D1B2A] dark:text-[#E0E1DD] overflow-hidden`}
          style={{ boxShadow: 'none' }}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-[#2B405B]/60"
            style={{
              background: `linear-gradient(135deg, ${palette.primaryHex}18, ${palette.secondaryHex}0e, transparent)`,
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center border"
                style={{
                  color: palette.primaryHex,
                  backgroundColor: `${palette.primaryHex}18`,
                  borderColor: `${palette.primaryHex}35`,
                }}
              >
                <BarChart3 className="w-3.5 h-3.5" />
              </div>
              <span>{tr("خلاصه امروز")}</span>
              <span className="text-[10px] font-normal text-[#415A77] dark:text-[#778DA9]">
                · {todayDateLabel}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-xl text-[#778DA9] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] hover:bg-slate-200/70 dark:hover:bg-[#1B263B] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4">
          <div className="grid grid-cols-2 gap-2.5 text-xs mb-3">
            <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center border bg-[#4F6D8E]/12 border-[#4F6D8E]/30 text-[#4F6D8E] dark:text-[#8CA8C7]">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] text-[#415A77] dark:text-[#778DA9]">{tr("پشت سیستم")}</p>
                <p className="font-semibold tabular-nums">{sitting}</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center border bg-amber-500/12 border-amber-500/30 text-amber-600 dark:text-amber-400">
                <Coffee className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] text-[#415A77] dark:text-[#778DA9]">{tr("استراحت")}</p>
                <p className="font-semibold tabular-nums">{tr('{n} بار', { n: stats.breaksCount ?? 0 })}</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center border bg-sky-500/12 border-sky-500/30 text-sky-600 dark:text-sky-400">
                <Droplets className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] text-[#415A77] dark:text-[#778DA9]">{tr("آب")}</p>
                <p className="font-semibold tabular-nums">{stats.waterCount}</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center border bg-emerald-500/12 border-emerald-500/30 text-emerald-600 dark:text-emerald-400">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] text-[#415A77] dark:text-[#778DA9]">{tr("استراحت چشم")}</p>
                <p className="font-semibold tabular-nums">{stats.eyeBreaksCount}</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center border bg-orange-500/12 border-orange-500/30 text-orange-600 dark:text-orange-400">
                <Footprints className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] text-[#415A77] dark:text-[#778DA9]">{tr("تحرک")}</p>
                <p className="font-semibold tabular-nums">{stats.stretchCount}</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center border bg-[#6D688F]/12 border-[#6D688F]/30 text-[#6D688F] dark:text-[#A5A0C4]">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <p className="text-[10px] text-[#415A77] dark:text-[#778DA9]">{tr("تمرکز")}</p>
                <p className="font-semibold tabular-nums">{tr('{n} دقیقه', { n: stats.focusMinutes })}</p>
              </div>
            </div>
          </div>

          {/* Daily Study Goal Progress */}
          <div className="mb-3 p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-1.5">
            {(() => {
              const goalMins = Math.max(60, Math.round(dailyStudyGoalHours * 60));
              const doneMins = stats.focusMinutes || 0;
              const pct = Math.min(100, Math.round((doneMins / goalMins) * 100));
              const doneHrs = +(doneMins / 60).toFixed(1);
              return (
                <>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold">{tr('هدف مطالعه روزانه')}</span>
                    <span className="font-mono tabular-nums text-[10.5px]" style={{ color: palette.primaryHex }}>
                      {doneHrs} / {dailyStudyGoalHours} {tr('ساعت')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/90 dark:bg-[#1B263B] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: palette.primaryHex }}
                    />
                  </div>
                </>
              );
            })()}
          </div>

          {streak >= 2 && (
            <div className="mb-3 px-3 py-2 rounded-2xl border bg-orange-500/10 border-orange-500/30 text-orange-600 dark:text-orange-400 flex items-center gap-2 text-[11px] font-medium">
              <Flame className="w-3.5 h-3.5" />
              <span>{tr('{n} روز پشت‌سرهم استراحت‌هات منظم بوده', { n: streak })}</span>
            </div>
          )}

          {isPro ? (
            <div className="mb-3">
              <StatsReport stats={stats} history={history} palette={palette} />
            </div>
          ) : (
            <div className="mb-3">
              <StatsReportLocked palette={palette} onUpgrade={() => onUpgrade && onUpgrade()} />
            </div>
          )}

          {/* Shareable Progress Card Button (Available for all users) */}
          <div className="mb-3">
            <button
              type="button"
              onClick={() => setIsShareOpen(true)}
              className="w-full py-2 px-3 rounded-2xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500/18 text-amber-700 dark:text-amber-300 text-[11.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{tr('ساخت کارت گزارش (استوری / تلگرام)')}</span>
            </button>
          </div>

          {upcomingEvents.length > 0 && (
            <div className="pt-3 border-t border-slate-200/80 dark:border-[#2B405B]/60 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#415A77] dark:text-[#778DA9] mb-1">
                <Calendar className="w-3.5 h-3.5 text-[#9E6270]" />
                <span>{tr("رویدادهای پیش‌رو")}</span>
              </div>
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px]"
                >
                  <span className="truncate font-medium">{ev.title}</span>
                  <span className="font-semibold shrink-0 tabular-nums text-[#9E6270] dark:text-[#C08B97]">
                    {ev.daysLeft === 0 ? tr("امروز") : tr('{n} روز', { n: ev.daysLeft })}
                  </span>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>

        <ShareReportCardModal
          isOpen={isShareOpen}
          onClose={() => setIsShareOpen(false)}
          stats={stats}
          history={history}
          palette={palette}
          streak={streak}
        />
      </motion.div>
    </AnimatePresence>
  );
};
