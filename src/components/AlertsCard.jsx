import React from 'react';
import { Siren } from 'lucide-react';

export default function AlertsCard({ alerts = [] }) {
  return (
    <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Siren className="w-4 h-4 text-rose-500" />
          <h2 className="text-sm font-semibold text-zinc-900">Detection Rules & Active Alerts</h2>
        </div>
        <span className="text-xs font-medium text-zinc-400">
          {alerts.length} triggered
        </span>
      </div>

      {alerts.length === 0 ? (
        <p className="text-xs text-zinc-400 py-2">
          No active rule triggers. Brute-force, port-scan, and suspicious execution rules are armed.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {alerts.map((a) => (
            <div
              key={a.id}
              className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-100 text-violet-800">
                  {a.mitre}
                </span>
                <span
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                    a.severity === 'Critical'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-orange-100 text-orange-700'
                  }`}
                >
                  {a.severity}
                </span>
              </div>
              <div className="text-xs font-semibold text-zinc-900 truncate">{a.title}</div>
              <div className="text-[11px] text-zinc-500 truncate mt-0.5">{a.detail}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
