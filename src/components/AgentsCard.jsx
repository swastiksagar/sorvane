import React from 'react';
import { Monitor, Server } from 'lucide-react';

export default function AgentsCard({ agents = [] }) {
  return (
    <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Monitor className="w-4 h-4 text-violet-600" />
          <h2 className="text-sm font-semibold text-zinc-900">Connected Agent Devices</h2>
        </div>
        <span className="text-xs font-medium text-zinc-400">
          {agents.length} {agents.length === 1 ? 'device' : 'devices'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {agents.map((a) => (
          <div
            key={a.deviceName}
            className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
                <Server className="w-3.5 h-3.5 text-violet-300" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-zinc-900 truncate">
                  {a.deviceName}
                </div>
                <div className="text-[11px] text-zinc-500">
                  {a.os} · {a.eventCount} events
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {a.status || 'Online'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
