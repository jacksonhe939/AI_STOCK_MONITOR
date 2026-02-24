// StockPilot Data Collection Services

import axios from 'axios';
import * as cheerio from 'cheerio';
import type { Stock, StockQuote, News, InsiderTrade } from '@stockpilot/types';

// ===== Yahoo Finance API (Free, no key required) =====

const YAHOO_FINANCE_BASE = 'https://query1.finance.yahoo.com/v8/finance';

export class YahooFinance {
  private static async fetch(endpoint: string) {
    const response = await axios.get(`${YAHOO_FINANCE_BASE}${endpoint}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    return response.data;
  }

  static async getQuote(symbol: string): Promise<StockQuote | null> {
    try {
      const data = await this.fetch(`/quote?symbols=${symbol}`);
      const result = data.quoteResponse?.result?.[0];
      
      if (!result) return null;
      
      return {
        symbol: result.symbol,
        price: result.regularMarketPrice,
        bid: result.bid,
        ask: result.ask,
        open: result.regularMarketOpen,
        high: result.regularMarketDayHigh,
        low: result.regularMarketDayLow,
        close: result.regularMarketPreviousClose,
        volume: result.regularMarketVolume,
        timestamp: new Date(result.regularMarketTime * 1000)
      };
    } catch (error) {
      console.error(`Failed to fetch quote for ${symbol}:`, error);
      return null;
    }
  }

  static async getQuotes(symbols: string[]): Promise<Map<string, StockQuote>> {
    const quotes = new Map<string, StockQuote>();
    
    try {
      const data = await this.fetch(`/quote?symbols=${symbols.join(',')}`);
      const results = data.quoteResponse?.result || [];
      
      for (const result of results) {
        quotes.set(result.symbol, {
          symbol: result.symbol,
          price: result.regularMarketPrice,
          bid: result.bid,
          ask: result.ask,
          open: result.regularMarketOpen,
          high: result.regularMarketDayHigh,
          low: result.regularMarketDayLow,
          close: result.regularMarketPreviousClose,
          volume: result.regularMarketVolume,
          timestamp: new Date(result.regularMarketTime * 1000)
        });
      }
    } catch (error) {
      console.error('Failed to fetch quotes:', error);
    }
    
    return quotes;
  }

  static async getStock(symbol: string): Promise<Stock | null> {
    try {
      const data = await this.fetch(`/quote?symbols=${symbol}`);
      const result = data.quoteResponse?.result?.[0];
      
      if (!result) return null;
      
      return {
        symbol: result.symbol,
        name: result.longName || result.shortName || symbol,
        exchange: result.fullExchangeName,
        price: result.regularMarketPrice,
        change: result.regularMarketChange,
        changePercent: result.regularMarketChangePercent,
        volume: result.regularMarketVolume,
        avgVolume: result.averageDailyVolume3Month,
        marketCap: result.marketCap,
        pe: result.trailingPE,
        eps: result.epsTrailingTwelveMonths,
        dividend: result.trailingAnnualDividendRate,
        high52w: result.fiftyTwoWeekHigh,
        low52w: result.fiftyTwoWeekLow,
        lastUpdated: new Date()
      };
    } catch (error) {
      console.error(`Failed to fetch stock ${symbol}:`, error);
      return null;
    }
  }
}

// ===== Alpha Vantage API (Requires key) =====

export class AlphaVantage {
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async fetch(functionName: string, params: Record<string, string> = {}) {
    const url = new URL('https://www.alphavantage.co/query');
    url.searchParams.set('function', functionName);
    url.searchParams.set('apikey', this.apiKey);
    
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    
    const response = await axios.get(url.toString());
    return response.data;
  }

  async getQuote(symbol: string): Promise<StockQuote | null> {
    try {
      const data = await this.fetch('GLOBAL_QUOTE', { symbol });
      const quote = data['Global Quote'];
      
      if (!quote) return null;
      
      return {
        symbol: quote['01. symbol'],
        price: parseFloat(quote['05. price']),
        bid: 0,
        ask: 0,
        open: parseFloat(quote['02. open']),
        high: parseFloat(quote['03. high']),
        low: parseFloat(quote['04. low']),
        close: parseFloat(quote['08. previous close']),
        volume: parseInt(quote['06. volume']),
        timestamp: new Date(quote['07. latest trading day'])
      };
    } catch (error) {
      console.error(`AlphaVantage quote failed for ${symbol}:`, error);
      return null;
    }
  }
}

// ===== News Collector =====

export class NewsCollector {
  private newsApiKey?: string;

  constructor(newsApiKey?: string) {
    this.newsApiKey = newsApiKey;
  }

  async fetchFromYahoo(symbol: string): Promise<News[]> {
    try {
      const url = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${symbol}&region=US&lang=en-US`;
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      const $ = cheerio.load(response.data, { xmlMode: true });
      const newsItems: News[] = [];
      
      $('item').each((_, item) => {
        const title = $(item).find('title').text();
        const link = $(item).find('link').text();
        const pubDate = $(item).find('pubDate').text();
        const source = $(item).find('source').text() || 'Yahoo Finance';
        
        newsItems.push({
          id: Buffer.from(link).toString('base64').slice(0, 16),
          title,
          summary: '',
          source,
          url: link,
          publishedAt: new Date(pubDate),
          symbols: [symbol]
        });
      });
      
      return newsItems;
    } catch (error) {
      console.error(`Failed to fetch Yahoo news for ${symbol}:`, error);
      return [];
    }
  }

  async fetchFromNewsAPI(symbol: string, companyName: string): Promise<News[]> {
    if (!this.newsApiKey) return [];
    
    try {
      const response = await axios.get('https://newsapi.org/v2/everything', {
        params: {
          q: `${symbol} OR "${companyName}"`,
          sortBy: 'publishedAt',
          pageSize: 20,
          apiKey: this.newsApiKey
        }
      });
      
      const articles = response.data.articles || [];
      
      return articles.map((article: any) => ({
        id: Buffer.from(article.url).toString('base64').slice(0, 16),
        title: article.title,
        summary: article.description || '',
        source: article.source?.name || 'Unknown',
        url: article.url,
        publishedAt: new Date(article.publishedAt),
        symbols: [symbol]
      }));
    } catch (error) {
      console.error(`NewsAPI fetch failed for ${symbol}:`, error);
      return [];
    }
  }
}

// ===== SEC Insider Trading =====

export class SECFilings {
  static async getForm4Filings(cik: string): Promise<InsiderTrade[]> {
    try {
      const url = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=4&owner=only&count=10&output=atom`;
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'StockPilot AI contact@stockpilot.ai'
        }
      });
      
      const $ = cheerio.load(response.data, { xmlMode: true });
      const filings: InsiderTrade[] = [];
      
      $('entry').each((_, entry) => {
        const title = $(entry).find('title').text();
        const updated = $(entry).find('updated').text();
        const link = $(entry).find('link').attr('href');
        
        // Parse title to extract insider info
        const match = title.match(/(.+?) - (.+?) \((\d+)\)/);
        
        if (match) {
          filings.push({
            id: Buffer.from(link || '').toString('base64').slice(0, 16),
            symbol: '', // Will be filled by caller
            insiderName: match[1],
            insiderTitle: '',
            transactionType: title.includes('Purchase') ? 'buy' : 'sale',
            shares: parseInt(match[3]) || 0,
            price: 0,
            value: 0,
            filedAt: new Date(updated),
            transactionDate: new Date(updated)
          });
        }
      });
      
      return filings;
    } catch (error) {
      console.error(`SEC filings fetch failed for CIK ${cik}:`, error);
      return [];
    }
  }
}

// ===== Export =====

export const dataCollectors = {
  yahooFinance: YahooFinance,
  alphaVantage: AlphaVantage,
  news: NewsCollector,
  sec: SECFilings
};

export default dataCollectors;
