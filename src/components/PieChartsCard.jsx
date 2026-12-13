import React from 'react';
import { PieChart } from 'lucide-react';

function DonutChart({ segments, centerLabel, centerValue }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-24 h-24 shrink-0">
        <svg viewBox="0 0 80 80" className="w-full h-full -rotate-90">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="#f4f4f5"
            strokeWidth="10"
          />
          {segments.map((seg) => {
            const pct = seg.value / total;
            const dash = pct * circumference;
            const currentOffset = offset;
            offset += dash;
            if (seg.value === 0) return null;
            return (
              <circle
                key={seg.label}
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="10"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={-currentOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-sm font-semibold text-zinc-900">{centerValue}</span>
          <span className="text-[9px] text-zinc-400 uppercase">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 space-y-1 text-xs">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-zinc-600">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: seg.color }}
              />
              {seg.label}
            </span>
            <span className="font-mono font-medium text-zinc-800">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PieChartsCard({ stats }) {
  const sev = stats?.severityCounts || { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 };
  const os = stats?.osCounts || { Windows: 0, Linux: 0 };
  const total = stats?.total || 0;

  const sevSegments = [
    { label: 'Critical', value: sev.Critical || 0, color: '#e11d48' },
    { label: 'High', value: sev.High || 0, color: '#f97316' },
    { label: 'Medium', value: sev.Medium || 0, color: '#f59e0b' },
    { label: 'Low', value: sev.Low || 0, color: '#10b981' },
    { label: 'Info', value: sev.Info || 0, color: '#8b5cf6' },
  ];

  const osSegments = [
    { label: 'Windows', value: os.Windows || 0, color: '#6366f1' },
    { label: 'Linux', value: os.Linux || 0, color: '#18181b' },
  ];

  const portColors = ['#8b5cf6', '#0ea5e9', '#10b981', '#f59e0b'];
  const portSegments = (stats?.topPorts || []).slice(0, 4).map((p, i) => ({
    label: `:${p.port} (${p.protocol})`,
    value: p.count,
    color: portColors[i % portColors.length],
  }));

  return (
    <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <PieChart className="w-4 h-4 text-violet-600" />
          <h2 className="text-sm font-semibold text-zinc-900">System Telemetry Distribution</h2>
        </div>
        <span className="text-xs font-medium text-zinc-400">Severity · OS · Top Ports</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-zinc-50/70 border border-zinc-100 p-4">
          <div className="text-xs font-semibold text-zinc-800 mb-3">Severity Breakdown</div>
          <DonutChart segments={sevSegments} centerLabel="Events" centerValue={total} />
        </div>
        <div className="rounded-xl bg-zinc-50/70 border border-zinc-100 p-4">
          <div className="text-xs font-semibold text-zinc-800 mb-3">OS & Platform</div>
          <DonutChart
            segments={osSegments}
            centerLabel="Systems"
            centerValue={(os.Windows || 0) + (os.Linux || 0)}
          />
        </div>
        <div className="rounded-xl bg-zinc-50/70 border border-zinc-100 p-4">
          <div className="text-xs font-semibold text-zinc-800 mb-3">Top Targeted Ports</div>
          <DonutChart
            segments={portSegments.length ? portSegments : [{ label: 'None', value: 1, color: '#e4e4e7' }]}
            centerLabel="Ports"
            centerValue={(stats?.topPorts || []).length}
          />
        </div>
      </div>
    </div>
  );
}
