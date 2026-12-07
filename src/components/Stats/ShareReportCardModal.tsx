import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download, Copy, Check, Share2, Sparkles } from 'lucide-react';
import { DailyStats } from '../../types/reminders';
import { ThemePalette } from '../../services/themes';
import { tr, getDir, getLang } from '../../services/lang';
import { getTodayIsoDate } from '../../services/storage';
import {
  dateToJalali,
  formatJalaliDate,
  JALALI_MONTHS,
  toPersianDigits,
} from '../../services/jalali';

interface ShareReportCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: DailyStats;
  history: DailyStats[];
  palette: ThemePalette;
  streak: number;
}

type CardScope = 'month' | 'today';
type CardAspect = 'post' | 'story';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export const ShareReportCardModal: React.FC<ShareReportCardModalProps> = ({
  isOpen,
  onClose,
  stats,
  history,
  palette,
  streak,
}) => {
  const isFa = getLang() === 'fa';
  const [scope, setScope] = useState<CardScope>('month');
  const [aspect, setAspect] = useState<CardAspect>('post');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const summary = useMemo(() => {
    const todayIso = stats.date || getTodayIsoDate();
    const todayJ = dateToJalali(todayIso);
    const map = new Map<string, DailyStats>();
    for (const h of history) {
      if (h?.date) map.set(h.date, h);
    }
    map.set(todayIso, stats);

    const allDays = Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
    const monthDays = allDays.filter((d) => {
      const dj = dateToJalali(d.date);
      return dj.jy === todayJ.jy && dj.jm === todayJ.jm;
    });

    const sourceList = scope === 'month' ? monthDays : [stats];
    const focusMinutes = sourceList.reduce((acc, d) => acc + (d.focusMinutes || 0), 0);
    const tasksDone = sourceList.reduce((acc, d) => acc + (d.tasksCompletedCount || 0), 0);
    const water = sourceList.reduce((acc, d) => acc + (d.waterCount || 0), 0);
    const breaks = sourceList.reduce(
      (acc, d) => acc + (d.eyeBreaksCount || 0) + (d.stretchCount || 0) + (d.breaksCount || 0),
      0
    );
    const activeDays = monthDays.filter(
      (d) =>
        (d.focusMinutes || 0) + (d.tasksCompletedCount || 0) + (d.waterCount || 0) + (d.breaksCount || 0) >
        0
    ).length;

    const recentBars = allDays.slice(-10).map((d) => (d.tasksCompletedCount || 0) * 15 + (d.focusMinutes || 0));

    const monthTitle = isFa
      ? `${JALALI_MONTHS[todayJ.jm - 1]} ${toPersianDigits(todayJ.jy)}`
      : `${JALALI_MONTHS[todayJ.jm - 1]} ${todayJ.jy}`;
    const todayTitle = isFa
      ? formatJalaliDate(todayIso, { withYear: true, withWeekday: true })
      : todayIso;

    return {
      focusMinutes,
      tasksDone,
      water,
      breaks,
      activeDays: Math.max(activeDays, focusMinutes + tasksDone > 0 ? 1 : 0),
      recentBars,
      periodLabel: scope === 'month' ? monthTitle : todayTitle,
    };
  }, [stats, history, scope, isFa]);

  useEffect(() => {
    if (!isOpen) return;
    const W = 1080;
    const H = aspect === 'story' ? 1920 : 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background mesh
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, palette.deepHex || '#0D1B2A');
    bgGrad.addColorStop(0.55, '#0F2237');
    bgGrad.addColorStop(1, '#08111C');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle glowing orbs
    const orb1 = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 520);
    orb1.addColorStop(0, `${palette.primaryHex}55`);
    orb1.addColorStop(1, 'transparent');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, W, H);

    const orb2 = ctx.createRadialGradient(W * 0.14, H * 0.82, 20, W * 0.14, H * 0.82, 480);
    orb2.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    orb2.addColorStop(1, 'transparent');
    ctx.fillStyle = orb2;
    ctx.fillRect(0, 0, W, H);

    const padX = 88;
    const topPad = aspect === 'story' ? 160 : 96;
    const fontFamily = '"Vazirmatn", "Segoe UI", Tahoma, sans-serif';
    const numFmt = (n: number) => (isFa ? toPersianDigits(Math.round(n)) : String(Math.round(n)));

    // Header badge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    roundRectPath(ctx, padX, topPad, W - padX * 2, 112, 32);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 38px ${fontFamily}`;
    ctx.fillText('WINO', padX + 36, topPad + 56);

    ctx.fillStyle = palette.secondaryHex || '#93C5FD';
    ctx.font = `500 26px ${fontFamily}`;
    ctx.fillText('3D Desktop Companion', padX + 160, topPad + 56);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#FCD34D';
    ctx.font = `600 30px ${fontFamily}`;
    ctx.fillText(summary.periodLabel, W - padX - 36, topPad + 56);

    // Main title
    const titleY = topPad + 195;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 56px ${fontFamily}`;
    const headline =
      scope === 'month'
        ? isFa
          ? 'کارنامه تمرکز و سلامت ماهانه'
          : 'Monthly Focus & Health Card'
        : isFa
          ? 'گزارش پیشرفت امروز من'
          : "Today's Focus Report";
    ctx.fillText(headline, W - padX, titleY);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    ctx.font = `500 30px ${fontFamily}`;
    const subline = isFa
      ? `${numFmt(summary.activeDays)} روز فعال با حضور وینو کنار میز کار`
      : `${numFmt(summary.activeDays)} active days with Wino`;
    ctx.fillText(subline, W - padX, titleY + 62);

    // Hero 2x2 Stat Grid
    const gridTop = titleY + 135;
    const gap = 28;
    const cardW = (W - padX * 2 - gap) / 2;
    const cardH = aspect === 'story' ? 275 : 230;

    const focusHours = Math.floor(summary.focusMinutes / 60);
    const focusRemMins = Math.round(summary.focusMinutes % 60);
    const focusDisplay = isFa
      ? focusHours > 0
        ? `${numFmt(focusHours)} ساعت و ${numFmt(focusRemMins)} د`
        : `${numFmt(focusRemMins)} دقیقه`
      : focusHours > 0
        ? `${focusHours}h ${focusRemMins}m`
        : `${focusRemMins}m`;

    const tiles = [
      {
        label: isFa ? 'زمان تمرکز' : 'Focus Time',
        value: focusDisplay,
        accent: '#A78BFA',
        bg: 'rgba(139, 92, 246, 0.16)',
      },
      {
        label: isFa ? 'کارهای انجام‌شده' : 'Tasks Completed',
        value: isFa ? `${numFmt(summary.tasksDone)} کار` : `${summary.tasksDone} tasks`,
        accent: '#34D399',
        bg: 'rgba(16, 185, 129, 0.16)',
      },
      {
        label: isFa ? 'استریک منظم' : 'Break Streak',
        value: isFa ? `${numFmt(streak)} روز 🔥` : `${streak} days 🔥`,
        accent: '#FBBF24',
        bg: 'rgba(245, 158, 11, 0.16)',
      },
      {
        label: isFa ? 'مراقبت سلامت' : 'Health Care',
        value: isFa
          ? `${numFmt(summary.water)} آب · ${numFmt(summary.breaks)} وقفه`
          : `${summary.water} water · ${summary.breaks} breaks`,
        accent: '#38BDF8',
        bg: 'rgba(14, 165, 233, 0.16)',
      },
    ];

    tiles.forEach((tile, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = padX + col * (cardW + gap);
      const y = gridTop + row * (cardH + gap);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      roundRectPath(ctx, x, y, cardW, cardH, 34);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Accent pill top-right
      ctx.fillStyle = tile.bg;
      roundRectPath(ctx, x + cardW - 210, y + 32, 174, 44, 14);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = tile.accent;
      ctx.font = `600 24px ${fontFamily}`;
      ctx.fillText(tile.label, x + cardW - 123, y + 54);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 44px ${fontFamily}`;
      ctx.fillText(tile.value, x + cardW - 36, y + cardH - 64);
    });

    // Sparkline Trend Card
    const chartY = gridTop + cardH * 2 + gap * 2 + 12;
    const chartH = aspect === 'story' ? 310 : 230;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    roundRectPath(ctx, padX, chartY, W - padX * 2, chartH, 34);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = `600 28px ${fontFamily}`;
    ctx.fillText(
      isFa ? 'روند فعالیت‌های اخیر' : 'Recent Activity Trend',
      W - padX - 36,
      chartY + 52
    );

    const bars = summary.recentBars.length >= 2 ? summary.recentBars : [12, 25, 18, 35, 28, 45, 38];
    const maxBar = Math.max(10, ...bars);
    const innerW = W - padX * 2 - 80;
    const innerH = chartH - 120;
    const barGap = 18;
    const bw = (innerW - barGap * (bars.length - 1)) / bars.length;

    bars.forEach((val, idx) => {
      const h = Math.max(16, (val / maxBar) * innerH);
      const bx = padX + 40 + idx * (bw + barGap);
      const by = chartY + chartH - 34 - h;
      const g = ctx.createLinearGradient(bx, by, bx, by + h);
      g.addColorStop(0, palette.secondaryHex || '#60A5FA');
      g.addColorStop(1, palette.primaryHex || '#3B82F6');
      ctx.fillStyle = g;
      roundRectPath(ctx, bx, by, bw, h, 14);
      ctx.fill();
    });

    // Footer viral watermark
    const footerY = H - (aspect === 'story' ? 140 : 88);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FCD34D';
    ctx.font = `700 32px ${fontFamily}`;
    ctx.fillText('wino-buddy-desktop.ir', W / 2, footerY - 26);

    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = `500 24px ${fontFamily}`;
    ctx.fillText(
      isFa
        ? 'همراه سه‌بعدی دسکتاپ ویندوز · مدیریت کارها و سلامت'
        : 'Wino 3D Desktop Buddy · Focus & Health',
      W / 2,
      footerY + 20
    );

    setPreviewUrl(canvas.toDataURL('image/png'));
  }, [isOpen, scope, aspect, summary, palette, streak, isFa]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `wino-${scope}-card.png`;
    a.click();
  };

  const handleCopy = async () => {
    if (!previewUrl) return;
    try {
      const res = await fetch(previewUrl);
      const blob = await res.blob();
      if (navigator.clipboard && 'write' in navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } else {
        handleDownload();
      }
    } catch {
      handleDownload();
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 10 }}
        dir={getDir()}
        className="fixed inset-0 z-[60] flex items-center justify-center p-3 bg-black/45 backdrop-blur-sm select-none"
      >
        <div
          className={`w-full max-w-[500px] bg-white/98 dark:bg-[#0B1522]/98 rounded-3xl border ${palette.borderClass} text-[#0D1B2A] dark:text-[#E0E1DD] overflow-hidden flex flex-col max-h-[94vh]`}
          style={{ boxShadow: 'none' }}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-[#2B405B]/60"
            style={{
              background: `linear-gradient(135deg, ${palette.primaryHex}18, rgba(245, 158, 11, 0.08), transparent)`,
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <div className="w-7 h-7 rounded-xl flex items-center justify-center border bg-amber-500/12 border-amber-500/35 text-amber-600 dark:text-amber-400">
                <Share2 className="w-3.5 h-3.5" />
              </div>
              <span>{tr('ساخت کارت گزارش')}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-xl text-[#778DA9] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 overflow-y-auto">
            {/* Options Row */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex p-0.5 rounded-xl bg-slate-100 dark:bg-[#132133]">
                {([
                  { id: 'month' as const, label: tr('این ماه شمسی') },
                  { id: 'today' as const, label: tr('امروز') },
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`flex-1 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                      scope === opt.id
                        ? 'bg-white dark:bg-[#0B1522] shadow-sm font-semibold'
                        : 'text-[#778DA9]'
                    }`}
                    style={scope === opt.id ? { color: palette.primaryHex } : undefined}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex p-0.5 rounded-xl bg-slate-100 dark:bg-[#132133]">
                {([
                  { id: 'post' as const, label: tr('پست (۴:۵)') },
                  { id: 'story' as const, label: tr('استوری (۹:۱۶)') },
                ]).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAspect(opt.id)}
                    className={`flex-1 py-1.5 rounded-lg font-medium cursor-pointer transition-colors ${
                      aspect === opt.id
                        ? 'bg-white dark:bg-[#0B1522] shadow-sm font-semibold'
                        : 'text-[#778DA9]'
                    }`}
                    style={aspect === opt.id ? { color: '#D97706' } : undefined}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Rendered Card Preview */}
            <div className="flex items-center justify-center rounded-2xl bg-slate-100/90 dark:bg-[#08111C] p-3 border border-slate-200/80 dark:border-[#2B405B]/70 min-h-[280px]">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Wino Progress Card"
                  className="max-h-[54vh] min-h-[260px] w-auto rounded-xl shadow-lg object-contain"
                />
              )}
            </div>

            <p className="text-[10px] text-center text-[#415A77] dark:text-[#778DA9] flex items-center justify-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>{tr('مناسب اشتراک‌گذاری در استوری اینستاگرام و تلگرام')}</span>
            </p>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="py-2 rounded-xl border border-slate-200/90 dark:border-[#2B405B] bg-slate-50 dark:bg-[#132133] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? tr('کپی شد!') : tr('کپی تصویر')}</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                className="py-2 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 shadow-sm"
                style={{ backgroundColor: palette.primaryHex }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tr('دانلود PNG')}</span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
