import React, { useEffect, useRef, useState } from 'react';
import { getWantedVisualState } from '../game/wanted';

interface WantedLevelIndicatorProps {
  wantedLevel: number;
  wantedHeat: number;
  activePoliceCount: number;
}

const STARS = [1, 2, 3, 4, 5] as const;

export const WantedLevelIndicator: React.FC<WantedLevelIndicatorProps> = ({
  wantedLevel,
  wantedHeat,
  activePoliceCount,
}) => {
  const visual = getWantedVisualState(wantedLevel, wantedHeat, activePoliceCount);
  const [sirenPhase, setSirenPhase] = useState<0 | 1>(0);
  const [escalatePulse, setEscalatePulse] = useState(false);
  const prevLevelRef = useRef(visual.level);

  // Alternating SFPD red/blue lightbar cadence that accelerates as chase intensity climbs
  useEffect(() => {
    if (visual.level <= 0 || visual.flashIntervalMs <= 0) {
      setSirenPhase(0);
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const id = window.setInterval(() => {
      setSirenPhase((p) => (p === 0 ? 1 : 0));
    }, visual.flashIntervalMs);
    return () => window.clearInterval(id);
  }, [visual.level, visual.flashIntervalMs]);

  // Brief crisp star pop feedback when a new Wanted star activates
  useEffect(() => {
    if (visual.level > prevLevelRef.current) {
      setEscalatePulse(true);
      const id = window.setTimeout(() => setEscalatePulse(false), 260);
      prevLevelRef.current = visual.level;
      return () => window.clearTimeout(id);
    }
    prevLevelRef.current = visual.level;
  }, [visual.level]);

  const activeBorderColor =
    visual.level === 0
      ? 'transparent'
      : sirenPhase === 0
        ? 'rgba(239, 68, 68, 0.72)'
        : 'rgba(59, 130, 246, 0.78)';

  return (
    <div
      data-testid="hud-wanted-indicator"
      data-wanted-level={visual.level}
      data-wanted-intensity={visual.intensity}
      className="flex flex-col items-end gap-1.5"
    >
      {/* 5-Star Wanted Row */}
      <div
        data-testid="hud-wanted-stars"
        role="status"
        aria-live="polite"
        aria-label={`Wanted level ${visual.level} of ${visual.maxLevel}`}
        className="flex items-center gap-1"
      >
        {STARS.map((star) => {
          const isLit = star <= visual.level;
          const isNewestLit = isLit && star === visual.level && escalatePulse;
          // At tactical/lockdown chase intensity, alternate crisp red/blue rim tint on active stars
          const starFill = !isLit
            ? 'rgba(15, 23, 42, 0.62)'
            : visual.level >= 4 && visual.isChased
              ? sirenPhase === 0
                ? visual.starFill
                : '#60a5fa'
              : visual.starFill;
          const starStroke = !isLit
            ? 'rgba(255, 255, 255, 0.28)'
            : visual.level >= 3 && visual.isChased
              ? sirenPhase === 0
                ? '#fecaca'
                : '#bfdbfe'
              : visual.starStroke;

          return (
            <svg
              key={star}
              data-testid={`hud-wanted-star-${star}`}
              data-active={isLit ? 'true' : 'false'}
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill={starFill}
              stroke={starStroke}
              strokeWidth={isLit ? '1.7' : '1.4'}
              className="transition-transform duration-150 ease-out"
              style={{
                transform: isNewestLit ? 'scale(1.22)' : isLit ? 'scale(1.04)' : 'scale(0.95)',
                filter: isLit
                  ? 'drop-shadow(0 1px 4px rgba(0, 0, 0, 0.85))'
                  : 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.55))',
              }}
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          );
        })}
      </div>

      {/* Dynamic SFPD Pursuit Intensity Strip + Live Heat Meter (visible when Wanted > 0) */}
      {visual.level > 0 && (
        <div
          data-testid="hud-wanted-status"
          className="flex flex-col min-w-[202px] overflow-hidden"
          style={{
            backgroundColor: 'rgba(10, 14, 22, 0.92)',
            border: `1px solid ${activeBorderColor}`,
          }}
        >
          {/* Alternating SFPD Red / Blue Cruiser Lightbar Accent */}
          <div className="flex h-[3px] w-full" aria-hidden="true">
            <div
              className="flex-1 transition-opacity duration-100"
              style={{
                backgroundColor: '#ef4444',
                opacity: sirenPhase === 0 ? 1 : 0.22,
              }}
            />
            <div
              className="flex-1 transition-opacity duration-100"
              style={{
                backgroundColor: '#3b82f6',
                opacity: sirenPhase === 1 ? 1 : 0.22,
              }}
            />
          </div>

          <div className="px-2.5 py-1.5 flex items-center justify-between gap-3">
            <span className="font-display text-xs font-bold tracking-wider uppercase text-white whitespace-nowrap">
              SFPD {visual.tierLabel}
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-slate-200 whitespace-nowrap">
              {visual.isChased ? `${activePoliceCount} Units` : 'Evading'}
            </span>
          </div>

          {/* Continuous Wanted Heat / Cooldown Progress Track */}
          <div className="h-[3px] w-full bg-slate-800/90" aria-hidden="true">
            <div
              data-testid="hud-wanted-heat-bar"
              className="h-full transition-all duration-150"
              style={{
                width: `${visual.heatPercent}%`,
                backgroundColor: visual.starFill,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
