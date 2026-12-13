import React, { useMemo, useState } from 'react';
import PieChartsCard from './PieChartsCard';

const SEVERITY_BADGE = {
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Info: 'bg-zinc-100 text-zinc-600 border-zinc-200',
};

const STATUS_BADGE = {
  Blocked: 'bg-rose-50 text-rose-700',
  Flagged: 'bg-violet-50 text-violet-700',
  Allowed: 'bg-emerald-50 text-emerald-700',
  Logged: 'bg-zinc-100 text-zinc-600',
};

export default function TrafficTableCard({ logs = [], stats, onSelectLog }) {
  const [subTab, setSubTab] = useState('Events');

  const buckets = useMemo(() => {
    const arr = Array.from({ length: 10 }, () => 0);
    logs.forEach((_, idx) => {
      arr[idx % 10] += 1;
    });
    return arr;
  }, [logs]);

  const maxB = Math.max(...buckets, 1);
  const linePts = buckets
    .map((v, i) => `${(i / 9) * 100},${36 - (v / maxB) * 30}`)
    .join(' ');

  return (
    <div className="h-full bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">Event Viewer & Log Stream</h2>
          <p className="text-xs text-zinc-500">Live parsed events across Windows & Linux ({logs.length} shown)</p>
        </div>
        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
          {['Dashboard', 'Events'].map((t) => (
            <button
              key={t}
              onClick={() => setSubTab(t)}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                subTab === t ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'Dashboard' ? (
        <div className="space-y-4">
          <div className="h-44 w-full bg-zinc-50/70 rounded-xl border border-zinc-100 p-3">
            <div className="text-xs font-semibold text-zinc-800 mb-2">Events Over Time</div>
            <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-28">
              {[8, 18, 28, 36].map((gy) => (
                <line key={gy} x1="0" y1={gy} x2="100" y2={gy} stroke="#e4e4e7" strokeWidth="0.3" />
              ))}
              {logs.length > 0 && (
                <polygon fill="rgba(139,92,246,0.14)" points={`0,36 ${linePts} 100,36`} />
              )}
              <polyline fill="none" stroke="#8b5cf6" strokeWidth="0.9" points={linePts} />
            </svg>
          </div>
          <PieChartsCard stats={stats} />
        </div>
      ) : (
        <div className="overflow-x-auto max-h-96 overflow-y-auto pr-1">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-zinc-100">
            <tr className="text-[11px] font-medium text-zinc-400">
              <th className="py-2 pr-3">Route</th>
              <th className="py-2 pr-3">OS</th>
              <th className="py-2 pr-3">Dest Port</th>
              <th className="py-2 pr-3">MITRE</th>
              <th className="py-2 pr-3">Severity</th>
              <th className="py-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-xs">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-zinc-400">
                  No logs loaded. Upload a log file or fetch from your system.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr
                  key={log.id}
                  onClick={() => onSelectLog?.(log)}
                  className="hover:bg-violet-50/40 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-zinc-700 whitespace-nowrap">
                    <span className="mr-1.5">{log.srcGeo?.flag}</span>
                    {log.srcIp} <span className="text-zinc-400">→</span> {log.dstIp}
                  </td>
                  <td className="py-2.5 pr-3 text-zinc-600 font-medium">{log.os}</td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-zinc-800 whitespace-nowrap">
                    :{log.dstPort}{' '}
                    <span className="text-zinc-400 font-sans">({log.protocol})</span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[10px] text-violet-700 whitespace-nowrap">
                    {log.mitre?.id || 'T1005'}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                        SEVERITY_BADGE[log.severity] || SEVERITY_BADGE.Info
                      }`}
                    >
                      {log.severity}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        STATUS_BADGE[log.status] || STATUS_BADGE.Logged
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
}
