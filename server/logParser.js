// Parses Windows (Event Log JSON/Text) and Linux (syslog, auth.log, ufw, journalctl) logs
// into a unified SIEM event schema with severity, source/dest IPs, destination ports, and geo coordinates.

const GEO_PRESETS = [
  { country: 'United States', code: 'US', flag: '🇺🇸', x: 22, y: 40 },
  { country: 'Germany', code: 'DE', flag: '🇩🇪', x: 52, y: 31 },
  { country: 'United Kingdom', code: 'UK', flag: '🇬🇧', x: 47, y: 29 },
  { country: 'Netherlands', code: 'NL', flag: '🇳🇱', x: 50, y: 30 },
  { country: 'Russia', code: 'RU', flag: '🇷🇺', x: 64, y: 26 },
  { country: 'China', code: 'CN', flag: '🇨🇳', x: 76, y: 40 },
  { country: 'Singapore', code: 'SG', flag: '🇸🇬', x: 77, y: 60 },
  { country: 'Japan', code: 'JP', flag: '🇯🇵', x: 84, y: 38 },
  { country: 'Brazil', code: 'BR', flag: '🇧🇷', x: 33, y: 68 },
  { country: 'India', code: 'IN', flag: '🇮🇳', x: 69, y: 48 },
];

const LOCAL_NODE = { country: 'Local Host', code: 'HQ', flag: '🛡️', x: 24, y: 42 };

function isPrivateIp(ip) {
  if (!ip) return true;
  return (
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('127.') ||
    ip === '::1' ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
}

const geoCache = new Map();

function latLonToMap(lat, lon) {
  const x = Math.max(5, Math.min(185, Math.round(((lon + 180) / 360) * 190)));
  const y = Math.max(5, Math.min(85, Math.round(((90 - lat) / 180) * 90)));
  return { x, y };
}

function countryCodeToFlag(code) {
  if (!code || code.length !== 2) return '🌐';
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)
  );
}

export async function resolveGeoIp(ip) {
  if (!ip || isPrivateIp(ip)) return LOCAL_NODE;
  if (geoCache.has(ip)) return geoCache.get(ip);

  try {
    const res = await fetch(
      `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode,lat,lon`,
      { signal: AbortSignal.timeout(1800) }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.status === 'success' && typeof data.lat === 'number' && typeof data.lon === 'number') {
        const coords = latLonToMap(data.lat, data.lon);
        const geo = {
          country: data.country,
          code: data.countryCode,
          flag: countryCodeToFlag(data.countryCode),
          x: coords.x / 1.9,
          y: coords.y / 0.95,
          mapX: coords.x,
          mapY: coords.y,
        };
        geoCache.set(ip, geo);
        return geo;
      }
    }
  } catch {
    // fallback to preset
  }

  const fallback = ipToGeo(ip);
  geoCache.set(ip, fallback);
  return fallback;
}

export async function enrichLogsWithGeo(logs) {
  const uniqueIps = Array.from(
    new Set(logs.flatMap((l) => [l.srcIp, l.dstIp]).filter((ip) => ip && !isPrivateIp(ip)))
  ).slice(0, 15);

  await Promise.all(uniqueIps.map((ip) => resolveGeoIp(ip)));

  return logs.map((l) => ({
    ...l,
    srcGeo: isPrivateIp(l.srcIp) ? LOCAL_NODE : geoCache.get(l.srcIp) || l.srcGeo,
    dstGeo: isPrivateIp(l.dstIp) ? LOCAL_NODE : geoCache.get(l.dstIp) || l.dstGeo,
  }));
}

export function ipToGeo(ip) {
  if (!ip || isPrivateIp(ip)) return LOCAL_NODE;
  let hash = 0;
  for (let i = 0; i < ip.length; i++) {
    hash = (hash * 31 + ip.charCodeAt(i)) >>> 0;
  }
  return GEO_PRESETS[hash % GEO_PRESETS.length];
}

const PORT_PROTOCOLS = {
  21: 'FTP',
  22: 'SSH',
  23: 'Telnet',
  25: 'SMTP',
  53: 'DNS',
  80: 'HTTP',
  135: 'RPC',
  139: 'NetBIOS',
  443: 'HTTPS',
  445: 'SMB',
  1433: 'MSSQL',
  3306: 'MySQL',
  3389: 'RDP',
  5432: 'PostgreSQL',
  5985: 'WinRM',
  6379: 'Redis',
  8080: 'HTTP-Alt',
  9200: 'Elasticsearch',
  11434: 'Ollama',
};

export function inferSeverity(text, eventId = null) {
  const lower = (text || '').toLowerCase();
  if (
    eventId === 4625 ||
    eventId === 4720 ||
    eventId === 1102 ||
    /ransomware|mimikatz|brute.?force|exploit|malware|trojan|reverse shell|privilege escalation|unauthorized|critical|emerg|alert/i.test(lower)
  ) {
    return 'Critical';
  }
  if (
    eventId === 4672 ||
    eventId === 4648 ||
    /failed password|invalid user|authentication failure|blocked|denied|drop|ufw block|port scan|sql injection|xss|error|high/i.test(lower)
  ) {
    return 'High';
  }
  if (
    /warning|warn|timeout|retry|deprecated|disconnect|404|403|unusual/i.test(lower)
  ) {
    return 'Medium';
  }
  if (/accepted|opened|success|connected|started|4624/i.test(lower)) {
    return 'Low';
  }
  return 'Info';
}

function extractIps(text) {
  const matches = text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) || [];
  const valid = matches.filter((ip) => ip.split('.').every((n) => Number(n) <= 255));
  const srcIp = valid[0] || '10.0.1.15';
  const dstIp = valid[1] || (isPrivateIp(srcIp) ? '192.168.1.10' : '10.0.1.10');
  return { srcIp, dstIp };
}

function extractPort(text) {
  const patterns = [
    /DPT=(\d{1,5})/i,
    /dst_port[=:]\s*(\d{1,5})/i,
    /port\s+(\d{1,5})/i,
    /:(\d{2,5})\b/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m && Number(m[1]) > 0 && Number(m[1]) <= 65535) {
      return Number(m[1]);
    }
  }
  const lower = text.toLowerCase();
  if (lower.includes('sshd') || lower.includes('ssh')) return 22;
  if (lower.includes('rdp') || lower.includes('3389')) return 3389;
  if (lower.includes('smb') || lower.includes('445')) return 445;
  if (lower.includes('https')) return 443;
  if (lower.includes('http')) return 80;
  return 443;
}

export function inferMitre(text, dstPort) {
  const lower = (text || '').toLowerCase();
  if (/failed password|invalid user|4625|brute|authentication failure/i.test(lower)) {
    return { id: 'T1110', name: 'Brute Force' };
  }
  if (/powershell|4104|encoded|bash|sh -c|cmd\.exe/i.test(lower)) {
    return { id: 'T1059', name: 'Command & Scripting' };
  }
  if (/4672|sudo|privilege|admin/i.test(lower)) {
    return { id: 'T1078', name: 'Valid Accounts / Priv' };
  }
  if (dstPort === 3389 || dstPort === 22 || dstPort === 5985 || dstPort === 445) {
    return { id: 'T1021', name: 'Remote Services' };
  }
  if (/ufw block|port scan|drop|denied/i.test(lower)) {
    return { id: 'T1046', name: 'Network Discovery' };
  }
  return { id: 'T1005', name: 'System Telemetry' };
}

export function getRemediationCommand(os, srcIp, dstPort, mitreId = 'T1005', filePath = '') {
  if (mitreId === 'T1565' && filePath) {
    return os === 'Windows'
      ? `icacls "${filePath}"\nGet-FileHash "${filePath}" -Algorithm SHA256`
      : `stat "${filePath}" && sha256sum "${filePath}"`;
  }
  if (mitreId === 'T1059') {
    return os === 'Windows'
      ? `Get-WinEvent -LogName 'Microsoft-Windows-PowerShell/Operational' -MaxEvents 10 | Format-List TimeCreated, Message`
      : `sudo ausearch -m EXECVE -ts recent | tail -n 20`;
  }
  if (mitreId === 'T1078') {
    return os === 'Windows'
      ? `Get-LocalGroupMember -Group "Administrators"\nnet user`
      : `sudo lastlog | head -n 20 && sudo grep -i sudo /var/log/auth.log | tail -n 10`;
  }
  if (mitreId === 'T1110' || (srcIp && !isPrivateIp(srcIp))) {
    return os === 'Windows'
      ? `New-NetFirewallRule -DisplayName "Block ${srcIp} (Sorvane SIEM)" -Direction Inbound -RemoteAddress ${srcIp} -Action Block`
      : `sudo ufw deny from ${srcIp} to any port ${dstPort}`;
  }
  if (mitreId === 'T1046') {
    return os === 'Windows'
      ? `Get-NetTCPConnection -State Listen | Select-Object LocalAddress, LocalPort, OwningProcess`
      : `sudo ss -tulpn`;
  }
  return os === 'Windows'
    ? `Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU`
    : `ps aux --sort=-%cpu | head -n 10`;
}

export function parseLogLine(rawLine, osHint = 'Auto') {
  const line = String(rawLine || '').trim();
  if (!line) return null;

  const { srcIp, dstIp } = extractIps(line);
  const dstPort = extractPort(line);
  const protocol = PORT_PROTOCOLS[dstPort] || 'TCP';
  const severity = inferSeverity(line);

  let os = osHint;
  if (os === 'Auto') {
    if (/eventid|microsoft-windows|winlogon|powershell|svchost|rdp|4625|4624/i.test(line)) {
      os = 'Windows';
    } else {
      os = 'Linux';
    }
  }

  const tsMatch = line.match(/\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/) ||
    line.match(/^[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}/);
  const timestamp = tsMatch ? tsMatch[0] : new Date().toISOString();

  const srcGeo = ipToGeo(srcIp);
  const dstGeo = ipToGeo(dstIp);

  let status = 'Logged';
  if (/block|drop|denied|failed|invalid/i.test(line)) status = 'Blocked';
  else if (/accepted|allowed|success/i.test(line)) status = 'Allowed';
  else if (severity === 'Critical' || severity === 'High') status = 'Flagged';

  const mitre = inferMitre(line, dstPort);
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp,
    os,
    severity,
    srcIp,
    dstIp,
    dstPort,
    protocol,
    srcGeo,
    dstGeo,
    status,
    mitre,
    remediation: getRemediationCommand(os, srcIp, dstPort, mitre.id),
    message: line.slice(0, 260),
    raw: line,
  };
}

export function parseWindowsJsonEvents(events) {
  const list = Array.isArray(events) ? events : [events];
  return list
    .filter(Boolean)
    .map((ev) => {
      const msg = ev.Message || ev.message || JSON.stringify(ev);
      const eventId = Number(ev.Id || ev.EventID || 0) || null;
      const { srcIp, dstIp } = extractIps(msg);
      const dstPort = extractPort(msg);
      const severity =
        ev.LevelDisplayName === 'Critical'
          ? 'Critical'
          : ev.LevelDisplayName === 'Error'
          ? 'High'
          : ev.LevelDisplayName === 'Warning'
          ? 'Medium'
          : inferSeverity(msg, eventId);

      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: ev.TimeCreated || new Date().toISOString(),
        os: 'Windows',
        severity,
        srcIp,
        dstIp,
        dstPort,
        protocol: PORT_PROTOCOLS[dstPort] || 'TCP',
        srcGeo: ipToGeo(srcIp),
        dstGeo: ipToGeo(dstIp),
        status: severity === 'Critical' || severity === 'High' ? 'Flagged' : 'Logged',
        mitre: inferMitre(msg, dstPort),
        remediation: getRemediationCommand('Windows', srcIp, dstPort, inferMitre(msg, dstPort).id),
        message: `[Event ${eventId || 'Win'}] ${String(msg).replace(/\s+/g, ' ').slice(0, 220)}`,
        raw: JSON.stringify(ev),
      };
    });
}

export function getSampleLogs() {
  const samples = [
    '2026-12-13T02:10:12Z Linux sshd[4821]: Failed password for invalid user admin from 185.220.101.44 port 22 ssh2',
    '2026-12-13T02:11:04Z Linux kernel: [UFW BLOCK] IN=eth0 SRC=45.155.205.91 DST=10.0.1.10 PROTO=TCP SPT=51422 DPT=3389',
    '2026-12-13T02:12:19Z Windows Microsoft-Windows-Security-Auditing EventID=4625 An account failed to log on. Source Network Address: 91.132.147.208 Destination: 10.0.1.10 Port: 445',
    '2026-12-13T02:13:45Z Linux nginx[1024]: 103.145.13.22 -> 10.0.1.10:443 "GET /api/v1/admin/config HTTP/1.1" 403',
    '2026-12-13T02:14:22Z Windows Microsoft-Windows-Security-Auditing EventID=4672 Special privileges assigned to new logon from 10.0.1.15 to 10.0.1.10:5985',
    '2026-12-13T02:15:01Z Linux sshd[4902]: Accepted publickey for deploy from 52.14.88.19 port 22 ssh2',
    '2026-12-13T02:16:33Z Linux kernel: [UFW BLOCK] IN=eth0 SRC=198.51.100.77 DST=10.0.1.10 PROTO=TCP SPT=44810 DPT=1433',
    '2026-12-13T02:17:10Z Windows PowerShell EventID=4104 Suspicious encoded command execution detected on 10.0.1.10:5985 from 177.54.142.19',
  ];
  return samples.map((s) => parseLogLine(s, 'Auto')).filter(Boolean);
}
