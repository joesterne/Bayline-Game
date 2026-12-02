import {
  CityNewsImpact,
  CompanyId,
  NewsArticle,
  NpcAttitudeMood,
  StockQuote,
  StolenSecret,
} from './types';

export const MAX_NEWS_ARTICLES = 14;

const COMPANY_DISTRICT_LABELS: Record<CompanyId, string> = {
  aether: 'Financial District',
  quantis: 'The Embarcadero',
  helios: 'SoMa Waterfront',
  bayline: 'SoMa Tech Corridor',
};

export function formatNewsTime(gameTimeMinutes: number): string {
  const normalized = ((Math.floor(gameTimeMinutes) % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function createInitialNewsFeed(
  dayNumber = 1,
  gameTimeMinutes = 990,
): NewsArticle[] {
  return [
    {
      id: 'news_init_1',
      outlet: 'SF Chronicle Tech',
      category: 'market',
      headline: 'BayMarket Opens Steady as AetherAI & Quantis Lead Financial District Volume',
      summary:
        'Institutional desks along Montgomery Street report balanced order flow ahead of next-gen AI and cloud briefings.',
      dayNumber,
      timestampMinutes: Math.max(0, gameTimeMinutes - 35),
      ticker: 'AETH',
      companyId: 'aether',
      npcMood: 'calm',
      priceModifierDelta: 0,
      attitudeEffectLabel: 'City Mood: Steady',
      priceEffectLabel: 'Store Prices: Baseline',
    },
    {
      id: 'news_init_2',
      outlet: 'SoMa Wire',
      category: 'city',
      headline: 'Corporate Campuses Expand Private Security Patrols Along Market & Howard',
      summary:
        'Silicon Valley firms operating in San Francisco cite rising trade-secret competition across AI, robotics, and biotech.',
      dayNumber,
      timestampMinutes: Math.max(0, gameTimeMinutes - 85),
      npcMood: 'calm',
      priceModifierDelta: 0,
      attitudeEffectLabel: 'Security: Standard Patrols',
      priceEffectLabel: 'Store Prices: Baseline',
    },
    {
      id: 'news_init_3',
      outlet: 'Bayline Business Desk',
      category: 'city',
      headline: 'Embarcadero & Mission Retailers Report Normal Supply Ahead of Evening Rush',
      summary:
        'Local supply shops, underground armories, and SF Motors showrooms are holding list prices pending market volatility.',
      dayNumber,
      timestampMinutes: Math.max(0, gameTimeMinutes - 140),
      npcMood: 'calm',
      priceModifierDelta: 0,
      attitudeEffectLabel: 'Street Sentiment: Calm',
      priceEffectLabel: 'Store Prices: Baseline',
    },
  ];
}

export function prependNewsArticle(
  feed: readonly NewsArticle[],
  article: NewsArticle,
): NewsArticle[] {
  return [article, ...feed].slice(0, MAX_NEWS_ARTICLES);
}

export function createEspionageNewsArticle(
  kind: 'steal' | 'leak' | 'fence',
  secret: StolenSecret,
  dayNumber: number,
  gameTimeMinutes: number,
  seqId: number,
): NewsArticle {
  const district = COMPANY_DISTRICT_LABELS[secret.companyId] ?? 'Financial District';
  const crashPct = Math.round(Math.abs(secret.stockImpactPct) * 100);

  if (kind === 'steal') {
    return {
      id: `news_esp_steal_${seqId}`,
      outlet: 'SF Chronicle Breaking',
      category: 'espionage',
      headline: `BREACH ALERT: ${secret.companyName} Confirms Theft of "${secret.title}"`,
      summary: `Corporate security locked down perimeters across ${district} after an unauthorized exfiltration of classified ${secret.classification.toLowerCase()} assets. City vendors are hiking tactical and supply prices amid heightened SFPD scrutiny.`,
      dayNumber,
      timestampMinutes: gameTimeMinutes,
      companyId: secret.companyId,
      ticker: secret.ticker,
      npcMood: 'paranoid',
      priceModifierDelta: 0.14,
      attitudeEffectLabel: 'NPCs: Paranoid · Guards +22% Alert',
      priceEffectLabel: 'Store Prices: +14% Security Surge',
    };
  }

  if (kind === 'leak') {
    return {
      id: `news_esp_leak_${seqId}`,
      outlet: 'Bayline Investigative',
      category: 'espionage',
      headline: `LEAK SHOCKWAVE: ${secret.ticker} Plunges ${crashPct}% After "${secret.title}" Hits Press`,
      summary: `An anonymous whistleblower dumped internal ${secret.companyName} files to Bay Area reporters, rattling Financial District trading floors and sparking street-wide speculation over corporate security failures.`,
      dayNumber,
      timestampMinutes: gameTimeMinutes,
      companyId: secret.companyId,
      ticker: secret.ticker,
      npcMood: 'paranoid',
      priceModifierDelta: 0.10,
      attitudeEffectLabel: 'NPCs: Shaken & Guarded',
      priceEffectLabel: 'Store Prices: +10% Risk Premium',
    };
  }

  return {
    id: `news_esp_fence_${seqId}`,
    outlet: 'SoMa Underground Wire',
    category: 'espionage',
    headline: `Shadow Brokers Auction Stolen ${secret.companyName} ${secret.classification} Intel`,
    summary: `Black-market fixers in San Francisco reportedly moved "${secret.title}" for $${secret.fenceValue.toLocaleString()}. Local merchants and guards are keeping a wary eye on unfamiliar faces.`,
    dayNumber,
    timestampMinutes: gameTimeMinutes,
    companyId: secret.companyId,
    ticker: secret.ticker,
    npcMood: 'uneasy',
    priceModifierDelta: 0.08,
    attitudeEffectLabel: 'NPCs: Uneasy · Guards +10% Alert',
    priceEffectLabel: 'Store Prices: +8% Black-Market Markup',
  };
}

export function createTradeMoveNewsArticle(
  stock: StockQuote,
  action: 'buy' | 'sell',
  quantity: number,
  dayNumber: number,
  gameTimeMinutes: number,
  seqId: number,
): NewsArticle {
  const volumeUsd = Math.round(stock.price * quantity);
  if (action === 'buy') {
    return {
      id: `news_mkt_buy_${seqId}`,
      outlet: 'BayMarket Live',
      category: 'market',
      headline: `WHALE BUY: Big Block of ${quantity} ${stock.ticker} Sparks Tech Optimism`,
      summary: `A $${volumeUsd.toLocaleString()} desk sweep into ${stock.name} lifted San Francisco trader sentiment. Luxury showrooms and gear suppliers are nudging prices up on boomtown demand.`,
      dayNumber,
      timestampMinutes: gameTimeMinutes,
      companyId: stock.companyId ?? undefined,
      ticker: stock.ticker,
      npcMood: 'euphoric',
      priceModifierDelta: 0.07,
      attitudeEffectLabel: 'NPCs: Tech-Boom Optimistic',
      priceEffectLabel: 'Store Prices: +7% Demand Markup',
    };
  }

  return {
    id: `news_mkt_sell_${seqId}`,
    outlet: 'BayMarket Live',
    category: 'market',
    headline: `HEAVY SELLOFF: Traders Unload ${quantity} ${stock.ticker} Shares on Bay Exchange`,
    summary: `A $${volumeUsd.toLocaleString()} liquidation in ${stock.name} cooled street spending across SoMa and FiDi. City shops and dealerships are discounting stock to attract cash buyers.`,
    dayNumber,
    timestampMinutes: gameTimeMinutes,
    companyId: stock.companyId ?? undefined,
    ticker: stock.ticker,
    npcMood: 'bearish',
    priceModifierDelta: -0.09,
    attitudeEffectLabel: 'NPCs: Cautious & Frugal',
    priceEffectLabel: 'Store Prices: -9% Market Discount',
  };
}

/**
 * Inspects a stock market tick and returns a breaking news headline whenever
 * an equity makes a notable single-tick move (>= 2.1%).
 */
export function detectMarketShiftNews(
  prevStocks: readonly StockQuote[],
  nextStocks: readonly StockQuote[],
  existingFeed: readonly NewsArticle[],
  dayNumber: number,
  gameTimeMinutes: number,
  seqId: number,
): NewsArticle | null {
  let biggestStock: StockQuote | null = null;
  let biggestPct = 0;

  for (let i = 0; i < nextStocks.length; i++) {
    const next = nextStocks[i];
    const prev = prevStocks[i];
    if (!prev || prev.price <= 0) continue;
    const pct = (next.price - prev.price) / prev.price;
    if (Math.abs(pct) > Math.abs(biggestPct)) {
      biggestPct = pct;
      biggestStock = next;
    }
  }

  if (!biggestStock || Math.abs(biggestPct) < 0.021) {
    return null;
  }

  // Avoid spamming identical ticker alerts back-to-back within 2 in-game minutes
  const latest = existingFeed[0];
  if (
    latest &&
    latest.category === 'market' &&
    latest.ticker === biggestStock.ticker &&
    Math.abs(gameTimeMinutes - latest.timestampMinutes) < 2
  ) {
    return null;
  }

  const pctDisplay = (Math.abs(biggestPct) * 100).toFixed(1);

  if (biggestPct > 0) {
    return {
      id: `news_mkt_rally_${seqId}`,
      outlet: 'Market St. Dispatch',
      category: 'market',
      headline: `RALLY: ${biggestStock.ticker} Jumps +${pctDisplay}% to $${biggestStock.price.toFixed(2)}`,
      summary: `Strong momentum in ${biggestStock.name} fueled fresh optimism across San Francisco cafes and tech corridors, nudging retail and vehicle prices upward.`,
      dayNumber,
      timestampMinutes: gameTimeMinutes,
      companyId: biggestStock.companyId ?? undefined,
      ticker: biggestStock.ticker,
      npcMood: 'euphoric',
      priceModifierDelta: 0.08,
      attitudeEffectLabel: 'NPCs: Bullish & Upbeat',
      priceEffectLabel: 'Store Prices: +8% Boom Inflation',
    };
  }

  return {
    id: `news_mkt_dip_${seqId}`,
    outlet: 'Market St. Dispatch',
    category: 'market',
    headline: `MARKET SLIDE: ${biggestStock.ticker} Drops -${pctDisplay}% to $${biggestStock.price.toFixed(2)}`,
    summary: `Sudden selling pressure in ${biggestStock.name} spooked Financial District commuters. Vendors across SF are slashing store prices to keep cash flowing.`,
    dayNumber,
    timestampMinutes: gameTimeMinutes,
    companyId: biggestStock.companyId ?? undefined,
    ticker: biggestStock.ticker,
    npcMood: 'bearish',
    priceModifierDelta: -0.10,
    attitudeEffectLabel: 'NPCs: Bearish & Nervous',
    priceEffectLabel: 'Store Prices: -10% Downturn Sale',
  };
}

const MOOD_METADATA: Record<
  NpcAttitudeMood,
  { label: string; description: string; guardSuspicionMultiplier: number }
> = {
  calm: {
    label: 'Steady SF Pulse',
    description: 'Citizens and merchants are operating normally with standard patrol vigilance.',
    guardSuspicionMultiplier: 1.0,
  },
  uneasy: {
    label: 'Street Unease',
    description: 'Underground espionage rumors have put civilians and corporate guards on edge.',
    guardSuspicionMultiplier: 1.1,
  },
  paranoid: {
    label: 'High Alert / Paranoid',
    description: 'Breaking corporate breaches have residents nervous and security sweeping wider.',
    guardSuspicionMultiplier: 1.22,
  },
  euphoric: {
    label: 'Tech Boom Optimism',
    description: 'A surging BayMarket has crowds upbeat and relaxed, while boomtown prices climb.',
    guardSuspicionMultiplier: 0.94,
  },
  bearish: {
    label: 'Market Jitters',
    description: 'Stock selloffs have commuters worried, pushing city stores to discount inventory.',
    guardSuspicionMultiplier: 1.02,
  },
};

/**
 * Computes the active citywide effect of recent News Feed headlines on
 * NPC attitudes, corporate guard vigilance, and city store prices.
 */
export function computeCityNewsImpact(feed: readonly NewsArticle[]): CityNewsImpact {
  if (feed.length === 0) {
    const meta = MOOD_METADATA.calm;
    return {
      storePriceMultiplier: 1.0,
      priceDeltaPct: 0,
      npcMood: 'calm',
      moodLabel: meta.label,
      moodDescription: meta.description,
      guardSuspicionMultiplier: meta.guardSuspicionMultiplier,
      leadHeadline: null,
    };
  }

  // Weight the 4 most recent stories so breaking news leads while older items fade
  const weights = [1.0, 0.55, 0.3, 0.15];
  let weightedPriceDelta = 0;
  for (let i = 0; i < Math.min(feed.length, weights.length); i++) {
    weightedPriceDelta += feed[i].priceModifierDelta * weights[i];
  }

  const clampedMultiplier = Math.max(
    0.8,
    Math.min(1.4, Number((1 + weightedPriceDelta).toFixed(2))),
  );
  const priceDeltaPct = Math.round((clampedMultiplier - 1) * 100);

  // Dominant mood comes from the most recent non-calm headline within top 3 stories
  let dominantMood: NpcAttitudeMood = 'calm';
  for (let i = 0; i < Math.min(feed.length, 3); i++) {
    if (feed[i].npcMood !== 'calm') {
      dominantMood = feed[i].npcMood;
      break;
    }
  }

  const meta = MOOD_METADATA[dominantMood];
  return {
    storePriceMultiplier: clampedMultiplier,
    priceDeltaPct,
    npcMood: dominantMood,
    moodLabel: meta.label,
    moodDescription: meta.description,
    guardSuspicionMultiplier: meta.guardSuspicionMultiplier,
    leadHeadline: feed[0]?.headline ?? null,
  };
}

/**
 * Applies the active citywide news multiplier to a store item's base price.
 */
export function getAdjustedStorePrice(basePrice: number, multiplier: number): number {
  if (basePrice <= 0) return 0;
  return Math.max(1, Math.round(basePrice * multiplier));
}
