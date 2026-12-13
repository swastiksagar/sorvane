import React from 'react';
import { Network } from 'lucide-react';

export default function DestinationPortsCard({ topPorts = [] }) {
  const maxCount = Math.max(...topPorts.map((p) => p.count), 1);

  return (
    <div className="h-full bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">Destination Ports</h2>
          <p className="text-xs text-zinc-500">Most targeted services</p>
        </div>
        <Network className="w-4 h-4 text-violet-500" />
      </div>

      <div className="space-y-3 my-auto">
        {topPorts.length === 0 ? (
          <p className="text-xs text-zinc-400 text-center py-6">No port telemetry yet.</p>
        ) : (
          topPorts.map((item) => {
            const widthPct = Math.max(12, Math.round((item.count / maxCount) * 100));
            const hasAlert = item.criticalOrHigh > 0;
            return (
              <div key={item.port} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-zinc-800">
                      :{item.port}
                    </span>
                    <span className="text-zinc-500">{item.protocol}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {hasAlert && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-rose-50 text-rose-600">
                        {item.criticalOrHigh} alert{item.criticalOrHigh > 1 ? 's' : ''}
                      </span>
                    )}
                    <span className="font-medium text-zinc-700">{item.count}</span>
                  </div>
                </div>
                <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      hasAlert ? 'bg-violet-600' : 'bg-indigo-400'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-zinc-100 text-[11px] text-zinc-500 flex items-center justify-between">
        <span>SSH · RDP · SMB · WinRM</span>
        <span className="text-violet-600 font-medium">Monitored</span>
      </div>
    </div>
  );
}
