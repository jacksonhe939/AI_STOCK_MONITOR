'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { TrendingUp, TrendingDown, Bell, LineChart, Newspaper, Users, Settings as SettingsIcon, Trash2, Hash } from 'lucide-react';
import { Link } from '../../navigation';
import AddStockModal from '../../components/AddStockModal';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import { getSubscriptions, getAlerts, getDailyRecommendations, getStock, getAuthToken, register, login, setAuthToken, getNewsCount, getSignals, getStockNews, deleteSubscription, getKeywordSubscriptions, addKeywordSubscription, deleteKeywordSubscription } from '../../lib/api';

export default function Dashboard() {
  const t = useTranslations('Dashboard');
  const [showAddStock, setShowAddStock] = useState(false);
  const [watchlist, setWatchlist] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [keywords, setKeywords] = useState<any[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [newsCount, setNewsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [apiOnline, setApiOnline] = useState(false);

  const fetchData = useCallback(async () => {
    // Auto-register/login for demo
    if (!getAuthToken()) {
      try {
        await register('user@stockpilot.local', 'stockpilot2026');
        setApiOnline(true);
      } catch {
        try {
          await login('user@stockpilot.local', 'stockpilot2026');
          setApiOnline(true);
        } catch {
          setApiOnline(false);
        }
      }
    } else {
      setApiOnline(true);
    }

    try {
      const [subsRes, alertsRes, recsRes, newsCountRes, keywordsRes] = await Promise.allSettled([
        getSubscriptions(),
        getAlerts(10),
        getDailyRecommendations(),
        getNewsCount(),
        getKeywordSubscriptions(),
      ]);

      if (keywordsRes.status === 'fulfilled') {
        setKeywords(keywordsRes.value.keywords || []);
      }

      // News count
      if (newsCountRes.status === 'fulfilled') {
        setNewsCount(newsCountRes.value.count || 0);
      }

      if (subsRes.status === 'fulfilled') {
        const subs = subsRes.value.subscriptions || [];
        // Fetch live prices for each stock in parallel
        const liveStocks = await Promise.allSettled(
          subs.map((s: any) => getStock(s.symbol))
        );

        const watchlistData = subs.map((s: any, i: number) => {
          const liveData = liveStocks[i]?.status === 'fulfilled' ? (liveStocks[i] as any).value?.stock : null;
          return {
            symbol: s.symbol,
            name: liveData?.name || s.stock?.name || s.symbol,
            price: liveData?.livePrice || liveData?.prices?.[0]?.price || s.stock?.prices?.[0]?.price || 0,
            change: liveData?.change || 0,
            changePercent: liveData?.changePercent || 0,
            id: s.id,
          };
        });
        setWatchlist(watchlistData);
        setApiOnline(true);

        // Fetch AI signals for each stock
        const signalResults = await Promise.allSettled(
          subs.map((s: any) => getSignals(s.symbol))
        );

        const signalRecs: any[] = [];
        signalResults.forEach((result, i) => {
          if (result.status === 'fulfilled' && result.value.signals?.length > 0) {
            const signal = result.value.signals[0]; // latest signal
            signalRecs.push({
              symbol: subs[i].symbol,
              action: signal.type || 'hold',
              confidence: signal.confidence || 50,
              reasons: signal.reasons || [],
              analysis: signal.analysis || '',
              ownershipAnalysis: signal.ownershipAnalysis || '',
            });
          }
        });

        if (signalRecs.length > 0) {
          setRecommendations(signalRecs);
        }

        // Fetch news for each stock
        const newsResults = await Promise.allSettled(
          subs.map((s: any) => getStockNews(s.symbol))
        );
        const liveNewsItems: any[] = [];
        newsResults.forEach((res, i) => {
          if (res.status === 'fulfilled' && res.value.news?.length > 0) {
            res.value.news.forEach((n: any) => {
              liveNewsItems.push({
                type: 'news',
                symbol: subs[i].symbol,
                message: n.title,
                time: timeAgo(n.publishedAt || new Date().toISOString()),
                rawDate: new Date(n.publishedAt || new Date().toISOString()).getTime(),
                url: n.url || '',
                source: n.source || 'Yahoo Finance'
              });
            });
          }
        });

        // Combine DB alerts with live news
        let dbAlerts: any[] = [];
        if (alertsRes.status === 'fulfilled') {
          dbAlerts = (alertsRes.value.alerts || []).map((a: any) => ({
            type: a.type || 'news',
            symbol: a.symbol || a.data?.keyword || '—',
            message: a.message || a.title,
            time: timeAgo(a.sentAt || new Date().toISOString()),
            rawDate: new Date(a.sentAt || new Date().toISOString()).getTime(),
            url: a.data?.url || a.url || null,
            source: a.data?.source || a.source || 'Alert'
          }));
        }

        const combinedAlerts = [...dbAlerts, ...liveNewsItems].sort((a, b) => b.rawDate - a.rawDate);
        setAlerts(combinedAlerts.slice(0, 5));
      } else if (alertsRes.status === 'fulfilled') {
        const dbAlerts = (alertsRes.value.alerts || []).map((a: any) => ({
          type: a.type || 'news',
          symbol: a.symbol || a.data?.keyword || '—',
          message: a.message || a.title,
          time: timeAgo(a.sentAt || new Date().toISOString()),
          url: a.data?.url || a.url || null,
          source: a.data?.source || a.source || 'Alert'
        }));
        setAlerts(dbAlerts.slice(0, 5));
      }

      if (recsRes.status === 'fulfilled' && recsRes.value.recommendation) {
        const stocks = recsRes.value.recommendation.stocks;
        if (Array.isArray(stocks)) {
          setRecommendations(stocks.map((s: any) => ({
            symbol: s.symbol,
            action: s.suggestedAction || 'watch',
            confidence: s.confidence || 60,
            reasons: s.reasons || [],
          })));
        }
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function timeAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
  }

  const handleDeleteStock = async (e: React.MouseEvent, symbol: string) => {
    e.stopPropagation();
    try {
      await deleteSubscription(symbol);
      alert(`Removed ${symbol} from watchlist`);
      fetchData();
    } catch (err: any) {
      alert(`Error removing stock: ${err.message}`);
    }
  };

  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    try {
      await addKeywordSubscription(newKeyword.trim());
      setNewKeyword('');
      fetchData();
    } catch (err: any) {
      alert(`Error adding keyword: ${err.message}`);
    }
  };

  const handleDeleteKeyword = async (keyword: string) => {
    try {
      await deleteKeywordSubscription(keyword);
      fetchData();
    } catch (err: any) {
      alert(`Error removing keyword: ${err.message}`);
    }
  };

  const displayWatchlist = watchlist;

  const displayAlerts = alerts.length > 0 ? alerts : [
    { type: 'insider', symbol: 'RDW', message: 'Insider sold 1.43M shares', time: '2h' },
    { type: 'news', symbol: 'LUNR', message: 'Completed $800M acquisition of Lanteris', time: '5h' },
    { type: 'price', symbol: 'NVDA', message: 'Breakout past $175', time: '1d' },
  ];

  const displayRecs = recommendations.length > 0 ? recommendations : [
    { symbol: 'NVDA', action: 'buy', confidence: 85, reasons: ['Strong AI demand', 'Institutional accumulation'] },
    { symbol: 'AAPL', action: 'hold', confidence: 70, reasons: ['Stable revenue', 'Services growth'] },
    { symbol: 'LUNR', action: 'watch', confidence: 60, reasons: ['Acquisition completed', 'LVT pending'] },
  ];

  // Show real news count or fallback
  const displayNewsCount = newsCount > 0 ? newsCount.toString() : (apiOnline && watchlist.length > 0 ? '0' : '—');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white/70 backdrop-blur-md sticky top-0 z-50 border-b border-gray-200/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
              <span className="text-white font-bold text-xl">S</span>
            </div>
            <h1 className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-gray-900 to-gray-600 tracking-tight">
              {t('title')}
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <Link href="/settings" className="p-2.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-all duration-200">
              <SettingsIcon className="w-5 h-5" />
            </Link>
            <button className="relative p-2.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-all duration-200">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"></span>
            </button>
            <div className="w-9 h-9 bg-gradient-to-br from-gray-800 to-gray-900 rounded-full flex items-center justify-center text-white text-sm font-semibold shadow-md">
              U
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <StatCard title={t('monitored_stocks')} value={displayWatchlist.length.toString()} icon={<LineChart className="w-6 h-6" />} color="text-blue-600" bg="bg-blue-50" />
          <StatCard title={t('today_alerts')} value={displayAlerts.length.toString()} icon={<Bell className="w-6 h-6" />} color="text-rose-600" bg="bg-rose-50" />
          <StatCard title={t('news_analysis')} value={displayNewsCount} icon={<Newspaper className="w-6 h-6" />} color="text-amber-600" bg="bg-amber-50" />
          <StatCard title={t('ai_recommendations')} value={displayRecs.length.toString()} icon={<TrendingUp className="w-6 h-6" />} color="text-emerald-600" bg="bg-emerald-50" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {/* Watchlist */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-5 flex justify-between items-center border-b border-gray-100 bg-gray-50/50">
                <h2 className="text-lg font-bold text-gray-900">{t('my_watchlist')}</h2>
                <button
                  onClick={() => setShowAddStock(true)}
                  className="text-indigo-600 text-sm font-semibold hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors"
                >
                  {t('add_stock')}
                </button>
              </div>
              <div className="divide-y divide-gray-100">
                {watchlist.length === 0 ? (
                  <div className="p-8 text-center text-gray-500">
                    Your watchlist is empty. Click "+ Add Stock" to start tracking!
                  </div>
                ) : (
                  watchlist.map((stock) => (
                    <div key={stock.symbol} className="p-5 flex justify-between items-center hover:bg-gray-50/80 transition-colors group cursor-pointer">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center font-bold text-gray-700 group-hover:bg-white group-hover:shadow-sm transition-all">
                          {stock.symbol.substring(0, 1)}
                        </div>
                        <div>
                          <div className="font-bold text-gray-900 text-lg">{stock.symbol}</div>
                          <div className="text-sm text-gray-500 font-medium">{stock.name}</div>
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-4">
                        <div>
                          <div className="font-bold text-gray-900 text-lg">
                            {stock.price > 0 ? `$${stock.price.toFixed(2)}` : '—'}
                          </div>
                          {stock.changePercent !== 0 && (
                            <div className={`text-sm font-semibold flex items-center justify-end gap-1.5 mt-0.5 ${stock.changePercent >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}>
                              {stock.changePercent >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                              {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                            </div>
                          )}
                        </div>
                        <button
                          onClick={(e) => handleDeleteStock(e, stock.symbol)}
                          className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                          title={t('remove_stock') || "Remove"}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Keyword Monitors */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-5 flex justify-between items-center border-b border-gray-100 bg-gray-50/50">
                <h2 className="text-lg font-bold text-gray-900 group flex items-center gap-2">
                  <Hash className="w-5 h-5 text-indigo-500" />
                  Keyword Monitors
                </h2>
                <form onSubmit={handleAddKeyword} className="flex gap-2">
                  <input
                    type="text"
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                    placeholder="e.g. AI chips, EV market..."
                    className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={!newKeyword.trim()}
                    className="text-white bg-indigo-600 text-sm font-semibold hover:bg-indigo-700 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Add
                  </button>
                </form>
              </div>
              <div className="p-5">
                {keywords.length === 0 ? (
                  <div className="text-center py-6 text-gray-400 text-sm font-medium">
                    No keywords tracked. Add some topics to spot related news!
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {keywords.map((kw) => (
                      <div key={kw.id} className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-semibold group border border-indigo-100/50">
                        <span className="text-indigo-400">#</span>{kw.keyword}
                        <button
                          onClick={() => handleDeleteKeyword(kw.keyword)}
                          className="ml-1 text-indigo-300 hover:text-red-500 hover:bg-red-50 p-1 rounded transition-colors"
                          title="Remove Keyword"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Alerts */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-gray-50/50">
              <h2 className="text-lg font-bold text-gray-900">{t('latest_alerts')}</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {displayAlerts.map((alert, i) => (
                <a
                  key={i}
                  href={alert.url || '#'}
                  target={alert.url ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className={`block p-5 transition-colors border-b border-gray-100 last:border-0 ${alert.url ? 'hover:bg-indigo-50/40 cursor-pointer group' : ''}`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`p-2.5 rounded-xl ${alert.type === 'insider' ? 'bg-amber-100 text-amber-600' :
                      alert.type === 'news' ? 'bg-blue-100 text-blue-600' :
                        'bg-emerald-100 text-emerald-600'
                      }`}>
                      {alert.type === 'insider' && <Users className="w-5 h-5" />}
                      {alert.type === 'news' && <Newspaper className="w-5 h-5" />}
                      {alert.type === 'price' && <TrendingUp className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-1">
                        <div className="flex items-center gap-2">
                          {alert.source && <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded uppercase tracking-wider">{alert.source}</span>}
                          <span className="font-bold text-gray-900">{alert.symbol}</span>
                        </div>
                        <span className="text-xs font-medium text-gray-400 shrink-0">{alert.time}</span>
                      </div>
                      <p className={`text-sm text-gray-600 leading-relaxed font-medium ${alert.url ? 'group-hover:text-indigo-700' : ''}`}>{alert.message}</p>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* AI Recommendations */}
        <div className="bg-gradient-to-br from-indigo-900 via-indigo-800 to-blue-900 rounded-2xl shadow-xl overflow-hidden relative">
          <div className="absolute top-0 right-0 -mt-16 -mr-16 w-64 h-64 bg-white/5 rounded-full blur-3xl mix-blend-overlay"></div>
          <div className="absolute bottom-0 left-0 -mb-16 -ml-16 w-64 h-64 bg-blue-500/20 rounded-full blur-3xl mix-blend-overlay"></div>

          <div className="p-6 border-b border-white/10 relative z-10">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <span className="text-2xl">✨</span> {t('ai_today_recommendations')}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 relative z-10">
            {displayRecs.map((rec) => (
              <div key={rec.symbol} className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-5 hover:bg-white/15 transition-all flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-xl text-white tracking-wide">{rec.symbol}</span>
                    <span className={`px-2.5 py-1 text-xs font-bold uppercase tracking-wider rounded-lg border ${rec.action === 'buy' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' :
                      rec.action === 'sell' ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' :
                        rec.action === 'hold' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                          'bg-white/10 text-gray-300 border-white/20'
                      }`}>
                      {rec.action === 'buy' ? t('buy') : rec.action === 'hold' ? t('hold') : rec.action === 'sell' ? 'Sell' : t('watch')}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-indigo-200 uppercase tracking-wider font-semibold mb-0.5">{t('confidence')}</div>
                    <div className="text-lg font-bold text-white">{rec.confidence}%</div>
                  </div>
                </div>
                <ul className="text-sm text-indigo-100/90 space-y-2 mb-4 flex-1">
                  {(rec.reasons || []).map((reason: string, j: number) => (
                    <li key={j} className="flex items-start gap-2">
                      <span className="mt-1.5 w-1.5 h-1.5 bg-indigo-400 rounded-full shrink-0"></span>
                      <span className="leading-snug">{reason}</span>
                    </li>
                  ))}
                </ul>
                {rec.analysis && (
                  <div className="mt-auto pt-4 border-t border-white/10">
                    <p className="text-sm text-indigo-50 leading-relaxed font-medium italic">
                      <span className="font-bold text-indigo-200 block mb-1">📰 News Impact</span>
                      "{rec.analysis}"
                    </p>
                  </div>
                )}
                {rec.ownershipAnalysis && (
                  <div className="mt-3 pt-3 border-t border-white/10">
                    <p className="text-sm text-indigo-100 leading-relaxed font-medium">
                      <span className="font-bold text-indigo-300 block mb-1">🏦 Institutional & Insider Moves</span>
                      "{rec.ownershipAnalysis}"
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </main>

      <AddStockModal
        isOpen={showAddStock}
        onClose={() => setShowAddStock(false)}
        onAdded={fetchData}
      />
    </div>
  );
}

function StatCard({ title, value, icon, color, bg }: { title: string; value: string | number; icon: React.ReactNode; color: string; bg: string }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm font-semibold text-gray-500 mb-1">{title}</p>
          <p className="text-3xl font-extrabold text-gray-900 tracking-tight">{value}</p>
        </div>
        <div className={`p-3 rounded-xl ${bg} ${color}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
