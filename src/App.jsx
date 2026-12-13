import React, { useEffect, useRef, useState } from 'react';
import {
  Shield,
  Terminal,
  X,
  Search,
  Copy,
  Settings,
} from 'lucide-react';
import WorldMapCard from './components/WorldMapCard';
import SeverityStackCard from './components/SeverityStackCard';
import TrafficTableCard from './components/TrafficTableCard';
import DestinationPortsCard from './components/DestinationPortsCard';
import OllamaAnalyzerCard from './components/OllamaAnalyzerCard';
import AlertsCard from './components/AlertsCard';
import CasesCard from './components/CasesCard';
import AgentsCard from './components/AgentsCard';
import FimCard from './components/FimCard';
import PieChartsCard from './components/PieChartsCard';
import ComplianceTab from './components/ComplianceTab';
import BrowserNetFlowTab from './components/BrowserNetFlowTab';
import ItHygieneTab from './components/ItHygieneTab';
import SettingsModal from './components/SettingsModal';

export default function App() {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [filterOs, setFilterOs] = useState('All');
  const [filterSeverity, setFilterSeverity] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [timeRange, setTimeRange] = useState('all');
  const [autoTail, setAutoTail] = useState(
    () => localStorage.getItem('sorvane_autotail') === 'true'
  );

  const toggleAutoTail = () => {
    setAutoTail((prev) => {
      const next = !prev;
      localStorage.setItem('sorvane_autotail', String(next));
      return next;
    });
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [syslogRunning, setSyslogRunning] = useState(false);
  const [rules, setRules] = useState([]);
  const [cases, setCases] = useState([]);
  const [agents, setAgents] = useState([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [retentionLimit, setRetentionLimit] = useState(1000);
  const [fimPaths, setFimPaths] = useState([]);
  const [briefingInterval, setBriefingInterval] = useState(0);
  const [loadingSystem, setLoadingSystem] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const [selectedSeverityGroup, setSelectedSeverityGroup] = useState(null);
  const [activeTab, setActiveTab] = useState('Overview');
  const [selectedAgent, setSelectedAgent] = useState('All');
  const [toast, setToast] = useState('');

  // Ollama state
  const [ollamaOnline, setOllamaOnline] = useState(false);
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('llama3.2');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState('');
  const [aiError, setAiError] = useState('');

  const fileInputRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchLogs = async (
    os = filterOs,
    severity = filterSeverity,
    q = searchQuery,
    range = timeRange
  ) => {
    try {
      const params = new URLSearchParams();
      if (os !== 'All') params.set('os', os);
      if (severity !== 'All') params.set('severity', severity);
      if (q.trim()) params.set('q', q.trim());
      if (range !== 'all') params.set('range', range);
      const res = await fetch(`/api/logs?${params.toString()}`);
      const data = await res.json();
      setLogs(data.logs || []);
      setStats(data.stats || null);
      setAlerts(data.alerts || []);
    } catch {
      showToast('Failed to load logs from backend.');
    }
  };

  const checkOllama = async () => {
    try {
      const res = await fetch('/api/ai/models');
      const data = await res.json();
      setOllamaOnline(Boolean(data.online));
      setModels(data.models || []);
      if (data.models?.length > 0) {
        setSelectedModel(data.models[0]);
      }
    } catch {
      setOllamaOnline(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    checkOllama();
    fetch('/api/cases').then((r) => r.json()).then((d) => setCases(d.cases || [])).catch(() => {});
    fetch('/api/rules').then((r) => r.json()).then((d) => setRules(d.rules || [])).catch(() => {});
    fetch('/api/agents').then((r) => r.json()).then((d) => setAgents(d.agents || [])).catch(() => {});
    fetch('/api/settings/webhook').then((r) => r.json()).then((d) => setWebhookUrl(d.webhookUrl || '')).catch(() => {});
    fetch('/api/settings/retention').then((r) => r.json()).then((d) => setRetentionLimit(d.retentionLimit || 1000)).catch(() => {});
    fetch('/api/fim').then((r) => r.json()).then((d) => setFimPaths(d.paths || [])).catch(() => {});
    fetch('/api/settings/syslog').then((r) => r.json()).then((d) => setSyslogRunning(Boolean(d.running))).catch(() => {});
    const es = new EventSource('/api/logs/stream');
    es.onmessage = () => fetchLogs();
    const fimTimer = setInterval(() => {
      fetchLogs();
      fetch('/api/fim').then((r) => r.json()).then((d) => setFimPaths(d.paths || [])).catch(() => {});
    }, 10000);
    return () => {
      es.close();
      clearInterval(fimTimer);
    };
  }, []);

  useEffect(() => {
    if (!briefingInterval) return;
    const id = setInterval(() => handleAnalyze(), briefingInterval);
    return () => clearInterval(id);
  }, [briefingInterval, selectedModel]);

  useEffect(() => {
    fetchLogs(filterOs, filterSeverity, searchQuery, timeRange);
  }, [filterOs, filterSeverity, searchQuery, timeRange]);

  useEffect(() => {
    if (!autoTail) return;
    const id = setInterval(() => {
      handleFetchSystem();
    }, 12000);
    return () => clearInterval(id);
  }, [autoTail]);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('os', filterOs === 'All' ? 'Auto' : filterOs);
      const res = await fetch('/api/logs/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      showToast(`Ingested ${data.added} log events from ${file.name}`);
      await fetchLogs();
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleFetchSystem = async () => {
    setLoadingSystem(true);
    try {
      const res = await fetch('/api/logs/fetch-system', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 500 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'System fetch failed');
      showToast(`Fetched ${data.added} live ${data.platform} system events`);
      await fetchLogs();
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoadingSystem(false);
    }
  };

  const handleSample = async () => {
    await fetch('/api/logs/sample', { method: 'POST' });
    showToast('Loaded sample Windows & Linux logs');
    await fetchLogs();
  };

  const handleClear = async () => {
    await fetch('/api/logs/clear', { method: 'POST' });
    setAnalysis('');
    setAiError('');
    showToast('Cleared all logs');
    await fetchLogs();
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAiError('');
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: selectedModel, maxLogs: 30 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');
      setAnalysis(data.analysis);
    } catch (err) {
      setAiError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden p-2.5 md:p-4 flex flex-col">
      {/* Main Floating Sorvane-style Window */}
      <div className="w-full flex-1 min-h-0 overflow-hidden bg-white/70 backdrop-blur-xl rounded-3xl border border-white/80 shadow-2xl shadow-violet-950/5 flex flex-col">
        <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6">
        {/* Top Navigation Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-zinc-200/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
              <svg viewBox="0 0 16 16" className="w-4 h-4 fill-current">
                <rect x="2" y="2" width="5" height="5" rx="1.5" />
                <rect x="9" y="2" width="5" height="5" rx="1.5" opacity="0.65" />
                <rect x="2" y="9" width="5" height="5" rx="1.5" opacity="0.65" />
                <rect x="9" y="9" width="5" height="5" rx="1.5" />
              </svg>
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-zinc-900">
                Sorvane SIEM
              </span>
              <span className="ml-2 text-[11px] font-medium text-zinc-400">
                Security Operations
              </span>
            </div>
          </div>

          {/* Center Tabs (Wazuh-style) */}
          <div className="flex items-center gap-1 bg-zinc-100/80 p-1 rounded-xl border border-zinc-200/60">
            {['Overview', 'Event Viewer', 'FIM', 'IT Hygiene', 'Browser & NetFlow', 'Agents & Cases', 'Compliance & Scans'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  activeTab === tab
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".log,.txt,.json,.csv"
              onChange={handleUpload}
              className="hidden"
            />
            <button
              onClick={handleFetchSystem}
              disabled={loadingSystem}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5 text-zinc-300" />
              {loadingSystem ? 'Fetching...' : 'Fetch System'}
            </button>

            <a
              href="/api/logs/report"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-700 shadow-xs transition-colors"
            >
              Report
            </a>

            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-50 border border-zinc-200 text-xs font-medium text-zinc-700 shadow-xs transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-zinc-500" />
              Settings
            </button>
          </div>
        </header>

        {/* Agent Selector Bar (persists across all tabs) */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          <span className="text-[11px] font-medium text-zinc-400 mr-1">Agent Scope:</span>
          {['All', ...agents.map((a) => a.deviceName)].map((name) => (
            <button
              key={name}
              onClick={() => setSelectedAgent(name)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-all ${
                selectedAgent === name
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'bg-white/80 border border-zinc-200 text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {name === 'All' ? 'All Agents' : name}
            </button>
          ))}
        </div>

        {/* Search & Time-Range Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="relative flex-1 min-w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search IP, port, MITRE ID (e.g. T1110), or log message..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white/80 border border-zinc-200/80 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
            />
          </div>
          <div className="flex items-center gap-1 bg-zinc-100/80 p-1 rounded-xl border border-zinc-200/60">
            {[
              { id: '15m', label: '15m' },
              { id: '1h', label: '1h' },
              { id: '24h', label: '24h' },
              { id: 'all', label: 'All Time' },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setTimeRange(r.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  timeRange === r.id
                    ? 'bg-white text-zinc-900 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tabbed Bento Grid */}
        {activeTab === 'Overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8">
              <WorldMapCard logs={logs} />
            </div>
            <div className="lg:col-span-4">
              <SeverityStackCard stats={stats} onSelectGroup={setSelectedSeverityGroup} />
            </div>

            <div className="lg:col-span-12">
              <PieChartsCard stats={stats} />
            </div>

            <div className="lg:col-span-12">
              <AlertsCard alerts={alerts} />
            </div>

            <div className="lg:col-span-6">
              <DestinationPortsCard topPorts={stats?.topPorts || []} />
            </div>
            <div className="lg:col-span-6">
              <OllamaAnalyzerCard
                ollamaOnline={ollamaOnline}
                models={models}
                selectedModel={selectedModel}
                onSelectModel={setSelectedModel}
                onAnalyze={handleAnalyze}
                analyzing={analyzing}
                analysis={analysis}
                error={aiError}
              />
            </div>
          </div>
        )}

        {activeTab === 'Event Viewer' && (
          <div className="grid grid-cols-1 gap-4">
            <TrafficTableCard
              logs={
                selectedAgent === 'All'
                  ? logs
                  : logs.filter((l) => (l.deviceName || '').includes(selectedAgent) || l.os)
              }
              stats={stats}
              onSelectLog={setSelectedLog}
            />
          </div>
        )}

        {activeTab === 'Browser & NetFlow' && (
          <BrowserNetFlowTab
            onNetflowIngest={async (flows) => {
              const r = await fetch('/api/netflow/ingest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ flows }),
              });
              const d = await r.json();
              showToast(`Ingested ${d.added} NetFlow events`);
              fetchLogs();
            }}
          />
        )}

        {activeTab === 'FIM' && (
          <div className="grid grid-cols-1 gap-4">
            <FimCard logs={logs} fimPaths={fimPaths} onSelectLog={setSelectedLog} />
          </div>
        )}

        {activeTab === 'Agents & Cases' && (
          <div className="grid grid-cols-1 gap-4">
            <AgentsCard agents={agents} />
            <CasesCard
              cases={cases}
              onCreateCase={async (payload) => {
                const r = await fetch('/api/cases', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload),
                });
                const d = await r.json();
                setCases(d.cases || []);
              }}
              onUpdateStatus={async (id, status) => {
                const r = await fetch(`/api/cases/${id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ status }),
                });
                const d = await r.json();
                setCases(d.cases || []);
              }}
            />
          </div>
        )}
        {activeTab === 'IT Hygiene' && <ItHygieneTab />}

        {activeTab === 'Compliance & Scans' && (
          <ComplianceTab
            onCloudIngest={async (provider) => {
              const r = await fetch('/api/cloud/ingest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ provider }),
              });
              const d = await r.json();
              showToast(`Synced ${d.added} events from ${d.provider}`);
              fetchLogs();
            }}
          />
        )}
        </div>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onUploadClick={() => fileInputRef.current?.click()}
        uploading={uploading}
        autoTail={autoTail}
        onToggleAutoTail={toggleAutoTail}
        onSample={handleSample}
        onClear={handleClear}
        syslogRunning={syslogRunning}
        onToggleSyslog={async () => {
          const r = await fetch('/api/settings/syslog', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enable: !syslogRunning }),
          });
          const d = await r.json();
          setSyslogRunning(Boolean(d.running));
          showToast(d.running ? 'Syslog UDP :5140 started' : 'Syslog UDP :5140 stopped');
        }}
        rules={rules}
        onAddRule={async (rule) => {
          const r = await fetch('/api/rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(rule),
          });
          const d = await r.json();
          setRules(d.rules || []);
          fetchLogs();
        }}
        onDeleteRule={async (id) => {
          const r = await fetch(`/api/rules/${id}`, { method: 'DELETE' });
          const d = await r.json();
          setRules(d.rules || []);
          fetchLogs();
        }}
        briefingInterval={briefingInterval}
        onChangeBriefingInterval={setBriefingInterval}
        webhookUrl={webhookUrl}
        onSaveWebhook={async (url) => {
          const r = await fetch('/api/settings/webhook', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ webhookUrl: url }),
          });
          const d = await r.json();
          setWebhookUrl(d.webhookUrl || '');
          showToast('Webhook URL saved');
        }}
        retentionLimit={retentionLimit}
        onSaveRetention={async (limit) => {
          const r = await fetch('/api/settings/retention', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ retentionLimit: limit }),
          });
          const d = await r.json();
          setRetentionLimit(d.retentionLimit);
          fetchLogs();
          showToast(`Retention set to ${d.retentionLimit} events`);
        }}
        fimPaths={fimPaths}
        onAddFimPath={async (path) => {
          const r = await fetch('/api/fim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path }),
          });
          const d = await r.json();
          setFimPaths(d.paths || []);
        }}
        onDeleteFimPath={async (path) => {
          const r = await fetch('/api/fim', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path }),
          });
          const d = await r.json();
          setFimPaths(d.paths || []);
        }}
      />

      {/* Severity Group Popup */}
      {selectedSeverityGroup && (() => {
        const groupLogs = logs.filter((l) =>
          selectedSeverityGroup.severities.includes(l.severity)
        );
        return (
          <div
            className="fixed inset-0 bg-zinc-950/30 backdrop-blur-xs flex items-center justify-center p-4 z-50"
            onClick={() => setSelectedSeverityGroup(null)}
          >
            <div
              className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-4xl w-full p-5 max-h-[85vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-100">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {selectedSeverityGroup.title} ({groupLogs.length} events)
                  </h3>
                  <p className="text-[11px] text-zinc-500">{selectedSeverityGroup.subtitle}</p>
                </div>
                <button
                  onClick={() => setSelectedSeverityGroup(null)}
                  className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto flex-1 divide-y divide-zinc-100">
                {groupLogs.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-8 text-center">
                    No events in this severity group.
                  </p>
                ) : (
                  groupLogs.map((l) => (
                    <div
                      key={l.id}
                      onClick={() => {
                        setSelectedSeverityGroup(null);
                        setSelectedLog(l);
                      }}
                      className="py-2.5 px-2 hover:bg-violet-50/50 rounded-lg cursor-pointer flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-zinc-800">
                            {l.srcIp} → {l.dstIp}:{l.dstPort}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">
                            {l.os}
                          </span>
                          <span className="font-mono text-[10px] text-violet-700">
                            {l.mitre?.id}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                          {l.message}
                        </div>
                      </div>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 shrink-0">
                        {l.severity}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 bg-zinc-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg">
          {toast}
        </div>
      )}

      {/* Raw Log Inspector Modal */}
      {selectedLog && (() => {
        let parsedRaw = null;
        try {
          parsedRaw = JSON.parse(selectedLog.raw);
        } catch {
          parsedRaw = null;
        }

        const formatDotNetDate = (val) => {
          if (typeof val !== 'string') return val;
          const m = val.match(/\/Date\((\d+)\)\//);
          return m ? new Date(Number(m[1])).toLocaleString() : val;
        };

        const cleanMessage = (msg) =>
          String(msg || '')
            .replace(/\u200e/g, '')
            .replace(/\r\n/g, '\n')
            .trim();

        return (
          <div
            className="fixed inset-0 bg-zinc-950/30 backdrop-blur-xs flex items-center justify-center p-4 z-50"
            onClick={() => setSelectedLog(null)}
          >
            <div
              className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full p-5 max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    Event Details ({selectedLog.os})
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    {formatDotNetDate(selectedLog.timestamp)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs mb-4 bg-zinc-50 p-3.5 rounded-xl border border-zinc-100">
                <div>
                  <span className="text-zinc-400">Source IP:</span>{' '}
                  <span className="font-mono font-medium text-zinc-800">{selectedLog.srcIp}</span>
                </div>
                <div>
                  <span className="text-zinc-400">Destination:</span>{' '}
                  <span className="font-mono font-medium text-zinc-800">
                    {selectedLog.dstIp}:{selectedLog.dstPort} ({selectedLog.protocol})
                  </span>
                </div>
                <div>
                  <span className="text-zinc-400">Severity:</span>{' '}
                  <span className="font-semibold text-zinc-800">{selectedLog.severity}</span>
                </div>
                <div>
                  <span className="text-zinc-400">MITRE ATT&CK:</span>{' '}
                  <span className="font-mono font-semibold text-violet-700">
                    {selectedLog.mitre?.id} · {selectedLog.mitre?.name}
                  </span>
                </div>
                {parsedRaw?.Id !== undefined && (
                  <div>
                    <span className="text-zinc-400">Event ID:</span>{' '}
                    <span className="font-mono font-semibold text-zinc-800">{parsedRaw.Id}</span>
                  </div>
                )}
                {parsedRaw?.LevelDisplayName && (
                  <div>
                    <span className="text-zinc-400">Level:</span>{' '}
                    <span className="font-medium text-zinc-800">{parsedRaw.LevelDisplayName}</span>
                  </div>
                )}
              </div>

              {/* Human-Readable Message */}
              <div className="mb-4">
                <div className="text-[11px] font-medium text-zinc-500 mb-1.5">
                  Readable Event Summary
                </div>
                <div className="text-xs text-zinc-800 bg-zinc-50/90 border border-zinc-200/70 rounded-xl p-3.5 whitespace-pre-wrap leading-relaxed">
                  {parsedRaw?.Message ? cleanMessage(parsedRaw.Message) : selectedLog.raw}
                </div>
              </div>

              {selectedLog.remediation && (
                <div className="mb-4">
                  <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500 mb-1">
                    <span>One-Click Remediation Command</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(selectedLog.remediation);
                        showToast('Remediation command copied!');
                      }}
                      className="inline-flex items-center gap-1 text-violet-600 hover:text-violet-800 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>
                  <pre className="text-[11px] font-mono bg-violet-950 text-violet-100 p-2.5 rounded-xl overflow-x-auto whitespace-pre-wrap">
                    {selectedLog.remediation}
                  </pre>
                </div>
              )}

              <details className="text-xs">
                <summary className="cursor-pointer text-[11px] font-medium text-zinc-400 hover:text-zinc-600">
                  View Raw Payload
                </summary>
                <pre className="mt-2 text-[11px] font-mono bg-zinc-900 text-zinc-100 p-3.5 rounded-xl overflow-x-auto whitespace-pre-wrap">
                  {parsedRaw ? JSON.stringify(parsedRaw, null, 2) : selectedLog.raw}
                </pre>
              </details>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
