import React, { useState } from 'react';
import { ACHIEVEMENTS, evaluateAchievementProgress } from '../game/achievements';
import {
  calculateNetWorth,
  calculatePortfolioValue,
  CAREER_TIERS,
  CONSUMABLES,
  formatMoney,
  getCityNewsImpact,
  TECH_COMPANIES,
  WEAPONS,
} from '../game/economy';
import { getReputationTier } from '../game/missions';
import { formatNewsTime, getAdjustedStorePrice } from '../game/news';
import { DRONE_BATTERY_PACK_PRICE, DRONE_OPTICS_UPGRADE_PRICE } from '../game/reconDrone';
import {
  CompanyId,
  ConsumableId,
  DailyMission,
  EconomyState,
  NewsCategory,
  NpcAttitudeMood,
  PhoneAppTab,
  StockQuote,
  VehicleModelId,
  WeaponId,
} from '../game/types';

import { FastTravelTab } from './FastTravelTab';

interface BayPhoneModalProps {
  economy: EconomyState;
  playerX: number;
  playerZ: number;
  district: string;
  activeTab: PhoneAppTab;
  onSelectTab: (tab: PhoneAppTab) => void;
  onMarkNewsRead: () => void;
  onFastTravel: (destinationId: string) => void;
  onTrackMission: (missionId: string) => void;
  onClaimMission: (missionId: string) => void;
  onAdvanceDayMissions: () => void;
  onSwitchEmployer: (companyId: CompanyId) => void;
  onRemoteWork: (companyId: CompanyId) => void;
  onTradeStock: (ticker: string, action: 'buy' | 'sell', qty: number) => void;
  onBuyProperty: (propertyId: string) => void;
  onCollectRent: () => void;
  onRestSafeHouse: () => void;
  onBuyOrSummonVehicle: (vehicleId: VehicleModelId) => void;
  onBuyWeaponOrAmmo: (weaponId: WeaponId) => void;
  onBuyConsumable: (consumableId: ConsumableId) => void;
  onBuyDroneBattery: () => void;
  onBuyDroneOptics: () => void;
  onClose: () => void;
}

const Sparkline: React.FC<{ data: number[]; up: boolean }> = ({ data, up }) => {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = Math.max(0.5, max - min);
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * 96;
      const y = 26 - ((v - min) / span) * 22;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width="96" height="30" viewBox="0 0 96 30" className="shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={up ? '#4ade80' : '#f87171'}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
      />
    </svg>
  );
};

export const BayPhoneModal: React.FC<BayPhoneModalProps> = ({
  economy,
  playerX,
  playerZ,
  district,
  activeTab,
  onSelectTab,
  onMarkNewsRead,
  onFastTravel,
  onTrackMission,
  onClaimMission,
  onAdvanceDayMissions,
  onSwitchEmployer,
  onRemoteWork,
  onTradeStock,
  onBuyProperty,
  onCollectRent,
  onRestSafeHouse,
  onBuyOrSummonVehicle,
  onBuyWeaponOrAmmo,
  onBuyConsumable,
  onBuyDroneBattery,
  onBuyDroneOptics,
  onClose,
}) => {
  const [newsFilter, setNewsFilter] = useState<'all' | NewsCategory>('all');

  const netWorth = calculateNetWorth(economy);
  const portfolioVal = calculatePortfolioValue(economy.stocks);
  const currentTier = CAREER_TIERS[economy.career.tierIndex];
  const nextTier = CAREER_TIERS[economy.career.tierIndex + 1];
  const ownsAnyProperty = economy.properties.some((p) => p.owned);
  const rentPerMin = economy.properties.reduce((s, p) => (p.owned ? s + p.rentPerMinute : s), 0);
  const repTier = getReputationTier(economy.reputation);
  const claimableMissions = economy.dailyMissions.filter((m) => m.status === 'completed').length;
  const completedOrClaimedCount = economy.dailyMissions.filter(
    (m) => m.status === 'completed' || m.status === 'claimed',
  ).length;
  const newsImpact = getCityNewsImpact(economy);
  const priceMult = newsImpact.storePriceMultiplier;
  const filteredNews =
    newsFilter === 'all'
      ? economy.newsFeed
      : economy.newsFeed.filter((item) => item.category === newsFilter);
  const leadStory = filteredNews[0] ?? null;
  const wireStories = filteredNews.slice(1);

  const achievementProgress = evaluateAchievementProgress(economy);
  const unlockedBadgesCount = achievementProgress.filter((a) => a.unlocked).length;
  const badgeBonusCashEarned = achievementProgress.reduce(
    (sum, a) => (a.unlocked ? sum + a.def.cashReward : sum),
    0,
  );
  const badgeBonusXpEarned = achievementProgress.reduce(
    (sum, a) => (a.unlocked ? sum + a.def.xpReward : sum),
    0,
  );

  const tabs: { id: PhoneAppTab; label: string; badge?: number }[] = [
    { id: 'missions', label: 'Daily Missions', badge: claimableMissions },
    { id: 'travel', label: 'Fast Travel' },
    { id: 'news', label: 'News Feed', badge: economy.unreadNewsCount },
    { id: 'badges', label: 'Badges', badge: unlockedBadgesCount },
    { id: 'careers', label: 'Tech Careers' },
    { id: 'stocks', label: 'BayMarket Stocks' },
    { id: 'realty', label: 'Bay Realty' },
    { id: 'motors', label: 'SF Motors' },
    { id: 'armory', label: 'Armory & Supply' },
  ];

  const moodAccent = (mood: NpcAttitudeMood): string => {
    switch (mood) {
      case 'paranoid':
        return 'text-rose-400';
      case 'uneasy':
        return 'text-amber-300';
      case 'euphoric':
        return 'text-emerald-400';
      case 'bearish':
        return 'text-sky-300';
      default:
        return 'text-slate-200';
    }
  };

  const newsCategoryLabel = (cat: NewsCategory): { text: string; color: string } => {
    switch (cat) {
      case 'espionage':
        return { text: 'ESPIONAGE', color: 'text-rose-400' };
      case 'market':
        return { text: 'MARKET SHIFT', color: 'text-emerald-400' };
      default:
        return { text: 'SF CITY WIRE', color: 'text-sky-300' };
    }
  };

  const categoryColor = (cat: DailyMission['category']): string => {
    switch (cat) {
      case 'Courier':
        return 'text-amber-300';
      case 'Recon':
        return 'text-sky-300';
      case 'Espionage':
        return 'text-rose-300';
      case 'Market':
        return 'text-emerald-300';
      case 'Security':
        return 'text-orange-300';
      default:
        return 'text-slate-200';
    }
  };

  const renderStockRow = (s: StockQuote) => {
    const diff = s.price - s.prevPrice;
    const pct = s.prevPrice > 0 ? (diff / s.prevPrice) * 100 : 0;
    const up = diff >= 0;
    const positionValue = s.sharesOwned * s.price;
    const pnl = s.sharesOwned > 0 ? (s.price - s.avgCost) * s.sharesOwned : 0;

    return (
      <div
        key={s.ticker}
        className="p-3.5 grid grid-cols-1 md:grid-cols-12 items-center gap-3"
        style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <div className="md:col-span-3">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-num text-base font-bold text-white">{s.ticker}</span>
            <span className={`font-mono-num text-xs font-semibold ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
              {up ? '+' : ''}
              {pct.toFixed(1)}%
            </span>
          </div>
          <div className="text-xs text-slate-400 truncate">{s.name}</div>
        </div>

        <div className="md:col-span-2 flex items-center">
          <Sparkline data={s.history} up={up} />
        </div>

        <div className="md:col-span-2 text-right md:text-left">
          <div className="font-mono-num text-base font-bold text-white">${s.price.toFixed(2)}</div>
          <div className="text-xs text-slate-400 font-mono-num">
            Owned: {s.sharesOwned}
          </div>
        </div>

        <div className="md:col-span-2">
          {s.sharesOwned > 0 ? (
            <div className="text-xs font-mono-num">
              <div className="text-slate-200">{formatMoney(positionValue)}</div>
              <div className={pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                {pnl >= 0 ? '+' : ''}
                {formatMoney(pnl)}
              </div>
            </div>
          ) : (
            <span className="text-xs text-slate-500">No position</span>
          )}
        </div>

        <div className="md:col-span-3 flex items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={economy.cash < s.price}
            aria-label={`Buy 1 share of ${s.ticker}`}
            onClick={() => onTradeStock(s.ticker, 'buy', 1)}
            className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Buy 1
          </button>
          <button
            type="button"
            disabled={economy.cash < s.price * 10}
            aria-label={`Buy 10 shares of ${s.ticker}`}
            onClick={() => onTradeStock(s.ticker, 'buy', 10)}
            className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Buy 10
          </button>
          <button
            type="button"
            disabled={s.sharesOwned < 1}
            aria-label={`Sell 1 share of ${s.ticker}`}
            onClick={() => onTradeStock(s.ticker, 'sell', 1)}
            className="px-2.5 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            Sell 1
          </button>
          <button
            type="button"
            disabled={s.sharesOwned < 1}
            aria-label={`Sell all shares of ${s.ticker}`}
            onClick={() => onTradeStock(s.ticker, 'sell', s.sharesOwned)}
            className="px-2.5 py-1.5 text-xs font-semibold bg-slate-700 hover:bg-slate-600 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            All
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="BayPhone Terminal"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden"
        style={{
          backgroundColor: '#0e141f',
          border: '1px solid rgba(255,255,255,0.16)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.78)',
        }}
      >
        {/* Top Bar */}
        <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
          <div className="flex items-baseline gap-5">
            <h2 className="font-display text-3xl font-bold tracking-wide text-white uppercase">
              BayPhone Terminal
            </h2>
            <div className="flex items-center gap-3 text-xs font-mono-num">
              <span className="text-emerald-400 font-bold">Cash {formatMoney(economy.cash)}</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-amber-300 font-semibold" data-testid="phone-reputation">
                Rep {economy.reputation}
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-300">Net Worth {formatMoney(netWorth)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Close [Tab / Esc]
          </button>
        </div>

        {/* App Tab Strip */}
        <div className="px-6 py-2.5 flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0a0f18]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onSelectTab(t.id);
                if (t.id === 'news') {
                  onMarkNewsRead();
                }
              }}
              className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === t.id
                  ? 'bg-[#e05a33] text-white'
                  : 'bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span>{t.label}</span>
              {t.badge !== undefined && t.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-amber-400 text-slate-950 leading-none">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Active App Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {activeTab === 'missions' && (
            <div className="flex flex-col gap-5">
              {/* Day & Street Reputation Summary Banner */}
              <div
                className="p-4 flex flex-wrap items-center justify-between gap-4"
                style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.09)' }}
              >
                <div className="flex-1 min-w-[240px]">
                  <div className="flex items-baseline gap-2.5 text-xs text-slate-400 font-mono-num">
                    <span className="text-amber-300 font-semibold uppercase" data-testid="daily-missions-day">
                      Day {economy.dayNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {completedOrClaimedCount} / {economy.dailyMissions.length} Objectives Met Today
                    </span>
                  </div>
                  <div className="font-display text-2xl font-bold text-white uppercase tracking-wide mt-0.5">
                    {repTier.current.title}
                  </div>
                  <div className="flex items-center gap-3 mt-1.5 max-w-md">
                    <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${repTier.progressPct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-xs text-slate-300 whitespace-nowrap">
                      {economy.reputation} Rep
                      {repTier.next ? ` / ${repTier.next.minRep} to ${repTier.next.title}` : ' (Max Tier)'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Advance to next day and generate new daily missions"
                  onClick={onAdvanceDayMissions}
                  className="px-4 py-2.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Next Day Briefing (New Objectives)
                </button>
              </div>

              {/* Randomized Daily Objectives */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5" data-testid="daily-missions-list">
                {economy.dailyMissions.map((m) => {
                  const isTracked = economy.trackedMissionId === m.id && m.status === 'active';
                  const isReady = m.status === 'completed';
                  const isClaimed = m.status === 'claimed';
                  const pct = Math.min(100, (m.progress / Math.max(1, m.goal)) * 100);

                  return (
                    <div
                      key={m.id}
                      className="p-4 flex flex-col justify-between gap-4"
                      style={{
                        backgroundColor: isReady
                          ? 'rgba(16, 185, 129, 0.1)'
                          : isTracked
                            ? 'rgba(250, 204, 21, 0.06)'
                            : '#141c2b',
                        border: isReady
                          ? '1px solid rgba(52, 211, 153, 0.55)'
                          : isTracked
                            ? '1px solid rgba(250, 204, 21, 0.45)'
                            : '1px solid rgba(255,255,255,0.08)',
                        opacity: isClaimed ? 0.65 : 1,
                      }}
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num uppercase tracking-wider">
                          <span className={`font-bold ${categoryColor(m.category)}`}>{m.category}</span>
                          <span
                            className={
                              isReady
                                ? 'text-emerald-400 font-bold'
                                : isClaimed
                                  ? 'text-slate-400'
                                  : isTracked
                                    ? 'text-amber-300 font-semibold'
                                    : 'text-slate-400'
                            }
                          >
                            {isReady
                              ? 'Ready to Claim'
                              : isClaimed
                                ? 'Claimed'
                                : isTracked
                                  ? 'Tracked'
                                  : 'In Progress'}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-white leading-snug">{m.title}</h3>
                        <p className="text-xs text-slate-300 leading-relaxed">{m.description}</p>
                        <div className="text-[11px] text-slate-400 font-mono-num">
                          Target: <span className="text-slate-200">{m.locationLabel}</span>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3">
                        {/* Objective Progress */}
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400">
                            <span>Progress</span>
                            <span className="text-slate-200">
                              {m.progress} / {m.goal}
                            </span>
                          </div>
                          <div className="h-1.5 bg-slate-800 overflow-hidden">
                            <div
                              className="h-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: isReady || isClaimed ? '#34d399' : '#facc15',
                              }}
                            />
                          </div>
                        </div>

                        {/* Payouts */}
                        <div className="flex items-center justify-between text-xs font-mono-num pt-1 border-t border-white/10">
                          <span className="text-emerald-400 font-bold">+{formatMoney(m.rewardCash)}</span>
                          <span className="text-amber-300 font-semibold">+{m.rewardReputation} Rep</span>
                        </div>

                        {/* Action Button */}
                        {isReady ? (
                          <button
                            type="button"
                            aria-label={`Claim reward for ${m.title}`}
                            onClick={() => onClaimMission(m.id)}
                            className="w-full py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                          >
                            Claim Reward
                          </button>
                        ) : isClaimed ? (
                          <button
                            type="button"
                            disabled
                            className="w-full py-2 text-xs font-semibold bg-emerald-950/60 text-emerald-300/80 cursor-default"
                          >
                            Completed &amp; Claimed
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Track ${m.title} on radar`}
                            onClick={() => onTrackMission(m.id)}
                            className={`w-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              isTracked
                                ? 'bg-amber-400/20 text-amber-200 border border-amber-400/45'
                                : 'bg-slate-800 hover:bg-slate-700 text-white'
                            }`}
                          >
                            {isTracked
                              ? m.targetX !== undefined
                                ? 'Tracked on Radar'
                                : 'Active Focus'
                              : m.targetX !== undefined
                                ? 'Track on Radar'
                                : 'Set Active Focus'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-slate-400">
                Courier &amp; Recon targets appear as a gold diamond on your San Francisco radar and a beacon in the city. New objectives roll automatically every midnight or via Next Day Briefing.
              </p>
            </div>
          )}

          {activeTab === 'travel' && (
            <FastTravelTab
              economy={economy}
              playerX={playerX}
              playerZ={playerZ}
              currentDistrict={district}
              onFastTravel={onFastTravel}
              onOpenRealty={() => onSelectTab('realty')}
            />
          )}

          {activeTab === 'news' && (
            <div className="flex flex-col gap-5" data-testid="news-feed-panel">
              {/* City Impact Pulse Bar */}
              <div
                className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4"
                style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.09)' }}
              >
                <div className="flex flex-col gap-1">
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    NPC Attitude Across SF
                  </div>
                  <div
                    className={`font-display text-2xl font-bold uppercase tracking-wide ${moodAccent(newsImpact.npcMood)}`}
                    data-testid="news-npc-mood"
                  >
                    {newsImpact.moodLabel}
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">{newsImpact.moodDescription}</p>
                </div>

                <div className="flex flex-col gap-1 md:border-l md:border-white/10 md:pl-4">
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    City Store Prices
                  </div>
                  <div
                    className={`font-mono-num text-2xl font-bold ${
                      newsImpact.priceDeltaPct > 0
                        ? 'text-rose-400'
                        : newsImpact.priceDeltaPct < 0
                          ? 'text-emerald-400'
                          : 'text-white'
                    }`}
                    data-testid="news-store-price-mult"
                  >
                    {newsImpact.priceDeltaPct > 0
                      ? `+${newsImpact.priceDeltaPct}%`
                      : newsImpact.priceDeltaPct < 0
                        ? `${newsImpact.priceDeltaPct}%`
                        : 'Baseline'}{' '}
                    <span className="text-sm font-semibold text-slate-400">
                      ({priceMult.toFixed(2)}x)
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">
                    Applies live to Armory weapons, ammo, food/medical supplies, and SF Motors.
                  </p>
                </div>

                <div className="flex flex-col gap-1 md:border-l md:border-white/10 md:pl-4">
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    Security Vigilance
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-white">
                    {Math.round(newsImpact.guardSuspicionMultiplier * 100)}%
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">
                    Corporate espionage headlines expand campus guard detection range across districts.
                  </p>
                </div>
              </div>

              {/* Wire Filter Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Headlines' },
                      { id: 'espionage', label: 'Espionage' },
                      { id: 'market', label: 'Market Shifts' },
                      { id: 'city', label: 'SF City' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setNewsFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        newsFilter === f.id
                          ? 'bg-slate-200 text-slate-950'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="text-xs font-mono-num text-slate-400">
                  {filteredNews.length} {filteredNews.length === 1 ? 'dispatch' : 'dispatches'} on wire
                </div>
              </div>

              {/* Lead Breaking Headline */}
              {leadStory ? (
                <article
                  className="p-5 flex flex-col gap-3"
                  data-testid="news-lead-story"
                  style={{
                    backgroundColor:
                      leadStory.category === 'espionage'
                        ? 'rgba(225, 29, 72, 0.08)'
                        : leadStory.category === 'market'
                          ? 'rgba(16, 185, 129, 0.07)'
                          : '#141c2b',
                    border:
                      leadStory.category === 'espionage'
                        ? '1px solid rgba(244, 63, 94, 0.4)'
                        : leadStory.category === 'market'
                          ? '1px solid rgba(52, 211, 153, 0.35)'
                          : '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num uppercase tracking-wider">
                    <div className="flex items-center gap-2.5">
                      <span className={`font-bold ${newsCategoryLabel(leadStory.category).color}`}>
                        {newsCategoryLabel(leadStory.category).text}
                      </span>
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <span className="text-slate-300 font-semibold">{leadStory.outlet}</span>
                      {leadStory.ticker && (
                        <>
                          <span className="text-slate-500" aria-hidden="true">·</span>
                          <span className="text-amber-300 font-bold">${leadStory.ticker}</span>
                        </>
                      )}
                    </div>
                    <span className="text-slate-400">
                      Day {leadStory.dayNumber} · {formatNewsTime(leadStory.timestampMinutes)}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl font-bold text-white leading-tight tracking-wide">
                    {leadStory.headline}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{leadStory.summary}</p>

                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-white/10 text-xs font-mono-num">
                    <span className={moodAccent(leadStory.npcMood)}>
                      {leadStory.attitudeEffectLabel}
                    </span>
                    <span className="text-slate-500" aria-hidden="true">·</span>
                    <span
                      className={
                        leadStory.priceModifierDelta > 0
                          ? 'text-rose-300'
                          : leadStory.priceModifierDelta < 0
                            ? 'text-emerald-300'
                            : 'text-slate-300'
                      }
                    >
                      {leadStory.priceEffectLabel}
                    </span>
                  </div>
                </article>
              ) : (
                <div
                  className="p-6 text-center text-sm text-slate-400"
                  style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.08)' }}
                >
                  No headlines in this category yet. Breach corporate servers or make big BayMarket trades to move San Francisco news.
                </div>
              )}

              {/* Recent Wire Dispatches */}
              {wireStories.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="news-wire-list">
                  {wireStories.map((story) => {
                    const catMeta = newsCategoryLabel(story.category);
                    return (
                      <article
                        key={story.id}
                        className="p-4 flex flex-col justify-between gap-2.5"
                        style={{
                          backgroundColor: '#141c2b',
                          border: '1px solid rgba(255,255,255,0.08)',
                        }}
                      >
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num uppercase tracking-wider">
                            <span className={`font-bold ${catMeta.color}`}>{catMeta.text}</span>
                            <span className="text-slate-400">
                              Day {story.dayNumber} · {formatNewsTime(story.timestampMinutes)}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-white leading-snug">
                            {story.headline}
                          </h4>
                          <p className="text-xs text-slate-400 leading-relaxed">{story.summary}</p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] font-mono-num">
                          <span className="text-slate-400">{story.outlet}</span>
                          <span
                            className={
                              story.priceModifierDelta > 0
                                ? 'text-rose-300'
                                : story.priceModifierDelta < 0
                                  ? 'text-emerald-300'
                                  : 'text-slate-400'
                            }
                          >
                            {story.priceEffectLabel}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'badges' && (
            <div className="flex flex-col gap-5" data-testid="badges-panel">
              <div
                className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4"
                style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.09)' }}
              >
                <div className="flex flex-col gap-1">
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    San Francisco Milestones
                  </div>
                  <div className="font-display text-2xl font-bold text-white uppercase tracking-wide font-mono-num">
                    {unlockedBadgesCount} / {ACHIEVEMENTS.length} Unlocked
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">
                    Milestones trigger automatically in real time across career, markets, combat, and driving.
                  </p>
                </div>

                <div className="flex flex-col gap-1 md:border-l md:border-white/10 md:pl-4">
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    Bonus Cash Awarded
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-emerald-400">
                    {formatMoney(badgeBonusCashEarned)}
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">
                    Direct cash payouts deposited upon each milestone unlock.
                  </p>
                </div>

                <div className="flex flex-col gap-1 md:border-l md:border-white/10 md:pl-4">
                  <div className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    Bonus Career XP
                  </div>
                  <div className="font-mono-num text-2xl font-bold text-amber-300">
                    +{badgeBonusXpEarned} XP
                  </div>
                  <p className="text-xs text-slate-400 leading-snug">
                    Accelerates promotion through Engineering &amp; VP tiers.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5" data-testid="badges-list">
                {achievementProgress.map((item) => {
                  const { def, unlocked, progress, goal, pct } = item;
                  const progressLabel =
                    def.id === 'net_worth_50k'
                      ? `${formatMoney(progress)} / ${formatMoney(goal)}`
                      : `${progress} / ${goal}`;
                  return (
                    <div
                      key={def.id}
                      data-badge-id={def.id}
                      data-unlocked={unlocked ? '1' : '0'}
                      className="p-4 flex flex-col justify-between gap-3"
                      style={{
                        backgroundColor: unlocked ? 'rgba(250, 204, 21, 0.08)' : '#141c2b',
                        border: unlocked
                          ? '1px solid rgba(250, 204, 21, 0.5)'
                          : '1px solid rgba(255,255,255,0.08)',
                      }}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num uppercase tracking-wider">
                          <span className="text-sky-300 font-bold">{def.category}</span>
                          <span className={unlocked ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                            {unlocked ? 'UNLOCKED' : 'LOCKED'}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-white leading-snug">{def.title}</h3>
                        <p className="text-xs text-slate-300 leading-relaxed">{def.description}</p>
                      </div>

                      <div className="flex flex-col gap-2.5">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-400">
                            <span>Milestone Progress</span>
                            <span className="text-slate-200">{progressLabel}</span>
                          </div>
                          <div className="h-1.5 bg-slate-800 overflow-hidden">
                            <div
                              className="h-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: unlocked ? '#facc15' : '#38bdf8',
                              }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs font-mono-num pt-1.5 border-t border-white/10">
                          <span className="text-emerald-400 font-bold">+{formatMoney(def.cashReward)}</span>
                          <span className="text-amber-300 font-semibold">+{def.xpReward} Career XP</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'careers' && (
            <div className="flex flex-col gap-5">
              <div
                className="p-4 flex flex-wrap items-center justify-between gap-4"
                style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.09)' }}
              >
                <div>
                  <div className="text-xs text-slate-400">Current Engineering Rank</div>
                  <div className="font-display text-2xl font-bold text-white uppercase tracking-wide">
                    {currentTier.title}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5 font-mono-num">
                    Pay Multiplier {currentTier.payMultiplier.toFixed(2)}x · Shifts Completed {economy.career.shiftsCompleted} · XP {economy.career.xp}
                    {nextTier ? ` / ${nextTier.xpRequired} to ${nextTier.title}` : ' (Max Rank)'}
                  </div>
                </div>
                {economy.career.employerId && (
                  <button
                    type="button"
                    onClick={() => onRemoteWork(economy.career.employerId!)}
                    className="px-4 py-2.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Run Quick Remote Sprint (+{formatMoney(Math.round(TECH_COMPANIES[economy.career.employerId].baseSalary * currentTier.payMultiplier * 0.7))})
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {Object.values(TECH_COMPANIES).map((c) => {
                  const employed = economy.career.employerId === c.id;
                  const estPay = Math.round(c.baseSalary * currentTier.payMultiplier);
                  return (
                    <div
                      key={c.id}
                      className="p-4 flex flex-col justify-between gap-3"
                      style={{
                        backgroundColor: employed ? 'rgba(56, 189, 248, 0.09)' : '#141c2b',
                        border: employed
                          ? '1px solid rgba(56, 189, 248, 0.5)'
                          : '1px solid rgba(255,255,255,0.08)',
                      }}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-base font-bold text-white">{c.name}</h3>
                          <span className="font-mono-num text-xs text-sky-300">{c.ticker}</span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {c.district} · Security Tier {c.securityLevel} · Campus Shift Pay{' '}
                          <span className="font-mono-num text-emerald-400 font-semibold">
                            {formatMoney(estPay)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-2">
                          Visit the glowing campus entrance in {c.district} and press <strong>E</strong> to work full on-site shifts or breach servers for trade secrets.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={employed}
                          onClick={() => onSwitchEmployer(c.id)}
                          className={`flex-1 py-2 text-xs font-semibold transition-colors ${
                            employed
                              ? 'bg-sky-600/30 text-sky-200 border border-sky-400/40'
                              : 'bg-slate-800 hover:bg-slate-700 text-white cursor-pointer'
                          }`}
                        >
                          {employed ? 'Current Employer' : `Accept Offer at ${c.name}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'stocks' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">San Francisco Tech Exchange (Live)</h3>
                  <p className="text-xs text-slate-400">
                    Tip: Leak stolen corporate secrets from your Inventory to crash a company&apos;s stock and buy the dip.
                  </p>
                </div>
                <div className="text-xs font-mono-num text-slate-200">
                  Portfolio Value: <strong className="text-emerald-400">{formatMoney(portfolioVal)}</strong>
                </div>
              </div>
              <div className="flex flex-col gap-2.5">
                {economy.stocks.map(renderStockRow)}
              </div>
            </div>
          )}

          {activeTab === 'realty' && (
            <div className="flex flex-col gap-4">
              <div
                className="p-4 flex flex-wrap items-center justify-between gap-4"
                style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.09)' }}
              >
                <div>
                  <div className="text-xs text-slate-400">Bay Area Property Portfolio</div>
                  <div className="font-mono-num text-xl font-bold text-white">
                    Passive Income: {formatMoney(rentPerMin)}/min · Ready to Collect:{' '}
                    <span className="text-emerald-400">{formatMoney(economy.unclaimedRent)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={Math.floor(economy.unclaimedRent) <= 0}
                    onClick={onCollectRent}
                    className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Collect Rent ({formatMoney(Math.floor(economy.unclaimedRent))})
                  </button>
                  <button
                    type="button"
                    disabled={!ownsAnyProperty}
                    onClick={onRestSafeHouse}
                    className="px-4 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Rest at Safe House (Heal & Clear Heat)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {economy.properties.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex flex-col justify-between gap-3"
                    style={{
                      backgroundColor: p.owned ? 'rgba(16, 185, 129, 0.09)' : '#141c2b',
                      border: p.owned
                        ? '1px solid rgba(16, 185, 129, 0.45)'
                        : '1px solid rgba(255,255,255,0.08)',
                    }}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-bold text-white">{p.name}</h3>
                        <span className="font-mono-num text-sm font-bold text-amber-300">
                          {p.owned ? 'OWNED' : formatMoney(p.price)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {p.district} · Yields {formatMoney(p.rentPerMinute)}/min
                      </div>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">{p.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={p.owned || economy.cash < p.price}
                      onClick={() => onBuyProperty(p.id)}
                      className={`w-full py-2 text-xs font-semibold transition-colors ${
                        p.owned
                          ? 'bg-emerald-900/40 text-emerald-300'
                          : economy.cash >= p.price
                            ? 'bg-[#e05a33] hover:bg-[#eb6942] text-white cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {p.owned ? 'Safe House Owned' : `Buy Property (${formatMoney(p.price)})`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'motors' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">SF Motors Showroom & Valet Delivery</h3>
                  <p className="text-xs text-slate-400">
                    Purchased cars are immediately delivered to the street near your location. Press <strong>F</strong> beside any vehicle to drive.
                  </p>
                </div>
                {newsImpact.priceDeltaPct !== 0 && (
                  <div
                    className={`text-xs font-mono-num font-semibold ${
                      newsImpact.priceDeltaPct > 0 ? 'text-rose-300' : 'text-emerald-300'
                    }`}
                  >
                    News Impact: {newsImpact.priceDeltaPct > 0 ? '+' : ''}
                    {newsImpact.priceDeltaPct}% ({newsImpact.moodLabel})
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {economy.vehicles.map((v) => {
                  const isActive = economy.activeVehicleModel === v.id;
                  const adjustedPrice = getAdjustedStorePrice(v.price, priceMult);
                  return (
                    <div
                      key={v.id}
                      className="p-4 flex flex-col justify-between gap-3"
                      style={{
                        backgroundColor: isActive ? 'rgba(56, 189, 248, 0.08)' : '#141c2b',
                        border: isActive
                          ? '1px solid rgba(56, 189, 248, 0.5)'
                          : '1px solid rgba(255,255,255,0.08)',
                      }}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-base font-bold text-white">{v.name}</h3>
                          <span className="font-mono-num text-sm font-bold text-amber-300 flex items-baseline gap-1.5">
                            {v.owned ? (
                              'OWNED'
                            ) : (
                              <>
                                {adjustedPrice !== v.price && (
                                  <span className="text-xs text-slate-500 line-through font-normal">
                                    {formatMoney(v.price)}
                                  </span>
                                )}
                                <span>{formatMoney(adjustedPrice)}</span>
                              </>
                            )}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{v.category}</div>
                        <div className="grid grid-cols-3 gap-2 mt-3 text-xs font-mono-num text-slate-300">
                          <div>Top {Math.round(v.topSpeed * 2.4)} MPH</div>
                          <div>Accel {v.acceleration}</div>
                          <div>Grip {v.handling.toFixed(1)}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!v.owned && economy.cash < adjustedPrice}
                        onClick={() => onBuyOrSummonVehicle(v.id)}
                        className={`w-full py-2 text-xs font-semibold transition-colors ${
                          v.owned
                            ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                            : economy.cash >= adjustedPrice
                              ? 'bg-[#e05a33] hover:bg-[#eb6942] text-white cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {v.owned ? 'Deliver Vehicle to Street' : `Buy ${v.name} (${formatMoney(adjustedPrice)})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'armory' && (
            <div className="flex flex-col gap-4">
              {newsImpact.priceDeltaPct !== 0 && (
                <div
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num"
                  data-testid="armory-news-price-banner"
                  style={{
                    backgroundColor:
                      newsImpact.priceDeltaPct > 0
                        ? 'rgba(225, 29, 72, 0.12)'
                        : 'rgba(16, 185, 129, 0.12)',
                    border:
                      newsImpact.priceDeltaPct > 0
                        ? '1px solid rgba(244, 63, 94, 0.35)'
                        : '1px solid rgba(52, 211, 153, 0.35)',
                  }}
                >
                  <span className="text-slate-200">
                    City News Pricing Active: <strong className={moodAccent(newsImpact.npcMood)}>{newsImpact.moodLabel}</strong>
                  </span>
                  <span
                    className={
                      newsImpact.priceDeltaPct > 0
                        ? 'text-rose-300 font-bold'
                        : 'text-emerald-300 font-bold'
                    }
                  >
                    {newsImpact.priceDeltaPct > 0 ? `+${newsImpact.priceDeltaPct}% Surge` : `${newsImpact.priceDeltaPct}% Discount`} ({priceMult.toFixed(2)}x)
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-bold text-white">Underground Armory (Weapons & Ammo)</h3>
                  {(['taser', 'pistol', 'carbine', 'emp'] as WeaponId[]).map((wId) => {
                    const def = WEAPONS[wId];
                    const owned = economy.inventory.ownedWeapons.includes(wId);
                    const ammo = economy.inventory.ammo[wId] ?? 0;
                    const fullAmmo = ammo >= def.maxAmmo;
                    const baseCost = owned ? def.ammoPackPrice : def.price;
                    const cost = getAdjustedStorePrice(baseCost, priceMult);

                    return (
                      <div
                        key={wId}
                        className="p-3.5 flex items-center justify-between gap-3"
                        style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.08)' }}
                      >
                        <div>
                          <div className="text-sm font-semibold text-white">{def.name}</div>
                          <div className="text-xs text-slate-400">
                            {def.role} · DMG {def.damage}
                            {owned ? ` · Ammo ${ammo}/${def.maxAmmo}` : ''}
                            {cost !== baseCost && !fullAmmo && (
                              <span className="ml-1.5 font-mono-num text-slate-500 line-through">
                                {formatMoney(baseCost)}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={(owned && fullAmmo) || economy.cash < cost}
                          onClick={() => onBuyWeaponOrAmmo(wId)}
                          className="px-3.5 py-2 text-xs font-semibold bg-[#e05a33] hover:bg-[#eb6942] disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {owned
                            ? fullAmmo
                              ? 'Max Ammo'
                              : `+${def.ammoPackAmount} Ammo (${formatMoney(cost)})`
                            : `Buy (${formatMoney(cost)})`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-bold text-white">San Francisco Food, Coffee & Medical</h3>
                  {(Object.keys(CONSUMABLES) as ConsumableId[]).map((cId) => {
                    const def = CONSUMABLES[cId];
                    const qty = economy.inventory.consumables[cId] ?? 0;
                    const adjustedPrice = getAdjustedStorePrice(def.price, priceMult);
                    return (
                      <div
                        key={cId}
                        className="p-3.5 flex items-center justify-between gap-3"
                        style={{ backgroundColor: '#141c2b', border: '1px solid rgba(255,255,255,0.08)' }}
                      >
                        <div>
                          <div className="text-sm font-semibold text-white">
                            {def.name}{' '}
                            <span className="font-mono-num text-xs text-slate-400">(In Bag: {qty})</span>
                          </div>
                          <div className="text-xs text-slate-400">
                            {def.role}
                            {adjustedPrice !== def.price && (
                              <span className="ml-1.5 font-mono-num text-slate-500 line-through">
                                {formatMoney(def.price)}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={economy.cash < adjustedPrice}
                          onClick={() => onBuyConsumable(cId)}
                          className="px-3.5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Buy ({formatMoney(adjustedPrice)})
                        </button>
                      </div>
                    );
                  })}

                  <h3 className="text-sm font-bold text-cyan-300 mt-2">Tactical Recon Drone Gear</h3>
                  {(() => {
                    const cellCost = getAdjustedStorePrice(DRONE_BATTERY_PACK_PRICE, priceMult);
                    const opticsCost = getAdjustedStorePrice(DRONE_OPTICS_UPGRADE_PRICE, priceMult);
                    return (
                      <>
                        <div
                          className="p-3.5 flex items-center justify-between gap-3"
                          style={{ backgroundColor: '#102030', border: '1px solid rgba(34, 211, 238, 0.28)' }}
                        >
                          <div>
                            <div className="text-sm font-semibold text-white">
                              Drone Battery Cell{' '}
                              <span className="font-mono-num text-xs text-cyan-300">
                                (Cells: {economy.recon.batteryPacks})
                              </span>
                            </div>
                            <div className="text-xs text-slate-400">
                              Restores 100% SkyPulse drone flight charge
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid="armory-buy-drone-cell-btn"
                            disabled={economy.cash < cellCost}
                            onClick={onBuyDroneBattery}
                            className="px-3.5 py-2 text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Buy ({formatMoney(cellCost)})
                          </button>
                        </div>

                        <div
                          className="p-3.5 flex items-center justify-between gap-3"
                          style={{ backgroundColor: '#102030', border: '1px solid rgba(34, 211, 238, 0.28)' }}
                        >
                          <div>
                            <div className="text-sm font-semibold text-white">
                              SkyPulse Mk-II Optics Upgrade
                            </div>
                            <div className="text-xs text-slate-400">
                              Expands scan radius to 44m, boosts range &amp; cuts battery drain
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid="armory-buy-drone-optics-btn"
                            disabled={economy.recon.upgradedOptics || economy.cash < opticsCost}
                            onClick={onBuyDroneOptics}
                            className="px-3.5 py-2 text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {economy.recon.upgradedOptics ? 'Installed' : `Upgrade (${formatMoney(opticsCost)})`}
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
