import React from 'react';
import { motion } from 'motion/react';
import { Sprout, Sparkles } from 'lucide-react';
import { PomodoroVisualStyle } from '../../types/settings';
import { ThemePalette } from '../../services/themes';
import { toPersianDigits } from '../../services/jalali';
import { getLang } from '../../services/lang';

interface PomodoroVisualProps {
  styleType: PomodoroVisualStyle;
  progressPercent: number;
  phase: 'study' | 'break';
  formattedTime: string;
  isRunning: boolean;
  palette: ThemePalette;
  compact?: boolean;
}

export const PomodoroVisual: React.FC<PomodoroVisualProps> = ({
  styleType,
  progressPercent,
  phase,
  formattedTime,
  isRunning,
  palette,
  compact = false,
}) => {
  const clamped = Math.max(0, Math.min(100, progressPercent));
  const accent = phase === 'study' ? palette.primaryHex : '#D97706';
  const secondary = phase === 'study' ? palette.secondaryHex : '#F59E0B';
  const isFa = getLang() === 'fa';
  const pctText = `${isFa ? toPersianDigits(Math.round(clamped)) : Math.round(clamped)}٪`;

  if (compact) {
    if (styleType === 'ring') {
      const r = 10;
      const c = 2 * Math.PI * r;
      const offset = c - (clamped / 100) * c;
      return (
        <div className="relative w-6 h-6 shrink-0 flex items-center justify-center">
          <svg className="w-6 h-6 -rotate-90" viewBox="0 0 26 26">
            <circle cx="13" cy="13" r={r} fill="none" stroke="rgba(119,141,169,0.28)" strokeWidth="2.5" />
            <circle
              cx="13"
              cy="13"
              r={r}
              fill="none"
              stroke={accent}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={offset}
              className="transition-all duration-500"
            />
          </svg>
          <span className="absolute text-[7.5px] font-bold tabular-nums" style={{ color: accent }}>
            {Math.round(clamped)}
          </span>
        </div>
      );
    }

    if (styleType === 'liquid') {
      return (
        <div
          className="relative w-5 h-6 rounded-lg overflow-hidden border border-[#778DA9]/35 bg-white/60 dark:bg-[#0D1B2A]/80 shrink-0"
          title={`${Math.round(clamped)}%`}
        >
          <motion.div
            className="absolute bottom-0 inset-x-0 transition-all duration-500"
            animate={isRunning ? { y: [0, -1, 0] } : undefined}
            transition={{ repeat: Infinity, duration: 1.8, ease: 'easeInOut' }}
            style={{
              height: `${Math.max(10, clamped)}%`,
              background: `linear-gradient(180deg, ${secondary}, ${accent})`,
            }}
          />
        </div>
      );
    }

    if (styleType === 'blocks') {
      const filled = Math.round((clamped / 100) * 5);
      return (
        <div className="flex items-center gap-0.5 shrink-0" dir="ltr">
          {[0, 1, 2, 3, 4].map((idx) => (
            <span
              key={idx}
              className={`w-1.5 h-3.5 rounded-sm transition-all duration-300 ${
                idx < filled ? '' : 'bg-[#778DA9]/25'
              }`}
              style={idx < filled ? { backgroundColor: accent } : undefined}
            />
          ))}
        </div>
      );
    }

    if (styleType === 'plant') {
      return (
        <div className="relative flex items-center gap-1 shrink-0">
          <Sprout
            className="w-3.5 h-3.5 transition-transform duration-500"
            style={{
              color: accent,
              transform: `scale(${0.8 + (clamped / 100) * 0.35})`,
            }}
          />
          <div className="w-7 h-1.5 rounded-full bg-[#778DA9]/25 overflow-hidden">
            <div
              className="h-full transition-all duration-500 rounded-full"
              style={{ width: `${clamped}%`, backgroundColor: accent }}
            />
          </div>
        </div>
      );
    }

    // classic compact strip
    return (
      <div className="w-8 h-1.5 rounded-full bg-[#778DA9]/25 overflow-hidden shrink-0">
        <div
          className="h-full transition-all duration-500 rounded-full"
          style={{ width: `${clamped}%`, backgroundColor: accent }}
        />
      </div>
    );
  }

  // Expanded view inside StudyTimerPanel
  if (styleType === 'liquid') {
    const fillY = 100 - clamped;
    return (
      <div className="flex flex-col items-center gap-1.5 py-1">
        <div
          className="relative w-28 h-28 rounded-full overflow-hidden border-2 flex flex-col items-center justify-center bg-white/80 dark:bg-[#0D1B2A]/90 shadow-inner"
          style={{
            borderColor: `${accent}66`,
            boxShadow: `0 0 24px ${accent}25`,
          }}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="winoLiquidGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={secondary} stopOpacity="0.88" />
                <stop offset="100%" stopColor={accent} stopOpacity="0.96" />
              </linearGradient>
            </defs>
            <motion.path
              animate={
                isRunning
                  ? {
                      d: [
                        `M0 ${fillY} Q25 ${fillY - 5} 50 ${fillY} T100 ${fillY} L100 105 L0 105 Z`,
                        `M0 ${fillY} Q25 ${fillY + 5} 50 ${fillY} T100 ${fillY} L100 105 L0 105 Z`,
                        `M0 ${fillY} Q25 ${fillY - 5} 50 ${fillY} T100 ${fillY} L100 105 L0 105 Z`,
                      ],
                    }
                  : {
                      d: `M0 ${fillY} Q25 ${fillY - 2} 50 ${fillY} T100 ${fillY} L100 105 L0 105 Z`,
                    }
              }
              transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
              fill="url(#winoLiquidGrad)"
            />
          </svg>
          <div className="relative z-10 text-center">
            <div
              dir="ltr"
              className={`font-mono tabular-nums text-xl font-bold tracking-tight ${
                clamped > 54 ? 'text-white drop-shadow' : 'text-[#0D1B2A] dark:text-[#E0E1DD]'
              }`}
            >
              {formattedTime}
            </div>
            <div
              className={`text-[10px] font-semibold ${
                clamped > 54 ? 'text-white/90' : 'text-[#415A77] dark:text-[#778DA9]'
              }`}
            >
              {pctText}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (styleType === 'ring') {
    const r = 46;
    const c = 2 * Math.PI * r;
    const offset = c - (clamped / 100) * c;
    return (
      <div className="flex flex-col items-center py-1">
        <div className="relative w-28 h-28 flex items-center justify-center">
          <svg className="w-28 h-28 -rotate-90" viewBox="0 0 110 110">
            <circle
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke="rgba(119, 141, 169, 0.22)"
              strokeWidth="8"
            />
            <circle
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke={accent}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={offset}
              className="transition-all duration-500"
              style={{ filter: `drop-shadow(0 0 6px ${accent}66)` }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              dir="ltr"
              className="font-mono tabular-nums text-xl font-semibold tracking-tight text-[#0D1B2A] dark:text-[#E0E1DD]"
            >
              {formattedTime}
            </span>
            <span className="text-[10px] font-semibold" style={{ color: accent }}>
              {pctText}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (styleType === 'blocks') {
    const totalBlocks = 10;
    const filledBlocks = Math.floor((clamped / 100) * totalBlocks);
    return (
      <div className="space-y-2 py-1">
        <div
          dir="ltr"
          className="font-mono tabular-nums text-3xl font-light tracking-tight text-[#0D1B2A] dark:text-[#E0E1DD]"
        >
          {formattedTime}
        </div>
        <div className="grid grid-cols-10 gap-1 px-1" dir="ltr">
          {Array.from({ length: totalBlocks }).map((_, i) => {
            const active = i < filledBlocks;
            const current = i === filledBlocks && isRunning;
            return (
              <motion.div
                key={i}
                animate={current ? { opacity: [0.45, 1, 0.45] } : { opacity: 1 }}
                transition={{ repeat: Infinity, duration: 1.2 }}
                className={`h-3.5 rounded-md transition-all duration-300 ${
                  active ? '' : current ? 'border' : 'bg-[#778DA9]/20'
                }`}
                style={
                  active
                    ? { backgroundColor: accent, boxShadow: `0 0 8px ${accent}55` }
                    : current
                      ? { backgroundColor: `${secondary}55`, borderColor: accent }
                      : undefined
                }
              />
            );
          })}
        </div>
      </div>
    );
  }

  if (styleType === 'plant') {
    const stemHeight = 14 + (clamped / 100) * 32;
    const leafScale = 0.4 + (clamped / 100) * 0.85;
    return (
      <div className="flex flex-col items-center gap-1 py-1">
        <div
          className="relative w-full h-24 rounded-2xl overflow-hidden border flex items-center justify-between px-4 bg-gradient-to-b from-emerald-50/70 to-amber-50/40 dark:from-[#0D1B2A]/90 dark:to-[#132538]/90"
          style={{ borderColor: `${accent}44` }}
        >
          <div className="text-start z-10">
            <div
              dir="ltr"
              className="font-mono tabular-nums text-2xl font-semibold tracking-tight text-[#0D1B2A] dark:text-[#E0E1DD]"
            >
              {formattedTime}
            </div>
            <div className="text-[10.5px] font-medium flex items-center gap-1" style={{ color: accent }}>
              <Sparkles className="w-3 h-3" />
              <span>{pctText}</span>
            </div>
          </div>

          <svg viewBox="0 0 80 70" className="w-20 h-20 shrink-0">
            <rect x="14" y="56" width="52" height="10" rx="5" fill="#9C7A54" opacity="0.45" />
            <line
              x1="40"
              y1="58"
              x2="40"
              y2={58 - stemHeight}
              stroke="#10B981"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {clamped >= 15 && (
              <ellipse
                cx="31"
                cy={52 - stemHeight * 0.45}
                rx={8 * leafScale}
                ry={4.2 * leafScale}
                transform={`rotate(-28 31 ${52 - stemHeight * 0.45})`}
                fill="#34D399"
              />
            )}
            {clamped >= 40 && (
              <ellipse
                cx="49"
                cy={48 - stemHeight * 0.65}
                rx={8.5 * leafScale}
                ry={4.4 * leafScale}
                transform={`rotate(26 49 ${48 - stemHeight * 0.65})`}
                fill="#10B981"
              />
            )}
            {clamped >= 75 && (
              <circle
                cx="40"
                cy={56 - stemHeight}
                r={5.5}
                fill={clamped >= 98 ? '#F59E0B' : accent}
              />
            )}
          </svg>
        </div>
      </div>
    );
  }

  // classic expanded
  return (
    <div className="space-y-2 py-0.5">
      <div
        dir="ltr"
        className="font-mono tabular-nums text-3xl font-light tracking-tight text-[#0D1B2A] dark:text-[#E0E1DD]"
      >
        {formattedTime}
      </div>
      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#1B263B] overflow-hidden">
        <div
          className="h-full transition-all duration-300 rounded-full"
          style={{ width: `${clamped}%`, backgroundColor: accent }}
        />
      </div>
    </div>
  );
};
