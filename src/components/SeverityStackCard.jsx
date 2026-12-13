import React from 'react';

function SegmentedBar({ percent, colorClass }) {
  const totalSegments = 16;
  const filled = Math.round((percent / 100) * totalSegments);
  return (
    <div className="flex items-center gap-1 mt-2">
      {Array.from({ length: totalSegments }).map((_, i) => (
        <div
          key={i}
          className={`h-2 flex-1 rounded-sm transition-colors ${
            i < filled ? colorClass : 'bg-zinc-100'
          }`}
        />
      ))}
    </div>
  );
}

export default function SeverityStackCard({ stats, onSelectGroup }) {
  const total = stats?.total || 0;
  const sev = stats?.severityCounts || { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 };
  const os = stats?.osCounts || { Windows: 0, Linux: 0 };

  const critHigh = (sev.Critical || 0) + (sev.High || 0);
  const med = sev.Medium || 0;
  const lowInfo = (sev.Low || 0) + (sev.Info || 0);

  const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const cards = [
    {
      title: 'Critical & High',
      severities: ['Critical', 'High'],
      subtitle: `${sev.Critical || 0} Critical · ${sev.High || 0} High`,
      count: critHigh,
      percent: pct(critHigh),
      color: 'bg-rose-500',
      badge: critHigh > 0 ? 'Action required' : 'All clear',
      badgeStyle: critHigh > 0 ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      title: 'Medium Severity',
      severities: ['Medium'],
      subtitle: 'Warnings, 403/404 & retries',
      count: med,
      percent: pct(med),
      color: 'bg-amber-400',
      badge: `Win ${os.Windows || 0} · Lin ${os.Linux || 0}`,
      badgeStyle: 'bg-zinc-50 text-zinc-600 border-zinc-200',
    },
    {
      title: 'Low & Informational',
      severities: ['Low', 'Info'],
      subtitle: 'Normal auth & routine traffic',
      count: lowInfo,
      percent: pct(lowInfo),
      color: 'bg-violet-500',
      badge: `${total} total events`,
      badgeStyle: 'bg-violet-50 text-violet-700 border-violet-200',
    },
  ];

  return (
    <div className="h-full flex flex-col justify-between gap-3">
      {cards.map((c) => (
        <div
          key={c.title}
          onClick={() => onSelectGroup?.(c)}
          className="flex-1 bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-4 shadow-sm flex flex-col justify-between cursor-pointer hover:border-violet-300 hover:shadow-md transition-all"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-zinc-900">{c.title}</h3>
              <p className="text-[11px] text-zinc-500">{c.subtitle}</p>
            </div>
            <span
              className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${c.badgeStyle}`}
            >
              {c.badge}
            </span>
          </div>

          <div className="flex items-baseline justify-between mt-2">
            <span className="text-xl font-semibold tracking-tight text-zinc-900">
              {c.count}
            </span>
            <span className="text-xs font-medium text-zinc-400">{c.percent}% of logs</span>
          </div>

          <SegmentedBar percent={c.percent} colorClass={c.color} />
        </div>
      ))}
    </div>
  );
}
