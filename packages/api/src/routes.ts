// StockPilot API - Routes

import { FastifyInstance } from 'fastify';
import { prisma } from './db';
import { AuthService, authMiddleware, optionalAuthMiddleware } from './auth';
// yahoo-finance2 is ESM-only, use dynamic import
let _yahooFinance: any = null;
async function getYahooFinance() {
  if (!_yahooFinance) {
    const YF = (await import('yahoo-finance2')).default as any;
    _yahooFinance = new YF();
    _yahooFinance.suppressNotices(['yahooSurvey']);
  }
  return _yahooFinance;
}

// ===== Auth Routes =====

export async function authRoutes(app: FastifyInstance) {
  // Register
  app.post('/api/auth/register', async (request, reply) => {
    const { email, password, telegramChatId } = request.body as any;

    if (!email || !password) {
      return reply.code(400).send({ error: 'Email and password required' });
    }

    const result = await AuthService.register(email, password, telegramChatId);

    if (!result) {
      return reply.code(409).send({ error: 'User already exists' });
    }

    return { success: true, ...result };
  });

  // Login
  app.post('/api/auth/login', async (request, reply) => {
    const { email, password } = request.body as any;

    if (!email || !password) {
      return reply.code(400).send({ error: 'Email and password required' });
    }

    const result = await AuthService.login(email, password);

    if (!result) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    return { success: true, ...result };
  });

  // Get current user
  app.get('/api/auth/me', { preHandler: authMiddleware }, async (request) => {
    const user = await AuthService.getUser(request.user!.id);
    return { user };
  });

  // Link Telegram
  app.post('/api/auth/link-telegram', { preHandler: authMiddleware }, async (request, reply) => {
    const { telegramChatId, telegramUsername } = request.body as any;

    if (!telegramChatId) {
      return reply.code(400).send({ error: 'telegramChatId required' });
    }

    const success = await AuthService.linkTelegram(
      request.user!.id,
      telegramChatId,
      telegramUsername
    );

    return { success };
  });
}

// ===== Stock Routes =====

export async function stockRoutes(app: FastifyInstance) {
  // Get stock info with LIVE price from Yahoo Finance
  app.get('/api/stocks/:symbol', { preHandler: optionalAuthMiddleware }, async (request, reply) => {
    const { symbol } = request.params as { symbol: string };
    const sym = symbol.toUpperCase();

    // Ensure stock in DB
    let stock = await prisma.stock.upsert({
      where: { symbol: sym },
      update: {},
      create: { symbol: sym, name: sym, isActive: true },
      include: { prices: { orderBy: { timestamp: 'desc' }, take: 1 } }
    });

    // Fetch live price from Yahoo Finance using yahoo-finance2
    try {
      const yf = await getYahooFinance();
      const quote = await yf.quote(sym);

      if (quote && quote.regularMarketPrice) {
        const price = quote.regularMarketPrice;
        const prevClose = quote.regularMarketPreviousClose || price;
        const change = quote.regularMarketChange || (price - prevClose);
        const changePercent = quote.regularMarketChangePercent || (prevClose > 0 ? (change / prevClose) * 100 : 0);
        const name = quote.shortName || quote.longName || sym;

        // Update stock name if available
        if (name !== sym) {
          await prisma.stock.update({
            where: { symbol: sym },
            data: { name }
          });
        }

        // Store price snapshot
        await prisma.stockPrice.create({
          data: {
            symbol: sym,
            price,
            open: quote.regularMarketOpen || price,
            high: quote.regularMarketDayHigh || price,
            low: quote.regularMarketDayLow || price,
            close: price,
            volume: BigInt(quote.regularMarketVolume || 0),
          }
        });

        return {
          stock: {
            ...stock,
            name,
            livePrice: price,
            change: parseFloat(change.toFixed(2)),
            changePercent: parseFloat(changePercent.toFixed(2)),
            volume: quote.regularMarketVolume || 0,
            marketCap: quote.marketCap || 0,
          }
        };
      }
    } catch (err) {
      console.log(`[Yahoo] Could not fetch live price for ${sym}:`, (err as any)?.message);
    }

    // Fallback: return last stored price
    const lastPrice = stock.prices?.[0];
    if (lastPrice) {
      return {
        stock: {
          ...stock,
          livePrice: lastPrice.price,
          change: 0,
          changePercent: 0,
        }
      };
    }

    return { stock };
  });

  // Fetch live news for a stock from Yahoo Finance
  app.get('/api/stocks/:symbol/news', async (request) => {
    const { symbol } = request.params as { symbol: string };
    const sym = symbol.toUpperCase();

    // Try fetching news via yahoo-finance2 search
    let externalNews: any[] = [];
    try {
      const yf = await getYahooFinance();
      const searchResult = await yf.search(sym, { newsCount: 15 }); // fetch more to account for filtering
      if (searchResult.news && searchResult.news.length > 0) {

        const stock = await prisma.stock.findUnique({ where: { symbol: sym } });
        const companyName = stock?.name || sym;

        const filteredNews = searchResult.news.filter((n: any) => {
          const title = (n.title || '').toLowerCase();
          const tickers = n.relatedTickers || [];
          if (tickers.includes(sym)) return true;

          const symRegex = new RegExp(`\\b${sym}\\b`, 'i');
          if (symRegex.test(title)) return true;

          if (companyName && companyName !== sym) {
            const keywords = companyName.toLowerCase()
              .replace(/inc\.?|corp\.?|ltd\.?|llc|holdings?/gi, '')
              .split(' ')
              .filter((w: string) => w.trim().length > 3);
            if (keywords.length > 0 && keywords.some((k: string) => title.includes(k))) return true;
          }
          return false;
        });

        externalNews = filteredNews.map((n: any) => ({
          title: n.title,
          summary: n.title, // search doesn't always provide summary
          source: n.publisher || 'Yahoo Finance',
          url: n.link || '',
          publishedAt: n.providerPublishTime
            ? (n.providerPublishTime instanceof Date
              ? n.providerPublishTime.toISOString()
              : new Date(typeof n.providerPublishTime === 'number' ? n.providerPublishTime * 1000 : n.providerPublishTime).toISOString())
            : new Date().toISOString(),
          symbol: sym,
        }));
      }
    } catch (err) {
      console.log(`[Yahoo] Could not fetch news for ${sym}:`, (err as any)?.message);
    }

    // Also get DB news
    const dbNews = await prisma.stockNews.findMany({
      where: { symbol: sym },
      orderBy: { publishedAt: 'desc' },
      take: 20
    });

    // Merge, external first then DB, dedupe by title
    const allTitles = new Set<string>();
    const merged: any[] = [];
    for (const n of [...externalNews, ...dbNews]) {
      if (!allTitles.has(n.title)) {
        allTitles.add(n.title);
        merged.push(n);
      }
    }

    return { news: merged.slice(0, 20), count: merged.length };
  });

  // Get total news count for all watched stocks
  app.get('/api/news/count', { preHandler: optionalAuthMiddleware }, async (request) => {
    let totalCount = 0;

    // Get user watched symbols if authenticated
    let symbols: string[] = [];
    if (request.user?.id) {
      const subs = await prisma.subscription.findMany({
        where: { userId: request.user.id, isActive: true },
        select: { symbol: true }
      });
      symbols = subs.map(s => s.symbol);
    }

    if (symbols.length === 0) {
      return { count: 0 };
    }

    // Fetch news counts from yahoo-finance2 for each symbol
    const counts = await Promise.allSettled(
      symbols.map(async (sym) => {
        try {
          const yf = await getYahooFinance();
          const searchResult = await yf.search(sym, { newsCount: 10 });
          return searchResult.news?.length || 0;
        } catch {
          return 0;
        }
      })
    );

    totalCount = counts.reduce((sum, r) => {
      return sum + (r.status === 'fulfilled' ? r.value : 0);
    }, 0);

    return { count: totalCount };
  });

  // Get insider trades
  app.get('/api/stocks/:symbol/insiders', async (request) => {
    const { symbol } = request.params as { symbol: string };

    const trades = await prisma.insiderTrade.findMany({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { transactionDate: 'desc' },
      take: 20
    });

    return { trades };
  });

  // Get signals
  app.get('/api/stocks/:symbol/signals', async (request) => {
    const { symbol } = request.params as { symbol: string };

    const signals = await prisma.signal.findMany({
      where: { symbol: symbol.toUpperCase() },
      orderBy: { createdAt: 'desc' },
      take: 10
    });

    return { signals };
  });

  // Search stocks
  app.get('/api/stocks', async (request) => {
    const { q, limit = 20 } = request.query as { q?: string; limit?: number };

    const stocks = await prisma.stock.findMany({
      where: q ? {
        OR: [
          { symbol: { contains: q.toUpperCase() } },
          { name: { contains: q, mode: 'insensitive' } }
        ]
      } : undefined,
      take: limit
    });

    return { stocks };
  });

  // AI Analysis endpoint
  app.post('/api/stocks/:symbol/analyze', { preHandler: authMiddleware }, async (request, reply) => {
    const { symbol } = request.params as { symbol: string };
    const sym = symbol.toUpperCase();

    // Get user's AI provider and key
    const userDb = await prisma.user.findUnique({
      where: { id: request.user!.id },
      select: { settings: true }
    });
    const aiProvider = (userDb?.settings as any)?.aiProvider || 'zai';

    const apiKeyRecord = await prisma.userApiKey.findFirst({
      where: { userId: request.user!.id, provider: aiProvider, isActive: true }
    });

    let aiKey = apiKeyRecord?.apiKey;
    if (!aiKey) {
      if (aiProvider === 'zai') aiKey = process.env.ZAI_API_KEY;
      if (aiProvider === 'openai') aiKey = process.env.OPENAI_API_KEY;
      if (aiProvider === 'anthropic') aiKey = process.env.ANTHROPIC_API_KEY;
    }

    if (!aiKey) {
      // Fallback: generate basic analysis from Yahoo Finance data
      try {
        const yf = await getYahooFinance();
        const quote = await yf.quote(sym);
        if (quote) {
          const price = quote.regularMarketPrice || 0;
          const changePercent = quote.regularMarketChangePercent || 0;
          const analysis = {
            type: changePercent > 2 ? 'buy' : changePercent < -2 ? 'sell' : 'hold',
            confidence: Math.min(90, Math.max(30, 50 + Math.abs(changePercent) * 5)),
            sentiment: changePercent > 1 ? 'bullish' : changePercent < -1 ? 'bearish' : 'neutral',
            reasons: [
              `Current price: $${price.toFixed(2)}`,
              `Daily change: ${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%`,
              quote.fiftyDayAverage ? `50-day avg: $${quote.fiftyDayAverage.toFixed(2)}` : 'Market data analysis',
              quote.marketCap ? `Market cap: $${(quote.marketCap / 1e9).toFixed(1)}B` : 'Volume analysis',
            ],
            summary: `${sym} is currently ${changePercent > 1 ? 'trending up' : changePercent < -1 ? 'trending down' : 'stable'} at $${price.toFixed(2)}`
          };

          await prisma.signal.create({
            data: {
              symbol: sym,
              type: analysis.type,
              strength: analysis.confidence > 70 ? 'strong' : analysis.confidence > 40 ? 'moderate' : 'weak',
              confidence: Math.round(analysis.confidence),
              technicalScore: Math.round(analysis.confidence),
              sentimentScore: analysis.sentiment === 'bullish' ? 80 : analysis.sentiment === 'bearish' ? 20 : 50,
              insiderScore: 50,
              reasons: analysis.reasons,
            }
          });

          return { success: true, analysis };
        }
      } catch (err) {
        console.log(`[Analysis] Fallback analysis error for ${sym}:`, (err as any)?.message);
      }

      return reply.code(400).send({ error: `API key for ${aiProvider} not configured and fallback analysis failed.` });
    }

    try {
      // 1. Fetch recent news and insider/institutional context for AI
      let newsContext = "Recent News:\n";
      let insightContext = "";
      try {
        const yf = await getYahooFinance();
        const searchResult = await yf.search(sym, { newsCount: 10 });
        if (searchResult.news && searchResult.news.length > 0) {
          const stock = await prisma.stock.findUnique({ where: { symbol: sym } });
          const companyName = stock?.name || sym;

          const filteredNews = searchResult.news.filter((n: any) => {
            const title = (n.title || '').toLowerCase();
            const tickers = n.relatedTickers || [];
            if (tickers.includes(sym)) return true;

            const symRegex = new RegExp(`\\b${sym}\\b`, 'i');
            if (symRegex.test(title)) return true;

            if (companyName && companyName !== sym) {
              const keywords = companyName.toLowerCase()
                .replace(/inc\.?|corp\.?|ltd\.?|llc|holdings?/gi, '')
                .split(' ')
                .filter((w: string) => w.trim().length > 3);
              if (keywords.length > 0 && keywords.some((k: string) => title.includes(k))) return true;
            }
            return false;
          });

          const topNews = filteredNews.slice(0, 5);
          if (topNews.length > 0) {
            topNews.forEach((n: any, idx: number) => {
              newsContext += `${idx + 1}. [${n.providerPublishTime instanceof Date ? n.providerPublishTime.toISOString() : ''}] ${n.title}\n`;
              if (n.summary) newsContext += `   Summary: ${n.summary}\n`;
            });
          } else {
            newsContext = "No recent major news found for this stock.\n";
          }
        } else {
          newsContext = "No recent major news found for this stock.\n";
        }

        // Fetch institutions & insiders silently, catching errors so it doesn't break news fetching
        try {
          const quoteSummary = await yf.quoteSummary(sym, { modules: ['institutionOwnership', 'insiderHolders'] });
          const institutions = quoteSummary.institutionOwnership?.ownershipList || [];
          const insiders = quoteSummary.insiderHolders?.holders || [];

          let instContext = "Top Institutional Holders:\n";
          if (institutions.length > 0) {
            institutions.slice(0, 3).forEach((inst: any) => {
              instContext += `- ${inst.organization}: ${inst.position?.fmt || '0'} shares (${inst.pctHeld?.fmt || '0%'})\n`;
            });
          } else {
            instContext += "None reported.\n";
          }

          let insContext = "Top Insider Holders:\n";
          if (insiders.length > 0) {
            insiders.slice(0, 3).forEach((hdr: any) => {
              insContext += `- ${hdr.name} (${hdr.relation}): ${hdr.position?.fmt || '0'} shares\n`;
            });
          } else {
            insContext += "None reported.\n";
          }
          insightContext = `\n${instContext}\n${insContext}`;
        } catch (subErr) {
          console.log(`[Analysis] Could not fetch deeper quoteSummary info for ${sym}`);
        }

      } catch (err) {
        console.error(`[Analysis] Error fetching news context for ${sym}:`, (err as any).message);
        newsContext = "Could not fetch recent news.\n";
      }

      const axios = (await import('axios')).default;
      let aiResponseContent = "";

      const systemPrompt = `You are a professional stock analyst. Analyze the stock ${sym} based on the following recent news and ownership data:

${newsContext}
${insightContext}

Task:
1. Provide a detailed paragraph analyzing the impact of this exact news.
2. Provide a 1-2 sentence analysis of the Insider and Institutional ownership context.
3. Signal: buy/sell/hold with confidence 0-100.
4. Current market sentiment (bullish/bearish/neutral).
5. Provide 3-5 brief bullet points (reasons) for your recommendation.

Respond strictly in JSON format:
{
  "type": "buy/sell/hold",
  "confidence": 0-100,
  "sentiment": "bullish/bearish/neutral",
  "analysis": "Detailed paragraph analyzing the impact of the news on the stock...",
  "ownership_analysis": "1-2 sentences on what the institutional/insider data indicates...",
  "reasons": ["reason1", "reason2", "reason3"],
  "summary": "Brief 1-2 sentence high-level summary"
}`;

      if (aiProvider === 'openai') {
        const response = await axios.post(
          'https://api.openai.com/v1/chat/completions',
          {
            model: 'gpt-4o',
            response_format: { type: "json_object" },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: "Analyze this stock." }
            ],
            temperature: 0.7,
            max_tokens: 1500
          },
          { headers: { 'Authorization': `Bearer ${aiKey}`, 'Content-Type': 'application/json' } }
        );
        aiResponseContent = response.data.choices[0].message.content;
      } else if (aiProvider === 'anthropic') {
        const response = await axios.post(
          'https://api.anthropic.com/v1/messages',
          {
            model: 'claude-3-5-sonnet-20241022',
            system: systemPrompt,
            messages: [{ role: 'user', content: "Analyze this stock and return strictly the JSON object." }],
            temperature: 0.7,
            max_tokens: 1500
          },
          { headers: { 'x-api-key': aiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' } }
        );
        aiResponseContent = response.data.content[0].text;
      } else {
        const response = await axios.post(
          'https://open.bigmodel.cn/api/paas/v4/chat/completions',
          {
            model: 'glm-4.5-air',
            messages: [{ role: 'user', content: systemPrompt }],
            temperature: 0.7,
            max_tokens: 1500
          },
          { headers: { 'Authorization': `Bearer ${aiKey}`, 'Content-Type': 'application/json' } }
        );
        aiResponseContent = response.data.choices[0].message.content;
      }

      const content = aiResponseContent;
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const analysis = JSON.parse(jsonMatch[0]);

        // Save signal to DB
        await prisma.signal.create({
          data: {
            symbol: sym,
            type: analysis.type || 'hold',
            strength: analysis.confidence > 70 ? 'strong' : analysis.confidence > 40 ? 'moderate' : 'weak',
            confidence: analysis.confidence || 50,
            technicalScore: analysis.confidence || 50,
            sentimentScore: analysis.sentiment === 'bullish' ? 80 : analysis.sentiment === 'bearish' ? 20 : 50,
            insiderScore: 50,
            reasons: analysis.reasons || [],
            analysis: analysis.analysis || '',
            ownershipAnalysis: analysis.ownership_analysis || null,
          }
        });

        // Ensure stock exists
        await prisma.stock.upsert({
          where: { symbol: sym },
          update: {},
          create: { symbol: sym, name: sym, isActive: true }
        });

        return { success: true, analysis };
      }

      return { success: true, analysis: { type: 'hold', confidence: 50, reasons: ['Analysis pending'], analysis: content, summary: content } };
    } catch (error: any) {
      console.error('AI analysis error:', error?.response?.data || error.message);
      return reply.code(500).send({ error: 'AI analysis failed: ' + (error?.response?.data?.error?.message || error.message) });
    }
  });

  // Telegram notification endpoint
  app.post('/api/notify/telegram', { preHandler: authMiddleware }, async (request, reply) => {
    const { message } = request.body as { message: string };

    const botTokenRecord = await prisma.userApiKey.findFirst({
      where: { userId: request.user!.id, provider: 'telegram', isActive: true }
    });
    const chatIdRecord = await prisma.userApiKey.findFirst({
      where: { userId: request.user!.id, provider: 'telegram_chat_id', isActive: true }
    });

    const botToken = botTokenRecord?.apiKey || process.env.TELEGRAM_BOT_TOKEN;
    const chatId = chatIdRecord?.apiKey;

    if (!botToken || !chatId) {
      return reply.code(400).send({ error: 'Telegram not configured. Please add Bot Token and Chat ID in Settings.' });
    }

    try {
      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'Markdown' })
      });
      const data = await res.json();
      return { success: data.ok, data };
    } catch (error: any) {
      return reply.code(500).send({ error: 'Failed to send Telegram message' });
    }
  });

  // Send stock summary to user's Telegram (internal helper)
  app.post('/api/notify/stock-summary', { preHandler: authMiddleware }, async (request, reply) => {
    const userId = request.user!.id;

    // Get user's Telegram config
    const botTokenRecord = await prisma.userApiKey.findFirst({
      where: { userId, provider: 'telegram', isActive: true }
    });

    const chatIdRecord = await prisma.userApiKey.findFirst({
      where: { userId, provider: 'telegram_chat_id', isActive: true }
    });

    const botToken = botTokenRecord?.apiKey || process.env.TELEGRAM_BOT_TOKEN;
    const chatId = chatIdRecord?.apiKey;

    if (!botToken || !chatId) {
      return reply.code(400).send({ error: 'Telegram not configured' });
    }

    // Get user's watched stocks
    const subs = await prisma.subscription.findMany({
      where: { userId, isActive: true },
      select: { symbol: true }
    });

    if (subs.length === 0) {
      return reply.code(400).send({ error: 'No stocks in watchlist' });
    }

    // Fetch AI Provider and Key
    const userDb = await prisma.user.findUnique({
      where: { id: userId },
      select: { settings: true }
    });
    const aiProvider = (userDb?.settings as any)?.aiProvider || 'zai';

    const apiKeyRecord = await prisma.userApiKey.findFirst({
      where: { userId, provider: aiProvider, isActive: true }
    });
    let aiKey = apiKeyRecord?.apiKey;
    if (!aiKey) {
      if (aiProvider === 'zai') aiKey = process.env.ZAI_API_KEY;
      if (aiProvider === 'openai') aiKey = process.env.OPENAI_API_KEY;
      if (aiProvider === 'anthropic') aiKey = process.env.ANTHROPIC_API_KEY;
    }
    const axios = (await import('axios')).default;

    // Fetch live quotes and news for all stocks
    const stockLines: string[] = [];
    for (const sub of subs) {
      try {
        const yf = await getYahooFinance();
        const quote = await yf.quote(sub.symbol);

        let priceStr = '';
        if (quote && quote.regularMarketPrice) {
          const price = quote.regularMarketPrice;
          const change = quote.regularMarketChangePercent || 0;
          const emoji = change > 0 ? '📈' : change < 0 ? '📉' : '➡️';
          priceStr = `${emoji} *${sub.symbol}*: $${price.toFixed(2)} (${change > 0 ? '+' : ''}${change.toFixed(2)}%)`;
        } else {
          priceStr = `⚠️ *${sub.symbol}*: Data unavailable`;
        }

        // Fetch Recent News
        let newsText = "";
        let aiImpact = "";
        try {
          const searchResult = await yf.search(sub.symbol, { newsCount: 10 });
          if (searchResult.news && searchResult.news.length > 0) {

            const stock = await prisma.stock.findUnique({ where: { symbol: sub.symbol } });
            const companyName = stock?.name || sub.symbol;
            const sym = sub.symbol.toUpperCase();

            const filteredNews = searchResult.news.filter((n: any) => {
              const title = (n.title || '').toLowerCase();
              const tickers = n.relatedTickers || [];
              if (tickers.includes(sym)) return true;

              const symRegex = new RegExp(`\\b${sym}\\b`, 'i');
              if (symRegex.test(title)) return true;

              if (companyName && companyName !== sym) {
                const keywords = companyName.toLowerCase()
                  .replace(/inc\.?|corp\.?|ltd\.?|llc|holdings?/gi, '')
                  .split(' ')
                  .filter((w: string) => w.trim().length > 3);
                if (keywords.length > 0 && keywords.some((k: string) => title.includes(k))) return true;
              }
              return false;
            });

            const topNews = filteredNews.slice(0, 3);

            let newsContext = "";
            if (topNews.length > 0) {
              newsText = "\n  📰 *Latest News:*";
              topNews.forEach((n: any, idx: number) => {
                newsText += `\n  • [${n.title}](${n.link})`;
                newsContext += `${idx + 1}. ${n.title}\n`;
              });
            }

            // Call AI if key exists
            if (aiKey) {
              try {
                let aiResponseContent = "";
                const summarizePrompt = `Analyze the impact of these recent news headlines on the stock ${sub.symbol}:\n${newsContext}\nProvide a single concise 1-2 sentence summary of the impact.`;

                if (aiProvider === 'openai') {
                  const response = await axios.post(
                    'https://api.openai.com/v1/chat/completions',
                    {
                      model: 'gpt-4o',
                      messages: [{ role: 'user', content: summarizePrompt }],
                      temperature: 0.5,
                      max_tokens: 300
                    },
                    { headers: { 'Authorization': `Bearer ${aiKey}`, 'Content-Type': 'application/json' } }
                  );
                  aiResponseContent = response.data?.choices?.[0]?.message?.content?.trim() || "";
                } else if (aiProvider === 'anthropic') {
                  const response = await axios.post(
                    'https://api.anthropic.com/v1/messages',
                    {
                      model: 'claude-3-5-sonnet-20241022',
                      messages: [{ role: 'user', content: summarizePrompt }],
                      temperature: 0.5,
                      max_tokens: 300
                    },
                    { headers: { 'x-api-key': aiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' } }
                  );
                  aiResponseContent = response.data?.content?.[0]?.text?.trim() || "";
                } else {
                  const response = await axios.post(
                    'https://open.bigmodel.cn/api/paas/v4/chat/completions',
                    {
                      model: 'glm-4.5-air',
                      messages: [{ role: 'user', content: summarizePrompt }],
                      temperature: 0.5,
                      max_tokens: 300
                    },
                    { headers: { 'Authorization': `Bearer ${aiKey}`, 'Content-Type': 'application/json' } }
                  );
                  aiResponseContent = response.data?.choices?.[0]?.message?.content?.trim() || "";
                }

                if (aiResponseContent) {
                  aiImpact = `\n  🤖 *AI Impact:* ${aiResponseContent}`;
                }
              } catch (aiErr) {
                console.error(`[Telegram Summary] AI error for ${sub.symbol}:`, (aiErr as any)?.message);
              }
            }
          }
        } catch (err) {
          console.error(`[Telegram Summary] News error for ${sub.symbol}:`, (err as any)?.message);
        }

        stockLines.push(`${priceStr}${newsText}${aiImpact}`);
      } catch {
        stockLines.push(`⚠️ *${sub.symbol}*: Fetch failed`);
      }
    }

    const now = new Date();
    const message = `📊 *StockPilot Report*\n🕐 ${now.toLocaleString('en-US', { timeZone: 'America/New_York' })}\n\n${stockLines.join('\n\n')}\n\n_Powered by StockPilot AI_`;

    try {
      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'Markdown' })
      });
      const data = await res.json();
      return { success: data.ok, data };
    } catch (error: any) {
      return reply.code(500).send({ error: 'Failed to send stock summary' });
    }
  });
}

// ===== Subscription Routes =====

export async function subscriptionRoutes(app: FastifyInstance) {
  app.register(async (app) => {
    app.addHook('preHandler', authMiddleware);

    // List subscriptions
    app.get('/api/subscriptions', async (request) => {
      const subscriptions = await prisma.subscription.findMany({
        where: { userId: request.user!.id },
        include: { stock: true }
      });

      return { subscriptions };
    });

    // Add subscription
    app.post('/api/subscriptions', async (request, reply) => {
      const { symbol, alertConfig, channels } = request.body as any;

      if (!symbol) {
        return reply.code(400).send({ error: 'Symbol required' });
      }

      // Ensure stock exists with proper name from Yahoo
      const sym = symbol.toUpperCase();
      let stockName = sym;
      try {
        const yf = await getYahooFinance();
        const quote = await yf.quote(sym);
        if (quote?.shortName || quote?.longName) {
          stockName = quote.shortName || quote.longName || sym;
        }
      } catch { }

      await prisma.stock.upsert({
        where: { symbol: sym },
        update: { name: stockName },
        create: {
          symbol: sym,
          name: stockName,
          isActive: true
        }
      });

      const subscription = await prisma.subscription.create({
        data: {
          userId: request.user!.id,
          symbol: sym,
          alertConfig: alertConfig || {},
          channels: channels || ['telegram', 'email']
        }
      });

      return { success: true, subscription };
    });

    // Update subscription
    app.put('/api/subscriptions/:id', async (request, reply) => {
      const { id } = request.params as { id: string };
      const { alertConfig, channels, isActive } = request.body as any;

      const subscription = await prisma.subscription.findFirst({
        where: { id, userId: request.user!.id }
      });

      if (!subscription) {
        return reply.code(404).send({ error: 'Subscription not found' });
      }

      const updated = await prisma.subscription.update({
        where: { id },
        data: {
          ...(alertConfig !== undefined && { alertConfig }),
          ...(channels !== undefined && { channels }),
          ...(isActive !== undefined && { isActive })
        }
      });

      return { success: true, subscription: updated };
    });

    // Delete subscription
    app.delete('/api/subscriptions/:symbol', async (request, reply) => {
      const { symbol } = request.params as { symbol: string };

      const subscription = await prisma.subscription.findFirst({
        where: { symbol, userId: request.user!.id }
      });

      if (!subscription) {
        return reply.code(404).send({ error: 'Subscription not found' });
      }

      await prisma.subscription.delete({ where: { id: subscription.id } });

      return { success: true };
    });
  });
}

// ===== Alert Routes =====

export async function alertRoutes(app: FastifyInstance) {
  app.register(async (app) => {
    app.addHook('preHandler', authMiddleware);

    // List alerts
    app.get('/api/alerts', async (request) => {
      const { limit = 50, offset = 0 } = request.query as { limit?: number; offset?: number };

      const alerts = await prisma.alert.findMany({
        where: { userId: request.user!.id },
        orderBy: { sentAt: 'desc' },
        take: limit,
        skip: offset
      });

      const total = await prisma.alert.count({
        where: { userId: request.user!.id }
      });

      return { alerts, total };
    });

    // Mark as read
    app.post('/api/alerts/:id/read', async (request, reply) => {
      const { id } = request.params as { id: string };

      await prisma.alert.updateMany({
        where: { id, userId: request.user!.id },
        data: { readAt: new Date() }
      });

      return { success: true };
    });
  });
}

// ===== Recommendation Routes =====

export async function recommendationRoutes(app: FastifyInstance) {
  // Get daily recommendations
  app.get('/api/recommendations/daily', async (request) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const recommendation = await prisma.dailyRecommendation.findFirst({
      where: { date: today },
      orderBy: { generatedAt: 'desc' }
    });

    return {
      date: today.toISOString().split('T')[0],
      recommendation
    };
  });

  // Get historical recommendations
  app.get('/api/recommendations/history', { preHandler: optionalAuthMiddleware }, async (request) => {
    const { limit = 7 } = request.query as { limit?: number };

    const recommendations = await prisma.dailyRecommendation.findMany({
      orderBy: { date: 'desc' },
      take: limit
    });

    return { recommendations };
  });
}

// ===== User Settings Routes =====

export async function settingsRoutes(app: FastifyInstance) {
  app.register(async (app) => {
    app.addHook('preHandler', authMiddleware);

    // Get settings
    app.get('/api/user/settings', async (request) => {
      const user = await prisma.user.findUnique({
        where: { id: request.user!.id },
        select: { settings: true }
      });

      return { settings: user?.settings };
    });

    // Update settings
    app.put('/api/user/settings', async (request) => {
      const settings = request.body as any;

      const user = await prisma.user.update({
        where: { id: request.user!.id },
        data: { settings }
      });

      return { success: true, settings: user.settings };
    });

    // Get notification settings
    app.get('/api/user/notification-settings', async (request) => {
      const user = await prisma.user.findUnique({
        where: { id: request.user!.id },
        select: { settings: true }
      });

      const settings = (user?.settings as any) || {};
      return {
        notifyFrequency: settings.notifyFrequency || 'daily',
        notifyEnabled: settings.notifyEnabled !== false,
      };
    });

    // Update notification settings
    app.put('/api/user/notification-settings', async (request) => {
      const { notifyFrequency, notifyEnabled } = request.body as any;

      const user = await prisma.user.findUnique({
        where: { id: request.user!.id },
        select: { settings: true }
      });

      const currentSettings = (user?.settings as any) || {};
      const newSettings = {
        ...currentSettings,
        ...(notifyFrequency !== undefined && { notifyFrequency }),
        ...(notifyEnabled !== undefined && { notifyEnabled }),
      };

      await prisma.user.update({
        where: { id: request.user!.id },
        data: { settings: newSettings }
      });

      return { success: true, notifyFrequency: newSettings.notifyFrequency, notifyEnabled: newSettings.notifyEnabled };
    });

    // Get/set API keys
    app.get('/api/user/api-keys', async (request) => {
      const keys = await prisma.userApiKey.findMany({
        where: { userId: request.user!.id },
        select: {
          id: true,
          provider: true,
          isActive: true,
          createdAt: true
        }
      });

      return { keys };
    });

    app.post('/api/user/api-keys', async (request) => {
      const { provider, apiKey, apiSecret, config } = request.body as any;

      if (!provider || !apiKey) {
        return { error: 'Provider and apiKey required' };
      }

      const key = await prisma.userApiKey.upsert({
        where: {
          userId_provider: {
            userId: request.user!.id,
            provider
          }
        },
        update: {
          apiKey,
          apiSecret,
          config,
          isActive: true
        },
        create: {
          userId: request.user!.id,
          provider,
          apiKey,
          apiSecret,
          config
        }
      });

      return { success: true, keyId: key.id };
    });

    app.delete('/api/user/api-keys/:provider', async (request) => {
      const { provider } = request.params as { provider: string };

      await prisma.userApiKey.deleteMany({
        where: { userId: request.user!.id, provider }
      });

      return { success: true };
    });
  });
}

// ===== Keyword Routes =====

export async function keywordRoutes(app: FastifyInstance) {
  app.register(async (app) => {
    app.addHook('preHandler', authMiddleware);

    // List keyword subscriptions
    app.get('/api/keywords', async (request) => {
      const keywords = await prisma.keywordSubscription.findMany({
        where: { userId: request.user!.id },
        orderBy: { createdAt: 'desc' }
      });
      return { keywords };
    });

    // Add keyword subscription
    app.post('/api/keywords', async (request, reply) => {
      const { keyword } = request.body as any;
      if (!keyword || typeof keyword !== 'string' || keyword.trim() === '') {
        return reply.code(400).send({ error: 'Keyword is required' });
      }

      const kw = keyword.trim().toLowerCase();

      // Check existing
      const existing = await prisma.keywordSubscription.findFirst({
        where: { userId: request.user!.id, keyword: kw }
      });
      if (existing) {
        return reply.code(400).send({ error: 'Keyword already subscribed' });
      }

      const subscription = await prisma.keywordSubscription.create({
        data: {
          userId: request.user!.id,
          keyword: kw,
        }
      });

      // Fetch initial news asynchronously (fire and forget)
      setTimeout(async () => {
        try {
          const yf = await getYahooFinance();
          const searchResult = await yf.search(kw, { newsCount: 5 });
          if (searchResult.news && searchResult.news.length > 0) {
            for (const n of searchResult.news) {
              if (!n.link) continue;
              await prisma.keywordNews.upsert({
                where: {
                  keyword_url: {
                    keyword: kw,
                    url: n.link
                  }
                },
                update: {},
                create: {
                  keyword: kw,
                  title: n.title,
                  url: n.link,
                  source: n.publisher || 'Yahoo Finance',
                  summary: n.type || '',
                  publishedAt: n.providerPublishTime instanceof Date ? n.providerPublishTime : new Date(),
                }
              });
            }
          }
        } catch (e) {
          console.error(`[Keyword API] Error fetching initial news for ${kw}:`, e);
        }
      }, 100);

      return { success: true, subscription };
    });

    // Delete keyword subscription
    app.delete('/api/keywords/:keyword', async (request, reply) => {
      const { keyword } = request.params as { keyword: string };

      const subscription = await prisma.keywordSubscription.findFirst({
        where: { keyword, userId: request.user!.id }
      });

      if (!subscription) {
        return reply.code(404).send({ error: 'Keyword subscription not found' });
      }

      await prisma.keywordSubscription.delete({ where: { id: subscription.id } });

      return { success: true };
    });
  });
}

// ===== Register All Routes =====

export async function registerRoutes(app: FastifyInstance) {
  await authRoutes(app);
  await stockRoutes(app);
  await subscriptionRoutes(app);
  await alertRoutes(app);
  await recommendationRoutes(app);
  await settingsRoutes(app);
  await keywordRoutes(app);
}

export default registerRoutes;
