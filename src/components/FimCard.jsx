import React, { useEffect, useMemo, useState } from 'react';
import { FileCheck, RotateCcw, X } from 'lucide-react';

function MiniDonut({ title, segments }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = 28;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-xs flex flex-col justify-between">
      <div className="text-xs font-semibold text-zinc-900 mb-3">{title}</div>
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 72 72" className="w-20 h-20 -rotate-90 shrink-0">
          <circle cx="36" cy="36" r={r} fill="none" stroke="#f4f4f5" strokeWidth="9" />
          {segments.map((seg) => {
            if (seg.value === 0) return null;
            const dash = (seg.value / total) * c;
            const cur = offset;
            offset += dash;
            return (
              <circle
                key={seg.label}
                cx="36"
                cy="36"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="9"
                strokeDasharray={`${dash} ${c}`}
                strokeDashoffset={-cur}
              />
            );
          })}
        </svg>
        <div className="flex-1 space-y-1 text-[11px] min-w-0">
          {segments.map((seg) => (
            <div key={seg.label} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-zinc-600 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="font-mono font-medium text-zinc-800">{seg.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function FimCard({ logs = [], fimPaths = [] }) {
  const [subTab, setSubTab] = useState('Dashboard');
  const [registryEntries, setRegistryEntries] = useState([]);
  const [selectedFim, setSelectedFim] = useState(null);
  const [modalTab, setModalTab] = useState('Overview');

  useEffect(() => {
    if (subTab === 'Inventory') {
      fetch('/api/fim/registry')
        .then((r) => r.json())
        .then((d) => setRegistryEntries(d.entries || []))
        .catch(() => {});
    }
  }, [subTab]);

  const fimLogs = useMemo(
    () => logs.filter((l) => l.mitre?.id === 'T1565' || l.message?.includes('FIM-Alert')),
    [logs]
  );

  const counts = useMemo(
    () =>
      fimLogs.reduce(
        (acc, l) => {
          const act =
            l.fimAction ||
            (l.message?.includes('Deleted')
              ? 'Deleted'
              : l.message?.includes('Created')
              ? 'Created'
              : 'Changed');
          acc[act] = (acc[act] || 0) + 1;
          return acc;
        },
        { Created: 0, Changed: 0, Deleted: 0 }
      ),
    [fimLogs]
  );

  // Build 8-bucket timeline for the area/line chart
  const buckets = useMemo(() => {
    const arr = Array.from({ length: 8 }, (_, i) => ({
      label: `T-${7 - i}`,
      created: 0,
      changed: 0,
      deleted: 0,
    }));
    fimLogs.forEach((l, idx) => {
      const b = arr[idx % 8];
      const act = l.fimAction || 'Changed';
      if (act === 'Created') b.created += 1;
      else if (act === 'Deleted') b.deleted += 1;
      else b.changed += 1;
    });
    return arr;
  }, [fimLogs]);

  const maxBucket = Math.max(
    ...buckets.map((b) => b.created + b.changed + b.deleted),
    1
  );

  const areaPoints = (key) =>
    buckets
      .map((b, i) => {
        const x = (i / 7) * 100;
        const y = 38 - (b[key] / maxBucket) * 32;
        return `${x},${y}`;
      })
      .join(' ');

  return (
    <div className="space-y-4">
      {/* Wazuh-style FIM Sub-Header */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 px-5 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileCheck className="w-4 h-4 text-violet-600" />
          <span className="text-sm font-semibold text-zinc-900">
            File Integrity Monitoring
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 font-medium">
            {fimPaths.length} watched · {fimLogs.length} events
          </span>
        </div>

        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
          {['Dashboard', 'Inventory', 'Events'].map((t) => (
            <button
              key={t}
              onClick={() => setSubTab(t)}
              className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                subTab === t
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* DASHBOARD SUB-TAB */}
      {subTab === 'Dashboard' && (
        <div className="space-y-4">
          {/* Alerts by action over time */}
          <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-zinc-900">
                Alerts by action over time
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> modified
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-sky-500" /> added
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500" /> deleted
                </span>
              </div>
            </div>
            <div className="h-36 w-full bg-zinc-50/70 rounded-xl border border-zinc-100 p-2 relative">
              <svg viewBox="0 0 100 42" preserveAspectRatio="none" className="w-full h-full">
                {[8, 18, 28, 38].map((gy) => (
                  <line key={gy} x1="0" y1={gy} x2="100" y2={gy} stroke="#e4e4e7" strokeWidth="0.3" />
                ))}
                {fimLogs.length > 0 && (
                  <>
                    <polygon fill="rgba(16,185,129,0.12)" points={`0,38 ${areaPoints('changed')} 100,38`} />
                    <polygon fill="rgba(14,165,233,0.12)" points={`0,38 ${areaPoints('created')} 100,38`} />
                    <polygon fill="rgba(244,63,94,0.12)" points={`0,38 ${areaPoints('deleted')} 100,38`} />
                  </>
                )}
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="0.9"
                  points={areaPoints('changed')}
                />
                <polyline
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="0.9"
                  points={areaPoints('created')}
                />
                <polyline
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="0.9"
                  points={areaPoints('deleted')}
                />
              </svg>
              {fimLogs.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-[11px] text-zinc-400">
                  Waiting for FIM file changes...
                </div>
              )}
            </div>
          </div>

          {/* 3-Column Wazuh Donut Charts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <MiniDonut
              title="Actions"
              segments={[
                { label: 'Modified', value: counts.Changed, color: '#10b981' },
                { label: 'Added', value: counts.Created, color: '#0ea5e9' },
                { label: 'Deleted', value: counts.Deleted, color: '#f43f5e' },
              ]}
            />
            <MiniDonut
              title="Rule distribution"
              segments={[
                { label: 'Checksum changed', value: counts.Changed, color: '#f59e0b' },
                { label: 'File added', value: counts.Created, color: '#8b5cf6' },
                { label: 'File deleted', value: counts.Deleted, color: '#e11d48' },
              ]}
            />
            <MiniDonut
              title="Watched Paths"
              segments={
                fimPaths.slice(0, 4).map((p, i) => ({
                  label: p.split(/[\\/]/).pop() || p,
                  value: 1,
                  color: ['#6366f1', '#10b981', '#f59e0b', '#ec4899'][i % 4],
                }))
              }
            />
          </div>
        </div>
      )}

      {/* INVENTORY SUB-TAB */}
      {subTab === 'Inventory' && (
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <h3 className="text-xs font-semibold text-zinc-900 mb-3">
            Watched Files & Directories Inventory
          </h3>
          <div className="space-y-2 mb-5">
            {fimPaths.map((p) => (
              <div
                key={p}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200/70 text-xs"
              >
                <span className="font-mono text-zinc-800 truncate">{p}</span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Watching
                </span>
              </div>
            ))}
          </div>

          <h3 className="text-xs font-semibold text-zinc-900 mb-2">
            Windows Registry Startup Keys (HKCU\...\Run)
          </h3>
          {registryEntries.length === 0 ? (
            <p className="text-xs text-zinc-400">No startup registry entries detected.</p>
          ) : (
            <div className="space-y-1.5">
              {registryEntries.map((r) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200/70 text-[11px]"
                >
                  <span className="font-semibold text-zinc-800">{r.name}</span>
                  <span className="font-mono text-zinc-500 truncate">{r.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* EVENTS SUB-TAB */}
      {subTab === 'Events' && (
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <h3 className="text-xs font-semibold text-zinc-900 mb-3">
            FIM Change & Deletion Events
          </h3>
          {fimLogs.length === 0 ? (
            <p className="text-xs text-zinc-400 py-4">
              No file changes or deletions detected yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {fimLogs.map((l) => (
                <div
                  key={l.id}
                  onClick={() => {
                    setSelectedFim(l);
                    setModalTab('Overview');
                  }}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-50 hover:bg-violet-50/40 border border-zinc-200/70 cursor-pointer text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-mono font-semibold text-zinc-900 truncate">
                      {l.filePath || l.message}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {l.fimAction || 'Changed'}
                      {l.whoUser ? ` by ${l.whoUser}` : ''} ·{' '}
                      {l.prevHash ? `${l.prevHash} → ${l.newHash}` : l.timestamp}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {l.canRestore && l.filePath && (
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          await fetch('/api/fim/restore', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ filePath: l.filePath }),
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-100 text-[10px] font-medium text-zinc-700 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                    )}
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-violet-100 text-violet-800">
                      {l.mitre?.id || 'T1565'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Tabbed FIM Event Inspector Modal */}
      {selectedFim && (
        <div
          className="fixed inset-0 bg-zinc-950/30 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedFim(null)}
        >
          <div
            className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full p-5 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-100">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-900 truncate">
                  {selectedFim.filePath || 'FIM Event Details'}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {selectedFim.fimAction || 'Changed'} · {selectedFim.timestamp}
                </p>
              </div>
              <button
                onClick={() => setSelectedFim(null)}
                className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Sub-Tabs */}
            <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl w-fit mb-4">
              {['Overview', 'Content Diff', 'Remediation'].map((t) => (
                <button
                  key={t}
                  onClick={() => setModalTab(t)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    modalTab === t ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto text-xs">
              {modalTab === 'Overview' && (
                <div className="grid grid-cols-2 gap-2.5 bg-zinc-50 p-3.5 rounded-xl border border-zinc-100">
                  <div>
                    <span className="text-zinc-400">Action:</span>{' '}
                    <span className="font-semibold text-zinc-900">{selectedFim.fimAction || 'Changed'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400">User (Who-Data):</span>{' '}
                    <span className="font-mono text-zinc-900">{selectedFim.whoUser || 'System'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-zinc-400">SHA-256 Hash:</span>{' '}
                    <span className="font-mono text-violet-700">
                      {selectedFim.prevHash || 'N/A'} → {selectedFim.newHash || 'N/A'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-zinc-400">Message:</span>{' '}
                    <span className="text-zinc-700">{selectedFim.message}</span>
                  </div>
                </div>
              )}

              {modalTab === 'Content Diff' && (
                <pre className="text-[11px] font-mono bg-zinc-900 text-zinc-100 p-3.5 rounded-xl overflow-x-auto whitespace-pre-wrap">
                  {selectedFim.diff || 'No text content diff captured for this event.'}
                </pre>
              )}

              {modalTab === 'Remediation' && (
                <div className="space-y-3">
                  {selectedFim.remediation && (
                    <pre className="text-[11px] font-mono bg-violet-950 text-violet-100 p-3 rounded-xl overflow-x-auto whitespace-pre-wrap">
                      {selectedFim.remediation}
                    </pre>
                  )}
                  {selectedFim.canRestore && selectedFim.filePath && (
                    <button
                      onClick={async () => {
                        await fetch('/api/fim/restore', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ filePath: selectedFim.filePath }),
                        });
                        setSelectedFim(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore Baseline File
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
