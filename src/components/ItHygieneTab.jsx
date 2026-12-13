import React, { useEffect, useState } from 'react';
import { Cpu, RefreshCw } from 'lucide-react';

export default function ItHygieneTab() {
  const [data, setData] = useState(null);
  const [subTab, setSubTab] = useState('System');
  const [loading, setLoading] = useState(false);

  const loadHygiene = async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/hygiene');
      setData(await r.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHygiene();
  }, []);

  const sys = data?.system || {};

  return (
    <div className="space-y-4">
      <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 px-5 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Cpu className="w-4 h-4 text-violet-600" />
          <span className="text-sm font-semibold text-zinc-900">IT Hygiene & System Inventory</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
            {['System', 'Packages', 'Processes', 'Open Ports', 'Users'].map((t) => (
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
          <button
            onClick={loadHygiene}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {subTab === 'System' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Hostname', value: sys.hostname || '—' },
              { label: 'OS / Release', value: `${sys.platform || ''} ${sys.release || ''}` },
              { label: 'Architecture / CPUs', value: `${sys.arch || ''} · ${sys.cpus || 0} cores` },
              { label: 'Memory (Free / Total)', value: `${sys.freeMemGB || 0} / ${sys.totalMemGB || 0} GB` },
            ].map((item) => (
              <div key={item.label} className="bg-white/90 rounded-2xl border border-zinc-200/80 p-4 shadow-sm">
                <div className="text-[11px] text-zinc-400">{item.label}</div>
                <div className="text-sm font-semibold text-zinc-900 mt-1 truncate">{item.value}</div>
              </div>
            ))}
          </div>

          <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
            {(() => {
              const totalMem = Number(sys.totalMemGB) || 1;
              const freeMem = Number(sys.freeMemGB) || 0;
              const usedMem = Math.max(0, +(totalMem - freeMem).toFixed(1));
              const r = 30;
              const c = 2 * Math.PI * r;
              const usedDash = (usedMem / totalMem) * c;
              return (
                <div className="flex items-center gap-4">
                  <svg viewBox="0 0 80 80" className="w-24 h-24 -rotate-90 shrink-0">
                    <circle cx="40" cy="40" r={r} fill="none" stroke="#e4e4e7" strokeWidth="10" />
                    <circle
                      cx="40"
                      cy="40"
                      r={r}
                      fill="none"
                      stroke="#8b5cf6"
                      strokeWidth="10"
                      strokeDasharray={`${usedDash} ${c}`}
                    />
                  </svg>
                  <div className="text-xs space-y-1">
                    <div className="font-semibold text-zinc-900">Memory Usage</div>
                    <div className="text-zinc-600">Used: {usedMem} GB</div>
                    <div className="text-zinc-500">Free: {freeMem} GB</div>
                  </div>
                </div>
              );
            })()}

            {(() => {
              const items = [
                { label: 'Packages', val: (data?.packages || []).length, color: '#6366f1' },
                { label: 'Processes', val: (data?.processes || []).length, color: '#10b981' },
                { label: 'Open Ports', val: (data?.ports || []).length, color: '#f59e0b' },
                { label: 'Users', val: (data?.users || []).length, color: '#e11d48' },
              ];
              const tot = items.reduce((s, x) => s + x.val, 0) || 1;
              const r = 30;
              const c = 2 * Math.PI * r;
              let off = 0;
              return (
                <div className="flex items-center gap-4">
                  <svg viewBox="0 0 80 80" className="w-24 h-24 -rotate-90 shrink-0">
                    <circle cx="40" cy="40" r={r} fill="none" stroke="#f4f4f5" strokeWidth="10" />
                    {items.map((it) => {
                      if (!it.val) return null;
                      const dash = (it.val / tot) * c;
                      const cur = off;
                      off += dash;
                      return (
                        <circle
                          key={it.label}
                          cx="40"
                          cy="40"
                          r={r}
                          fill="none"
                          stroke={it.color}
                          strokeWidth="10"
                          strokeDasharray={`${dash} ${c}`}
                          strokeDashoffset={-cur}
                        />
                      );
                    })}
                  </svg>
                  <div className="text-xs space-y-1 flex-1">
                    {items.map((it) => (
                      <div key={it.label} className="flex justify-between">
                        <span className="inline-flex items-center gap-1.5 text-zinc-600">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: it.color }} />
                          {it.label}
                        </span>
                        <span className="font-mono font-medium text-zinc-800">{it.val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {subTab === 'Packages' && (
        <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          {(data?.packages || []).length === 0 ? (
            <p className="text-xs text-zinc-400 py-4 text-center">
              No packages loaded yet. Click <strong>Refresh</strong> (or restart <code>npm run dev</code> if you just updated the backend).
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {(data?.packages || []).map((pkg, i) => (
                <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-100 text-xs">
                  <span className="font-medium text-zinc-800 truncate">{pkg.DisplayName}</span>
                  <span className="font-mono text-[11px] text-zinc-500 shrink-0">{pkg.DisplayVersion || '—'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'Processes' && (
        <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {(data?.processes || []).map((p) => (
              <div key={p.Id} className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-100 text-xs">
                <span className="font-mono font-medium text-zinc-800 truncate">{p.ProcessName}</span>
                <span className="text-[11px] text-zinc-500">PID {p.Id} · {p.MemMB} MB</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'Open Ports' && (
        <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {(data?.ports || []).map((p, i) => (
              <div key={i} className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-100 text-xs font-mono">
                <span className="text-zinc-800">{p.LocalAddress}:{p.LocalPort}</span>
                <span className="text-[11px] text-zinc-500">PID {p.OwningProcess}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'Users' && (
        <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {(data?.users || []).map((u) => (
              <div key={u.Name} className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-100 text-xs">
                <span className="font-semibold text-zinc-800">{u.Name}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${u.Enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-200 text-zinc-600'}`}>
                  {u.Enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
