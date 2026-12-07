import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';

export type CharacterPose =
  | 'idle'
  | 'wave'
  | 'star'
  | 'cheer'
  | 'shy'
  | 'thinking'
  | 'sitting_hands_clasped'
  | 'study'
  | 'reading'
  | 'drink'
  | 'tablet_love'
  | 'sleep'
  | 'yalda'
  | 'nowruz'
  | 'festive';

interface CharacterFallbackProps {
  pose: CharacterPose;
  scale?: number;
  brightness?: number;
  rotationY?: number;
  followCursor?: boolean;
  auraColor?: string;
  onClick?: () => void;
  onDoubleClick?: () => void;
  isQuietMode?: boolean;
  isTypingActive?: boolean;
  hueDeg?: number;
  ageProfile?: 'teen' | 'student' | 'adult';
}

const MASCOT_URL = './icon.png';

export const CharacterFallback: React.FC<CharacterFallbackProps> = ({
  pose,
  scale = 1.0,
  brightness = 1.0,
  rotationY = 0,
  followCursor = true,
  auraColor = 'rgba(65, 90, 119, 0.32)',
  onClick,
  onDoubleClick,
  isQuietMode = false,
  isTypingActive = false,
  hueDeg = 0,
  ageProfile = 'student',
}) => {
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  useEffect(() => {
    if (!followCursor || isQuietMode) {
      setTilt({ rx: 0, ry: 0 });
      return;
    }

    const onMouseMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setTilt({
        rx: -ny * 4,
        ry: nx * 6,
      });
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMouseMove);
  }, [followCursor, isQuietMode]);

  const baseFilter = `${hueDeg ? `hue-rotate(${hueDeg}deg) ` : ''}brightness(${brightness}) drop-shadow(0 8px 16px ${auraColor})`;
  const eyeFilter = `brightness(${brightness})`;

  return (
    <div
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      className="relative select-none cursor-pointer group flex flex-col items-center justify-center"
      style={{
        width: `${170 * scale}px`,
        height: `${190 * scale}px`,
      }}
    >
      {/* Dynamic theme aura shadow underneath */}
      <motion.div
        animate={
          isQuietMode
            ? { scale: 1, opacity: 0.22 }
            : { scale: [1, 1.08, 1], opacity: [0.28, 0.48, 0.28] }
        }
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-1 w-24 h-6 rounded-full blur-md pointer-events-none"
        style={{ backgroundColor: auraColor }}
      />

      {/* Floating character wrapper with smooth breathing and bobbing */}
      <motion.div
        animate={
          isQuietMode
            ? { y: 0 }
            : isTypingActive
              ? {
                  y: [0, -7, 0, -4, 0],
                  rotate: [-1.5, 1.5, -1.5],
                }
              : {
                  y: [0, ageProfile === 'teen' ? -9 : ageProfile === 'adult' ? -3 : -6, 0],
                  rotate:
                    pose === 'cheer'
                      ? [-1, 2, -1]
                      : pose === 'wave'
                      ? [0, 1.5, 0]
                      : [0, 0, 0],
                }
        }
        transition={{
          duration: isTypingActive
            ? 0.55
            : pose === 'sleep'
              ? 4.5
              : ageProfile === 'teen'
                ? 2.1
                : ageProfile === 'adult'
                  ? 3.7
                  : 2.8,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="relative w-full h-full flex items-center justify-center"
        style={{
          transform: `perspective(600px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry + rotationY * 0.15}deg)`,
          transition: 'transform 160ms ease-out',
        }}
      >
        <div className="relative w-full h-full flex items-center justify-center">
          <img
            src={MASCOT_URL}
            alt="Wino"
            draggable={false}
            className="w-[88%] h-[88%] object-contain transition-all duration-300 pointer-events-none"
            style={{ filter: baseFilter }}
          />
          {hueDeg !== 0 && (
            <img
              src={MASCOT_URL}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute w-[88%] h-[88%] object-contain transition-all duration-300 pointer-events-none"
              style={{
                filter: eyeFilter,
                clipPath: 'ellipse(20% 15% at 51% 43%)',
              }}
            />
          )}
        </div>
      </motion.div>
    </div>
  );
};
