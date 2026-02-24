// StockPilot Data Package - Main Entry

export * from './indicators';
export * from './collectors';

// Re-export from collectors
import { YahooFinance, AlphaVantage, NewsCollector, SECFilings } from './collectors';
import { TechnicalAnalysis } from './indicators';

export const dataCollectors = {
  yahooFinance: YahooFinance,
  alphaVantage: AlphaVantage,
  news: NewsCollector,
  sec: SECFilings,
  technicalAnalysis: TechnicalAnalysis
};

export default dataCollectors;
