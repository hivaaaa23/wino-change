import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, ClipboardList, X } from 'lucide-react';
import { DailyActivity, TaskPriority } from '../../types/reminders';
import { ThemePalette } from '../../services/themes';
import { tr, getDir } from '../../services/lang';

interface FloatingTaskBoardProps {
  visible: boolean;
  activities: DailyActivity[];
  palette: ThemePalette;
  onToggleActivity: (id: string) => void;
  onClose: () => void;
  onOpenFullTasks?: () => void;
}

const PRIORITY_ORDER: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function getPriorityMeta(priority: TaskPriority = 'medium') {
  if (priority === 'high') {
    return {
      label: tr('اولویت زیاد'),
      dotClass: 'bg-rose-500',
      badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/35',
    };
  }
  if (priority === 'low') {
    return {
      label: tr('اولویت کم'),
      dotClass: 'bg-emerald-500',
      badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35',
    };
  }
  return {
    label: tr('اولویت متوسط'),
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35',
  };
}

export const FloatingTaskBoard: React.FC<FloatingTaskBoardProps> = ({
  visible,
  activities,
  palette,
  onToggleActivity,
  onClose,
  onOpenFullTasks,
}) => {
  if (!visible) return null;

  const sorted = [...activities].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const pa = PRIORITY_ORDER[a.priority || 'medium'];
    const pb = PRIORITY_ORDER[b.priority || 'medium'];
    return pa - pb;
  });

  const doneCount = activities.filter((a) => a.completed).length;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: 16, scale: 0.96 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, x: 16, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        dir={getDir()}
        className="fixed bottom-8 right-24 sm:right-28 z-10 w-[238px] max-w-[calc(100vw-8rem)] select-none rounded-2xl border bg-white/88 dark:bg-[#0B1522]/90 backdrop-blur-md shadow-xl overflow-hidden"
        style={{ borderColor: palette.borderHex }}
      >
        <div
          className="flex items-center justify-between px-3 py-2 border-b border-slate-200/75 dark:border-[#2B405B]/60"
          style={{
            background: `linear-gradient(135deg, ${palette.primaryHex}22, transparent)`,
          }}
        >
          <button
            type="button"
            onClick={onOpenFullTasks}
            className="flex items-center gap-1.5 text-[11px] font-bold text-[#0D1B2A] dark:text-[#E0E1DD] hover:opacity-80 cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5" style={{ color: palette.primaryHex }} />
            <span>{tr('تخته کارهای امروز')}</span>
            <span className="text-[10px] font-mono tabular-nums opacity-70">
              ({doneCount}/{activities.length})
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-0.5 rounded-lg text-[#778DA9] hover:text-[#0D1B2A] dark:hover:text-[#E0E1DD] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-2 max-h-[210px] overflow-y-auto space-y-1.5">
          {sorted.length === 0 ? (
            <p className="text-[10.5px] text-center py-4 text-[#778DA9]">
              {tr('هنوز کاری برای امروز ثبت نشده.')}
            </p>
          ) : (
            sorted.map((item) => {
              const pMeta = getPriorityMeta(item.priority || 'medium');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleActivity(item.id)}
                  className={`w-full text-start px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center gap-2 transition-all cursor-pointer ${
                    item.completed
                      ? 'bg-slate-100/70 dark:bg-[#132133]/40 border-slate-200/60 dark:border-[#2B405B]/40 opacity-55'
                      : 'bg-white/95 dark:bg-[#132133]/85 border-slate-200/80 dark:border-[#2B405B]/70 hover:opacity-95'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                      item.completed
                        ? 'text-white border-transparent'
                        : 'border-slate-300 dark:border-[#415A77]'
                    }`}
                    style={item.completed ? { backgroundColor: palette.primaryHex } : undefined}
                  >
                    {item.completed && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${pMeta.dotClass}`} />
                  <span className={`flex-1 truncate ${item.completed ? 'line-through' : 'font-medium'}`}>
                    {item.titleFa || item.title}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
