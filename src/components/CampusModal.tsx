import React, { useMemo, useState } from 'react';
import { CAREER_TIERS, formatMoney, TECH_COMPANIES } from '../game/economy';
import { getCampusReconBriefing } from '../game/reconDrone';
import { CompanyId, EconomyState } from '../game/types';

interface CampusModalProps {
  companyId: CompanyId;
  economy: EconomyState;
  onCompleteShift: (companyId: CompanyId, perfMultiplier: number) => void;
  onStealSecret: (companyId: CompanyId) => void;
  onClose: () => void;
}

interface SprintTask {
  prompt: string;
  options: string[];
  correctIdx: number;
}

const SPRINT_TASKS: SprintTask[] = [
  {
    prompt: 'Production latency spiked 340% on the Bay Area inference cluster. Best immediate mitigation?',
    options: [
      'Enable request batching & autoscale GPU replicas',
      'Disable TLS verification across gateways',
      'Drop all read replicas from the load balancer',
    ],
    correctIdx: 0,
  },
  {
    prompt: 'Memory leak detected in the telemetry ingestion pipeline during peak Market St traffic.',
    options: [
      'Allocate unbounded arrays inside the frame loop',
      'Switch to a bounded ring buffer with backpressure',
      'Restart customer browsers every 15 seconds',
    ],
    correctIdx: 1,
  },
  {
    prompt: 'Zero-downtime database migration required before the quarterly earnings call.',
    options: [
      'Run LOCK TABLE on production during business hours',
      'Delete legacy columns prior to deploying readers',
      'Use expand-and-contract dual-write schema rollout',
    ],
    correctIdx: 2,
  },
];

export const CampusModal: React.FC<CampusModalProps> = ({
  companyId,
  economy,
  onCompleteShift,
  onStealSecret,
  onClose,
}) => {
  const company = TECH_COMPANIES[companyId];
  const tier = CAREER_TIERS[economy.career.tierIndex];
  const basePay = Math.round(company.baseSalary * tier.payMultiplier);
  const reconBriefing = useMemo(() => getCampusReconBriefing(economy, companyId), [economy, companyId]);

  const [mode, setMode] = useState<'work' | 'espionage'>('work');

  // Work Shift mini-challenge state
  const [taskIdx, setTaskIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [shiftDone, setShiftDone] = useState(false);

  // Espionage Breach state: click 3 highlighted cipher nodes in sequence
  const targetSequence = useMemo(() => {
    const seed = company.securityLevel + economy.secretsStolenTotal;
    return [seed % 9, (seed * 3 + 2) % 9, (seed * 5 + 4) % 9];
  }, [company.securityLevel, economy.secretsStolenTotal]);
  const [breachStep, setBreachStep] = useState(0);
  const [breachMessage, setBreachMessage] = useState(
    'Bypass the corporate firewall by selecting the illuminated target node in sequence.',
  );

  const handleWorkChoice = (idx: number) => {
    const task = SPRINT_TASKS[taskIdx];
    const nextCorrect = correctCount + (idx === task.correctIdx ? 1 : 0);
    setCorrectCount(nextCorrect);

    if (taskIdx + 1 >= 2) {
      const mult = nextCorrect === 2 ? 1.3 : nextCorrect === 1 ? 1.05 : 0.8;
      setShiftDone(true);
      onCompleteShift(companyId, mult);
    } else {
      setTaskIdx(taskIdx + 1);
    }
  };

  const handleNodeClick = (nodeIdx: number) => {
    const expected = targetSequence[breachStep];
    if (nodeIdx === expected) {
      if (breachStep + 1 >= targetSequence.length) {
        onStealSecret(companyId);
        onClose();
      } else {
        setBreachStep(breachStep + 1);
        setBreachMessage(`Layer ${breachStep + 1}/3 decrypted. Continue to next illuminated node.`);
      }
    } else {
      setBreachStep(0);
      setBreachMessage('Firewall checksum mismatch — sequence reset. Hit the highlighted node.');
    }
  };

  const currentTask = SPRINT_TASKS[(taskIdx + economy.career.shiftsCompleted) % SPRINT_TASKS.length];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`${company.name} Headquarters`}
    >
      <div
        className="w-full max-w-2xl overflow-hidden"
        style={{
          backgroundColor: '#0e141f',
          border: '1px solid rgba(255,255,255,0.18)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.8)',
        }}
      >
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/10">
          <div>
            <div className="text-xs text-slate-400">
              {company.district} · Ticker {company.ticker} · Security Tier {company.securityLevel}
            </div>
            <h2 className="font-display text-3xl font-bold text-white uppercase tracking-wide">
              {company.name} Headquarters
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          >
            Exit Campus [Esc]
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 py-3 flex items-center gap-2 border-b border-white/10 bg-[#0a0f18]">
          <button
            type="button"
            onClick={() => setMode('work')}
            className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'work'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Work Engineering Shift ({formatMoney(basePay)} base)
          </button>
          <button
            type="button"
            onClick={() => setMode('espionage')}
            className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'espionage'
                ? 'bg-[#e05a33] text-white'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Infiltrate & Steal Trade Secrets
          </button>
        </div>

        {/* Drone Recon Perimeter Briefing Banner */}
        <div
          data-testid="campus-recon-briefing"
          data-scouted={reconBriefing.scouted ? '1' : '0'}
          className="px-6 py-3 flex flex-col gap-1.5 border-b border-white/10"
          style={{
            backgroundColor: reconBriefing.scouted ? 'rgba(8, 51, 68, 0.45)' : 'rgba(15, 23, 42, 0.65)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Drone Recon Intel
            </span>
            <span
              className={`font-mono-num text-[11px] font-bold px-2 py-0.5 ${
                reconBriefing.scouted
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                  : 'bg-slate-800 text-slate-400 border border-white/10'
              }`}
            >
              {reconBriefing.bonusLabel}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-snug">{reconBriefing.summaryLine}</p>
          {reconBriefing.spottedGuards.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {reconBriefing.spottedGuards.map((sg) => (
                <span
                  key={sg.id}
                  className="px-2 py-0.5 font-mono-num text-[11px] text-cyan-200 bg-cyan-950/70 border border-cyan-400/30"
                >
                  {sg.label} · HP {sg.hp}/{sg.maxHp} · {sg.alerted ? 'ALERTED' : 'PATROL'}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6">
          {mode === 'work' ? (
            shiftDone ? (
              <div className="flex flex-col items-start gap-4">
                <h3 className="text-lg font-bold text-emerald-400">Shift Completed & Logged</h3>
                <p className="text-sm text-slate-300">
                  Your paycheck has been deposited to your account and your engineering XP increased. You can work another shift or leave the campus.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTaskIdx(0);
                      setCorrectCount(0);
                      setShiftDone(false);
                    }}
                    className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                  >
                    Work Another Shift
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  >
                    Return to Street
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-emerald-400">
                    Sprint Ticket {taskIdx + 1} of 2 · Role: {tier.title}
                  </span>
                  <span className="text-xs text-slate-400">Up to 1.3x performance bonus</span>
                </div>
                <p className="text-base font-semibold text-white leading-snug">
                  {currentTask.prompt}
                </p>
                <div className="flex flex-col gap-2">
                  {currentTask.options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleWorkChoice(idx)}
                      className="p-3.5 text-left text-sm text-slate-100 bg-[#141c2b] hover:bg-[#1c283d] border border-white/10 transition-colors cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-bold text-amber-300">
                  Server Vault Breach — {company.name}
                </span>
                <span className="font-mono-num text-xs text-slate-300">
                  Decryption {breachStep} / {targetSequence.length}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {breachMessage} Warning: Exfiltrating proprietary files triggers campus security outside and raises your Wanted level.
              </p>

              {/* 3x3 Tactical Firewall Node Matrix */}
              <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto w-full py-2">
                {Array.from({ length: 9 }).map((_, idx) => {
                  const isTarget = targetSequence[breachStep] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-label={isTarget ? `Decrypt active node ${idx + 1}` : `Firewall node ${idx + 1}`}
                      onClick={() => handleNodeClick(idx)}
                      className={`h-14 font-mono-num text-sm font-bold transition-colors cursor-pointer ${
                        isTarget
                          ? 'bg-[#e05a33] hover:bg-[#eb6942] text-white border border-amber-300'
                          : 'bg-[#141c2b] hover:bg-[#1c283d] text-slate-400 border border-white/10'
                      }`}
                    >
                      {isTarget ? `KEY-${idx + 1}` : `0x${(idx + 10).toString(16).toUpperCase()}`}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
