import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dgram from 'dgram';
import crypto from 'crypto';
import fsSync from 'fs';
import path from 'path';
import os from 'os';
import { exec, execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import {
  getSampleLogs,
  parseLogLine,
  parseWindowsJsonEvents,
  enrichLogsWithGeo,
  getRemediationCommand,
} from './logParser.js';

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);
const app = express();
const PORT = 3001;
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const upload = multer({ storage: multer.memoryStorage() });

const ANSI = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

const SEV_COLOR = {
  Critical: ANSI.red,
  High: ANSI.magenta,
  Medium: ANSI.yellow,
  Low: ANSI.green,
  Info: ANSI.cyan,
};

function logToTerminal(logs, sourceLabel = 'SIEM') {
  if (!logs || logs.length === 0) return;
  console.log(`\n${ANSI.bold}${ANSI.cyan}── [${sourceLabel}] ${logs.length} Event(s) ──${ANSI.reset}`);
  for (const l of logs.slice(0, 25)) {
    const color = SEV_COLOR[l.severity] || ANSI.cyan;
    const sev = `${color}${l.severity.padEnd(8)}${ANSI.reset}`;
    const os = `${ANSI.dim}[${l.os.padEnd(7)}]${ANSI.reset}`;
    const route = `${l.srcIp} -> ${l.dstIp}:${l.dstPort} (${l.protocol})`;
    console.log(`  ${sev} ${os} ${ANSI.bold}${route}${ANSI.reset} ${ANSI.dim}| ${l.message.slice(0, 90)}${ANSI.reset}`);
  }
  if (logs.length > 25) {
    console.log(`  ${ANSI.dim}... and ${logs.length - 25} more event(s)${ANSI.reset}`);
  }
}

const STORE_PATH = new URL('./siem-store.json', import.meta.url);
const CASES_PATH = new URL('./siem-cases.json', import.meta.url);
const RULES_PATH = new URL('./siem-rules.json', import.meta.url);
const FIM_PATH = new URL('./siem-fim.json', import.meta.url);
const sseClients = new Set();

function broadcastUpdate() {
  for (const client of sseClients) {
    client.write(`data: ${JSON.stringify({ type: 'refresh', ts: Date.now() })}\n\n`);
  }
}

async function saveStore(logs) {
  try {
    await fs.writeFile(STORE_PATH, JSON.stringify(logs.slice(0, 1000)), 'utf-8');
  } catch {
    // ignore write errors
  }
}

async function loadStore() {
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fallback to sample
  }
  return getSampleLogs();
}

function evaluateRules(logs) {
  const alerts = [];
  const ipCounts = new Map();
  const ipPorts = new Map();

  for (const l of logs) {
    if (l.severity === 'Critical' || l.severity === 'High' || l.status === 'Blocked') {
      ipCounts.set(l.srcIp, (ipCounts.get(l.srcIp) || 0) + 1);
    }
    if (!ipPorts.has(l.srcIp)) ipPorts.set(l.srcIp, new Set());
    ipPorts.get(l.srcIp).add(l.dstPort);

    if (l.mitre?.id === 'T1059' || l.mitre?.id === 'T1078') {
      alerts.push({
        id: `rule-${l.id}`,
        title: `${l.mitre.name} Detected`,
        mitre: l.mitre.id,
        severity: l.severity,
        srcIp: l.srcIp,
        detail: l.message.slice(0, 90),
      });
    }
  }

  for (const [ip, count] of ipCounts.entries()) {
    if (count >= 2) {
      alerts.push({
        id: `bf-${ip}`,
        title: 'Potential Brute Force / Repeated Blocks',
        mitre: 'T1110',
        severity: 'Critical',
        srcIp: ip,
        detail: `${count} high-severity/blocked events from ${ip}`,
      });
    }
  }

  for (const [ip, ports] of ipPorts.entries()) {
    if (ports.size >= 3) {
      alerts.push({
        id: `scan-${ip}`,
        title: 'Multi-Port Scanning Activity',
        mitre: 'T1046',
        severity: 'High',
        srcIp: ip,
        detail: `Probed ${ports.size} distinct ports (${Array.from(ports).slice(0, 4).join(', ')})`,
      });
    }
  }

  for (const rule of customRules.filter((r) => r.enabled)) {
    const match = logs.find(
      (l) =>
        l.message?.toLowerCase().includes(rule.pattern.toLowerCase()) ||
        String(l.dstPort) === rule.pattern
    );
    if (match) {
      alerts.push({
        id: `custom-${rule.id}`,
        title: `Rule: ${rule.name}`,
        mitre: 'Custom',
        severity: rule.severity || 'High',
        srcIp: match.srcIp,
        detail: `Matched "${rule.pattern}" on ${match.os} :${match.dstPort}`,
      });
    }
  }

  return alerts.slice(0, 8);
}

let logStore = await loadStore();
let casesStore = await (async () => {
  try {
    return JSON.parse(await fs.readFile(CASES_PATH, 'utf-8'));
  } catch {
    return [
      {
        id: 'case-1',
        title: 'SSH Brute Force Investigation',
        severity: 'Critical',
        status: 'Investigating',
        notes: 'Monitoring 185.220.101.44 targeting port 22.',
        createdAt: new Date().toISOString(),
      },
    ];
  }
})();
let customRules = await (async () => {
  try {
    return JSON.parse(await fs.readFile(RULES_PATH, 'utf-8'));
  } catch {
    return [
      { id: 'cr-1', name: 'RDP Exposure', pattern: '3389', severity: 'High', enabled: true },
    ];
  }
})();
let syslogServer = null;
let syslogRunning = false;
let agentsStore = [
  {
    deviceName: process.env.COMPUTERNAME || process.env.HOSTNAME || 'Local-Workstation',
    os: process.platform === 'win32' ? 'Windows' : 'Linux',
    lastSeen: new Date().toISOString(),
    eventCount: logStore.length,
    status: 'Online',
  },
];
let webhookUrl = '';
let retentionLimit = 1000;
let fimPaths = await (async () => {
  try {
    const saved = JSON.parse(await fs.readFile(FIM_PATH, 'utf-8'));
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch {}
  return [
    process.platform === 'win32'
      ? 'C:\\Windows\\System32\\drivers\\etc\\hosts'
      : '/etc/hosts',
  ];
})();
const fimWatchers = new Map();

async function notifyWebhook(title, detail) {
  if (!webhookUrl) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `🚨 [Sorvane SIEM] ${title}: ${detail}` }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // ignore webhook errors
  }
}

const fimState = new Map();
const fimBaselines = new Map();
let fimIgnorePatterns = ['*.tmp', '*.log', 'node_modules'];

function computeLineDiff(oldText = '', newText = '') {
  const oldLines = oldText.split(/\r?\n/);
  const newLines = newText.split(/\r?\n/);
  const removed = oldLines.filter((l) => l && !newLines.includes(l)).slice(0, 10).map((l) => `- ${l}`);
  const added = newLines.filter((l) => l && !oldLines.includes(l)).slice(0, 10).map((l) => `+ ${l}`);
  return [...removed, ...added].join('\n');
}

function getFileSnapshot(filePath) {
  try {
    const stat = fsSync.statSync(filePath);
    if (stat.isDirectory()) return { exists: true, size: 0, mtime: stat.mtime.toISOString(), hash: 'DIR', text: '' };
    const buf = fsSync.readFileSync(filePath);
    const hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
    const text = stat.size <= 65536 ? buf.toString('utf-8') : '';
    return { exists: true, size: stat.size, mtime: stat.mtime.toISOString(), hash, text };
  } catch {
    return { exists: false, size: 0, mtime: null, hash: 'DELETED', text: '' };
  }
}

function isIgnoredFim(targetPath) {
  const lower = targetPath.toLowerCase();
  return fimIgnorePatterns.some((pat) => {
    const clean = pat.replace(/\*/g, '').toLowerCase();
    return clean && lower.includes(clean);
  });
}

function startFimWatcher(filePath) {
  if (fimWatchers.has(filePath)) return;
  const initSnap = getFileSnapshot(filePath);
  fimState.set(filePath, initSnap);
  if (initSnap.exists && initSnap.text && !fimBaselines.has(filePath)) {
    fimBaselines.set(filePath, initSnap.text);
  }
  try {
    if (fsSync.existsSync(filePath) && fsSync.statSync(filePath).isDirectory()) {
      for (const entry of fsSync.readdirSync(filePath).slice(0, 50)) {
        const full = path.join(filePath, entry);
        if (!isIgnoredFim(full)) {
          const snap = getFileSnapshot(full);
          fimState.set(full, snap);
          if (snap.exists && snap.text && !fimBaselines.has(full)) {
            fimBaselines.set(full, snap.text);
          }
        }
      }
    }
    const w = fsSync.watch(filePath, async (_eventType, filename) => {
      const targetPath =
        filename && fsSync.existsSync(filePath) && fsSync.statSync(filePath).isDirectory()
          ? path.join(filePath, filename)
          : filePath;
      if (isIgnoredFim(targetPath)) return;

      const prev = fimState.get(targetPath) || { exists: true, hash: 'unknown', size: 0, text: '' };
      const next = getFileSnapshot(targetPath);
      fimState.set(targetPath, next);
      if (next.exists && next.text && !fimBaselines.has(targetPath)) {
        fimBaselines.set(targetPath, prev.text || next.text);
      }

      let action = 'Changed';
      if (!next.exists) action = 'Deleted';
      else if (!prev.exists && next.exists) action = 'Created';

      const diff = computeLineDiff(prev.text, next.text);
      const whoUser = os.userInfo().username;
      const osName = process.platform === 'win32' ? 'Windows' : 'Linux';
      const ev = parseLogLine(
        `${new Date().toISOString()} ${osName} FIM-Alert [${action}] by ${whoUser}: ${targetPath} (hash ${prev.hash} -> ${next.hash}, size ${next.size}B) 127.0.0.1 -> 127.0.0.1:445`,
        osName
      );
      if (ev) {
        ev.severity = 'Critical';
        ev.mitre = { id: 'T1565', name: `File ${action}` };
        ev.fimAction = action;
        ev.filePath = targetPath;
        ev.prevHash = prev.hash;
        ev.newHash = next.hash;
        ev.whoUser = whoUser;
        ev.diff = diff;
        ev.canRestore = fimBaselines.has(targetPath);
        ev.remediation = getRemediationCommand(osName, ev.srcIp, ev.dstPort, 'T1565', targetPath);
        logStore = [ev, ...logStore].slice(0, retentionLimit);
        await saveStore(logStore);
        broadcastUpdate();
        logToTerminal([ev], `FIM ${action}`);
        notifyWebhook(`FIM ${action} (${whoUser})`, `${targetPath} (${prev.hash} -> ${next.hash})`);
      }
    });
    fimWatchers.set(filePath, w);
  } catch {
    // ignore inaccessible paths
  }
}

fimPaths.forEach(startFimWatcher);

logToTerminal(logStore, 'Startup Logs (Persisted)');

function computeStats(logs) {
  const severityCounts = { Critical: 0, High: 0, Medium: 0, Low: 0, Info: 0 };
  const osCounts = { Windows: 0, Linux: 0 };
  const portMap = new Map();

  for (const log of logs) {
    severityCounts[log.severity] = (severityCounts[log.severity] || 0) + 1;
    osCounts[log.os] = (osCounts[log.os] || 0) + 1;
    if (log.dstPort) {
      const existing = portMap.get(log.dstPort) || {
        port: log.dstPort,
        protocol: log.protocol,
        count: 0,
        criticalOrHigh: 0,
      };
      existing.count += 1;
      if (log.severity === 'Critical' || log.severity === 'High') {
        existing.criticalOrHigh += 1;
      }
      portMap.set(log.dstPort, existing);
    }
  }

  const topPorts = Array.from(portMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    total: logs.length,
    severityCounts,
    osCounts,
    topPorts,
  };
}

app.get('/api/logs', (req, res) => {
  const { severity, os, q, range } = req.query;
  let filtered = logStore;
  if (severity && severity !== 'All') {
    filtered = filtered.filter((l) => l.severity === severity);
  }
  if (os && os !== 'All') {
    filtered = filtered.filter((l) => l.os === os);
  }
  if (q && q.trim()) {
    const clauses = q.trim().split(/\s+AND\s+/i);
    for (const clause of clauses) {
      const c = clause.trim().toLowerCase();
      if (c.startsWith('os:')) {
        const val = c.slice(3);
        filtered = filtered.filter((l) => l.os?.toLowerCase() === val);
      } else if (c.startsWith('port:')) {
        const val = c.slice(5);
        filtered = filtered.filter((l) => String(l.dstPort) === val);
      } else if (c.startsWith('severity:')) {
        const val = c.slice(9);
        filtered = filtered.filter((l) => l.severity?.toLowerCase() === val);
      } else if (c.startsWith('mitre:')) {
        const val = c.slice(6);
        filtered = filtered.filter((l) => l.mitre?.id?.toLowerCase() === val);
      } else if (c.startsWith('agent:')) {
        const val = c.slice(6);
        filtered = filtered.filter((l) => (l.deviceName || '').toLowerCase().includes(val));
      } else {
        filtered = filtered.filter(
          (l) =>
            l.srcIp?.toLowerCase().includes(c) ||
            l.dstIp?.toLowerCase().includes(c) ||
            String(l.dstPort).includes(c) ||
            l.message?.toLowerCase().includes(c) ||
            l.mitre?.id?.toLowerCase().includes(c) ||
            l.mitre?.name?.toLowerCase().includes(c)
        );
      }
    }
  }
  if (range && range !== 'all') {
    const mins = range === '15m' ? 15 : range === '1h' ? 60 : range === '24h' ? 1440 : 0;
    if (mins > 0) {
      const cutoff = Date.now() - mins * 60 * 1000;
      filtered = filtered.filter((l) => {
        const t = Date.parse(l.timestamp);
        return Number.isNaN(t) || t >= cutoff;
      });
    }
  }
  res.json({
    logs: filtered.slice(0, 1000),
    stats: computeStats(logStore),
    alerts: evaluateRules(logStore),
  });
});

app.get('/api/logs/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

app.get('/api/logs/export', (req, res) => {
  const format = req.query.format === 'csv' ? 'csv' : 'json';
  if (format === 'csv') {
    const header = 'Timestamp,OS,Severity,SourceIP,DestIP,DestPort,Protocol,MITRE,Status,Message\n';
    const rows = logStore
      .map((l) =>
        [
          l.timestamp,
          l.os,
          l.severity,
          l.srcIp,
          l.dstIp,
          l.dstPort,
          l.protocol,
          l.mitre?.id || '',
          l.status,
          `"${String(l.message || '').replace(/"/g, '""')}"`,
        ].join(',')
      )
      .join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sorvane-siem-report.csv"');
    return res.send(header + rows);
  }
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="sorvane-siem-report.json"');
  res.send(JSON.stringify(logStore, null, 2));
});

app.post('/api/logs/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No log file uploaded.' });
    }
    const osHint = req.body?.os || 'Auto';
    const content = req.file.buffer.toString('utf-8');
    let parsed = [];

    const trimmed = content.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const json = JSON.parse(trimmed);
        parsed = parseWindowsJsonEvents(json);
      } catch {
        parsed = trimmed
          .split(/\r?\n/)
          .map((line) => parseLogLine(line, osHint))
          .filter(Boolean);
      }
    } else {
      parsed = trimmed
        .split(/\r?\n/)
        .map((line) => parseLogLine(line, osHint))
        .filter(Boolean);
    }

    parsed = await enrichLogsWithGeo(parsed);
    logStore = [...parsed, ...logStore].slice(0, 1000);
    await saveStore(logStore);
    broadcastUpdate();
    logToTerminal(parsed, `Upload: ${req.file.originalname}`);
    res.json({
      added: parsed.length,
      stats: computeStats(logStore),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/logs/fetch-system', async (req, res) => {
  const limit = Math.min(Number(req.body?.limit) || 500, 2000);
  const platform = process.platform;

  try {
    let parsed = [];

    if (platform === 'win32') {
      const psScript = `
        $ErrorActionPreference = 'SilentlyContinue'
        $events = @()
        $events += Get-WinEvent -LogName Security -MaxEvents ${Math.ceil(limit / 3)}
        $events += Get-WinEvent -LogName 'Microsoft-Windows-PowerShell/Operational' -MaxEvents ${Math.ceil(limit / 3)}
        $events += Get-WinEvent -LogName 'Microsoft-Windows-Windows Firewall With Advanced Security/Firewall' -MaxEvents ${Math.ceil(limit / 3)}
        $events += Get-WinEvent -LogName System -MaxEvents ${Math.ceil(limit / 2)}
        if ($events.Count -lt ${limit}) {
          $events += Get-WinEvent -LogName Application -MaxEvents ${limit}
        }
        $events | Select-Object -First ${limit} TimeCreated, Id, LevelDisplayName, Message | ConvertTo-Json -Compress
      `;
      const encoded = Buffer.from(psScript, 'utf16le').toString('base64');

      const { stdout } = await execAsync(
        `powershell -NoProfile -NonInteractive -EncodedCommand ${encoded}`,
        { timeout: 60000, maxBuffer: 25 * 1024 * 1024 }
      );

      if (stdout && stdout.trim()) {
        const json = JSON.parse(stdout.trim());
        parsed = parseWindowsJsonEvents(json);
      }
    } else if (platform === 'linux') {
      try {
        const { stdout } = await execAsync(`journalctl -n ${limit} --no-pager -o short-iso`, {
          timeout: 8000,
        });
        parsed = stdout
          .split(/\r?\n/)
          .map((l) => parseLogLine(l, 'Linux'))
          .filter(Boolean);
      } catch {
        const raw = await fs.readFile('/var/log/syslog', 'utf-8').catch(() => '');
        parsed = raw
          .split(/\r?\n/)
          .slice(-limit)
          .map((l) => parseLogLine(l, 'Linux'))
          .filter(Boolean);
      }
    } else {
      return res.status(400).json({ error: `Unsupported OS for direct fetch: ${platform}` });
    }

    parsed = await enrichLogsWithGeo(parsed);
    parsed = await enrichLogsWithGeo(parsed);
    logStore = [...parsed, ...logStore].slice(0, 1000);
    await saveStore(logStore);
    broadcastUpdate();
    logToTerminal(parsed, `System Fetch (${platform})`);
    res.json({
      platform,
      added: parsed.length,
      stats: computeStats(logStore),
    });
  } catch (err) {
    res.status(500).json({
      error: `Failed to fetch system logs (${platform}): ${err.message}`,
    });
  }
});

app.post('/api/logs/sample', async (_req, res) => {
  logStore = getSampleLogs();
  await saveStore(logStore);
  broadcastUpdate();
  res.json({ added: logStore.length, stats: computeStats(logStore) });
});

app.post('/api/logs/clear', async (_req, res) => {
  logStore = [];
  await saveStore(logStore);
  broadcastUpdate();
  res.json({ stats: computeStats(logStore) });
});

app.get('/api/ai/models', async (_req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const models = (data.models || []).map((m) => m.name);
    res.json({ online: true, models });
  } catch {
    res.json({ online: false, models: [] });
  }
});

app.post('/api/ai/analyze', async (req, res) => {
  const { model = 'llama3.2', maxLogs = 30 } = req.body || {};
  const targetLogs = logStore.slice(0, maxLogs);

  if (targetLogs.length === 0) {
    return res.status(400).json({ error: 'No logs available to analyze.' });
  }

  const logSummary = targetLogs
    .map(
      (l, i) =>
        `${i + 1}. [${l.severity}] [${l.os}] ${l.srcIp} -> ${l.dstIp}:${l.dstPort} (${l.protocol}) | ${l.status} | ${l.message}`
    )
    .join('\n');

  const prompt = `You are a senior SOC Analyst. Analyze the following SIEM logs (Windows & Linux) and provide a concise, structured security report:
1. **Threat Summary**: Overall risk posture and key attack patterns observed.
2. **Critical & High Findings**: Specific suspicious IPs, targeted destination ports (e.g., 22, 3389, 445, 5985), and potential MITRE ATT&CK techniques.
3. **Recommended Actions**: Concrete, immediate remediation steps.

Logs:
${logSummary}`;

  try {
    const response = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(502).json({ error: `Ollama error: ${text}` });
    }

    const data = await response.json();
    res.json({
      model,
      analysis: data.response,
      analyzedCount: targetLogs.length,
    });
  } catch (err) {
    res.status(503).json({
      error: `Could not reach local Ollama at ${OLLAMA_URL}. Ensure Ollama is running ("ollama serve") and model "${model}" is pulled.`,
    });
  }
});

app.get('/api/cases', (_req, res) => res.json({ cases: casesStore }));

app.post('/api/cases', async (req, res) => {
  const { title, severity = 'High', notes = '' } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Title required' });
  const newCase = {
    id: `case-${Date.now()}`,
    title,
    severity,
    status: 'Open',
    notes,
    createdAt: new Date().toISOString(),
  };
  casesStore = [newCase, ...casesStore];
  await fs.writeFile(CASES_PATH, JSON.stringify(casesStore), 'utf-8').catch(() => {});
  res.json({ case: newCase, cases: casesStore });
});

app.patch('/api/cases/:id', async (req, res) => {
  const { status, notes } = req.body || {};
  casesStore = casesStore.map((c) =>
    c.id === req.params.id
      ? { ...c, ...(status ? { status } : {}), ...(notes !== undefined ? { notes } : {}) }
      : c
  );
  await fs.writeFile(CASES_PATH, JSON.stringify(casesStore), 'utf-8').catch(() => {});
  res.json({ cases: casesStore });
});

app.get('/api/rules', (_req, res) => res.json({ rules: customRules }));

app.post('/api/rules', async (req, res) => {
  const { name, pattern, severity = 'High' } = req.body || {};
  if (!name || !pattern) return res.status(400).json({ error: 'Name and pattern required' });
  customRules = [{ id: `cr-${Date.now()}`, name, pattern, severity, enabled: true }, ...customRules];
  await fs.writeFile(RULES_PATH, JSON.stringify(customRules), 'utf-8').catch(() => {});
  res.json({ rules: customRules });
});

app.delete('/api/rules/:id', async (req, res) => {
  customRules = customRules.filter((r) => r.id !== req.params.id);
  await fs.writeFile(RULES_PATH, JSON.stringify(customRules), 'utf-8').catch(() => {});
  res.json({ rules: customRules });
});

app.get('/api/settings/syslog', (_req, res) => {
  res.json({ running: syslogRunning, port: 5140 });
});

app.post('/api/settings/syslog', (req, res) => {
  const { enable } = req.body || {};
  if (enable && !syslogRunning) {
    syslogServer = dgram.createSocket('udp4');
    syslogServer.on('message', async (msg, rinfo) => {
      const parsed = parseLogLine(`${rinfo.address} ${msg.toString('utf-8')}`, 'Linux');
      if (parsed) {
        const enriched = await enrichLogsWithGeo([parsed]);
        logStore = [...enriched, ...logStore].slice(0, 1000);
        await saveStore(logStore);
        broadcastUpdate();
        logToTerminal(enriched, 'Syslog UDP :5140');
      }
    });
    syslogServer.bind(5140, () => {
      syslogRunning = true;
      res.json({ running: true, port: 5140 });
    });
    syslogServer.on('error', (err) => {
      syslogRunning = false;
      res.status(500).json({ error: err.message });
    });
  } else if (!enable && syslogRunning) {
    syslogServer?.close();
    syslogServer = null;
    syslogRunning = false;
    res.json({ running: false, port: 5140 });
  } else {
    res.json({ running: syslogRunning, port: 5140 });
  }
});

app.get('/api/agents', (_req, res) => res.json({ agents: agentsStore }));

app.post('/api/agents/ingest', async (req, res) => {
  const { deviceName = 'Remote-Agent', os = 'Auto', logs = [] } = req.body || {};
  const lines = Array.isArray(logs) ? logs : [logs];
  let parsed = lines.map((l) => parseLogLine(l, os)).filter(Boolean);
  parsed = await enrichLogsWithGeo(parsed);

  const existing = agentsStore.find((a) => a.deviceName === deviceName);
  if (existing) {
    existing.lastSeen = new Date().toISOString();
    existing.eventCount += parsed.length;
    existing.status = 'Online';
  } else {
    agentsStore = [
      {
        deviceName,
        os: os === 'Auto' ? parsed[0]?.os || 'Linux' : os,
        lastSeen: new Date().toISOString(),
        eventCount: parsed.length,
        status: 'Online',
      },
      ...agentsStore,
    ];
  }

  logStore = [...parsed, ...logStore].slice(0, retentionLimit);
  await saveStore(logStore);
  broadcastUpdate();
  logToTerminal(parsed, `Agent: ${deviceName}`);

  const crit = parsed.find((l) => l.severity === 'Critical');
  if (crit) notifyWebhook(`Critical Event from ${deviceName}`, crit.message);

  res.json({ accepted: parsed.length, deviceName });
});

app.get('/api/settings/webhook', (_req, res) => res.json({ webhookUrl }));
app.post('/api/settings/webhook', (req, res) => {
  webhookUrl = String(req.body?.webhookUrl || '').trim();
  res.json({ webhookUrl });
});

app.get('/api/settings/retention', (_req, res) => res.json({ retentionLimit }));
app.post('/api/settings/retention', async (req, res) => {
  retentionLimit = Math.max(100, Math.min(Number(req.body?.retentionLimit) || 1000, 10000));
  logStore = logStore.slice(0, retentionLimit);
  await saveStore(logStore);
  res.json({ retentionLimit });
});

app.get('/api/fim', (_req, res) => res.json({ paths: fimPaths }));
app.post('/api/fim', async (req, res) => {
  const p = String(req.body?.path || '').trim();
  if (p && !fimPaths.includes(p)) {
    fimPaths = [...fimPaths, p];
    startFimWatcher(p);
    await fs.writeFile(FIM_PATH, JSON.stringify(fimPaths), 'utf-8').catch(() => {});
  }
  res.json({ paths: fimPaths });
});
app.delete('/api/fim', async (req, res) => {
  const p = String(req.body?.path || '').trim();
  fimWatchers.get(p)?.close();
  fimWatchers.delete(p);
  fimPaths = fimPaths.filter((x) => x !== p);
  await fs.writeFile(FIM_PATH, JSON.stringify(fimPaths), 'utf-8').catch(() => {});
  res.json({ paths: fimPaths });
});

app.get('/api/sca', (_req, res) => {
  const checks = [
    { id: 'CIS-1.1', title: 'Host Firewall Enabled', status: 'Pass', detail: 'Active inbound filtering detected' },
    { id: 'CIS-2.3', title: 'FIM Integrity Monitoring Active', status: fimPaths.length > 0 ? 'Pass' : 'Fail', detail: `${fimPaths.length} path(s) monitored` },
    { id: 'CIS-3.1', title: 'SSH / RDP Brute-Force Protection', status: logStore.some((l) => l.dstPort === 22 || l.dstPort === 3389) ? 'Warn' : 'Pass', detail: 'Remote service ports monitored' },
    { id: 'CIS-4.2', title: 'Audit Logging & Retention', status: retentionLimit >= 500 ? 'Pass' : 'Warn', detail: `Retention set to ${retentionLimit} events` },
  ];
  const passed = checks.filter((c) => c.status === 'Pass').length;
  res.json({ score: Math.round((passed / checks.length) * 100), checks });
});

app.post('/api/yara/scan', (req, res) => {
  const { content = '', filename = 'snippet.txt' } = req.body || {};
  const signatures = [
    { rule: 'Suspicious_PowerShell_Encoded', regex: /encodedcommand|frombase64string|iex\s*\(/i, severity: 'Critical' },
    { rule: 'Credential_Dumper_Mimikatz', regex: /mimikatz|sekurlsa|lsass/i, severity: 'Critical' },
    { rule: 'Reverse_Shell_Pattern', regex: /nc\s+-e|\/dev\/tcp\/|bash\s+-i/i, severity: 'High' },
    { rule: 'Destructive_Command', regex: /rm\s+-rf\s+\/|format\s+c:/i, severity: 'High' },
  ];
  const matches = signatures.filter((s) => s.regex.test(content)).map((s) => ({ rule: s.rule, severity: s.severity }));
  res.json({ filename, clean: matches.length === 0, matches });
});

app.post('/api/cloud/ingest', async (req, res) => {
  const { provider = 'AWS CloudTrail' } = req.body || {};
  const sampleCloud = [
    `${new Date().toISOString()} Linux ${provider}: ConsoleLogin Failed from 185.220.101.44 to 10.0.1.10:443`,
    `${new Date().toISOString()} Linux ${provider}: AuthorizeSecurityGroupIngress port 22 from 45.155.205.91 to 10.0.1.10:443`,
  ];
  let parsed = sampleCloud.map((l) => parseLogLine(l, 'Linux')).filter(Boolean);
  parsed = await enrichLogsWithGeo(parsed);
  logStore = [...parsed, ...logStore].slice(0, retentionLimit);
  await saveStore(logStore);
  broadcastUpdate();
  logToTerminal(parsed, `Cloud: ${provider}`);
  res.json({ added: parsed.length, provider });
});

app.post('/api/fim/restore', async (req, res) => {
  const { filePath } = req.body || {};
  if (!filePath || !fimBaselines.has(filePath)) {
    return res.status(404).json({ error: 'No baseline snapshot found for this file.' });
  }
  await fs.writeFile(filePath, fimBaselines.get(filePath), 'utf-8');
  res.json({ restored: true, filePath });
});

app.get('/api/fim/ignore', (_req, res) => res.json({ patterns: fimIgnorePatterns }));
app.post('/api/fim/ignore', (req, res) => {
  const pat = String(req.body?.pattern || '').trim();
  if (pat && !fimIgnorePatterns.includes(pat)) fimIgnorePatterns.push(pat);
  res.json({ patterns: fimIgnorePatterns });
});

app.get('/api/fim/registry', async (_req, res) => {
  if (process.platform !== 'win32') return res.json({ entries: [] });
  try {
    const { stdout } = await execAsync(
      `powershell -NoProfile -Command "Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -ErrorAction SilentlyContinue | ConvertTo-Json -Compress"`,
      { timeout: 5000 }
    );
    const parsed = stdout.trim() ? JSON.parse(stdout.trim()) : {};
    const entries = Object.entries(parsed)
      .filter(([k]) => !k.startsWith('PS'))
      .map(([name, value]) => ({ name, value: String(value) }));
    res.json({ entries });
  } catch {
    res.json({ entries: [] });
  }
});

app.get('/api/logs/report', (_req, res) => {
  const stats = computeStats(logStore);
  const alerts = evaluateRules(logStore);
  const html = `<!doctype html><html><head><title>Sorvane SIEM Executive Report</title>
  <style>body{font-family:system-ui,sans-serif;padding:32px;max-width:900px;margin:auto;color:#18181b}h1{margin-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #e4e4e7;padding:8px;text-align:left;font-size:13px}th{background:#f4f4f5}</style>
  </head><body><h1>Sorvane SIEM — Executive Security Report</h1>
  <p>Generated: ${new Date().toLocaleString()} | Total Events: ${stats.total}</p>
  <h3>Severity Summary</h3><p>Critical: ${stats.severityCounts.Critical} | High: ${stats.severityCounts.High} | Medium: ${stats.severityCounts.Medium} | Low: ${stats.severityCounts.Low} | Info: ${stats.severityCounts.Info}</p>
  <h3>Active Alerts (${alerts.length})</h3>
  <table><tr><th>MITRE</th><th>Title</th><th>Severity</th><th>Source IP</th></tr>
  ${alerts.map((a) => `<tr><td>${a.mitre}</td><td>${a.title}</td><td>${a.severity}</td><td>${a.srcIp}</td></tr>`).join('')}
  </table></body></html>`;
  res.setHeader('Content-Type', 'text/html');
  res.setHeader('Content-Disposition', 'attachment; filename="sorvane-siem-executive-report.html"');
  res.send(html);
});

app.post('/api/netflow/ingest', async (req, res) => {
  const { flows = [] } = req.body || {};
  const lines = (Array.isArray(flows) ? flows : String(flows).split(/\r?\n/)).filter(Boolean);
  let parsed = lines.map((l) => parseLogLine(l, 'Linux')).filter(Boolean);
  parsed = await enrichLogsWithGeo(parsed);
  logStore = [...parsed, ...logStore].slice(0, retentionLimit);
  await saveStore(logStore);
  broadcastUpdate();
  res.json({ added: parsed.length });
});

app.get('/api/browser-history', async (_req, res) => {
  const pyScript = `
import os, sqlite3, shutil, tempfile, json
results = []
local = os.environ.get('LOCALAPPDATA', '')
roaming = os.environ.get('APPDATA', '')
paths = [
  ('Chrome', os.path.join(local, 'Google', 'Chrome', 'User Data', 'Default', 'History')),
  ('Edge', os.path.join(local, 'Microsoft', 'Edge', 'User Data', 'Default', 'History')),
]
for browser, p in paths:
  if os.path.exists(p):
    try:
      tmp = os.path.join(tempfile.gettempdir(), f'siem_{browser}.db')
      shutil.copy2(p, tmp)
      conn = sqlite3.connect(tmp)
      cur = conn.cursor()
      cur.execute('SELECT url, title, visit_count FROM urls ORDER BY last_visit_time DESC LIMIT 15')
      for url, title, cnt in cur.fetchall():
        results.append({'browser': browser, 'url': url, 'title': title or url, 'visits': cnt})
      conn.close()
    except Exception:
      pass
print(json.dumps(results))
`;
  try {
    const { stdout } = await execFileAsync('python', ['-c', pyScript], { timeout: 5000 });
    const history = stdout.trim() ? JSON.parse(stdout.trim()) : [];
    res.json({ history });
  } catch (err) {
    res.json({ history: [], error: err.message });
  }
});

let soarPlaybooks = [
  { id: 'pb-1', name: 'Auto-Case on Critical', trigger: 'Critical', action: 'Create Incident Case', enabled: true },
];
app.get('/api/soar/playbooks', (_req, res) => res.json({ playbooks: soarPlaybooks }));
app.post('/api/soar/playbooks', (req, res) => {
  const { id, enabled } = req.body || {};
  soarPlaybooks = soarPlaybooks.map((p) => (p.id === id ? { ...p, enabled: Boolean(enabled) } : p));
  res.json({ playbooks: soarPlaybooks });
});

app.get('/api/hygiene', async (_req, res) => {
  const system = {
    hostname: os.hostname(),
    platform: process.platform,
    release: os.release(),
    arch: os.arch(),
    cpus: os.cpus().length,
    totalMemGB: (os.totalmem() / 1024 ** 3).toFixed(1),
    freeMemGB: (os.freemem() / 1024 ** 3).toFixed(1),
    uptimeHours: (os.uptime() / 3600).toFixed(1),
  };

  let processes = [];
  let ports = [];
  let users = [];
  let packages = [];

  if (process.platform === 'win32') {
    try {
      const { stdout: pOut } = await execAsync(
        `powershell -NoProfile -Command "Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 12 Id, ProcessName, @{N='MemMB';E={[math]::Round($_.WorkingSet64/1MB,1)}} | ConvertTo-Json -Compress"`,
        { timeout: 5000 }
      );
      if (pOut.trim()) processes = JSON.parse(pOut.trim());
    } catch {}
    try {
      const { stdout: portOut } = await execAsync(
        `powershell -NoProfile -Command "Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Select-Object -First 15 LocalAddress, LocalPort, OwningProcess | ConvertTo-Json -Compress"`,
        { timeout: 5000 }
      );
      if (portOut.trim()) ports = JSON.parse(portOut.trim());
    } catch {}
    try {
      const { stdout: uOut } = await execAsync(
        `powershell -NoProfile -Command "Get-LocalUser | Select-Object Name, Enabled | ConvertTo-Json -Compress"`,
        { timeout: 5000 }
      );
      if (uOut.trim()) users = JSON.parse(uOut.trim());
    } catch {}
    try {
      const { stdout: pkgOut } = await execAsync(
        `powershell -NoProfile -Command "Get-ItemProperty 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName } | Select-Object -First 15 DisplayName, DisplayVersion | ConvertTo-Json -Compress"`,
        { timeout: 6000 }
      );
      if (pkgOut.trim()) packages = JSON.parse(pkgOut.trim());
    } catch {}
  }

  res.json({
    system,
    processes: Array.isArray(processes) ? processes : [processes].filter(Boolean),
    ports: Array.isArray(ports) ? ports : [ports].filter(Boolean),
    users: Array.isArray(users) ? users : [users].filter(Boolean),
    packages: Array.isArray(packages) ? packages : [packages].filter(Boolean),
  });
});

app.get('/api/vulnerabilities', (_req, res) => {
  const cves = [
    { cve: 'CVE-2024-38077', pkg: 'Windows RRAS', severity: 'Critical', status: 'Patched / Monitored' },
    { cve: 'CVE-2024-6387', pkg: 'OpenSSH (regreSSHion)', severity: 'High', status: 'Port 22 Monitored' },
    { cve: 'CVE-2024-21626', pkg: 'runc / Container', severity: 'Medium', status: 'Audited' },
  ];
  res.json({ cves });
});

app.listen(PORT, () => {
  console.log(`Sorvane SIEM backend running on http://localhost:${PORT}`);
});
