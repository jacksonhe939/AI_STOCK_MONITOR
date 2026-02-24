// StockPilot API - Main Entry Point

import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import websocket from '@fastify/websocket';
import { config } from 'dotenv';
import { registerRoutes } from './routes';
import { prisma } from './db';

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

config();

// Fix BigInt JSON serialization (Prisma uses BigInt for volume fields)
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};

const fastify = Fastify({
  logger: true
});

// Register plugins
async function registerPlugins() {
  await fastify.register(cors, {
    origin: true
  });

  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET || 'super-secret-key'
  });

  await fastify.register(websocket);
}

// Health check
fastify.get('/health', async () => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '0.1.0'
  };
});

// API Info
fastify.get('/api', async () => {
  return {
    name: 'StockPilot AI API',
    version: '0.1.0',
    endpoints: {
      auth: '/api/auth/*',
      stocks: '/api/stocks/*',
      subscriptions: '/api/subscriptions',
      alerts: '/api/alerts',
      recommendations: '/api/recommendations/*',
      settings: '/api/user/*'
    }
  };
});

// WebSocket for real-time updates
fastify.register(async function (fastify) {
  fastify.get('/ws', { websocket: true }, (connection, req) => {
    connection.socket.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === 'subscribe') {
          connection.socket.send(JSON.stringify({
            type: 'subscribed',
            symbols: data.symbols,
            timestamp: new Date()
          }));
        }
      } catch (e) {
        // Ignore invalid messages
      }
    });

    // Send welcome message
    connection.socket.send(JSON.stringify({
      type: 'connected',
      message: 'Welcome to StockPilot realtime',
      timestamp: new Date()
    }));
  });
});

// ===== Notification Scheduler =====

const FREQUENCY_MS: Record<string, number> = {
  '15min': 15 * 60 * 1000,
  '30min': 30 * 60 * 1000,
  '1hr': 60 * 60 * 1000,
  '4hr': 4 * 60 * 60 * 1000,
  'daily': 24 * 60 * 60 * 1000,
};

// Track last notification per user
const lastNotifyMap = new Map<string, number>();

async function sendTelegramStockSummary(userId: string, botToken: string, chatId: string) {
  try {
    const subs = await prisma.subscription.findMany({
      where: { userId, isActive: true },
      select: { symbol: true }
    });

    if (subs.length === 0) return;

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
                console.error(`[Telegram Scheduler] AI error for ${sub.symbol}:`, (aiErr as any)?.message);
              }
            }
          }
        } catch (err) {
          console.error(`[Telegram Scheduler] News error for ${sub.symbol}:`, (err as any)?.message);
        }

        stockLines.push(`${priceStr}${newsText}${aiImpact}`);
      } catch {
        stockLines.push(`⚠️ *${sub.symbol}*: Fetch failed`);
      }
    }

    const now = new Date();
    const message = `📊 *StockPilot Scheduled Report*\n🕐 ${now.toLocaleString('en-US', { timeZone: 'America/New_York' })}\n\n${stockLines.join('\n\n')}\n\n_Powered by StockPilot AI_`;

    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'Markdown' })
    });

    console.log(`[Scheduler] Sent notification to user ${userId}`);
  } catch (err) {
    console.error(`[Scheduler] Error sending notification for user ${userId}:`, (err as any)?.message);
  }
}

async function runNotificationScheduler() {
  try {
    // Get all users with notification settings
    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, settings: true }
    });

    for (const user of users) {
      const settings = (user.settings as any) || {};
      const frequency = settings.notifyFrequency || 'off';
      const enabled = settings.notifyEnabled !== false;

      if (!enabled || frequency === 'off') continue;

      const intervalMs = FREQUENCY_MS[frequency];
      if (!intervalMs) continue;

      const lastSent = lastNotifyMap.get(user.id) || 0;
      const now = Date.now();

      if (now - lastSent < intervalMs) continue;

      // Get user's Telegram config
      const botTokenRecord = await prisma.userApiKey.findFirst({
        where: { userId: user.id, provider: 'telegram', isActive: true }
      });
      const chatIdRecord = await prisma.userApiKey.findFirst({
        where: { userId: user.id, provider: 'telegram_chat_id', isActive: true }
      });

      const botToken = botTokenRecord?.apiKey || process.env.TELEGRAM_BOT_TOKEN;
      const chatId = chatIdRecord?.apiKey;

      if (!botToken || !chatId) continue;

      await sendTelegramStockSummary(user.id, botToken, chatId);
      lastNotifyMap.set(user.id, now);
    }
  } catch (err) {
    console.error('[Scheduler] Error:', (err as any)?.message);
  }
}

async function runKeywordNewsScheduler() {
  try {
    const activeKeywords = await prisma.keywordSubscription.findMany({
      where: { isActive: true },
      select: { keyword: true },
      distinct: ['keyword']
    });

    if (activeKeywords.length === 0) return;
    const yf = await getYahooFinance();

    for (const { keyword } of activeKeywords) {
      try {
        const searchResult = await yf.search(keyword, { newsCount: 5 });
        if (!searchResult.news || searchResult.news.length === 0) continue;

        const subscribers = await prisma.keywordSubscription.findMany({
          where: { keyword, isActive: true },
          select: { userId: true }
        });

        for (const n of searchResult.news) {
          if (!n.link) continue;

          const existing = await prisma.keywordNews.findUnique({
            where: { keyword_url: { keyword, url: n.link } }
          });

          if (!existing) {
            await prisma.keywordNews.create({
              data: {
                keyword,
                title: n.title,
                url: n.link,
                source: n.publisher || 'Yahoo Finance',
                summary: n.type || '',
                publishedAt: n.providerPublishTime instanceof Date ? n.providerPublishTime : new Date(),
              }
            });

            // Create Alert for all subscribers
            for (const sub of subscribers) {
              await prisma.alert.create({
                data: {
                  userId: sub.userId,
                  type: 'news',
                  title: `New article for #${keyword}`,
                  message: n.title,
                  data: {
                    url: n.link,
                    source: n.publisher || 'Yahoo Finance',
                    keyword
                  }
                }
              });
            }
          }
        }
      } catch (err) {
        console.error(`[Keyword Scheduler] Error processing ${keyword}:`, (err as any)?.message);
      }
    }
  } catch (err) {
    console.error('[Keyword Scheduler] Error:', (err as any)?.message);
  }
}

// Start server
async function start() {
  try {
    await registerPlugins();
    await registerRoutes(fastify);

    const port = parseInt(process.env.PORT || '3001');
    const host = process.env.HOST || '0.0.0.0';

    await fastify.listen({ port, host });

    // Start notification scheduler - check every minute
    setInterval(runNotificationScheduler, 60 * 1000);
    console.log('[Scheduler] Notification scheduler started (checking every 60s)');

    // Start keyword news scheduler - check every 15 minutes
    setInterval(runKeywordNewsScheduler, 15 * 60 * 1000);
    console.log('[Scheduler] Keyword news scheduler started (checking every 15m)');

    // Run keyword scheduler once on startup
    setTimeout(runKeywordNewsScheduler, 5000);

    console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   🚀 StockPilot API Server Started                            ║
║                                                                ║
║   URL:     http://localhost:${port}                             ║
║   Health:  http://localhost:${port}/health                      ║
║   WebSocket: ws://localhost:${port}/ws                          ║
║                                                                ║
║   API Endpoints:                                               ║
║   • POST /api/auth/register                                    ║
║   • POST /api/auth/login                                       ║
║   • GET  /api/stocks/:symbol                                   ║
║   • GET  /api/stocks/:symbol/news                              ║
║   • GET  /api/news/count                                       ║
║   • POST /api/stocks/:symbol/analyze                           ║
║   • GET  /api/recommendations/daily                            ║
║   • GET  /api/user/notification-settings                       ║
║   • PUT  /api/user/notification-settings                       ║
║                                                                ║
║   📨 Notification Scheduler: Active                            ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
    `);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
