import React, { useState, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  dateToJalali,
  formatJalaliDate,
  getJalaliMonthDays,
  shiftJalaliMonth,
  toPersianDigits,
} from '../../services/jalali';
import { getLang } from '../../services/lang';

interface JalaliDatePickerProps {
  value: string; // YYYY-MM-DD (Gregorian ISO)
  onChange: (isoDate: string) => void;
  accentColor?: string;
}

export const JalaliDatePicker: React.FC<JalaliDatePickerProps> = ({
  value,
  onChange,
  accentColor = '#415A77',
}) => {
  const isFa = getLang() === 'fa';
  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const initialJalali = useMemo(
    () => dateToJalali(value || todayIso),
    [value, todayIso]
  );

  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<{ jy: number; jm: number }>({
    jy: initialJalali.jy,
    jm: initialJalali.jm,
  });

  if (!isFa) {
    return (
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-xs font-mono tabular-nums focus:outline-none"
      />
    );
  }

  const monthDays = getJalaliMonthDays(viewMonth.jy, viewMonth.jm);
  const firstWeekdayOffset = monthDays[0]?.weekdayIndex ?? 0;

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => {
          if (!open) {
            const j = dateToJalali(value || todayIso);
            setViewMonth({ jy: j.jy, jm: j.jm });
          }
          setOpen((v) => !v);
        }}
        className="w-full sm:w-auto inline-flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 text-xs cursor-pointer hover:opacity-90"
      >
        <span className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} />
          <span className="tabular-nums font-medium">
            {value ? formatJalaliDate(value, { withYear: true }) : 'انتخاب تاریخ شمسی'}
          </span>
        </span>
      </button>

      {open && (
        <div className="p-3 rounded-2xl bg-white dark:bg-[#0D1B2A] border border-slate-200/80 dark:border-[#2B405B]/70 shadow-sm space-y-2">
          {/* Month & Year Navigation */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftJalaliMonth(m.jy, m.jm, -1))}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#132133] cursor-pointer"
              title="ماه قبل"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth.jm}
                onChange={(e) =>
                  setViewMonth((m) => ({ ...m, jm: parseInt(e.target.value, 10) }))
                }
                className="px-2 py-0.5 rounded-lg bg-slate-50 dark:bg-[#132133] border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-semibold focus:outline-none"
              >
                {JALALI_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>

              <select
                value={viewMonth.jy}
                onChange={(e) =>
                  setViewMonth((m) => ({ ...m, jy: parseInt(e.target.value, 10) }))
                }
                className="px-2 py-0.5 rounded-lg bg-slate-50 dark:bg-[#132133] border border-slate-200/80 dark:border-[#2B405B]/70 text-[11px] font-semibold tabular-nums focus:outline-none"
              >
                {Array.from({ length: 8 }, (_, i) => initialJalali.jy - 1 + i).map((yr) => (
                  <option key={yr} value={yr}>
                    {toPersianDigits(yr)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftJalaliMonth(m.jy, m.jm, 1))}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#132133] cursor-pointer"
              title="ماه بعد"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Weekdays Row (Saturday -> Friday) */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-[#778DA9]">
            {JALALI_WEEKDAYS_SHORT.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-[10.5px]">
            {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
              <span key={`empty-${i}`} />
            ))}
            {monthDays.map((md) => {
              const isSelected = md.isoDate === value;
              const isToday = md.isoDate === todayIso;
              return (
                <button
                  key={md.isoDate}
                  type="button"
                  onClick={() => {
                    onChange(md.isoDate);
                    setOpen(false);
                  }}
                  className={`py-1 rounded-lg text-center tabular-nums cursor-pointer transition-colors ${
                    isSelected
                      ? 'text-white font-bold shadow-sm'
                      : isToday
                        ? 'font-bold bg-slate-100 dark:bg-[#132133]'
                        : 'hover:bg-slate-100 dark:hover:bg-[#132133]'
                  }`}
                  style={
                    isSelected
                      ? { backgroundColor: accentColor }
                      : isToday
                        ? { color: accentColor, boxShadow: `inset 0 0 0 1px ${accentColor}55` }
                        : undefined
                  }
                >
                  {toPersianDigits(md.jd)}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-[#2B405B]/60 text-[10.5px]">
            <button
              type="button"
              onClick={() => {
                const j = dateToJalali(todayIso);
                setViewMonth({ jy: j.jy, jm: j.jm });
                onChange(todayIso);
                setOpen(false);
              }}
              className="font-medium hover:underline cursor-pointer"
              style={{ color: accentColor }}
            >
              امروز ({formatJalaliDate(todayIso)})
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#778DA9] hover:underline cursor-pointer"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
