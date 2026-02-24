// StockPilot Data - Technical Indicators

export interface OHLCV {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  timestamp: Date;
}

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

export class TechnicalAnalysis {
  
  // Simple Moving Average
  static SMA(prices: number[], period: number): number[] {
    const result: number[] = [];
    
    for (let i = period - 1; i < prices.length; i++) {
      const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      result.push(sum / period);
    }
    
    return result;
  }
  
  // Exponential Moving Average
  static EMA(prices: number[], period: number): number[] {
    const result: number[] = [];
    const multiplier = 2 / (period + 1);
    
    // Start with SMA
    let ema = prices.slice(0, period).reduce((a, b) => a + b, 0) / period;
    result.push(ema);
    
    for (let i = period; i < prices.length; i++) {
      ema = (prices[i] - ema) * multiplier + ema;
      result.push(ema);
    }
    
    return result;
  }
  
  // Relative Strength Index
  static RSI(prices: number[], period: number = 14): number[] {
    const result: number[] = [];
    const gains: number[] = [];
    const losses: number[] = [];
    
    // Calculate gains and losses
    for (let i = 1; i < prices.length; i++) {
      const change = prices[i] - prices[i - 1];
      gains.push(change > 0 ? change : 0);
      losses.push(change < 0 ? Math.abs(change) : 0);
    }
    
    // Initial average
    let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
    let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;
    
    // First RSI
    if (avgLoss === 0) {
      result.push(100);
    } else {
      const rs = avgGain / avgLoss;
      result.push(100 - (100 / (1 + rs)));
    }
    
    // Subsequent RSI values
    for (let i = period; i < gains.length; i++) {
      avgGain = (avgGain * (period - 1) + gains[i]) / period;
      avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
      
      if (avgLoss === 0) {
        result.push(100);
      } else {
        const rs = avgGain / avgLoss;
        result.push(100 - (100 / (1 + rs)));
      }
    }
    
    return result;
  }
  
  // MACD
  static MACD(prices: number[], fastPeriod: number = 12, slowPeriod: number = 26, signalPeriod: number = 9): {
    macd: number[];
    signal: number[];
    histogram: number[];
  } {
    const emaFast = this.EMA(prices, fastPeriod);
    const emaSlow = this.EMA(prices, slowPeriod);
    
    // Align arrays
    const offset = slowPeriod - fastPeriod;
    const macd: number[] = [];
    
    for (let i = 0; i < emaSlow.length; i++) {
      macd.push(emaFast[i + offset] - emaSlow[i]);
    }
    
    const signal = this.EMA(macd, signalPeriod);
    
    const histogram: number[] = [];
    const signalOffset = signal.length - macd.length;
    
    for (let i = 0; i < signal.length; i++) {
      histogram.push(macd[i + signal.length - macd.length] - signal[i]);
    }
    
    return { macd, signal, histogram };
  }
  
  // Bollinger Bands
  static BollingerBands(prices: number[], period: number = 20, stdDev: number = 2): {
    upper: number[];
    middle: number[];
    lower: number[];
  } {
    const middle = this.SMA(prices, period);
    const upper: number[] = [];
    const lower: number[] = [];
    
    for (let i = period - 1; i < prices.length; i++) {
      const slice = prices.slice(i - period + 1, i + 1);
      const mean = middle[i - period + 1];
      
      // Calculate standard deviation
      const squaredDiffs = slice.map(p => Math.pow(p - mean, 2));
      const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / period;
      const std = Math.sqrt(avgSquaredDiff);
      
      upper.push(mean + stdDev * std);
      lower.push(mean - stdDev * std);
    }
    
    return { upper, middle, lower };
  }
  
  // Calculate all indicators for a symbol
  static calculate(prices: OHLCV[], symbol: string): TechnicalIndicators | null {
    if (prices.length < 200) {
      return null; // Need at least 200 data points
    }
    
    const closePrices = prices.map(p => p.close);
    const latest = prices[prices.length - 1];
    
    // Calculate indicators
    const sma20 = this.SMA(closePrices, 20);
    const sma50 = this.SMA(closePrices, 50);
    const sma200 = this.SMA(closePrices, 200);
    const ema12 = this.EMA(closePrices, 12);
    const ema26 = this.EMA(closePrices, 26);
    const rsi14 = this.RSI(closePrices, 14);
    const macd = this.MACD(closePrices);
    const bb = this.BollingerBands(closePrices, 20, 2);
    
    return {
      symbol,
      timestamp: latest.timestamp,
      sma20: sma20[sma20.length - 1],
      sma50: sma50[sma50.length - 1],
      sma200: sma200[sma200.length - 1],
      ema12: ema12[ema12.length - 1],
      ema26: ema26[ema26.length - 1],
      rsi14: rsi14[rsi14.length - 1],
      macd: {
        value: macd.macd[macd.macd.length - 1],
        signal: macd.signal[macd.signal.length - 1],
        histogram: macd.histogram[macd.histogram.length - 1]
      },
      bollingerBands: {
        upper: bb.upper[bb.upper.length - 1],
        middle: bb.middle[bb.middle.length - 1],
        lower: bb.lower[bb.lower.length - 1]
      }
    };
  }
  
  // Generate trading signals from indicators
  static generateSignal(indicators: TechnicalIndicators, currentPrice: number): {
    trend: 'bullish' | 'bearish' | 'neutral';
    strength: number;
    signals: string[];
  } {
    const signals: string[] = [];
    let bullishCount = 0;
    let bearishCount = 0;
    
    // RSI
    if (indicators.rsi14 < 30) {
      signals.push('RSI 超卖 (可能反弹)');
      bullishCount++;
    } else if (indicators.rsi14 > 70) {
      signals.push('RSI 超买 (可能回调)');
      bearishCount++;
    }
    
    // MACD
    if (indicators.macd.histogram > 0 && indicators.macd.value > indicators.macd.signal) {
      signals.push('MACD 金叉');
      bullishCount++;
    } else if (indicators.macd.histogram < 0 && indicators.macd.value < indicators.macd.signal) {
      signals.push('MACD 死叉');
      bearishCount++;
    }
    
    // SMA crossovers
    if (indicators.sma20 > indicators.sma50) {
      signals.push('短期均线在长期均线上方');
      bullishCount++;
    } else {
      signals.push('短期均线在长期均线下方');
      bearishCount++;
    }
    
    // Price vs Bollinger Bands
    if (currentPrice < indicators.bollingerBands.lower) {
      signals.push('价格跌破下轨');
      bullishCount++;
    } else if (currentPrice > indicators.bollingerBands.upper) {
      signals.push('价格突破上轨');
      bearishCount++;
    }
    
    // Determine trend
    let trend: 'bullish' | 'bearish' | 'neutral';
    if (bullishCount > bearishCount + 1) {
      trend = 'bullish';
    } else if (bearishCount > bullishCount + 1) {
      trend = 'bearish';
    } else {
      trend = 'neutral';
    }
    
    const strength = Math.round((Math.max(bullishCount, bearishCount) / (bullishCount + bearishCount)) * 100);
    
    return { trend, strength, signals };
  }
}

export default TechnicalAnalysis;
