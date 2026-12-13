import React, { useState } from 'react';
import { X, Upload, Activity, Download, RotateCcw, Trash2, Radio, Plus, Bell, FileCheck, Copy } from 'lucide-react';

export default function SettingsModal({
  open,
  onClose,
  onUploadClick,
  uploading,
  autoTail,
  onToggleAutoTail,
  onSample,
  onClear,
  syslogRunning,
  onToggleSyslog,
  rules,
  onAddRule,
  onDeleteRule,
  briefingInterval,
  onChangeBriefingInterval,
  webhookUrl,
  onSaveWebhook,
  retentionLimit,
  onSaveRetention,
  fimPaths,
  onAddFimPath,
  onDeleteFimPath,
}) {
  const [ruleName, setRuleName] = useState('');
  const [rulePattern, setRulePattern] = useState('');
  const [ruleSeverity, setRuleSeverity] = useState('High');
  const [webhookInput, setWebhookInput] = useState(webhookUrl || '');
  const [fimInput, setFimInput] = useState('');

  if (!open) return null;

  const handleCreateRule = (e) => {
    e.preventDefault();
    if (!ruleName.trim() || !rulePattern.trim()) return;
    onAddRule({ name: ruleName.trim(), pattern: rulePattern.trim(), severity: ruleSeverity });
    setRuleName('');
    setRulePattern('');
  };

  return (
    <div
      className="fixed inset-0 bg-zinc-950/30 backdrop-blur-xs flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full p-5 max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-100">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">SIEM Settings & Controls</h3>
            <p className="text-[11px] text-zinc-500">
              Log ingestion, Syslog listener, custom detection rules & AI schedule
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-zinc-100 text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Log Actions */}
          <div>
            <div className="text-xs font-semibold text-zinc-800 mb-2">Log Actions</div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={onUploadClick}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-violet-600" />
                {uploading ? 'Uploading...' : 'Upload Logs'}
              </button>

              <button
                onClick={onToggleAutoTail}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                  autoTail
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-700'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                {autoTail ? 'Auto-Tail: ON' : 'Auto-Tail: OFF'}
              </button>

              <a
                href="/api/logs/export?format=csv"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-700"
              >
                <Download className="w-3.5 h-3.5 text-violet-600" />
                Export CSV
              </a>

              <button
                onClick={onSample}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-xs font-medium text-zinc-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Load Sample
              </button>

              <button
                onClick={onClear}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-medium text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Logs
              </button>
            </div>
          </div>

          {/* Syslog Listener & Scheduled AI */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-violet-600" />
                  Syslog UDP :5140
                </div>
                <div className="text-[11px] text-zinc-500">
                  Receive remote Linux/Firewall logs
                </div>
              </div>
              <button
                onClick={onToggleSyslog}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  syslogRunning
                    ? 'bg-emerald-600 text-white'
                    : 'bg-zinc-200 text-zinc-700 hover:bg-zinc-300'
                }`}
              >
                {syslogRunning ? 'Running' : 'Start'}
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-zinc-800">Scheduled AI Briefing</div>
                <div className="text-[11px] text-zinc-500">Auto-run Ollama summary</div>
              </div>
              <select
                value={briefingInterval}
                onChange={(e) => onChangeBriefingInterval(Number(e.target.value))}
                className="text-xs bg-white border border-zinc-200 rounded-lg px-2 py-1 text-zinc-700"
              >
                <option value={0}>Off</option>
                <option value={60000}>Every 1m</option>
                <option value={300000}>Every 5m</option>
                <option value={900000}>Every 15m</option>
              </select>
            </div>
          </div>

          {/* Custom Detection Rules */}
          <div>
            <div className="text-xs font-semibold text-zinc-800 mb-2">
              Custom Detection Rules
            </div>
            <form onSubmit={handleCreateRule} className="flex flex-wrap gap-2 mb-3">
              <input
                type="text"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Rule name (e.g. Mimikatz)"
                className="flex-1 min-w-36 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs"
              />
              <input
                type="text"
                value={rulePattern}
                onChange={(e) => setRulePattern(e.target.value)}
                placeholder="Keyword or port (e.g. 3389)"
                className="flex-1 min-w-36 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs"
              />
              <select
                value={ruleSeverity}
                onChange={(e) => setRuleSeverity(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-zinc-200 text-xs bg-white"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>

            <div className="space-y-1.5 max-h-32 overflow-y-auto">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-zinc-50 border border-zinc-100 text-xs"
                >
                  <div>
                    <span className="font-semibold text-zinc-800">{r.name}</span>
                    <span className="mx-2 text-zinc-400">·</span>
                    <span className="font-mono text-violet-700">{r.pattern}</span>
                    <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-zinc-200/70 text-zinc-700">
                      {r.severity}
                    </span>
                  </div>
                  <button
                    onClick={() => onDeleteRule(r.id)}
                    className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Webhook Alerting & Log Retention */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 space-y-2">
              <div className="text-xs font-semibold text-zinc-800 flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-violet-600" />
                Webhook Alerting (Slack / Discord)
              </div>
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={webhookInput}
                  onChange={(e) => setWebhookInput(e.target.value)}
                  placeholder="https://hooks.slack.com/services/..."
                  className="flex-1 px-2.5 py-1 rounded-lg border border-zinc-200 text-xs bg-white"
                />
                <button
                  onClick={() => onSaveWebhook(webhookInput)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/70 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-zinc-800">Log Retention Limit</div>
                <div className="text-[11px] text-zinc-500">Auto-prune oldest events</div>
              </div>
              <select
                value={retentionLimit}
                onChange={(e) => onSaveRetention(Number(e.target.value))}
                className="text-xs bg-white border border-zinc-200 rounded-lg px-2 py-1 text-zinc-700"
              >
                <option value={500}>500 events</option>
                <option value={1000}>1,000 events</option>
                <option value={2500}>2,500 events</option>
                <option value={5000}>5,000 events</option>
              </select>
            </div>
          </div>

          {/* File Integrity Monitoring (FIM) */}
          <div>
            <div className="text-xs font-semibold text-zinc-800 mb-2 flex items-center gap-1.5">
              <FileCheck className="w-3.5 h-3.5 text-violet-600" />
              File Integrity Monitoring (FIM)
            </div>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={fimInput}
                onChange={(e) => setFimInput(e.target.value)}
                placeholder="File path to watch (e.g. C:\Windows\System32\drivers\etc\hosts)"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs"
              />
              <button
                onClick={() => {
                  if (!fimInput.trim()) return;
                  onAddFimPath(fimInput.trim());
                  setFimInput('');
                }}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer"
              >
                Watch
              </button>
            </div>
            <div className="space-y-1 max-h-24 overflow-y-auto">
              {(fimPaths || []).map((p) => (
                <div
                  key={p}
                  className="flex items-center justify-between px-3 py-1 rounded-lg bg-zinc-50 border border-zinc-100 text-[11px] font-mono text-zinc-700"
                >
                  <span className="truncate">{p}</span>
                  <button
                    onClick={() => onDeleteFimPath(p)}
                    className="text-zinc-400 hover:text-rose-600 cursor-pointer ml-2"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Remote Agent Collector Command */}
          <div className="p-3.5 rounded-xl bg-zinc-900 text-zinc-100 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-zinc-300">
              <span>Remote Agent Shipper (Linux Bash)</span>
              <button
                onClick={() =>
                  navigator.clipboard.writeText(
                    `curl -X POST http://localhost:3001/api/agents/ingest -H "Content-Type: application/json" -d "{\\"deviceName\\":\\"$HOSTNAME\\",\\"os\\":\\"Linux\\",\\"logs\\":[\\"$(tail -n 1 /var/log/syslog)\\"]}"`
                  )
                }
                className="inline-flex items-center gap-1 text-violet-300 hover:text-white cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="text-[10px] font-mono text-zinc-300 overflow-x-auto whitespace-pre-wrap">
              {`curl -X POST http://localhost:3001/api/agents/ingest -H "Content-Type: application/json" -d "{\\"deviceName\\":\\"$HOSTNAME\\",\\"os\\":\\"Linux\\",\\"logs\\":[\\"$(tail -n 1 /var/log/syslog)\\"]}"`}
            </pre>

            <div className="flex items-center justify-between text-[11px] font-medium text-zinc-300 pt-2 border-t border-zinc-800">
              <span>Remote Agent Shipper (Windows PowerShell)</span>
              <button
                onClick={() =>
                  navigator.clipboard.writeText(
                    `Invoke-RestMethod -Uri "http://localhost:3001/api/agents/ingest" -Method Post -ContentType "application/json" -Body (@{ deviceName = $env:COMPUTERNAME; os = "Windows"; logs = @("2026-12-13T18:50:00Z Windows Security EventID=4625 Failed logon from 185.220.101.44 to 10.0.1.10:3389") } | ConvertTo-Json)`
                  )
                }
                className="inline-flex items-center gap-1 text-violet-300 hover:text-white cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
            <pre className="text-[10px] font-mono text-zinc-300 overflow-x-auto whitespace-pre-wrap">
              {`Invoke-RestMethod -Uri "http://localhost:3001/api/agents/ingest" -Method Post -ContentType "application/json" -Body (@{ deviceName = $env:COMPUTERNAME; os = "Windows"; logs = @("2026-12-13T18:50:00Z Windows Security EventID=4625 Failed logon from 185.220.101.44 to 10.0.1.10:3389") } | ConvertTo-Json)`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
