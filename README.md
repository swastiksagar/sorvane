<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./logo_dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./logo.svg" />
    <img src="./logo.svg" alt="Logo" width="250" />
  </picture>
</p>


## Sorvane SIEM — AI-Native Security Operations

<img width="1731" height="800" alt="image" src="https://github.com/user-attachments/assets/7ed99364-d51e-4cc9-93ef-f465663fd13a" />


**Sorvane SIEM** is a full-stack, AI-native Security Information and Event Management (SIEM) and XDR platform combining a calm, **Sorvane-inspired Bento UI** with **Wazuh-grade** endpoint security, File Integrity Monitoring (FIM), IT Hygiene, Threat Hunting, and private **Local Ollama AI** analysis.

---

## Key Features

### 1. Unified Overview Dashboard
- **Threat & Traffic World Map:** Pure React (`dotted-map`) world map with dynamic country highlighting, animated curved network flow arcs, destination port callouts, and country hover tooltips.
- **Clickable Severity Stack:** `Critical & High`, `Medium Severity`, and `Low & Informational` cards with segmented progress bars—click any card to inspect all matching events.
- **System Telemetry Distribution:** 3-column Donut/Pie charts for **Severity Breakdown**, **OS & Platform Split**, and **Top Targeted Ports**.
- **Detection Rules & Active Alerts:** Real-time correlation for Brute Force (`T1110`), Multi-Port Scanning (`T1046`), Command Execution (`T1059`), and Custom Rules.
- **Local Ollama AI:** On-device threat correlation, MITRE ATT&CK mapping, and Markdown-formatted remediation reports (`llama3.2`, `qwen2.5`, etc.).

### 2. Event Viewer & Threat Hunting
- **Sub-Tabs (`Dashboard` | `Events`):** Time-series **Events Over Time** chart + Donut charts alongside the live **Log Stream & Port Activity** table.
- **Structured Threat Hunting Query Bar:** Supports boolean queries such as `os:Windows AND port:3389 AND severity:Critical` or `mitre:T1110`.
- **Context-Aware Remediation:** Every event includes tailored remediation commands (`icacls` / `Get-FileHash` for FIM, `New-NetFirewallRule` / `ufw` for Brute Force, `Get-WinEvent` / `ausearch` for Command Execution).

### 3. File Integrity Monitoring (FIM)
- **Wazuh-Style Sub-Tabs (`Dashboard` | `Inventory` | `Events`):**
  - **Alerts by action over time** multi-line area chart (`modified`, `added`, `deleted`) + Donut charts.
  - **Directory & File Watching:** Pre-snapshots directories and tracks `Created`, `Changed`, and `Deleted` events with `SHA-256` hash diffs (`prev → new`).
  - **Who-Data & Line-by-Line Diffs:** Captures the active OS user and displays `+ added` / `- removed` content diffs inside a tabbed Event Inspector (`Overview` | `Content Diff` | `Remediation`).
  - **Windows Registry & Baseline Restore:** Monitors `HKCU\...\Run` startup keys and supports one-click **Restore Baseline File**.

### 4. IT Hygiene (System Inventory)
- **System & Hardware:** Hostname, OS/release, CPU cores, and Memory Usage Donut chart.
- **Packages, Processes, Open Ports & Users:** Live Windows/Linux inventory across installed applications, running processes, listening TCP ports, and local user accounts.

### 5. Browser History, NetFlow & SOAR
- **Multi-Browser History:** Reads local **Chrome** and **Edge** history databases with clickable live URLs.
- **NetFlow / PCAP Ingestion & Automated SOAR Playbooks:** Ingest flow summaries and toggle automated response playbooks.

### 6. Agents, Cases & Compliance
- **Connected Agent Devices & Remote Shipper:** Track remote Windows/Linux agents via `POST /api/agents/ingest` (copyable Bash & PowerShell commands in **Settings**).
- **Incident Case Management:** Create and track `Open`, `Investigating`, and `Resolved` cases.
- **Compliance & Scans:** **SCA (CIS Benchmark)** score, **Vulnerability Detection (CVE Posture)**, **YARA Malware Scanner**, and **Cloud Connectors** (`AWS CloudTrail`, `Azure Activity`, `Cloudflare`).

---

## Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS v4, `lucide-react`, `dotted-map`
- **Backend:** Node.js, Express, `multer`, `dgram` (Syslog UDP `:5140`), Python `sqlite3` (Browser History)
- **AI Engine:** Local Ollama (`http://localhost:11434`)

---

## Getting Started

### 1. Install Dependencies
```powershell
npm install
```

### 2. Run Development Server
```powershell
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:3001`

### 3. (Optional) Enable Local Ollama AI
```powershell
ollama serve
ollama pull llama3.2
```

### 4. Build for Production
```powershell
npm run build
```

---

## Project Structure
```text
d:\SIEM-TOOL
├── index.html                  # App entry & Sorvane SVG favicon
├── package.json                # Dependencies & scripts
├── vite.config.js              # Vite config & /api proxy
├── public/world-map.jpg        # Optional static asset
├── server/
│   ├── index.js                # Express API, FIM, Syslog, Hygiene, AI, Persistence
│   └── logParser.js            # Windows/Linux parser, MITRE, GeoIP, Remediation
└── src/
    ├── App.jsx                 # Main Sorvane Bento shell, tabs, modals
    ├── index.css               # Tailwind v4, scale, custom scrollbar
    └── components/
        ├── WorldMapCard.jsx
        ├── SeverityStackCard.jsx
        ├── PieChartsCard.jsx
        ├── AlertsCard.jsx
        ├── TrafficTableCard.jsx
        ├── DestinationPortsCard.jsx
        ├── OllamaAnalyzerCard.jsx
        ├── FimCard.jsx
        ├── ItHygieneTab.jsx
        ├── BrowserNetFlowTab.jsx
        ├── AgentsCard.jsx
        ├── CasesCard.jsx
        ├── ComplianceTab.jsx
        └── SettingsModal.jsx
```
