import React, { useEffect } from 'react';

interface TitleScreenProps {
  onStart: () => void;
  onCustomize?: () => void;
  disabledKeys?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onCustomize,
  disabledKeys = false,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabledKeys) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, disabledKeys]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-14 pointer-events-none"
      style={{
        background:
          'linear-gradient(95deg, rgba(8,12,20,0.88) 0%, rgba(8,12,20,0.58) 38%, rgba(8,12,20,0.08) 72%, rgba(8,12,20,0.18) 100%)',
      }}
    >
      {/* Top safe margin spacer */}
      <div className="h-4" />

      {/* Asymmetric Left-Third Hero Lockup over calm negative space */}
      <div className="max-w-xl flex flex-col items-start gap-7 pointer-events-auto">
        {/* Bespoke Inline SVG Title Emblem with Golden Gate Suspension Cable Motif */}
        <svg
          viewBox="0 0 540 165"
          className="w-full max-w-[490px] h-auto overflow-visible"
          role="img"
          aria-label="Bayline San Francisco"
        >
          {/* Suspension Bridge Twin Towers & Catenary Cable Silhouette */}
          <g stroke="#e05a33" strokeWidth="2.5" fill="none" opacity="0.92">
            <path d="M 10 38 Q 115 8 220 38 Q 325 8 430 38" strokeWidth="3" />
            <line x1="115" y1="6" x2="115" y2="42" strokeWidth="4" />
            <line x1="325" y1="6" x2="325" y2="42" strokeWidth="4" />
            <line x1="108" y1="15" x2="122" y2="15" strokeWidth="2.2" />
            <line x1="318" y1="15" x2="332" y2="15" strokeWidth="2.2" />
            <line x1="10" y1="40" x2="430" y2="40" strokeWidth="1.5" stroke="#f3f5f8" opacity="0.45" />
          </g>

          {/* Main Display Wordmark */}
          <text
            x="4"
            y="112"
            fill="#f8fafc"
            fontFamily="'Barlow Condensed', system-ui, sans-serif"
            fontWeight="800"
            fontSize="82"
            letterSpacing="3"
            style={{ paintOrder: 'stroke fill', stroke: 'rgba(6, 10, 18, 0.92)', strokeWidth: '6px' }}
          >
            BAYLINE
          </text>

          {/* City Subtitle */}
          <text
            x="7"
            y="150"
            fill="#e05a33"
            fontFamily="'Barlow Condensed', system-ui, sans-serif"
            fontWeight="700"
            fontSize="32"
            letterSpacing="10"
            style={{ paintOrder: 'stroke fill', stroke: 'rgba(6, 10, 18, 0.92)', strokeWidth: '4px' }}
          >
            SAN FRANCISCO
          </text>
        </svg>

        <p className="text-base text-slate-200/90 max-w-md leading-relaxed">
          Climb the engineering ladder by day, steal proprietary silicon secrets by night, manipulate the Bay market, and build your real estate and exotic garage empire.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-8 py-3.5 bg-[#e05a33] hover:bg-[#eb6942] active:translate-y-px text-white font-display font-bold text-2xl tracking-wider uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
            style={{ boxShadow: '0 8px 28px rgba(0, 0, 0, 0.55)' }}
          >
            Enter San Francisco
          </button>
          {onCustomize && (
            <button
              type="button"
              data-testid="title-customize-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onCustomize();
              }}
              className="px-5 py-3.5 bg-slate-900/90 hover:bg-slate-800 text-slate-100 font-display font-bold text-xl tracking-wider uppercase transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
              style={{
                border: '1px solid rgba(255,255,255,0.22)',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
              }}
            >
              Customize Character
            </button>
          )}
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs md:text-sm text-slate-200/85 hud-text-shadow">
        <span>WASD Move</span>
        <span aria-hidden="true">·</span>
        <span>Shift Sprint</span>
        <span aria-hidden="true">·</span>
        <span>Space Jump / Drift</span>
        <span aria-hidden="true">·</span>
        <span>Click Fire</span>
        <span aria-hidden="true">·</span>
        <span>F Enter Car</span>
        <span aria-hidden="true">·</span>
        <span>E Campus / Rest</span>
        <span aria-hidden="true">·</span>
        <span>I Inventory</span>
        <span aria-hidden="true">·</span>
        <span>C Outfit</span>
        <span aria-hidden="true">·</span>
        <span>Tab BayPhone</span>
        <span aria-hidden="true">·</span>
        <span>V Weather</span>
        <span aria-hidden="true">·</span>
        <span>F8 Photo</span>
        <span aria-hidden="true">·</span>
        <span>Esc Pause</span>
      </div>
    </div>
  );
};
