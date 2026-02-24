'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Settings as SettingsIcon, Key, Send, Check, AlertCircle, ArrowLeft, Clock, Bell } from 'lucide-react';
import { saveApiKey, getUserApiKeys, testTelegram, getAuthToken, register, setAuthToken, getNotificationSettings, updateNotificationSettings, sendStockSummary, getSettings, updateSettings } from '../../../lib/api';
import { Link } from '../../../navigation';

const FREQUENCY_OPTIONS = [
    { value: 'off', labelKey: 'freq_off' },
    { value: '15min', labelKey: 'freq_15min' },
    { value: '30min', labelKey: 'freq_30min' },
    { value: '1hr', labelKey: 'freq_1hr' },
    { value: '4hr', labelKey: 'freq_4hr' },
    { value: 'daily', labelKey: 'freq_daily' },
];

export default function SettingsPage() {
    const t = useTranslations('Settings');
    const [aiProvider, setAiProvider] = useState('zai');
    const [zaiKey, setZaiKey] = useState('');
    const [openaiKey, setOpenaiKey] = useState('');
    const [anthropicKey, setAnthropicKey] = useState('');
    const [telegramToken, setTelegramToken] = useState('');
    const [telegramChatId, setTelegramChatId] = useState('');
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState<Record<string, boolean>>({});
    const [testResult, setTestResult] = useState<string | null>(null);
    const [configuredKeys, setConfiguredKeys] = useState<string[]>([]);
    const [notifyFrequency, setNotifyFrequency] = useState('daily');
    const [notifyEnabled, setNotifyEnabled] = useState(true);
    const [frequencySaved, setFrequencySaved] = useState(false);
    const [sendingSummary, setSendingSummary] = useState(false);
    const [summaryResult, setSummaryResult] = useState<string | null>(null);

    useEffect(() => {
        ensureAuth();
    }, []);

    async function ensureAuth() {
        if (!getAuthToken()) {
            try {
                await register('user@stockpilot.local', 'stockpilot2026');
            } catch {
                // Already exists, try login
                const { login } = await import('../../../lib/api');
                try {
                    await login('user@stockpilot.local', 'stockpilot2026');
                } catch { }
            }
        }
        try {
            const data = await getUserApiKeys();
            setConfiguredKeys(data.keys?.map((k: any) => k.provider) || []);
        } catch { }

        // Load generic settings (AI Provider)
        try {
            const userSettings = await getSettings();
            if (userSettings?.settings?.aiProvider) {
                setAiProvider(userSettings.settings.aiProvider);
            }
        } catch { }

        // Load notification settings
        try {
            const notifSettings = await getNotificationSettings();
            setNotifyFrequency(notifSettings.notifyFrequency || 'daily');
            setNotifyEnabled(notifSettings.notifyEnabled !== false);
        } catch { }
    }

    async function handleSave(provider: string, key: string) {
        if (!key.trim()) return;
        setSaving(true);
        try {
            await saveApiKey(provider, key);
            setSaved(prev => ({ ...prev, [provider]: true }));
            setConfiguredKeys(prev => [...new Set([...prev, provider])]);
            setTimeout(() => setSaved(prev => ({ ...prev, [provider]: false })), 2000);
        } catch (err: any) {
            alert(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleTestTelegram() {
        if (!telegramToken || !telegramChatId) return;
        try {
            const result = await testTelegram(telegramToken, telegramChatId);
            setTestResult(result.ok ? t('test_sent') : 'Failed: ' + (result.description || 'Unknown error'));
            setTimeout(() => setTestResult(null), 3000);
        } catch {
            setTestResult('Connection failed');
        }
    }

    async function handleFrequencyChange(freq: string) {
        setNotifyFrequency(freq);
        try {
            await updateNotificationSettings(freq, notifyEnabled);
            setFrequencySaved(true);
            setTimeout(() => setFrequencySaved(false), 2000);
        } catch (err: any) {
            alert('Failed to save: ' + err.message);
        }
    }

    async function handleToggleEnabled() {
        const newEnabled = !notifyEnabled;
        setNotifyEnabled(newEnabled);
        try {
            await updateNotificationSettings(notifyFrequency, newEnabled);
            setFrequencySaved(true);
            setTimeout(() => setFrequencySaved(false), 2000);
        } catch (err: any) {
            alert('Failed to save: ' + err.message);
        }
    }

    async function handleSendSummaryNow() {
        setSendingSummary(true);
        setSummaryResult(null);
        try {
            const result = await sendStockSummary();
            setSummaryResult(result.success ? t('summary_sent') : 'Failed to send');
            setTimeout(() => setSummaryResult(null), 3000);
        } catch (err: any) {
            setSummaryResult('Error: ' + err.message);
            setTimeout(() => setSummaryResult(null), 3000);
        } finally {
            setSendingSummary(false);
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
            <header className="bg-white/70 backdrop-blur-md sticky top-0 z-50 border-b border-gray-200/50">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-4">
                    <Link href="/" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                        <ArrowLeft className="w-5 h-5 text-gray-600" />
                    </Link>
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-100 rounded-xl">
                            <SettingsIcon className="w-6 h-6 text-indigo-600" />
                        </div>
                        <h1 className="text-2xl font-extrabold text-gray-900">{t('title')}</h1>
                    </div>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
                {/* Notification Frequency */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Clock className="w-5 h-5 text-purple-600" />
                        <h2 className="text-lg font-bold text-gray-900">{t('notification_frequency')}</h2>
                        {frequencySaved && (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full flex items-center gap-1">
                                <Check className="w-3 h-3" /> {t('saved')}
                            </span>
                        )}
                    </div>
                    <p className="text-sm text-gray-500 mb-4">{t('notification_frequency_desc')}</p>

                    {/* Enable/Disable toggle */}
                    <div className="flex items-center gap-3 mb-5">
                        <button
                            onClick={handleToggleEnabled}
                            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 ${notifyEnabled ? 'bg-indigo-600' : 'bg-gray-300'}`}
                        >
                            <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${notifyEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                        </button>
                        <span className="text-sm font-medium text-gray-700">
                            {notifyEnabled ? t('notifications_on') : t('notifications_off')}
                        </span>
                    </div>

                    {/* Frequency selector */}
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {FREQUENCY_OPTIONS.map(opt => (
                            <button
                                key={opt.value}
                                onClick={() => handleFrequencyChange(opt.value)}
                                disabled={!notifyEnabled && opt.value !== 'off'}
                                className={`px-3 py-2.5 rounded-xl text-sm font-semibold transition-all border ${notifyFrequency === opt.value
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/25'
                                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100 hover:border-gray-300'
                                    } ${!notifyEnabled && opt.value !== 'off' ? 'opacity-40 cursor-not-allowed' : ''}`}
                            >
                                {t(opt.labelKey)}
                            </button>
                        ))}
                    </div>

                    {/* Send now button */}
                    <button
                        onClick={handleSendSummaryNow}
                        disabled={sendingSummary}
                        className="mt-4 w-full px-4 py-3 bg-gradient-to-r from-purple-500 to-indigo-500 text-white rounded-xl font-semibold hover:from-purple-600 hover:to-indigo-600 disabled:opacity-50 transition-all shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2"
                    >
                        <Bell className="w-4 h-4" />
                        {sendingSummary ? t('sending') : t('send_summary_now')}
                    </button>
                    {summaryResult && (
                        <p className={`mt-3 text-sm font-medium text-center ${summaryResult.includes('Error') || summaryResult.includes('Failed') ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {summaryResult}
                        </p>
                    )}
                </div>

                {/* AI Provider Settings */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Key className="w-5 h-5 text-indigo-600" />
                        <h2 className="text-lg font-bold text-gray-900">AI Engine</h2>
                    </div>
                    <p className="text-sm text-gray-500 mb-4">Select the AI model provider for stock analysis and recommendations.</p>

                    <div className="mb-6 flex gap-3 items-center">
                        <select
                            value={aiProvider}
                            onChange={async (e) => {
                                const newProvider = e.target.value;
                                setAiProvider(newProvider);
                                await updateSettings({ aiProvider: newProvider });
                            }}
                            className="w-full md:w-1/2 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="zai">Zhipu GLM-4.5 (ZAI)</option>
                            <option value="openai">OpenAI GPT-4o</option>
                            <option value="anthropic">Anthropic Claude 3</option>
                        </select>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-gray-100">
                        {/* ZAI */}
                        {aiProvider === 'zai' && (
                            <div>
                                <h3 className="text-sm font-semibold text-gray-800 mb-2 flex justify-between">
                                    Zhipu API Key
                                    {configuredKeys.includes('zai') && <span className="text-emerald-600 text-xs">Connected</span>}
                                </h3>
                                <div className="flex gap-3">
                                    <input type="password" value={zaiKey} onChange={(e) => setZaiKey(e.target.value)} placeholder="sk-..." className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm" />
                                    <button onClick={() => handleSave('zai', zaiKey)} disabled={saving || !zaiKey.trim()} className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                                        {saved.zai ? <Check className="w-4 h-4 mx-auto" /> : t('save')}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* OpenAI */}
                        {aiProvider === 'openai' && (
                            <div>
                                <h3 className="text-sm font-semibold text-gray-800 mb-2 flex justify-between">
                                    OpenAI API Key
                                    {configuredKeys.includes('openai') && <span className="text-emerald-600 text-xs">Connected</span>}
                                </h3>
                                <div className="flex gap-3">
                                    <input type="password" value={openaiKey} onChange={(e) => setOpenaiKey(e.target.value)} placeholder="sk-proj-..." className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm" />
                                    <button onClick={() => handleSave('openai', openaiKey)} disabled={saving || !openaiKey.trim()} className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                                        {saved.openai ? <Check className="w-4 h-4 mx-auto" /> : t('save')}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Anthropic */}
                        {aiProvider === 'anthropic' && (
                            <div>
                                <h3 className="text-sm font-semibold text-gray-800 mb-2 flex justify-between">
                                    Anthropic API Key
                                    {configuredKeys.includes('anthropic') && <span className="text-emerald-600 text-xs">Connected</span>}
                                </h3>
                                <div className="flex gap-3">
                                    <input type="password" value={anthropicKey} onChange={(e) => setAnthropicKey(e.target.value)} placeholder="sk-ant-..." className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm" />
                                    <button onClick={() => handleSave('anthropic', anthropicKey)} disabled={saving || !anthropicKey.trim()} className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors">
                                        {saved.anthropic ? <Check className="w-4 h-4 mx-auto" /> : t('save')}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Telegram Bot Token */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <Send className="w-5 h-5 text-blue-600" />
                        <h2 className="text-lg font-bold text-gray-900">{t('telegram_bot_token')}</h2>
                        {configuredKeys.includes('telegram') && (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full">{t('connected')}</span>
                        )}
                    </div>
                    <p className="text-sm text-gray-500 mb-4">Get your bot token from @BotFather on Telegram.</p>
                    <div className="flex gap-3 mb-4">
                        <input
                            type="password"
                            value={telegramToken}
                            onChange={(e) => setTelegramToken(e.target.value)}
                            placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                            className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <button
                            onClick={() => handleSave('telegram', telegramToken)}
                            disabled={saving || !telegramToken.trim()}
                            className="px-6 py-2.5 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                        >
                            {saved.telegram ? <><Check className="w-4 h-4" /> {t('saved')}</> : t('save')}
                        </button>
                    </div>
                </div>

                {/* Telegram Chat ID */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <AlertCircle className="w-5 h-5 text-amber-600" />
                        <h2 className="text-lg font-bold text-gray-900">{t('telegram_chat_id')}</h2>
                    </div>
                    <p className="text-sm text-gray-500 mb-4">Send a message to @userinfobot on Telegram to get your Chat ID.</p>
                    <div className="flex gap-3 mb-4">
                        <input
                            type="text"
                            value={telegramChatId}
                            onChange={(e) => setTelegramChatId(e.target.value)}
                            placeholder="e.g. 123456789"
                            className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                        />
                        <button
                            onClick={() => handleSave('telegram_chat_id', telegramChatId)}
                            disabled={saving || !telegramChatId.trim()}
                            className="px-6 py-2.5 bg-amber-600 text-white rounded-xl font-semibold text-sm hover:bg-amber-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                        >
                            {saved.telegram_chat_id ? <><Check className="w-4 h-4" /> {t('saved')}</> : t('save')}
                        </button>
                    </div>

                    {/* Test button */}
                    <button
                        onClick={handleTestTelegram}
                        disabled={!telegramToken || !telegramChatId}
                        className="w-full px-4 py-3 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-xl font-semibold hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50 transition-all shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                    >
                        <Send className="w-4 h-4" />
                        {t('test_telegram')}
                    </button>
                    {testResult && (
                        <p className={`mt-3 text-sm font-medium text-center ${testResult.includes('Failed') ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {testResult}
                        </p>
                    )}
                </div>
            </main>
        </div>
    );
}
