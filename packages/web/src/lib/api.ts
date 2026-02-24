'use client';

const API_BASE = 'http://localhost:3001';

let authToken: string | null = null;

export function setAuthToken(token: string) {
    authToken = token;
    if (typeof window !== 'undefined') {
        localStorage.setItem('stockpilot_token', token);
    }
}

export function getAuthToken(): string | null {
    if (!authToken && typeof window !== 'undefined') {
        authToken = localStorage.getItem('stockpilot_token');
    }
    return authToken;
}

async function apiFetch(path: string, options: RequestInit = {}) {
    const token = getAuthToken();
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> || {}),
    };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE}${path}`, {
        ...options, headers,
    });

    if (res.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('stockpilot_token');
    }

    if (!res.ok) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error || 'API Error');
    }
    return res.json();
}

// Auth
export async function register(email: string, password: string, telegramChatId?: string) {
    const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, telegramChatId }),
    });
    if (data.token) setAuthToken(data.token);
    return data;
}

export async function login(email: string, password: string) {
    const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
    });
    if (data.token) setAuthToken(data.token);
    return data;
}

export async function getMe() {
    return apiFetch('/api/auth/me');
}

// Stocks
export async function getStock(symbol: string) {
    return apiFetch(`/api/stocks/${symbol}`);
}

export async function getStockNews(symbol: string) {
    return apiFetch(`/api/stocks/${symbol}/news`);
}

export async function getNewsCount() {
    return apiFetch('/api/news/count');
}

export async function searchStocks(q?: string) {
    return apiFetch(`/api/stocks${q ? `?q=${q}` : ''}`);
}

// Subscriptions
export async function getSubscriptions() {
    return apiFetch('/api/subscriptions');
}

export async function addSubscription(symbol: string) {
    return apiFetch('/api/subscriptions', {
        method: 'POST',
        body: JSON.stringify({ symbol, channels: ['telegram'] }),
    });
}

export async function deleteSubscription(symbol: string) {
    return apiFetch(`/api/subscriptions/${symbol}`, { method: 'DELETE' });
}

// Keywords
export async function getKeywordSubscriptions() {
    return apiFetch('/api/keywords');
}

export async function addKeywordSubscription(keyword: string) {
    return apiFetch('/api/keywords', {
        method: 'POST',
        body: JSON.stringify({ keyword }),
    });
}

export async function deleteKeywordSubscription(keyword: string) {
    return apiFetch(`/api/keywords/${keyword}`, { method: 'DELETE' });
}

// Alerts
export async function getAlerts(limit = 20) {
    return apiFetch(`/api/alerts?limit=${limit}`);
}

// Recommendations
export async function getDailyRecommendations() {
    return apiFetch('/api/recommendations/daily');
}

// AI Analysis
export async function analyzeStock(symbol: string) {
    return apiFetch(`/api/stocks/${symbol}/analyze`, {
        method: 'POST',
    });
}

// Signals
export async function getSignals(symbol: string) {
    return apiFetch(`/api/stocks/${symbol}/signals`);
}

// User API Keys
export async function getUserApiKeys() {
    return apiFetch('/api/user/api-keys');
}

export async function saveApiKey(provider: string, apiKey: string) {
    return apiFetch('/api/user/api-keys', {
        method: 'POST',
        body: JSON.stringify({ provider, apiKey }),
    });
}

export async function deleteApiKey(provider: string) {
    return apiFetch(`/api/user/api-keys/${provider}`, { method: 'DELETE' });
}

// Notification settings
export async function getNotificationSettings() {
    return apiFetch('/api/user/notification-settings');
}

export async function updateNotificationSettings(notifyFrequency: string, notifyEnabled: boolean) {
    return apiFetch('/api/user/notification-settings', {
        method: 'PUT',
        body: JSON.stringify({ notifyFrequency, notifyEnabled }),
    });
}

// User Settings
export async function getSettings() {
    return apiFetch('/api/user/settings');
}

export async function updateSettings(settings: any) {
    return apiFetch('/api/user/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
    });
}

// Telegram test
export async function testTelegram(botToken: string, chatId: string) {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: chatId,
            text: '✅ StockPilot test message! Your Telegram notifications are working.',
            parse_mode: 'Markdown',
        }),
    });
    return res.json();
}

// Send stock summary notification
export async function sendStockSummary() {
    return apiFetch('/api/notify/stock-summary', {
        method: 'POST',
    });
}
