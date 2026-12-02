import React from 'react';
import { calculateNetWorth, formatMoney } from '../game/economy';
import { EconomyState } from '../game/types';

interface PauseModalProps {
  economy: EconomyState;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  economy,
  onResume,
  onRestart,
  onTitle,
}) => {
  const netWorth = calculateNetWorth(economy);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div
        className="w-full max-w-md p-7 flex flex-col gap-6"
        style={{
          backgroundColor: '#0e141f',
          border: '1px solid rgba(255,255,255,0.18)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.8)',
        }}
      >
        <div>
          <h2 className="font-display text-4xl font-extrabold text-white uppercase tracking-wide">
            Paused
          </h2>
          <p className="text-xs text-slate-400 mt-1">San Francisco simulation suspended.</p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 bg-[#141c2b] border border-white/10">
            <div className="text-[11px] text-slate-400">Net Worth</div>
            <div className="font-mono-num text-sm font-bold text-emerald-400 mt-0.5">
              {formatMoney(netWorth)}
            </div>
          </div>
          <div className="p-3 bg-[#141c2b] border border-white/10">
            <div className="text-[11px] text-slate-400">Shifts</div>
            <div className="font-mono-num text-sm font-bold text-white mt-0.5">
              {economy.career.shiftsCompleted}
            </div>
          </div>
          <div className="p-3 bg-[#141c2b] border border-white/10">
            <div className="text-[11px] text-slate-400">Secrets</div>
            <div className="font-mono-num text-sm font-bold text-sky-300 mt-0.5">
              {economy.secretsStolenTotal}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-[#e05a33] hover:bg-[#eb6942] text-white font-display font-bold text-xl tracking-wider uppercase transition-colors cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
          >
            Restart New Life
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 bg-transparent hover:bg-slate-800/70 text-slate-300 text-sm font-medium border border-white/10 transition-colors cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  snapshot: {
    netWorth: number;
    secretsStolen: number;
    shiftsCompleted: number;
    guardsNeutralized: number;
  };
  onRetry: () => void;
  onTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  snapshot,
  onRetry,
  onTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(18, 6, 8, 0.85)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Hospitalized"
    >
      <div
        className="w-full max-w-md p-7 flex flex-col gap-6"
        style={{
          backgroundColor: '#12151e',
          border: '1px solid rgba(239, 68, 68, 0.45)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.85)',
        }}
      >
        <div>
          <h2 className="font-display text-5xl font-extrabold text-red-500 uppercase tracking-wider">
            Wasted
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Corporate security put you down in San Francisco. UCSF Medical patched you up for a fresh start.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-[#191f2d] border border-white/10">
            <div className="text-xs text-slate-400">Peak Net Worth</div>
            <div className="font-mono-num text-lg font-bold text-emerald-400 mt-0.5">
              {formatMoney(snapshot.netWorth)}
            </div>
          </div>
          <div className="p-3 bg-[#191f2d] border border-white/10">
            <div className="text-xs text-slate-400">Secrets Exfiltrated</div>
            <div className="font-mono-num text-lg font-bold text-sky-300 mt-0.5">
              {snapshot.secretsStolen}
            </div>
          </div>
          <div className="p-3 bg-[#191f2d] border border-white/10">
            <div className="text-xs text-slate-400">Tech Shifts Worked</div>
            <div className="font-mono-num text-lg font-bold text-white mt-0.5">
              {snapshot.shiftsCompleted}
            </div>
          </div>
          <div className="p-3 bg-[#191f2d] border border-white/10">
            <div className="text-xs text-slate-400">Guards Neutralized</div>
            <div className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">
              {snapshot.guardsNeutralized}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="w-full py-3 bg-[#e05a33] hover:bg-[#eb6942] text-white font-display font-bold text-xl tracking-wider uppercase transition-colors cursor-pointer"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold transition-colors cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};
