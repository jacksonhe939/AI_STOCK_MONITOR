// ===========================================
// StockPilot AI - Type Definitions
// ===========================================

// ===== Stock Types =====

export interface Stock {
  symbol: string;
  name: string;
  exchange: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  avgVolume: number;
  marketCap?: number;
  pe?: number;
  eps?: number;
  dividend?: number;
  high52w?: number;
  low52w?: number;
  lastUpdated: Date;
}

export interface StockQuote {
  symbol: string;
  price: number;
  bid: number;
  ask: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  timestamp: Date;
}

// ===== News Types =====

export interface News {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  publishedAt: Date;
  symbols: string[];
  sentiment?: SentimentResult;
  impact?: ImpactAssessment;
}

export interface SentimentResult {
  score: number; // -1 to 1
  label: 'positive' | 'negative' | 'neutral';
  confidence: number;
}

export interface ImpactAssessment {
  level: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  direction: 'bullish' | 'bearish' | 'neutral';
  timeframe: 'immediate' | 'short-term' | 'medium-term' | 'long-term';
}

// ===== Insider Trading Types =====

export interface InsiderTrade {
  id: string;
  symbol: string;
  insiderName: string;
  insiderTitle: string;
  transactionType: 'buy' | 'sale';
  shares: number;
  price: number;
  value: number;
  filedAt: Date;
  transactionDate: Date;
  isAnomalous?: boolean;
}

// ===== Technical Analysis Types =====

export interface TechnicalIndicators {
  symbol: string;
  timestamp: Date;
  sma20: number;
  sma50: number;
  sma200: number;
  ema12: number;
  ema26: number;
  rsi14: number;
  macd: {
    value: number;
    signal: number;
    histogram: number;
  };
  bollingerBands: {
    upper: number;
    middle: number;
    lower: number;
  };
}

export interface Signal {
  symbol: string;
  type: 'buy' | 'sell' | 'hold';
  strength: 'strong' | 'moderate' | 'weak';
  confidence: number; // 0-100
  reasons: string[];
  technicalScore: number;
  sentimentScore: number;
  insiderScore: number;
  timestamp: Date;
}

// ===== Recommendation Types =====

export interface DailyRecommendation {
  date: Date;
  stocks: RecommendedStock[];
  marketSummary: string;
  generatedAt: Date;
}

export interface RecommendedStock {
  symbol: string;
  name: string;
  currentPrice: number;
  targetPrice?: number;
  reasons: string[];
  riskLevel: 'low' | 'medium' | 'high';
  suggestedAction: 'buy' | 'watch' | 'avoid';
  news: News[];
  technicals: TechnicalIndicators;
  signal: Signal;
}

// ===== Alert Types =====

export type AlertType = 
  | 'price_above' 
  | 'price_below' 
  | 'price_change'
  | 'volume_spike'
  | 'news' 
  | 'insider_buy' 
  | 'insider_sale'
  | 'signal_buy'
  | 'signal_sell'
  | 'recommendation';

export interface Alert {
  id: string;
  userId: string;
  symbol: string;
  type: AlertType;
  title: string;
  message: string;
  data: Record<string, any>;
  channels: AlertChannel[];
  sentAt: Date;
  readAt?: Date;
}

export interface AlertConfig {
  id: string;
  userId: string;
  symbol: string;
  type: AlertType;
  conditions: Record<string, any>;
  channels: AlertChannel[];
  isActive: boolean;
  createdAt: Date;
}

export type AlertChannel = 'telegram' | 'email' | 'webhook' | 'push';

// ===== User Types =====

export interface User {
  id: string;
  email: string;
  telegramChatId?: string;
  telegramUsername?: string;
  settings: UserSettings;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSettings {
  notifications: {
    telegram: boolean;
    email: boolean;
    dailyDigest: boolean;
    priceAlerts: boolean;
    newsAlerts: boolean;
    insiderAlerts: boolean;
  };
  timezone: string;
  language: string;
  riskTolerance: 'conservative' | 'moderate' | 'aggressive';
}

export interface UserApiKeys {
  yahoo?: string;
  alphaVantage?: string;
  newsApi?: string;
  openai?: string;
  zai?: string;
}

// ===== Subscription Types =====

export interface Subscription {
  id: string;
  userId: string;
  symbol: string;
  alertConfigs: AlertConfig[];
  createdAt: Date;
}

// ===== API Types =====

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
}

// ===== WebSocket Types =====

export type WsEventType = 
  | 'price_update'
  | 'alert'
  | 'recommendation'
  | 'signal';

export interface WsMessage<T = any> {
  type: WsEventType;
  payload: T;
  timestamp: Date;
}

export interface WsPriceUpdate {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
}

// ===== Scheduler Types =====

export interface ScheduledTask {
  id: string;
  name: string;
  cron: string;
  handler: string;
  isActive: boolean;
  lastRun?: Date;
  nextRun?: Date;
}
