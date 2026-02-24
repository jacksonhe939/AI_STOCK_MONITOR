// StockPilot AI Analysis Engine

import axios from 'axios';
import type { News, SentimentResult, ImpactAssessment, Signal, RecommendedStock } from '@stockpilot/types';

// ===== AI Provider Interface =====

interface AIProvider {
  complete(prompt: string): Promise<string>;
  chat(messages: { role: string; content: string }[]): Promise<string>;
}

// ===== Z.AI GLM Provider =====

export class ZAIProvider implements AIProvider {
  private apiKey: string;
  private baseUrl = 'https://open.bigmodel.cn/api/paas/v4';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async complete(prompt: string): Promise<string> {
    const response = await axios.post(
      `${this.baseUrl}/chat/completions`,
      {
        model: 'glm-4',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 2000
      },
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return response.data.choices[0].message.content;
  }

  async chat(messages: { role: string; content: string }[]): Promise<string> {
    const response = await axios.post(
      `${this.baseUrl}/chat/completions`,
      {
        model: 'glm-4',
        messages,
        temperature: 0.7,
        max_tokens: 2000
      },
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return response.data.choices[0].message.content;
  }
}

// ===== OpenAI Provider =====

export class OpenAIProvider implements AIProvider {
  private apiKey: string;
  private baseUrl = 'https://api.openai.com/v1';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async complete(prompt: string): Promise<string> {
    return this.chat([{ role: 'user', content: prompt }]);
  }

  async chat(messages: { role: string; content: string }[]): Promise<string> {
    const response = await axios.post(
      `${this.baseUrl}/chat/completions`,
      {
        model: 'gpt-4o',
        messages,
        temperature: 0.7,
        max_tokens: 2000
      },
      {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );

    return response.data.choices[0].message.content;
  }
}

// ===== Sentiment Analyzer =====

export class SentimentAnalyzer {
  private provider: AIProvider;

  constructor(provider: AIProvider) {
    this.provider = provider;
  }

  async analyzeNews(news: News): Promise<{ sentiment: SentimentResult; impact: ImpactAssessment }> {
    const prompt = `Analyze this financial news and provide:
1. Sentiment (positive/negative/neutral) with confidence score (0-1)
2. Impact level (1-10) for the stock
3. Direction (bullish/bearish/neutral)
4. Timeframe (immediate/short-term/medium-term/long-term)

News Title: ${news.title}
${news.summary ? `Summary: ${news.summary}` : ''}
Source: ${news.source}

Respond in JSON format:
{
  "sentiment": { "score": 0.X, "label": "positive/negative/neutral", "confidence": 0.X },
  "impact": { "level": 1-10, "direction": "bullish/bearish/neutral", "timeframe": "..." }
}`;

    try {
      const response = await this.provider.complete(prompt);
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      // Default fallback
      return {
        sentiment: { score: 0, label: 'neutral', confidence: 0.5 },
        impact: { level: 5, direction: 'neutral', timeframe: 'short-term' }
      };
    } catch (error) {
      console.error('Sentiment analysis failed:', error);
      return {
        sentiment: { score: 0, label: 'neutral', confidence: 0 },
        impact: { level: 5, direction: 'neutral', timeframe: 'short-term' }
      };
    }
  }

  async analyzeBatch(newsItems: News[]): Promise<Map<string, { sentiment: SentimentResult; impact: ImpactAssessment }>> {
    const results = new Map();
    
    for (const news of newsItems) {
      const analysis = await this.analyzeNews(news);
      results.set(news.id, analysis);
    }
    
    return results;
  }
}

// ===== Signal Generator =====

export class SignalGenerator {
  private provider: AIProvider;

  constructor(provider: AIProvider) {
    this.provider = provider;
  }

  async generateSignal(
    symbol: string,
    technicalIndicators: Record<string, number>,
    sentimentScore: number,
    insiderActivity: { buys: number; sells: number; recentVolume: number }
  ): Promise<Signal> {
    const prompt = `Generate a trading signal for ${symbol} based on:

Technical Indicators:
- RSI: ${technicalIndicators.rsi || 'N/A'}
- MACD: ${technicalIndicators.macd || 'N/A'}
- SMA20: ${technicalIndicators.sma20 || 'N/A'}
- SMA50: ${technicalIndicators.sma50 || 'N/A'}

News Sentiment Score: ${sentimentScore} (-1 to 1)

Insider Activity (last 30 days):
- Buys: ${insiderActivity.buys}
- Sells: ${insiderActivity.sells}
- Volume: ${insiderActivity.recentVolume}

Provide:
1. Signal type: buy/sell/hold
2. Strength: strong/moderate/weak
3. Confidence: 0-100
4. Technical score: 0-100 (bullish)
5. Sentiment score: 0-100 (bullish)
6. Insider score: 0-100 (bullish)
7. 3-5 reasons for the signal

Respond in JSON format:
{
  "type": "buy/sell/hold",
  "strength": "strong/moderate/weak",
  "confidence": 0-100,
  "technicalScore": 0-100,
  "sentimentScore": 0-100,
  "insiderScore": 0-100,
  "reasons": ["reason1", "reason2", ...]
}`;

    try {
      const response = await this.provider.complete(prompt);
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          symbol,
          type: parsed.type,
          strength: parsed.strength,
          confidence: parsed.confidence,
          technicalScore: parsed.technicalScore,
          sentimentScore: parsed.sentimentScore,
          insiderScore: parsed.insiderScore,
          reasons: parsed.reasons,
          timestamp: new Date()
        };
      }
      
      return this.getDefaultSignal(symbol);
    } catch (error) {
      console.error('Signal generation failed:', error);
      return this.getDefaultSignal(symbol);
    }
  }

  private getDefaultSignal(symbol: string): Signal {
    return {
      symbol,
      type: 'hold',
      strength: 'weak',
      confidence: 0,
      technicalScore: 50,
      sentimentScore: 50,
      insiderScore: 50,
      reasons: ['Insufficient data for analysis'],
      timestamp: new Date()
    };
  }
}

// ===== Recommendation Engine =====

export class RecommendationEngine {
  private provider: AIProvider;

  constructor(provider: AIProvider) {
    this.provider = provider;
  }

  async generateDailyRecommendations(
    candidates: Array<{
      symbol: string;
      name: string;
      price: number;
      changePercent: number;
      sentimentScore: number;
      recentNews: News[];
    }>
  ): Promise<RecommendedStock[]> {
    const prompt = `You are an expert stock analyst. Based on the following candidates, recommend the TOP 3 stocks to buy today.

Candidates:
${candidates.map((c, i) => `
${i + 1}. ${c.symbol} - ${c.name}
   Price: $${c.price} (${c.changePercent > 0 ? '+' : ''}${c.changePercent}%)
   Sentiment: ${c.sentimentScore > 0 ? 'Positive' : c.sentimentScore < 0 ? 'Negative' : 'Neutral'} (${c.sentimentScore.toFixed(2)})
   Recent News: ${c.recentNews.slice(0, 3).map(n => n.title).join('; ')}
`).join('\n')}

For each recommendation, provide:
1. Symbol
2. Target price (optional)
3. Risk level: low/medium/high
4. Action: buy/watch
5. 3-5 reasons

Respond in JSON array format:
[
  {
    "symbol": "XXX",
    "targetPrice": 100.00,
    "riskLevel": "medium",
    "suggestedAction": "buy",
    "reasons": ["reason1", "reason2", ...]
  },
  ...
]`;

    try {
      const response = await this.provider.complete(prompt);
      const jsonMatch = response.match(/\[[\s\S]*\]/);
      
      if (jsonMatch) {
        const recommendations = JSON.parse(jsonMatch[0]);
        
        return recommendations.map((rec: any) => {
          const candidate = candidates.find(c => c.symbol === rec.symbol);
          return {
            symbol: rec.symbol,
            name: candidate?.name || rec.symbol,
            currentPrice: candidate?.price || 0,
            targetPrice: rec.targetPrice,
            reasons: rec.reasons,
            riskLevel: rec.riskLevel,
            suggestedAction: rec.suggestedAction,
            news: candidate?.recentNews || [],
            technicals: {} as any,
            signal: {} as any
          };
        });
      }
      
      return [];
    } catch (error) {
      console.error('Recommendation generation failed:', error);
      return [];
    }
  }
}

// ===== Export Factory =====

export function createAIEngine(provider: 'zai' | 'openai', apiKey: string) {
  const aiProvider = provider === 'zai' 
    ? new ZAIProvider(apiKey)
    : new OpenAIProvider(apiKey);

  return {
    provider: aiProvider,
    sentiment: new SentimentAnalyzer(aiProvider),
    signal: new SignalGenerator(aiProvider),
    recommendation: new RecommendationEngine(aiProvider)
  };
}

export type AIEngine = ReturnType<typeof createAIEngine>;
