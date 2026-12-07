import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Wind, X } from 'lucide-react';
import { ThemePalette } from '../../services/themes';
import { soundEngine } from '../../services/audio';
import { storageService } from '../../services/storage';
import { tr, getDir } from '../../services/lang';

interface BreathingModalProps {
  isOpen: boolean;
  isStudyBarActive?: boolean;
  onClose: () => void;
  palette: ThemePalette;
}

export const BreathingModal: React.FC<BreathingModalProps> = ({
  isOpen,
  isStudyBarActive = false,
  onClose,
  palette,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [phase, setPhase] = useState<'inhale' | 'hold' | 'exhale'>('inhale');

  useEffect(() => {
    if (!isOpen) {
      setSecondsLeft(30);
      setPhase('inhale');
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          soundEngine.playChime(0.35);
          storageService.addWinarCoins(6);
          clearInterval(timer);
          setTimeout(onClose, 900);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const cyclePos = (30 - secondsLeft) % 10;
    if (cyclePos < 4) setPhase('inhale');
    else if (cyclePos < 6) setPhase('hold');
    else setPhase('exhale');
  }, [secondsLeft, isOpen]);

  if (!isOpen) return null;

  const phaseText =
    phase === 'inhale' ? tr("دم عمیق...") : phase === 'hold' ? tr("نگه دار...") : tr("بازدم آرام...");

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 10 }}
        dir={getDir()}
        className="fixed right-4 sm:right-[244px] bottom-4 w-[300px] max-w-[calc(100vw-2rem)] sm:max-w-[calc(100vw-262px)] z-50 select-none"
      >
        <div
          className={`bg-white/95 dark:bg-[#0B1522]/96 backdrop-blur-xl rounded-3xl border ${palette.borderClass} text-[#0D1B2A] dark:text-[#E0E1DD] text-center overflow-hidden`}
          style={{ boxShadow: 'none' }}
        >
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-[#2B405B]/60"
            style={{
              background: 'linear-gradient(135deg, rgba(13, 148, 136, 0.16), transparent)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400">
              <Wind className="w-3.5 h-3.5" />
              <span>{tr("تنفس آرام")}</span>
            </div>
            <button
              onClick={onClose}
              className="text-[#778DA9] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] transition-colors p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-4">
          <div className="relative h-32 flex items-center justify-center my-1">
            <motion.div
              animate={{
                scale: phase === 'inhale' ? 1.35 : phase === 'hold' ? 1.35 : 0.85,
                opacity: phase === 'inhale' ? 0.45 : phase === 'hold' ? 0.55 : 0.25,
              }}
              transition={{ duration: phase === 'hold' ? 0.4 : 3.6, ease: 'easeInOut' }}
              className="w-24 h-24 rounded-full blur-sm bg-teal-500"
            />
            <motion.div
              animate={{
                scale: phase === 'inhale' ? 1.18 : phase === 'hold' ? 1.18 : 0.82,
              }}
              transition={{ duration: phase === 'hold' ? 0.4 : 3.6, ease: 'easeInOut' }}
              className="absolute w-20 h-20 rounded-full border-2 border-teal-500 flex items-center justify-center bg-white/90 dark:bg-[#132133]/90"
            >
              <span className="font-mono tabular-nums text-lg font-medium text-[#0D1B2A] dark:text-[#E0E1DD]">
                {secondsLeft}
              </span>
            </motion.div>
          </div>

          <p className="text-xs font-medium text-[#1B263B] dark:text-[#E0E1DD] mt-2">
            {secondsLeft === 0 ? tr("تمام شد.") : phaseText}
          </p>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
