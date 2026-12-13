import React, { useEffect, useState } from 'react';
import { ShieldCheck, Bug, Cloud } from 'lucide-react';

export default function ComplianceTab({ onCloudIngest }) {
  const [sca, setSca] = useState({ score: 0, checks: [] });
  const [cves, setCves] = useState([]);
  const [yaraText, setYaraText] = useState('');
  const [yaraResult, setYaraResult] = useState(null);
  const [subTab, setSubTab] = useState('Dashboard');

  useEffect(() => {
    fetch('/api/sca')
      .then((r) => r.json())
      .then((d) => setSca(d))
      .catch(() => {});
    fetch('/api/vulnerabilities')
      .then((r) => r.json())
      .then((d) => setCves(d.cves || []))
      .catch(() => {});
  }, []);

  const runYara = async () => {
    const r = await fetch('/api/yara/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: yaraText, filename: 'manual-scan.txt' }),
    });
    setYaraResult(await r.json());
  };

  const passCount = (sca.checks || []).filter((c) => c.status === 'Pass').length;
  const warnCount = (sca.checks || []).filter((c) => c.status === 'Warn').length;
  const failCount = (sca.checks || []).filter((c) => c.status === 'Fail').length;

  return (
    <div className="space-y-4">
      <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 px-5 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span className="text-sm font-semibold text-zinc-900">Compliance & Security Scans</span>
        </div>
        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-xl">
          {['Dashboard', 'CIS Checks', 'YARA & Cloud'].map((t) => (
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

      {subTab === 'Dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-4 shadow-sm">
              <div className="text-[11px] text-zinc-400">CIS Compliance Score</div>
              <div className="text-2xl font-semibold text-emerald-600 mt-1">{sca.score}%</div>
            </div>
            <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-4 shadow-sm">
              <div className="text-[11px] text-zinc-400">Passed Checks</div>
              <div className="text-2xl font-semibold text-zinc-900 mt-1">{passCount}</div>
            </div>
            <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-4 shadow-sm">
              <div className="text-[11px] text-zinc-400">Warnings</div>
              <div className="text-2xl font-semibold text-amber-600 mt-1">{warnCount}</div>
            </div>
            <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-4 shadow-sm">
              <div className="text-[11px] text-zinc-400">Failed Checks</div>
              <div className="text-2xl font-semibold text-rose-600 mt-1">{failCount}</div>
            </div>
          </div>

          <div className="bg-white/90 rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
            <h3 className="text-xs font-semibold text-zinc-900 mb-3">
              Vulnerability Detection (CVE Posture)
            </h3>
            {cves.length === 0 ? (
              <p className="text-xs text-zinc-400 py-2">
                No CVE data loaded yet. Restart <code>npm run dev</code> if you just updated the backend.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {cves.map((v) => (
                  <div key={v.cve} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/70 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono font-semibold text-violet-700">{v.cve}</span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                        {v.severity}
                      </span>
                    </div>
                    <div className="font-medium text-zinc-900">{v.pkg}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">{v.status}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'CIS Checks' && (
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
          <div className="space-y-2">
            {(sca.checks || []).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-50 border border-zinc-100 text-xs"
              >
                <div>
                  <span className="font-mono text-[10px] text-zinc-400 mr-2">{c.id}</span>
                  <span className="font-semibold text-zinc-800">{c.title}</span>
                  <div className="text-[11px] text-zinc-500">{c.detail}</div>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    c.status === 'Pass'
                      ? 'bg-emerald-100 text-emerald-700'
                      : c.status === 'Warn'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'YARA & Cloud' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Bug className="w-4 h-4 text-rose-500" />
                <h2 className="text-sm font-semibold text-zinc-900">YARA Malware Scanner</h2>
              </div>
              <button
                onClick={runYara}
                className="px-3 py-1 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer"
              >
                Scan Payload
              </button>
            </div>
            <textarea
              value={yaraText}
              onChange={(e) => setYaraText(e.target.value)}
              rows={3}
              placeholder="Paste script, command, or file content to scan against YARA rules..."
              className="w-full p-2.5 rounded-xl border border-zinc-200 text-xs font-mono bg-zinc-50"
            />
            {yaraResult && (
              <div className="mt-2 text-xs">
                {yaraResult.clean ? (
                  <span className="text-emerald-700 font-medium">✓ Clean — no YARA matches</span>
                ) : (
                  <div className="text-rose-700 font-medium">
                    🚨 Matched: {yaraResult.matches.map((m) => m.rule).join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Cloud className="w-4 h-4 text-violet-600" />
              <h2 className="text-sm font-semibold text-zinc-900">Cloud Connectors</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {['AWS CloudTrail', 'Azure Activity', 'Cloudflare Logs'].map((p) => (
                <button
                  key={p}
                  onClick={() => onCloudIngest(p)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-50 hover:bg-violet-50 border border-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer"
                >
                  + Sync {p}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
