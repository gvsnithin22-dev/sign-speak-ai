import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2, RefreshCw, ShieldCheck, History as HistoryIcon, AlertTriangle } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import { clearHistory, fetchHistory } from '../services/api';

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchHistory(200);
      setItems(data.items || []);
    } catch (err) {
      setError(`Could not load recognition history: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleClear = async () => {
    try {
      await clearHistory();
      setItems([]);
      setConfirmClear(false);
    } catch (err) {
      setError(`Failed to clear history: ${err.message}`);
    }
  };

  const labelSummary = useMemo(() => {
    const counts = {};
    items.forEach((entry) => {
      if (!counts[entry.recognized_label]) {
        counts[entry.recognized_label] = { label: entry.recognized_label, count: 0, totalConf: 0 };
      }
      counts[entry.recognized_label].count += 1;
      counts[entry.recognized_label].totalConf += entry.confidence;
    });
    return Object.values(counts).map((item) => ({
      label: item.label,
      count: item.count,
      avgConfidence: Math.round((item.totalConf / item.count) * 100),
    }));
  }, [items]);

  return (
    <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
            SQLite Consent Log
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
            Recognition History
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            View previously saved gesture predictions, confidence scores, and timestamps.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button type="button" onClick={loadHistory} className="btn-secondary px-4 py-2.5 text-sm">
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Refresh
          </button>
          {items.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-200 bg-rose-500/15 border border-rose-500/35 hover:bg-rose-500/25 transition-colors"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Clear History
            </button>
          )}
          {confirmClear && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClear}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500"
              >
                Confirm Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="btn-secondary px-3 py-2.5 text-sm"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Consent Banner */}
      <div className="glass-card p-4 border-emerald-500/25 flex items-start gap-3 text-xs sm:text-sm text-slate-300">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="text-white">Consent-Only Storage:</strong> Recognition entries are
          only recorded in SQLite when you explicitly enable &ldquo;Save history (Consent)&rdquo;
          on the Recognition Dashboard. Raw webcam images are never stored.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-sm flex items-center gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Analytics Summary */}
      {labelSummary.length > 0 && (
        <div className="glass-card p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-white">
            Recognized Sign Frequency
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={labelSummary}>
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#22d3ee" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            Loading recognition history...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <HistoryIcon className="w-10 h-10 text-slate-600 mx-auto" aria-hidden="true" />
            <p className="text-slate-300 font-medium">No recognition history recorded yet.</p>
            <p className="text-xs text-slate-500">
              Enable history consent in the Recognition Dashboard to log confirmed ISL signs.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-950/80 border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-6 py-3.5">Recognized Label</th>
                  <th className="px-6 py-3.5">Confidence</th>
                  <th className="px-6 py-3.5">Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="px-6 py-3.5 font-semibold text-white">
                      {item.recognized_label}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-cyan-300">
                      {(item.confidence * 100).toFixed(1)}%
                    </td>
                    <td className="px-6 py-3.5 text-slate-400">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
