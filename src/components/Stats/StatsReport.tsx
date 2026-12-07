import React, { useMemo, useState } from 'react';
import {
  Lock,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  BarChart3,
  Activity,
} from 'lucide-react';
import { DailyStats } from '../../types/reminders';
import { ThemePalette } from '../../services/themes';
import { isoDaysAgo, getTodayIsoDate } from '../../services/storage';
import { tr, getLang } from '../../services/lang';
import {
  dateToJalali,
  formatJalaliDate,
  getJalaliMonthDays,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  shiftJalaliMonth,
  toPersianDigits,
} from '../../services/jalali';

type MetricId =
  | 'tasksCompletedCount'
  | 'activeMinutes'
  | 'breaksCount'
  | 'waterCount'
  | 'eyeBreaksCount'
  | 'stretchCount'
  | 'focusMinutes';

const MINUTE_METRICS: MetricId[] = ['activeMinutes', 'focusMinutes'];

function formatMinutes(m: number): string {
  const v = Math.round(m);
  if (v >= 60) return tr('{h} ساعت و {m} دقیقه', { h: Math.floor(v / 60), m: v % 60 });
  return tr('{n} دقیقه', { n: v });
}

interface StatsReportProps {
  stats: DailyStats;
  history: DailyStats[];
  palette: ThemePalette;
}

/** Full report with up-and-down daily task trend, charts, and Jalali monthly calendar (Pro / 3-day trial). */
export const StatsReport: React.FC<StatsReportProps> = ({ stats, history, palette }) => {
  const [range, setRange] = useState<7 | 30 | 'month'>('month');
  const [metric, setMetric] = useState<MetricId>('tasksCompletedCount');
  const [chartType, setChartType] = useState<'line' | 'bar'>('line');
  const isFa = getLang() === 'fa';
  const locale = isFa ? 'fa-IR-u-ca-persian' : 'en-US';

  const todayIso = getTodayIsoDate();
  const todayJalali = useMemo(() => dateToJalali(todayIso), [todayIso]);
  const prevJalaliMonth = useMemo(
    () => shiftJalaliMonth(todayJalali.jy, todayJalali.jm, -1),
    [todayJalali.jy, todayJalali.jm]
  );
  const [viewMonth, setViewMonth] = useState<{ jy: number; jm: number }>({
    jy: todayJalali.jy,
    jm: todayJalali.jm,
  });
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);

  const statsMap = useMemo(() => {
    const map = new Map<string, DailyStats>();
    history.forEach((h) => map.set(h.date, h));
    if (stats && stats.date) map.set(stats.date, stats);
    return map;
  }, [history, stats]);

  const metrics: Array<{ id: MetricId; label: string }> = [
    { id: 'tasksCompletedCount', label: tr('تسک‌های روزانه') },
    { id: 'activeMinutes', label: tr('پشت سیستم') },
    { id: 'breaksCount', label: tr('استراحت') },
    { id: 'waterCount', label: tr('آب') },
    { id: 'eyeBreaksCount', label: tr('استراحت چشم') },
    { id: 'stretchCount', label: tr('تحرک') },
    { id: 'focusMinutes', label: tr('تمرکز') },
  ];

  const monthDays = useMemo(
    () => getJalaliMonthDays(viewMonth.jy, viewMonth.jm),
    [viewMonth.jy, viewMonth.jm]
  );

  const days = useMemo(() => {
    if (range === 'month') {
      return monthDays.map((md) => {
        const st = statsMap.get(md.isoDate);
        return { date: md.isoDate, jd: md.jd, value: Number(st?.[metric] ?? 0), stat: st };
      });
    }
    const out: Array<{ date: string; jd?: number; value: number; stat?: DailyStats }> = [];
    for (let i = range - 1; i >= 0; i--) {
      const date = isoDaysAgo(i);
      const st = statsMap.get(date);
      out.push({ date, value: Number(st?.[metric] ?? 0), stat: st });
    }
    return out;
  }, [statsMap, range, metric, monthDays]);

  const fmt = (v: number) =>
    MINUTE_METRICS.includes(metric)
      ? formatMinutes(v)
      : isFa
        ? toPersianDigits(Math.round(v))
        : String(Math.round(v));
  const total = days.reduce((a, d) => a + d.value, 0);
  const activeDays = days.filter((d) => d.value > 0);
  const avg = activeDays.length ? total / activeDays.length : 0;
  const best = days.reduce((a, d) => (d.value > a.value ? d : a), days[0]);
  const maxV = Math.max(1, ...days.map((d) => d.value));

  const formatShortDate = (isoDate: string) => {
    if (isFa) return formatJalaliDate(isoDate);
    return new Date(isoDate + 'T00:00:00').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  const W = 300;
  const H = 116;
  const top = 16;
  const bottom = 18;
  const slot = W / Math.max(1, days.length);
  const barW = Math.max(3, slot * (range === 7 ? 0.56 : 0.62));
  const chartH = H - top - bottom;

  const linePoints = useMemo(
    () =>
      days.map((d, i) => {
        const x = i * slot + slot / 2;
        const y = top + chartH - (d.value / maxV) * chartH;
        return { x, y, d };
      }),
    [days, slot, top, chartH, maxV]
  );

  const polylineStr = linePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaStr =
    linePoints.length > 0
      ? `M ${linePoints[0].x.toFixed(1)} ${(top + chartH).toFixed(1)} ` +
        linePoints.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') +
        ` L ${linePoints[linePoints.length - 1].x.toFixed(1)} ${(top + chartH).toFixed(1)} Z`
      : '';

  const dayLabel = (date: string, idx: number, jd?: number) => {
    if (range === 'month') {
      return idx % 5 === 0 || idx === days.length - 1
        ? isFa
          ? toPersianDigits(jd ?? idx + 1)
          : String(jd ?? idx + 1)
        : '';
    }
    const d = new Date(date + 'T00:00:00');
    if (range === 7) {
      if (isFa) return JALALI_WEEKDAYS_SHORT[dateToJalali(date).weekdayIndex];
      return d.toLocaleDateString(locale, { weekday: 'short' });
    }
    if (isFa) {
      const j = dateToJalali(date);
      return idx % 5 === 0 || idx === days.length - 1 ? toPersianDigits(j.jd) : '';
    }
    return idx % 5 === 0 || idx === days.length - 1
      ? d.toLocaleDateString(locale, { day: 'numeric' })
      : '';
  };

  const recent = [...days].reverse().filter((d) => d.stat).slice(0, 7);
  const firstWeekdayOffset = monthDays[0]?.weekdayIndex ?? 0;
  const selectedStat = statsMap.get(selectedIso);
  const isCurrentJalaliMonth =
    viewMonth.jy === todayJalali.jy && viewMonth.jm === todayJalali.jm;
  const isPrevJalaliMonth =
    viewMonth.jy === prevJalaliMonth.jy && viewMonth.jm === prevJalaliMonth.jm;

  return (
    <div className="pt-3 border-t border-slate-200/80 dark:border-[#2B405B]/60 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#415A77] dark:text-[#778DA9]">
          <TrendingUp className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
          <span>{tr('گزارش کامل')}</span>
        </div>

        <div className="flex items-center gap-1">
          <div className="flex gap-0.5 p-0.5 rounded-xl bg-slate-100/90 dark:bg-[#142235]">
            <button
              type="button"
              onClick={() => setChartType('line')}
              title={tr('نمودار خطی (بالا و پایین)')}
              className={`p-1 rounded-lg cursor-pointer border transition-colors ${
                chartType === 'line'
                  ? 'shadow-sm'
                  : 'border-transparent text-[#415A77] dark:text-[#778DA9]'
              }`}
              style={
                chartType === 'line'
                  ? {
                      color: palette.primaryHex,
                      backgroundColor: `${palette.primaryHex}18`,
                      borderColor: `${palette.primaryHex}45`,
                    }
                  : undefined
              }
            >
              <Activity className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setChartType('bar')}
              title={tr('نمودار ستونی')}
              className={`p-1 rounded-lg cursor-pointer border transition-colors ${
                chartType === 'bar'
                  ? 'shadow-sm'
                  : 'border-transparent text-[#415A77] dark:text-[#778DA9]'
              }`}
              style={
                chartType === 'bar'
                  ? {
                      color: palette.primaryHex,
                      backgroundColor: `${palette.primaryHex}18`,
                      borderColor: `${palette.primaryHex}45`,
                    }
                  : undefined
              }
            >
              <BarChart3 className="w-3 h-3" />
            </button>
          </div>

          <div className="flex gap-1 p-0.5 rounded-xl bg-slate-100/90 dark:bg-[#142235]">
            {(
              [
                { id: 7 as const, label: tr('{n} روز', { n: isFa ? '۷' : 7 }) },
                { id: 30 as const, label: tr('{n} روز', { n: isFa ? '۳۰' : 30 }) },
                { id: 'month' as const, label: tr('ماهانه (شمسی)') },
              ] as const
            ).map((r) => (
              <button
                key={String(r.id)}
                type="button"
                onClick={() => setRange(r.id)}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-medium cursor-pointer border transition-colors ${
                  range === r.id
                    ? 'shadow-sm font-semibold'
                    : 'border-transparent text-[#415A77] dark:text-[#778DA9]'
                }`}
                style={
                  range === r.id
                    ? {
                        color: palette.primaryHex,
                        backgroundColor: `${palette.primaryHex}18`,
                        borderColor: `${palette.primaryHex}45`,
                      }
                    : undefined
                }
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {metrics.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMetric(m.id);
              if (m.id === 'tasksCompletedCount') setChartType('line');
            }}
            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium border cursor-pointer transition-colors ${
              metric === m.id
                ? 'font-semibold shadow-sm'
                : 'bg-slate-50/90 dark:bg-[#132133]/85 border-slate-200/80 dark:border-[#2B405B]/70'
            }`}
            style={
              metric === m.id
                ? {
                    color: palette.primaryHex,
                    backgroundColor: `${palette.primaryHex}18`,
                    borderColor: `${palette.primaryHex}45`,
                  }
                : undefined
            }
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Jalali (Shamsi) Monthly Calendar View + Quick This Month / Last Month */}
      {range === 'month' && (
        <div className="rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewMonth((m) => shiftJalaliMonth(m.jy, m.jm, -1))}
                className="p-1 rounded-lg hover:bg-white dark:hover:bg-[#0D1B2A] cursor-pointer"
                title={tr('ماه قبل')}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-1">
                <CalendarDays className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
                <span>
                  {JALALI_MONTHS[viewMonth.jm - 1]} {toPersianDigits(viewMonth.jy)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewMonth((m) => shiftJalaliMonth(m.jy, m.jm, 1))}
                className="p-1 rounded-lg hover:bg-white dark:hover:bg-[#0D1B2A] cursor-pointer"
                title={tr('ماه بعد')}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => setViewMonth({ jy: todayJalali.jy, jm: todayJalali.jm })}
                className={`px-2 py-0.5 rounded-lg border cursor-pointer ${
                  isCurrentJalaliMonth
                    ? 'text-white border-transparent'
                    : 'bg-white/80 dark:bg-[#0D1B2A] border-slate-200/80 dark:border-[#2B405B]/70 text-[#415A77] dark:text-[#778DA9]'
                }`}
                style={isCurrentJalaliMonth ? { backgroundColor: palette.primaryHex } : undefined}
              >
                {tr('این ماه')}
              </button>
              <button
                type="button"
                onClick={() => setViewMonth(prevJalaliMonth)}
                className={`px-2 py-0.5 rounded-lg border cursor-pointer ${
                  isPrevJalaliMonth
                    ? 'text-white border-transparent'
                    : 'bg-white/80 dark:bg-[#0D1B2A] border-slate-200/80 dark:border-[#2B405B]/70 text-[#415A77] dark:text-[#778DA9]'
                }`}
                style={isPrevJalaliMonth ? { backgroundColor: palette.primaryHex } : undefined}
              >
                {tr('ماه قبل')}
              </button>
            </div>
          </div>

          <div dir="rtl" className="grid grid-cols-7 gap-1 text-center text-[9.5px] text-[#415A77] dark:text-[#778DA9]">
            {JALALI_WEEKDAYS_SHORT.map((wd) => (
              <div key={wd} className="font-semibold py-0.5">
                {wd}
              </div>
            ))}
            {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
              <div key={`empty-${i}`} />
            ))}
            {monthDays.map((md) => {
              const st = statsMap.get(md.isoDate);
              const val = Number(st?.[metric] ?? 0);
              const ratio = val > 0 ? Math.max(0.22, Math.min(1, val / maxV)) : 0;
              const isToday = md.isoDate === todayIso;
              const isSelected = md.isoDate === selectedIso;
              return (
                <button
                  key={md.isoDate}
                  type="button"
                  onClick={() => setSelectedIso(md.isoDate)}
                  title={`${formatJalaliDate(md.isoDate, { withYear: true })}: ${fmt(val)}`}
                  className={`h-6 rounded-lg text-[10px] font-medium flex items-center justify-center transition-all cursor-pointer border ${
                    isSelected
                      ? 'border-[#0D1B2A] dark:border-[#E0E1DD] font-bold'
                      : isToday
                        ? 'border-amber-500/80'
                        : 'border-transparent'
                  }`}
                  style={{
                    backgroundColor:
                      ratio > 0 ? palette.primaryHex : 'rgba(148,163,184,0.14)',
                    color: ratio > 0.45 ? '#FFFFFF' : undefined,
                    opacity: ratio > 0 ? 0.35 + ratio * 0.65 : 0.8,
                  }}
                >
                  {isFa ? toPersianDigits(md.jd) : md.jd}
                </button>
              );
            })}
          </div>

          <div className="px-2.5 py-1.5 rounded-xl bg-white/85 dark:bg-[#0D1B2A]/85 text-[10px] flex items-center justify-between gap-2">
            <span className="font-semibold">{formatJalaliDate(selectedIso, { withYear: true })}</span>
            <span className="text-[#415A77] dark:text-[#778DA9] tabular-nums">
              {selectedStat
                ? `${tr('{n} تسک', { n: selectedStat.tasksCompletedCount ?? 0 })} · ${formatMinutes(selectedStat.activeMinutes ?? 0)} · 💧${selectedStat.waterCount}`
                : tr('بدون فعالیت ثبت‌شده')}
            </span>
          </div>
        </div>
      )}

      {/* Dynamic Up-and-Down Line Chart OR Bar Chart */}
      <div
        dir="ltr"
        className="rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 p-1.5"
      >
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img">
          <defs>
            <linearGradient id="winoLineFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.primaryHex} stopOpacity="0.34" />
              <stop offset="100%" stopColor={palette.primaryHex} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <line
            x1="0"
            x2={W}
            y1={top + chartH * 0.5}
            y2={top + chartH * 0.5}
            stroke="#778DA9"
            strokeOpacity="0.16"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <line
            x1="0"
            x2={W}
            y1={top + chartH}
            y2={top + chartH}
            stroke="#778DA9"
            strokeOpacity="0.35"
            strokeWidth="1"
          />

          {chartType === 'line' ? (
            <>
              {areaStr && <path d={areaStr} fill="url(#winoLineFill)" />}
              {polylineStr && (
                <polyline
                  fill="none"
                  stroke={palette.primaryHex}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylineStr}
                />
              )}
              {linePoints.map(({ x, y, d }, i) => {
                const isToday = d.date === todayIso;
                const isSelected = d.date === selectedIso;
                const showDot = d.value > 0 || isToday || isSelected || range === 7;
                return (
                  <g
                    key={d.date}
                    onClick={() => setSelectedIso(d.date)}
                    className="cursor-pointer"
                  >
                    {showDot && (
                      <circle
                        cx={x}
                        cy={y}
                        r={isToday || isSelected ? 3.8 : range === 7 ? 3 : 2.2}
                        fill={isToday ? palette.secondaryHex : palette.primaryHex}
                        stroke="#FFFFFF"
                        strokeWidth="1"
                      >
                        <title>
                          {metric === 'tasksCompletedCount' && d.stat?.tasksTotalCount
                            ? `${formatShortDate(d.date)}: ${fmt(d.value)} / ${isFa ? toPersianDigits(d.stat.tasksTotalCount) : d.stat.tasksTotalCount}`
                            : `${formatShortDate(d.date)}: ${fmt(d.value)}`}
                        </title>
                      </circle>
                    )}
                    {range === 7 && d.value > 0 && (
                      <text
                        x={x}
                        y={y - 6}
                        textAnchor="middle"
                        fontSize="8.5"
                        fill="currentColor"
                        opacity="0.8"
                      >
                        {MINUTE_METRICS.includes(metric) ? Math.round(d.value) : d.value}
                      </text>
                    )}
                    <text
                      x={x}
                      y={H - 5}
                      textAnchor="middle"
                      fontSize="8.5"
                      fill="currentColor"
                      opacity="0.6"
                    >
                      {dayLabel(d.date, i, d.jd)}
                    </text>
                  </g>
                );
              })}
            </>
          ) : (
            days.map((d, i) => {
              const h = d.value > 0 ? Math.max(2, (d.value / maxV) * chartH) : 0;
              const x = i * slot + (slot - barW) / 2;
              const y = top + chartH - h;
              const isToday = d.date === todayIso;
              return (
                <g key={d.date} onClick={() => setSelectedIso(d.date)} className="cursor-pointer">
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={Math.min(4, barW / 2)}
                    fill={palette.primaryHex}
                    opacity={isToday ? 1 : 0.6}
                  >
                    <title>{`${formatShortDate(d.date)}: ${fmt(d.value)}`}</title>
                  </rect>
                  {range === 7 && d.value > 0 && (
                    <text
                      x={x + barW / 2}
                      y={y - 3}
                      textAnchor="middle"
                      fontSize="8.5"
                      fill="currentColor"
                      opacity="0.75"
                    >
                      {MINUTE_METRICS.includes(metric) ? Math.round(d.value) : d.value}
                    </text>
                  )}
                  <text
                    x={x + barW / 2}
                    y={H - 5}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="currentColor"
                    opacity="0.6"
                  >
                    {dayLabel(d.date, i, d.jd)}
                  </text>
                </g>
              );
            })
          )}
        </svg>
        {MINUTE_METRICS.includes(metric) && (
          <p className="text-[9.5px] text-center text-[#415A77] dark:text-[#778DA9] -mt-0.5">
            {tr('اعداد نمودار: دقیقه')}
          </p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="px-1.5 py-2 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70">
          <p className="text-[9.5px] text-[#415A77] dark:text-[#778DA9]">{tr('مجموع')}</p>
          <p className="text-[11px] font-semibold tabular-nums">{fmt(total)}</p>
        </div>
        <div className="px-1.5 py-2 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70">
          <p className="text-[9.5px] text-[#415A77] dark:text-[#778DA9]">{tr('میانگین روزانه')}</p>
          <p className="text-[11px] font-semibold tabular-nums">{fmt(avg)}</p>
        </div>
        <div className="px-1.5 py-2 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70">
          <p className="text-[9.5px] text-[#415A77] dark:text-[#778DA9]">{tr('بهترین روز')}</p>
          <p className="text-[11px] font-semibold tabular-nums">
            {best && best.value > 0 ? formatShortDate(best.date) : '—'}
          </p>
        </div>
      </div>

      {recent.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10.5px] font-semibold text-[#415A77] dark:text-[#778DA9]">
            {tr('سابقه‌ی روزها')}
          </p>
          {recent.map((d) => (
            <div
              key={d.date}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 text-[10.5px]"
            >
              <span className="font-medium shrink-0">{formatShortDate(d.date)}</span>
              <span className="text-[#415A77] dark:text-[#778DA9] truncate tabular-nums">
                {tr('{n} تسک', { n: d.stat?.tasksCompletedCount ?? 0 })} ·{' '}
                {formatMinutes(d.stat?.activeMinutes ?? 0)} ·{' '}
                {tr('{n} بار', { n: d.stat?.breaksCount ?? 0 })} · 💧{d.stat?.waterCount ?? 0}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface StatsReportLockedProps {
  palette: ThemePalette;
  onUpgrade: () => void;
}

/** What free users see instead of the full report. */
export const StatsReportLocked: React.FC<StatsReportLockedProps> = ({ onUpgrade }) => (
  <div className="pt-3 border-t border-slate-200/80 dark:border-[#2B405B]/70">
    <button
      type="button"
      onClick={onUpgrade}
      className="w-full text-start rounded-2xl border p-3 cursor-pointer transition-opacity hover:opacity-90"
      style={{
        background:
          'linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(217, 119, 6, 0.04), transparent)',
        borderColor: 'rgba(245, 158, 11, 0.35)',
      }}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400 mb-2">
        <Lock className="w-3.5 h-3.5" />
        <span>{tr('گزارش کامل و نمودار (پرو)')}</span>
      </div>
      <div dir="ltr" className="flex items-end gap-1.5 h-10 opacity-55 mb-2">
        {[45, 70, 38, 85, 60, 92, 55].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-md"
            style={{
              height: `${h}%`,
              background: 'linear-gradient(180deg, #F59E0B, #D97706)',
            }}
          />
        ))}
      </div>
      <p className="text-[10.5px] text-[#415A77] dark:text-[#778DA9]">
        {tr('نمودار ۷ روزه، ۳۰ روزه و گزارش ماهانه با تقویم شمسی رو ببین.')}
      </p>
    </button>
  </div>
);
