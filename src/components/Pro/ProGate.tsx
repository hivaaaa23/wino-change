import React from 'react';
import { Lock } from 'lucide-react';
import { tr } from '../../services/lang';

interface ProGateProps {
  locked: boolean;
  onUnlock: () => void;
  children: React.ReactNode;
}

/** Wraps a section that is only for Pro users. When locked it is dimmed and clicking it opens the Pro tab. */
export const ProGate: React.FC<ProGateProps> = ({ locked, onUnlock, children }) => {
  if (!locked) return <>{children}</>;
  return (
    <div className="relative">
      <div className="pointer-events-none select-none opacity-45" aria-hidden="true">
        {children}
      </div>
      <button
        type="button"
        onClick={onUnlock}
        className="absolute inset-0 rounded-2xl flex items-center justify-center cursor-pointer"
      >
        <span
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-white text-[11px] font-semibold shadow-lg border border-amber-300/40"
          style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}
        >
          <Lock className="w-3 h-3" />
          {tr("ویژه‌ی پرو")}
        </span>
      </button>
    </div>
  );
};
