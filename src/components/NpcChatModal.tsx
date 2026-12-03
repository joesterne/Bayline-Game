import React, { useEffect, useMemo, useRef, useState } from 'react';
import { computeCityNewsImpact } from '../game/news';
import {
  getNpcPersonaBio,
  getNpcStarterPrompts,
  getNpcWeatherReaction,
  selectNpcChatModel,
} from '../game/npcAi';
import {
  getNpcDialogueChoices,
  getNpcReputationRecord,
  getNpcSecretWillingness,
  getNpcStandingLabel,
  getNpcStandingTier,
} from '../game/npcReputation';
import {
  EconomyState,
  NpcChatMessage,
  NpcChatTarget,
  NpcDialogueChoice,
  NpcSpeedMode,
  NpcStandingTier,
  WeatherState,
} from '../game/types';
import { WEATHER_PROFILES } from '../game/weather';

interface NpcChatModalProps {
  target: NpcChatTarget;
  nearbyNpcs: NpcChatTarget[];
  threads: Record<string, NpcChatMessage[]>;
  speedMode: NpcSpeedMode;
  economy: EconomyState;
  weather: WeatherState;
  isSending: boolean;
  error: string | null;
  onSelectTarget: (target: NpcChatTarget) => void;
  onChangeSpeedMode: (mode: NpcSpeedMode) => void;
  onSelectDialogueChoice: (choice: NpcDialogueChoice) => void;
  onSendMessage: (text: string) => void;
  onRetryLast: () => void;
  onClearThread: (npcId: string) => void;
  onClose: () => void;
}

function formatRoleLabel(role: NpcChatTarget['role']): string {
  if (role === 'police') return 'SFPD Officer';
  if (role === 'guard') return 'Campus Security';
  return 'SF Local';
}

function standingBadgeClasses(tier: NpcStandingTier): string {
  switch (tier) {
    case 'hostile':
      return 'bg-red-950/80 text-red-200 border border-red-500/50';
    case 'wary':
      return 'bg-amber-950/75 text-amber-200 border border-amber-500/45';
    case 'neutral':
      return 'bg-slate-800 text-slate-200 border border-white/15';
    case 'friendly':
      return 'bg-sky-950/80 text-sky-200 border border-sky-400/50';
    case 'trusted':
      return 'bg-emerald-950/80 text-emerald-200 border border-emerald-400/55';
  }
}

export const NpcChatModal: React.FC<NpcChatModalProps> = ({
  target,
  nearbyNpcs,
  threads,
  speedMode,
  economy,
  weather,
  isSending,
  error,
  onSelectTarget,
  onChangeSpeedMode,
  onSelectDialogueChoice,
  onSendMessage,
  onRetryLast,
  onClearThread,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const messages = threads[target.id] ?? [];
  const newsImpact = useMemo(() => computeCityNewsImpact(economy.newsFeed), [economy.newsFeed]);
  const modelSpec = useMemo(() => selectNpcChatModel(speedMode), [speedMode]);
  const personaBio = useMemo(
    () => getNpcPersonaBio(target.speaker, target.role),
    [target.speaker, target.role],
  );
  const weatherReaction = useMemo(
    () => getNpcWeatherReaction(weather, target.role, target.speaker),
    [weather, target.role, target.speaker],
  );
  const npcRepRecord = useMemo(
    () => getNpcReputationRecord(economy, target.id, target.speaker, target.role),
    [economy, target.id, target.speaker, target.role],
  );
  const standingTier = getNpcStandingTier(npcRepRecord.score);
  const standingLabel = getNpcStandingLabel(standingTier);
  const secretWillingness = useMemo(
    () => getNpcSecretWillingness(npcRepRecord),
    [npcRepRecord],
  );
  const dialogueChoices = useMemo(
    () => getNpcDialogueChoices(target, economy, weather),
    [target, economy, weather],
  );
  const starterPrompts = useMemo(
    () => getNpcStarterPrompts(target, economy, weather),
    [target, economy, weather],
  );

  // Merge active target into switcher list in case it walked slightly out of range mid-chat
  const npcRoster = useMemo(() => {
    const exists = nearbyNpcs.some((n) => n.id === target.id);
    return exists ? nearbyNpcs : [target, ...nearbyNpcs];
  }, [nearbyNpcs, target]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending, error, target.id]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [target.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft('');
    onSendMessage(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label={`Local NPC AI Comms: ${target.speaker}`}
      data-testid="npc-chat-modal"
    >
      <div
        className="w-full max-w-3xl h-[min(86vh,700px)] flex flex-col overflow-hidden"
        style={{
          backgroundColor: '#0e141f',
          border: '1px solid rgba(255,255,255,0.16)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.68)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-4 shrink-0"
          style={{
            backgroundColor: '#131b2b',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 bg-[#e05a33] text-white">
                {formatRoleLabel(target.role)}
              </span>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white truncate">
                {target.speaker}
              </h2>
              {economy.wantedLevel > 0 && (
                <span className="font-mono-num text-xs font-bold text-red-400">
                  ★{economy.wantedLevel} Pursuit
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              {target.district} · {WEATHER_PROFILES[weather].label} · City Mood: {newsImpact.moodLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={messages.length === 0 || isSending}
              onClick={() => onClearThread(target.id)}
              className="px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Clear Thread
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 cursor-pointer"
            >
              Close [Esc]
            </button>
          </div>
        </div>

        {/* Nearby Locals Switcher & Gemini Model Routing Strip */}
        <div
          className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0"
          style={{
            backgroundColor: '#0b1019',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div className="flex flex-wrap items-center gap-1.5 max-w-full" role="tablist" aria-label="Nearby San Francisco NPCs">
            {npcRoster.map((npc) => {
              const active = npc.id === target.id;
              const turnCount = threads[npc.id]?.length ?? 0;
              const npcRec = getNpcReputationRecord(economy, npc.id, npc.speaker, npc.role);
              return (
                <button
                  key={npc.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectTarget(npc)}
                  className={`px-2.5 py-1 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#e05a33] text-white'
                      : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span>{npc.speaker}</span>
                  <span className="font-mono-num text-[10px] opacity-80">
                    {Math.round(npc.distance)}m
                  </span>
                  {npcRec.score !== 0 && (
                    <span
                      className={`px-1 text-[10px] font-mono-num ${
                        npcRec.score > 0
                          ? 'bg-emerald-950/80 text-emerald-300'
                          : 'bg-red-950/80 text-red-300'
                      }`}
                    >
                      {npcRec.score > 0 ? `+${npcRec.score}` : npcRec.score}
                    </span>
                  )}
                  {turnCount > 0 && (
                    <span
                      className="px-1 text-[10px] font-mono-num bg-black/35 text-amber-300"
                      aria-label={`${turnCount} messages in thread`}
                    >
                      {turnCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0" role="group" aria-label="NPC Response Speed">
            <button
              type="button"
              data-testid="npc-speed-standard"
              aria-pressed={speedMode === 'standard'}
              onClick={() => onChangeSpeedMode('standard')}
              className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                speedMode === 'standard'
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Standard · Hydrogen
            </button>
            <button
              type="button"
              data-testid="npc-speed-fast"
              aria-pressed={speedMode === 'fast'}
              onClick={() => onChangeSpeedMode('fast')}
              className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                speedMode === 'fast'
                  ? 'bg-amber-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Fast · Flash Lite
            </button>
          </div>
        </div>

        {/* Persona Context & Individual Reputation Strip */}
        <div
          className="px-5 py-2.5 text-xs text-slate-300 flex flex-col gap-2 shrink-0"
          style={{
            backgroundColor: '#101725',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="leading-snug line-clamp-2">{personaBio}</p>
              <p data-testid="npc-weather-attitude" className="text-[11px] text-amber-200/90 mt-1">
                Weather Attitude: {weatherReaction.attitudeSummary}
              </p>
            </div>
            <span className="font-mono-num text-[11px] text-sky-300 whitespace-nowrap shrink-0">
              {modelSpec.model}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="npc-reputation-badge"
                className={`px-2 py-0.5 text-[11px] font-semibold font-mono-num ${standingBadgeClasses(standingTier)}`}
              >
                {standingLabel} · {npcRepRecord.score >= 0 ? `+${npcRepRecord.score}` : npcRepRecord.score} Rep
              </span>
              {npcRepRecord.combatHitsReceived > 0 && (
                <span
                  data-testid="npc-combat-history"
                  className="px-2 py-0.5 text-[11px] font-semibold bg-red-950/75 text-red-200 border border-red-500/40"
                >
                  Combat Memory: {npcRepRecord.combatHitsReceived} Hit
                  {npcRepRecord.combatHitsReceived > 1 ? 's' : ''}
                  {npcRepRecord.knockdownsReceived > 0
                    ? ` · ${npcRepRecord.knockdownsReceived} KO`
                    : ''}
                </span>
              )}
              <span
                data-testid="npc-secret-willingness"
                className={`px-2 py-0.5 text-[11px] font-semibold ${
                  secretWillingness.status === 'willing' || secretWillingness.status === 'divulged'
                    ? 'bg-emerald-950/75 text-emerald-200 border border-emerald-500/40'
                    : secretWillingness.status === 'refuses'
                      ? 'bg-red-950/60 text-red-300 border border-red-500/30'
                      : 'bg-slate-800/90 text-slate-300 border border-white/10'
                }`}
                title={secretWillingness.detail}
              >
                Secrets: {secretWillingness.label}
                {secretWillingness.status !== 'willing' &&
                secretWillingness.status !== 'divulged'
                  ? ` (Need +${secretWillingness.threshold})`
                  : ''}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-24 h-1.5 bg-slate-800 overflow-hidden" aria-hidden="true">
                <div
                  className={`h-full transition-all ${
                    npcRepRecord.score >= 45
                      ? 'bg-emerald-400'
                      : npcRepRecord.score >= 20
                        ? 'bg-sky-400'
                        : npcRepRecord.score <= -35
                          ? 'bg-red-500'
                          : npcRepRecord.score < 0
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                  }`}
                  style={{ width: `${Math.max(4, Math.round(((npcRepRecord.score + 100) / 200) * 100))}%` }}
                />
              </div>
              <span className="text-[10px] text-slate-400 hidden sm:inline">
                {secretWillingness.detail}
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Multi-Turn Conversation Thread */}
        <div
          data-testid="npc-chat-thread"
          className="flex-1 min-h-0 overflow-y-auto px-5 py-4 flex flex-col gap-3"
        >
          {messages.length === 0 ? (
            <div className="my-auto flex flex-col items-center text-center gap-3 py-6">
              <div className="max-w-md">
                <p className="text-sm font-semibold text-white">
                  Start a live conversation with {target.speaker}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  History stays saved per NPC as you explore {target.district} and the rest of San Francisco.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 max-w-xl mt-1">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(prompt)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/90 hover:bg-slate-700 border border-white/10 cursor-pointer disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  data-testid={`npc-msg-${msg.role}`}
                  className={`flex flex-col max-w-[82%] ${
                    isUser ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1 px-0.5">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isUser ? 'text-amber-300' : 'text-sky-300'
                      }`}
                    >
                      {isUser ? 'You' : target.speaker}
                    </span>
                    {!isUser && msg.model && (
                      <span className="font-mono-num text-[10px] text-slate-500">
                        {msg.model}
                      </span>
                    )}
                    {isUser && typeof msg.reputationDelta === 'number' && msg.reputationDelta !== 0 && (
                      <span
                        className={`font-mono-num text-[10px] font-semibold ${
                          msg.reputationDelta > 0 ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {msg.reputationDelta > 0 ? `+${msg.reputationDelta}` : msg.reputationDelta} Rep
                      </span>
                    )}
                  </div>
                  <div
                    className="px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap"
                    style={{
                      backgroundColor: isUser
                        ? 'rgba(224, 90, 51, 0.22)'
                        : '#162033',
                      border: isUser
                        ? '1px solid rgba(224, 90, 51, 0.5)'
                        : '1px solid rgba(255, 255, 255, 0.12)',
                      color: '#f1f5f9',
                    }}
                  >
                    {msg.text}
                    {msg.divulgedSecretTitle && (
                      <div
                        data-testid="npc-secret-divulged-callout"
                        className="mt-2 px-2.5 py-1.5 text-xs font-semibold bg-emerald-950/80 border border-emerald-400/50 text-emerald-200"
                      >
                        Secret Divulged &amp; Added to Inventory: {msg.divulgedSecretTitle}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isSending && (
            <div className="self-start flex items-center gap-2 px-3.5 py-2 text-xs text-sky-300 bg-[#162033] border border-white/10">
              <span className="inline-block w-2 h-2 bg-sky-400 animate-pulse" />
              <span>{target.speaker} is replying via {modelSpec.shortLabel}...</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              data-testid="npc-chat-error"
              className="px-3.5 py-2.5 text-xs flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'rgba(127, 29, 29, 0.45)',
                border: '1px solid rgba(248, 113, 113, 0.5)',
                color: '#fecaca',
              }}
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={onRetryLast}
                disabled={isSending}
                className="px-2.5 py-1 font-semibold bg-red-700 hover:bg-red-600 text-white shrink-0 cursor-pointer disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Dynamic Reputation-Influenced Dialogue Choices */}
        <div
          data-testid="npc-dialogue-choices"
          className="px-5 py-2.5 flex flex-col gap-1.5 shrink-0"
          style={{
            backgroundColor: '#0e1522',
            borderTop: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-semibold uppercase tracking-wider text-slate-300">
              Dialogue Choices ({standingLabel})
            </span>
            <span>Choices update live based on {target.speaker}&rsquo;s trust &amp; combat history</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {dialogueChoices.map((choice) => {
              const isSecret = choice.tone === 'secret';
              const isIntimidate = choice.tone === 'intimidate';
              const isApologyOrBribe = choice.tone === 'apology' || choice.tone === 'bribe';
              return (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`npc-choice-${choice.id}`}
                  disabled={choice.locked || isSending}
                  title={choice.lockReason ?? choice.promptText}
                  onClick={() => onSelectDialogueChoice(choice)}
                  className={`px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 border transition-colors ${
                    choice.locked
                      ? 'bg-slate-900/70 text-slate-500 border-white/10 cursor-not-allowed'
                      : isSecret
                        ? 'bg-emerald-950/85 hover:bg-emerald-900/90 text-emerald-200 border-emerald-400/55 cursor-pointer'
                        : isIntimidate
                          ? 'bg-red-950/70 hover:bg-red-900/80 text-red-200 border-red-500/40 cursor-pointer'
                          : isApologyOrBribe
                            ? 'bg-amber-950/70 hover:bg-amber-900/80 text-amber-200 border-amber-500/40 cursor-pointer'
                            : 'bg-slate-800/95 hover:bg-slate-700 text-slate-100 border-white/15 cursor-pointer'
                  } disabled:opacity-60`}
                >
                  <span>{choice.label}</span>
                  <span
                    className={`font-mono-num text-[10px] px-1 py-0.2 ${
                      choice.locked
                        ? 'bg-black/40 text-slate-400'
                        : isSecret
                          ? 'bg-emerald-900/80 text-emerald-200'
                          : choice.reputationDelta < 0
                            ? 'bg-red-900/70 text-red-200'
                            : 'bg-black/35 text-amber-300'
                    }`}
                  >
                    {choice.badgeLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Message Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="px-5 py-3 flex items-center gap-2.5 shrink-0"
          style={{
            backgroundColor: '#131b2b',
            borderTop: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={draft}
            maxLength={1200}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Ask ${target.speaker} about ${target.district}, market rumors, or street intel...`}
            aria-label={`Message ${target.speaker}`}
            className="flex-1 h-10 px-3.5 text-sm text-white placeholder-slate-400 bg-[#0b1019] border border-white/15 focus:outline-none focus:border-[#e05a33]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSending}
            className="h-10 px-5 text-xs font-bold uppercase tracking-wider bg-[#e05a33] hover:bg-[#eb6942] text-white disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            {isSending ? 'Sending...' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
};
