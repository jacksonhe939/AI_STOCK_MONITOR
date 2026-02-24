'use client'

import { useState } from 'react'
import { TrendingUp, TrendingDown, Plus, X } from 'lucide-react'

export default function WatchlistPage() {
  const [watchlist, setWatchlist] = useState([
    { symbol: 'NVDA', name: 'NVIDIA Corp', price: 175.50, change: 2.34, changePercent: 1.35, alerts: { price: true, news: true, insider: true } },
    { symbol: 'AAPL', name: 'Apple Inc', price: 185.20, change: -0.85, changePercent: -0.46, alerts: { price: true, news: false, insider: false } },
    { symbol: 'TSSI', name: 'TSS Inc', price: 8.14, change: 0.13, changePercent: 1.62, alerts: { price: true, news: true, insider: true } },
    { symbol: 'LUNR', name: 'Intuitive Machines', price: 12.50, change: 0.45, changePercent: 3.73, alerts: { price: true, news: true, insider: true } },
    { symbol: 'RDW', name: 'Redwire Corp', price: 10.10, change: -0.25, changePercent: -2.42, alerts: { price: true, news: true, insider: true } },
  ])
  
  const [showAddModal, setShowAddModal] = useState(false)
  const [newSymbol, setNewSymbol] = useState('')

  const handleAdd = () => {
    if (newSymbol && !watchlist.find(w => w.symbol === newSymbol.toUpperCase())) {
      setWatchlist([...watchlist, {
        symbol: newSymbol.toUpperCase(),
        name: newSymbol.toUpperCase(),
        price: 0,
        change: 0,
        changePercent: 0,
        alerts: { price: true, news: true, insider: false }
      }])
      setNewSymbol('')
      setShowAddModal(false)
    }
  }

  const handleRemove = (symbol: string) => {
    setWatchlist(watchlist.filter(w => w.symbol !== symbol))
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="text-2xl">📊</span>
            <h1 className="text-xl font-bold text-gray-900">StockPilot AI</h1>
          </div>
          <nav className="flex gap-4">
            <a href="/" className="text-gray-500 hover:text-gray-700">Dashboard</a>
            <a href="/watchlist" className="text-primary-600 font-medium">监控列表</a>
            <a href="/settings" className="text-gray-500 hover:text-gray-700">设置</a>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">我的监控列表</h2>
          <button 
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700"
          >
            <Plus className="w-4 h-4" />
            添加股票
          </button>
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">股票</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">价格</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">涨跌</th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">提醒</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {watchlist.map((stock) => (
                <tr key={stock.symbol} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{stock.symbol}</div>
                        <div className="text-sm text-gray-500">{stock.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    ${stock.price.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className={`flex items-center justify-end gap-1 ${
                      stock.change >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {stock.change >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                      <span className="font-medium">
                        {stock.change >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    <div className="flex justify-center gap-2">
                      <span className={`px-2 py-1 text-xs rounded ${stock.alerts.price ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>
                        价格
                      </span>
                      <span className={`px-2 py-1 text-xs rounded ${stock.alerts.news ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                        新闻
                      </span>
                      <span className={`px-2 py-1 text-xs rounded ${stock.alerts.insider ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-400'}`}>
                        内部交易
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => handleRemove(stock.symbol)}
                      className="text-red-600 hover:text-red-900"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">添加股票到监控</h3>
            <input
              type="text"
              value={newSymbol}
              onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
              placeholder="输入股票代码 (如: AAPL)"
              className="w-full px-4 py-2 border rounded-lg mb-4"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800"
              >
                取消
              </button>
              <button
                onClick={handleAdd}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                添加
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
