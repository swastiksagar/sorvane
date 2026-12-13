import React, { useEffect, useState } from 'react';
import { Globe, Network, Zap, RefreshCw } from 'lucide-react';

export default function BrowserNetFlowTab({ onNetflowIngest }) {
  const [history, setHistory] = useState([]);
  const [loadingHist, setLoadingHist] = useState(false);
  const [netflowText, setNetflowText] = useState('');
  const [playbooks, setPlaybooks] = useState([]);

  const loadHistory = async () => {
    setLoadingHist(true);
    try {
      const r = await fetch('/api/browser-history');
      const d = await r.json();
      setHistory(d.history || []);
    } finally {
      setLoadingHist(false);
    }
  };

  useEffect(() => {
    loadHistory();
    fetch('/api/soar/playbooks')
      .then((r) => r.json())
      .then((d) => setPlaybooks(d.playbooks || []))
      .catch(() => {});
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Browser History */}
      <div className="lg:col-span-7 bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-violet-600" />
            <h2 className="text-sm font-semibold text-zinc-900">
              Multi-Browser History (Chrome & Edge)
            </h2>
          </div>
          <button
            onClick={loadHistory}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loadingHist ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
        <div className="space-y-1.5 max-h-80 overflow-y-auto">
          {history.length === 0 ? (
            <p className="text-xs text-zinc-400 py-6 text-center">
              No local Chrome/Edge history found or database locked.
            </p>
          ) : (
            history.map((h, i) => (
              <a
                key={i}
                href={h.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-zinc-50 hover:bg-violet-50/50 border border-zinc-100 text-xs transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-zinc-900 truncate">{h.title}</div>
                  <div className="font-mono text-[10px] text-violet-600 hover:underline truncate">
                    {h.url}
                  </div>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 shrink-0">
                  {h.browser} · {h.visits}
                </span>
              </a>
            ))
          )}
        </div>
      </div>

      {/* NetFlow / PCAP & SOAR */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Network className="w-4 h-4 text-violet-600" />
              <h2 className="text-sm font-semibold text-zinc-900">NetFlow / PCAP Ingestion</h2>
            </div>
            <button
              onClick={() => {
                if (!netflowText.trim()) return;
                onNetflowIngest(netflowText);
                setNetflowText('');
              }}
              className="px-3 py-1 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer"
            >
              Ingest Flows
            </button>
          </div>
          <textarea
            value={netflowText}
            onChange={(e) => setNetflowText(e.target.value)}
            rows={3}
            placeholder="Paste NetFlow/PCAP summary lines (e.g. 185.220.101.44 -> 10.0.1.10:445 TCP)"
            className="w-full p-2.5 rounded-xl border border-zinc-200 text-xs font-mono bg-zinc-50"
          />
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Zap className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold text-zinc-900">Automated SOAR Playbooks</h2>
          </div>
          <div className="space-y-2">
            {playbooks.map((pb) => (
              <div
                key={pb.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-100 text-xs"
              >
                <div>
                  <div className="font-semibold text-zinc-800">{pb.name}</div>
                  <div className="text-[11px] text-zinc-500">
                    On {pb.trigger} → {pb.action}
                  </div>
                </div>
                <button
                  onClick={async () => {
                    const r = await fetch('/api/soar/playbooks', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ id: pb.id, enabled: !pb.enabled }),
                    });
                    const d = await r.json();
                    setPlaybooks(d.playbooks || []);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                    pb.enabled ? 'bg-emerald-600 text-white' : 'bg-zinc-200 text-zinc-600'
                  }`}
                >
                  {pb.enabled ? 'Active' : 'Paused'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
