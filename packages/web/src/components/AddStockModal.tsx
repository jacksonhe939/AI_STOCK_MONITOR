'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { X, Sparkles } from 'lucide-react';
import { addSubscription, analyzeStock } from '../lib/api';

interface AddStockModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdded: () => void;
}

export default function AddStockModal({ isOpen, onClose, onAdded }: AddStockModalProps) {
    const t = useTranslations('AddStock');
    const [symbol, setSymbol] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [analyzing, setAnalyzing] = useState(false);

    if (!isOpen) return null;

    async function handleAdd() {
        if (!symbol.trim()) return;
        setLoading(true);
        setError('');
        setSuccess('');
        try {
            await addSubscription(symbol.trim().toUpperCase());
            setSuccess(`${symbol.toUpperCase()} ${t('added')}`);

            // Auto-trigger AI analysis in background
            setAnalyzing(true);
            try {
                await analyzeStock(symbol.trim().toUpperCase());
            } catch {
                // Analysis failure is non-blocking
                console.log('AI analysis skipped for', symbol);
            }
            setAnalyzing(false);

            setSymbol('');
            setTimeout(() => {
                onAdded();
                onClose();
                setSuccess('');
            }, 1000);
        } catch (err: any) {
            setError(err.message || 'Failed to add stock');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 animate-in">
                <button onClick={onClose} className="absolute top-4 right-4 p-1 text-gray-400 hover:text-gray-600 transition-colors">
                    <X className="w-5 h-5" />
                </button>
                <h2 className="text-xl font-bold text-gray-900 mb-6">{t('title')}</h2>

                <div className="space-y-4">
                    <input
                        type="text"
                        placeholder={t('symbol_placeholder')}
                        value={symbol}
                        onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-lg font-mono font-bold tracking-wider text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                        maxLength={5}
                        autoFocus
                    />

                    {error && <p className="text-rose-600 text-sm font-medium">{error}</p>}
                    {success && (
                        <div className="space-y-1">
                            <p className="text-emerald-600 text-sm font-medium">{success}</p>
                            {analyzing && (
                                <p className="text-indigo-500 text-xs font-medium flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                                    {t('analyzing')}
                                </p>
                            )}
                        </div>
                    )}

                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 px-4 py-3 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
                        >
                            {t('cancel')}
                        </button>
                        <button
                            onClick={handleAdd}
                            disabled={loading || !symbol.trim()}
                            className="flex-1 px-4 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-500/25"
                        >
                            {loading ? t('adding') : t('add')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
