import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Eye, Activity, Play, RotateCcw, CheckCircle2 } from 'lucide-react';
import { ThemePalette, THEME_PALETTES } from '../../services/themes';
import { soundEngine } from '../../services/audio';
import { storageService } from '../../services/storage';
import { tr, getDir } from '../../services/lang';

interface DeskCareModalProps {
  isOpen: boolean;
  initialMode: 'eye' | 'stretch';
  isStudyBarActive?: boolean;
  onClose: () => void;
  onCompleteStretch?: () => void;
  palette?: ThemePalette;
}

const getStretchSteps = () => [
  {
    title: tr('رهاسازی گردن'),
    instruction: tr('گردنت رو آروم به چپ و راست بچرخون، هر طرف ۱۰ ثانیه.'),
    seconds: 10,
  },
  {
    title: tr('رهاسازی شانه‌ها'),
    instruction: tr('شانه‌هات رو بالا بیار و رها کن، ۵ بار.'),
    seconds: 10,
  },
  {
    title: tr('کشش مچ و انگشتان دست'),
    instruction: tr('بازو را جلو بکش و کف دست را با دست دیگر به آرامی به سمت خودت برگردان.'),
    seconds: 10,
  },
];

export const DeskCareModal: React.FC<DeskCareModalProps> = ({
  isOpen,
  initialMode,
  isStudyBarActive = false,
  onClose,
  onCompleteStretch,
  palette = THEME_PALETTES.deepSea,
}) => {
  const [mode, setMode] = useState<'eye' | 'stretch'>(initialMode);
  const [running, setRunning] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(initialMode === 'eye' ? 20 : 30);
  const [finished, setFinished] = useState<boolean>(false);

  const hasLoggedRef = useRef<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setSecondsLeft(initialMode === 'eye' ? 20 : 30);
      setRunning(true);
      setFinished(false);
      hasLoggedRef.current = false;
    } else {
      setRunning(false);
    }
  }, [isOpen, initialMode]);

  const switchMode = (nextMode: 'eye' | 'stretch') => {
    setMode(nextMode);
    setSecondsLeft(nextMode === 'eye' ? 20 : 30);
    setRunning(false);
    setFinished(false);
    hasLoggedRef.current = false;
    soundEngine.playClick(0.2);
  };

  useEffect(() => {
    if (!isOpen || !running) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setRunning(false);
          setFinished(true);
          soundEngine.playSuccess(0.4);
          if (!hasLoggedRef.current) {
            hasLoggedRef.current = true;
            if (mode === 'eye') {
              storageService.incrementDailyStat('eyeBreaksCount');
            } else {
              storageService.incrementDailyStat('stretchCount');
              onCompleteStretch?.();
            }
            storageService.addWinarCoins(8);
          }
          return 0;
        }
        // Subtle transition chime every 10s during desk stretch
        if (mode === 'stretch' && (prev === 21 || prev === 11)) {
          soundEngine.playGentleBell(0.25);
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, running, mode, onCompleteStretch]);

  if (!isOpen) return null;

  const totalSeconds = mode === 'eye' ? 20 : 30;
  const elapsed = totalSeconds - secondsLeft;
  const progress = Math.min(1, Math.max(0, elapsed / totalSeconds));
  const circumference = 2 * Math.PI * 44;

  const stretchStepIndex = Math.min(2, Math.floor(elapsed / 10));
  const STRETCH_STEPS = getStretchSteps();
  const activeStep = STRETCH_STEPS[stretchStepIndex];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 10 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        dir={getDir()}
        className={`fixed right-4 sm:right-[244px] bottom-4 w-[336px] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-262px)] overflow-y-auto z-50 select-none rounded-3xl border ${palette.borderClass} bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-xl max-h-[min(86vh,480px)]`}
      >
        <div
          className={`w-full text-[#0D1B2A] dark:text-[#E0E1DD] text-center overflow-hidden`}
          style={{ boxShadow: 'none' }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-[#2B405B]/60"
            style={{
              background:
                mode === 'eye'
                  ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.14), transparent)'
                  : 'linear-gradient(135deg, rgba(234, 88, 12, 0.14), transparent)',
            }}
          >
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center border"
                style={{
                  color: mode === 'eye' ? '#059669' : '#EA580C',
                  backgroundColor: mode === 'eye' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(234, 88, 12, 0.15)',
                  borderColor: mode === 'eye' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(234, 88, 12, 0.35)',
                }}
              >
                {mode === 'eye' ? <Eye className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
              </div>
              <h3 className="text-xs font-semibold">
                {mode === 'eye' ? tr("استراحت چشم ۲۰-۲۰-۲۰") : tr("کشش سریع پشت میز")}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#778DA9] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] hover:bg-slate-200/70 dark:hover:bg-[#1B263B] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3">
          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-[#142235] text-[11px] font-medium">
            <button
              type="button"
              onClick={() => switchMode('eye')}
              className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                mode === 'eye'
                  ? 'shadow-sm font-semibold'
                  : 'border-transparent text-[#415A77] dark:text-[#778DA9]'
              }`}
              style={
                mode === 'eye'
                  ? {
                      backgroundColor: 'rgba(16, 185, 129, 0.15)',
                      borderColor: 'rgba(16, 185, 129, 0.42)',
                      color: '#059669',
                    }
                  : undefined
              }
            >
              <Eye className="w-3.5 h-3.5 text-emerald-500" />
              <span>{tr("چشم (۲۰ ثانیه)")}</span>
            </button>

            <button
              type="button"
              onClick={() => switchMode('stretch')}
              className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                mode === 'stretch'
                  ? 'shadow-sm font-semibold'
                  : 'border-transparent text-[#415A77] dark:text-[#778DA9]'
              }`}
              style={
                mode === 'stretch'
                  ? {
                      backgroundColor: 'rgba(234, 88, 12, 0.15)',
                      borderColor: 'rgba(234, 88, 12, 0.42)',
                      color: '#EA580C',
                    }
                  : undefined
              }
            >
              <Activity className="w-3.5 h-3.5 text-orange-500" />
              <span>{tr("گردن و مچ (۳۰ ثانیه)")}</span>
            </button>
          </div>

          {/* Circular Progress */}
          <div className="relative w-32 h-32 mx-auto flex items-center justify-center">
            <svg className="w-32 h-32 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="currentColor"
                strokeWidth="5"
                fill="transparent"
                className="text-slate-200 dark:text-[#1B263B]"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke={mode === 'eye' ? '#059669' : '#EA580C'}
                strokeWidth="5"
                strokeLinecap="round"
                fill="transparent"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              {finished ? (
                <CheckCircle2
                  className="w-9 h-9"
                  style={{ color: mode === 'eye' ? '#059669' : '#EA580C' }}
                />
              ) : (
                <>
                  <span className="text-2xl font-mono tabular-nums font-bold" dir="ltr">
                    00:{String(secondsLeft).padStart(2, '0')}
                  </span>
                  <span className="text-[10px] text-[#778DA9]">
                    {mode === 'eye' ? tr("نگاه به دوردست") : tr('مرحله {n} از ۳', { n: stretchStepIndex + 1 })}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Guidance Card */}
          <div className="p-3 rounded-2xl bg-slate-50/90 dark:bg-[#132133]/85 border border-slate-200/80 dark:border-[#2B405B]/70 space-y-1">
            {finished ? (
              <p className="text-xs font-medium" style={{ color: mode === 'eye' ? '#059669' : '#EA580C' }}>
                {mode === 'eye'
                  ? tr("خستگی چشم کاهش یافت و در آمار امروز ثبت شد.")
                  : tr("کشش پشت میز کامل شد و زمان نشستن پیوسته بازنشانی شد.")}
              </p>
            ) : mode === 'eye' ? (
              <>
                <p className="text-xs font-semibold">{tr("قانون ۲۰-۲۰-۲۰")}</p>
                <p className="text-[11px] leading-relaxed text-[#415A77] dark:text-[#778DA9]">
                  {tr('چشمات رو ۲۰ ثانیه به چیزی دور بدوز.')}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold">{activeStep.title}</p>
                <p className="text-[11px] leading-relaxed text-[#415A77] dark:text-[#778DA9]">
                  {activeStep.instruction}
                </p>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {!running && !finished && (
              <button
                type="button"
                onClick={() => setRunning(true)}
                className="px-5 py-2 rounded-xl text-white text-xs font-medium flex items-center gap-1.5 shadow-md hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: mode === 'eye' ? '#059669' : '#EA580C' }}
              >
                <Play className="w-3.5 h-3.5" />
                <span>{tr("شروع")}</span>
              </button>
            )}

            {finished ? (
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl text-white text-xs font-medium shadow-md hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: mode === 'eye' ? '#059669' : '#EA580C' }}
              >
                {tr("تایید و بستن")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode(mode)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#132133] border border-slate-200/80 dark:border-[#2B405B]/70 text-[#415A77] dark:text-[#E0E1DD] text-xs font-medium flex items-center gap-1.5 hover:opacity-85 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{tr("از نو")}</span>
              </button>
            )}
          </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
