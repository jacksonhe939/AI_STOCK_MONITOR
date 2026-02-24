// StockPilot Notification Services

import nodemailer from 'nodemailer';
import type { Alert, AlertChannel } from '@stockpilot/types';

// ===== Telegram Service =====

export class TelegramService {
  private botToken: string;
  private baseUrl: string;

  constructor(botToken: string) {
    this.botToken = botToken;
    this.baseUrl = `https://api.telegram.org/bot${botToken}`;
  }

  async sendMessage(chatId: string, text: string, parseMode: 'Markdown' | 'HTML' = 'Markdown'): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: parseMode
        })
      });

      const data = await response.json();
      return data.ok;
    } catch (error) {
      console.error('Telegram send failed:', error);
      return false;
    }
  }

  async sendAlert(chatId: string, alert: Alert): Promise<boolean> {
    const emoji = this.getAlertEmoji(alert.type);
    const message = `${emoji} **${alert.title}**

${alert.message}

_${new Date(alert.sentAt).toLocaleString()}_
${alert.symbol ? `Symbol: ${alert.symbol}` : ''}`;

    return this.sendMessage(chatId, message);
  }

  async sendRecommendation(chatId: string, stocks: Array<{ symbol: string; name: string; action: string; reasons: string[] }>): Promise<boolean> {
    const message = `💰 **今日推荐股票**

${stocks.map((s, i) => `
${i + 1}. **${s.symbol}** - ${s.name}
   建议: ${s.action === 'buy' ? '🟢 买入' : '👀 观察'}
   理由: ${s.reasons.slice(0, 2).join(', ')}
`).join('\n')}

_生成时间: ${new Date().toLocaleString()}_`;

    return this.sendMessage(chatId, message);
  }

  private getAlertEmoji(type: string): string {
    const emojis: Record<string, string> = {
      price_above: '📈',
      price_below: '📉',
      price_change: '📊',
      volume_spike: '🔊',
      news: '📰',
      insider_buy: '🏢✅',
      insider_sale: '🏢❌',
      signal_buy: '🟢',
      signal_sell: '🔴',
      recommendation: '💡'
    };
    return emojis[type] || '🔔';
  }
}

// ===== Email Service =====

export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor(config: {
    host: string;
    port: number;
    user: string;
    pass: string;
    from?: string;
  }) {
    this.transporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      auth: {
        user: config.user,
        pass: config.pass
      }
    });
  }

  async sendAlert(to: string, alert: Alert): Promise<boolean> {
    try {
      await this.transporter.sendMail({
        from: `"StockPilot AI" <${process.env.SMTP_USER}>`,
        to,
        subject: `[StockPilot] ${alert.title}`,
        html: this.formatAlertEmail(alert)
      });
      return true;
    } catch (error) {
      console.error('Email send failed:', error);
      return false;
    }
  }

  async sendDailyDigest(to: string, data: {
    recommendations: any[];
    alerts: Alert[];
    watchlistUpdates: any[];
  }): Promise<boolean> {
    try {
      await this.transporter.sendMail({
        from: `"StockPilot AI" <${process.env.SMTP_USER}>`,
        to,
        subject: `[StockPilot] 每日摘要 - ${new Date().toLocaleDateString()}`,
        html: this.formatDigestEmail(data)
      });
      return true;
    } catch (error) {
      console.error('Digest email failed:', error);
      return false;
    }
  }

  private formatAlertEmail(alert: Alert): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; }
    .header { background: #1a1a2e; color: white; padding: 20px; border-radius: 8px; }
    .content { padding: 20px; background: #f5f5f5; border-radius: 8px; margin-top: 10px; }
    .footer { color: #666; font-size: 12px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="header">
    <h2>${alert.title}</h2>
    <p>${alert.symbol || '系统通知'}</p>
  </div>
  <div class="content">
    <p>${alert.message}</p>
    ${alert.data ? `<pre>${JSON.stringify(alert.data, null, 2)}</pre>` : ''}
  </div>
  <div class="footer">
    <p>StockPilot AI - ${new Date(alert.sentAt).toLocaleString()}</p>
  </div>
</body>
</html>`;
  }

  private formatDigestEmail(data: { recommendations: any[]; alerts: Alert[]; watchlistUpdates: any[] }): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; max-width: 600px; }
    .section { margin-bottom: 20px; }
    .header { color: #1a1a2e; border-bottom: 2px solid #1a1a2e; padding-bottom: 10px; }
  </style>
</head>
<body>
  <h1>📊 StockPilot 每日摘要</h1>
  <p>${new Date().toLocaleDateString()}</p>

  <div class="section">
    <h3 class="header">💰 今日推荐</h3>
    ${data.recommendations.map(r => `
      <p><strong>${r.symbol}</strong> - ${r.action} <br/>${r.reasons?.join(', ')}</p>
    `).join('')}
  </div>

  <div class="section">
    <h3 class="header">🔔 今日提醒 (${data.alerts.length})</h3>
    ${data.alerts.map(a => `<p>${a.title}</p>`).join('')}
  </div>
</body>
</html>`;
  }
}

// ===== Webhook Service =====

export class WebhookService {
  async send(url: string, payload: any): Promise<boolean> {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return response.ok;
    } catch (error) {
      console.error('Webhook send failed:', error);
      return false;
    }
  }

  async sendToSlack(webhookUrl: string, alert: Alert): Promise<boolean> {
    const payload = {
      text: alert.title,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*${alert.title}*\n${alert.message}`
          }
        }
      ]
    };
    return this.send(webhookUrl, payload);
  }

  async sendToDiscord(webhookUrl: string, alert: Alert): Promise<boolean> {
    const payload = {
      content: `**${alert.title}**\n${alert.message}`
    };
    return this.send(webhookUrl, payload);
  }
}

// ===== Notification Manager =====

export class NotificationManager {
  private telegram?: TelegramService;
  private email?: EmailService;
  private webhook = new WebhookService();

  constructor(config: {
    telegramToken?: string;
    smtp?: { host: string; port: number; user: string; pass: string };
  }) {
    if (config.telegramToken) {
      this.telegram = new TelegramService(config.telegramToken);
    }
    if (config.smtp) {
      this.email = new EmailService(config.smtp);
    }
  }

  async send(channels: AlertChannel[], recipients: {
    telegramChatId?: string;
    email?: string;
    webhookUrl?: string;
  }, alert: Alert): Promise<Map<AlertChannel, boolean>> {
    const results = new Map<AlertChannel, boolean>();

    if (channels.includes('telegram') && recipients.telegramChatId && this.telegram) {
      const success = await this.telegram.sendAlert(recipients.telegramChatId, alert);
      results.set('telegram', success);
    }

    if (channels.includes('email') && recipients.email && this.email) {
      const success = await this.email.sendAlert(recipients.email, alert);
      results.set('email', success);
    }

    if (channels.includes('webhook') && recipients.webhookUrl) {
      const success = await this.webhook.send(recipients.webhookUrl, alert);
      results.set('webhook', success);
    }

    return results;
  }
}

// ===== Export =====

export { TelegramService, EmailService, WebhookService, NotificationManager };
