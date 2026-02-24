// StockPilot Telegram Bot

import { Bot, GrammyError } from 'grammy';
import { config } from 'dotenv';

config();

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

if (!BOT_TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN is required');
  console.log('💡 Get a token from @BotFather on Telegram');
  process.exit(1);
}

const bot = new Bot(BOT_TOKEN);

// ===== Command Handlers =====

// /start - Welcome and bind account
bot.command('start', async (ctx) => {
  const userId = ctx.from?.id;
  const username = ctx.from?.username;
  
  await ctx.reply(`
👋 Welcome to StockPilot AI!

I'm your personal stock monitoring assistant. I can help you:

📊 Monitor stocks in real-time
📰 Get AI-analyzed news alerts  
🔔 Receive price alerts
📈 Track insider trading
💰 Get daily stock recommendations

Quick Start:
/watch AAPL - Start monitoring Apple
/recommend - Get today's top picks
/help - See all commands

Your Telegram ID: \`${userId}\`
Use this to link your account in the web dashboard.
  `, { parse_mode: 'Markdown' });
});

// /help - Show all commands
bot.command('help', async (ctx) => {
  await ctx.reply(`
📚 **StockPilot Commands**

**Monitoring:**
/watch <SYMBOL> - Add stock to watchlist
/unwatch <SYMBOL> - Remove from watchlist
/list - Show your watchlist

**Alerts:**
/alert <SYMBOL> <PRICE> - Set price alert
/alerts - View your active alerts

**Analysis:**
/price <SYMBOL> - Get current price
/news <SYMBOL> - Latest news for stock
/analyze <SYMBOL> - AI analysis
/insiders <SYMBOL> - Insider trading

**Recommendations:**
/recommend - Get today's top 3 picks
/daily - Daily market summary

**Settings:**
/settings - Configure notifications
/api - Manage your API keys

**Account:**
/link - Link your web account
/status - View subscription status
  `, { parse_mode: 'Markdown' });
});

// /watch - Add stock to watchlist
bot.command('watch', async (ctx) => {
  const args = ctx.match?.trim().toUpperCase();
  
  if (!args) {
    await ctx.reply('❌ Please provide a stock symbol.\nExample: `/watch AAPL`', { parse_mode: 'Markdown' });
    return;
  }
  
  const symbol = args.split(' ')[0];
  
  // TODO: Call API to add subscription
  await ctx.reply(`
✅ Added to watchlist!

📊 **${symbol}** is now being monitored.

You'll receive alerts for:
• Price movements
• Breaking news
• Insider trading
• AI buy/sell signals

Use /price ${symbol} to see current info.
  `, { parse_mode: 'Markdown' });
});

// /unwatch - Remove from watchlist
bot.command('unwatch', async (ctx) => {
  const symbol = ctx.match?.trim().toUpperCase();
  
  if (!symbol) {
    await ctx.reply('❌ Please provide a stock symbol.\nExample: `/unwatch AAPL`', { parse_mode: 'Markdown' });
    return;
  }
  
  // TODO: Call API to remove subscription
  await ctx.reply(`✅ **${symbol}** removed from watchlist.`, { parse_mode: 'Markdown' });
});

// /list - Show watchlist
bot.command('list', async (ctx) => {
  // TODO: Fetch from API
  await ctx.reply(`
📋 **Your Watchlist**

No stocks in watchlist yet.

Use /watch <SYMBOL> to add stocks.
  `, { parse_mode: 'Markdown' });
});

// /price - Get current price
bot.command('price', async (ctx) => {
  const symbol = ctx.match?.trim().toUpperCase();
  
  if (!symbol) {
    await ctx.reply('❌ Please provide a stock symbol.\nExample: `/price AAPL`', { parse_mode: 'Markdown' });
    return;
  }
  
  // TODO: Fetch real price from API
  await ctx.reply(`
📊 **${symbol}** Stock Info

💰 Price: $XXX.XX
📈 Change: +X.XX% 
📊 Volume: X.XM

🔄 Real-time data coming soon...
  `, { parse_mode: 'Markdown' });
});

// /news - Get latest news
bot.command('news', async (ctx) => {
  const symbol = ctx.match?.trim().toUpperCase();
  
  if (!symbol) {
    await ctx.reply('❌ Please provide a stock symbol.\nExample: `/news AAPL`', { parse_mode: 'Markdown' });
    return;
  }
  
  // TODO: Fetch news from API
  await ctx.reply(`
📰 **${symbol}** Latest News

🤖 AI-analyzed news coming soon...

I'll summarize:
• Key events affecting the stock
• Sentiment analysis (positive/negative)
• Impact on price potential
  `, { parse_mode: 'Markdown' });
});

// /analyze - AI analysis
bot.command('analyze', async (ctx) => {
  const symbol = ctx.match?.trim().toUpperCase();
  
  if (!symbol) {
    await ctx.reply('❌ Please provide a stock symbol.\nExample: `/analyze AAPL`', { parse_mode: 'Markdown' });
    return;
  }
  
  // TODO: Call AI analysis API
  await ctx.reply(`
🤖 **${symbol}** AI Analysis

**Technical Indicators:**
• RSI: XX (Neutral/Overbought/Oversold)
• MACD: Bullish/Bearish signal
• Support: $XXX
• Resistance: $XXX

**News Sentiment:**
• Recent coverage: Positive/Neutral/Negative
• Key themes: ...

**Insider Activity:**
• Recent buys/sales: X transactions
• Notable activity: ...

**AI Recommendation:**
🟢 BUY / 🔴 SELL / ⚪ HOLD
Confidence: XX%

⚠️ Full analysis coming soon...
  `, { parse_mode: 'Markdown' });
});

// /recommend - Get daily recommendations
bot.command('recommend', async (ctx) => {
  // TODO: Fetch from API
  await ctx.reply(`
💰 **Today's Top 3 Picks**

🤖 AI-powered recommendations based on:
• Technical analysis
• News sentiment
• Insider activity
• Market trends

Recommendations generating at 8:00 AM EST daily.

Coming soon...
  `, { parse_mode: 'Markdown' });
});

// /alert - Set price alert
bot.command('alert', async (ctx) => {
  const args = ctx.match?.trim().split(/\s+/);
  
  if (args.length < 2) {
    await ctx.reply(`
❌ Invalid format.

Usage:
\`/alert AAPL 150\` - Alert when AAPL hits $150
\`/alert TSLA above 200\` - Alert above $200
\`/alert NVDA below 400\` - Alert below $400
    `, { parse_mode: 'Markdown' });
    return;
  }
  
  const symbol = args[0].toUpperCase();
  const price = parseFloat(args[1]);
  
  if (isNaN(price)) {
    await ctx.reply('❌ Invalid price. Please enter a number.');
    return;
  }
  
  // TODO: Save alert to database
  await ctx.reply(`
✅ **Price Alert Set**

📊 ${symbol}
🎯 Alert: When price reaches $${price}

You'll be notified instantly via Telegram.
  `, { parse_mode: 'Markdown' });
});

// /settings - Configure notifications
bot.command('settings', async (ctx) => {
  await ctx.reply(`
⚙️ **Notification Settings**

Current settings:
✅ Price alerts: ON
✅ News alerts: ON  
✅ Insider alerts: ON
✅ Daily recommendations: ON

To change settings, use the web dashboard.
  `, { parse_mode: 'Markdown' });
});

// /link - Link web account
bot.command('link', async (ctx) => {
  const telegramId = ctx.from?.id;
  await ctx.reply(`
🔗 **Link Your Account**

To access all features:

1. Go to StockPilot Dashboard
2. Enter your Telegram ID: \`${telegramId}\`
3. Confirm the link

This enables:
• Synced watchlist
• Custom API keys
• Email notifications
• Advanced settings
  `, { parse_mode: 'Markdown' });
});

// Handle unknown commands
bot.on('message', async (ctx) => {
  if (ctx.message.text?.startsWith('/')) {
    await ctx.reply('❓ Unknown command. Use /help to see available commands.');
    return;
  }
  
  // If user types a stock symbol, show quick info
  const text = ctx.message.text?.trim().toUpperCase();
  if (text && /^[A-Z]{1,5}$/.test(text)) {
    await ctx.reply(`
📊 Quick lookup: **${text}**

Use these commands for details:
/price ${text} - Current price
/news ${text} - Latest news  
/analyze ${text} - AI analysis
/watch ${text} - Add to watchlist
    `, { parse_mode: 'Markdown' });
    return;
  }
  
  await ctx.reply('💡 Type a stock symbol for quick lookup, or use /help to see commands.');
});

// Error handling
bot.catch((err) => {
  console.error('Bot error:', err);
});

// Start bot
async function start() {
  console.log('🤖 Starting StockPilot Telegram Bot...');
  
  try {
    await bot.start({
      onStart: (botInfo) => {
        console.log(`
╔════════════════════════════════════════════════════════════════╗
║                                                                ║
║   🤖 Telegram Bot Started                                      ║
║                                                                ║
║   Bot: @${botInfo.username?.padEnd(45)}║
║   ID: ${botInfo.id.toString().padEnd(47)}║
║                                                                ║
║   Commands available: /start, /help, /watch, /price, etc.     ║
║                                                                ║
╚════════════════════════════════════════════════════════════════╝
        `);
      }
    });
  } catch (error) {
    if (error instanceof GrammyError) {
      console.error('Telegram API error:', error.description);
    } else {
      console.error('Failed to start bot:', error);
    }
    process.exit(1);
  }
}

start();
