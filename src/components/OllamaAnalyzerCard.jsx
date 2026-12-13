import React from 'react';
import { Sparkles, Loader2, Cpu } from 'lucide-react';

function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-zinc-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1 py-0.5 rounded bg-zinc-200/70 text-violet-800 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function MarkdownPreview({ content }) {
  const lines = String(content || '').split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-xs text-zinc-700 leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('### ')) {
          return (
            <h4 key={idx} className="text-xs font-semibold text-zinc-900 pt-1">
              {renderInline(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
          const text = trimmed.replace(/^#+\s*/, '');
          return (
            <h3 key={idx} className="text-[13px] font-semibold text-zinc-900 pt-1.5">
              {renderInline(text)}
            </h3>
          );
        }
        if (/^[-*]\s+/.test(trimmed)) {
          return (
            <div key={idx} className="flex gap-1.5 pl-1">
              <span className="text-violet-600 font-bold">•</span>
              <span className="flex-1">{renderInline(trimmed.replace(/^[-*]\s+/, ''))}</span>
            </div>
          );
        }
        if (/^\d+\.\s+/.test(trimmed)) {
          const num = trimmed.match(/^(\d+\.)\s+/)[1];
          return (
            <div key={idx} className="flex gap-1.5 pl-1">
              <span className="font-semibold text-zinc-800">{num}</span>
              <span className="flex-1">{renderInline(trimmed.replace(/^\d+\.\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInline(trimmed)}</p>;
      })}
    </div>
  );
}

export default function OllamaAnalyzerCard({
  ollamaOnline,
  models,
  selectedModel,
  onSelectModel,
  onAnalyze,
  analyzing,
  analysis,
  error,
}) {
  return (
    <div className="h-full bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-zinc-900">Local Ollama AI</h2>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                ollamaOnline
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-zinc-100 text-zinc-500 border-zinc-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  ollamaOnline ? 'bg-emerald-500' : 'bg-zinc-400'
                }`}
              />
              {ollamaOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">
            Private on-device log & threat analysis
          </p>
        </div>
        <Cpu className="w-4 h-4 text-violet-500 shrink-0" />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2 mb-3">
        <select
          value={selectedModel}
          onChange={(e) => onSelectModel(e.target.value)}
          disabled={!ollamaOnline || models.length === 0}
          className="flex-1 text-xs bg-zinc-50 border border-zinc-200 rounded-lg px-2.5 py-1.5 text-zinc-700 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
        >
          {models.length === 0 ? (
            <option value="llama3.2">llama3.2 (default)</option>
          ) : (
            models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))
          )}
        </select>

        <button
          onClick={onAnalyze}
          disabled={analyzing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer"
        >
          {analyzing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Analyzing
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-violet-300" />
              Analyze
            </>
          )}
        </button>
      </div>

      {/* Output Area */}
      <div className="flex-1 min-h-36 max-h-52 overflow-y-auto rounded-xl bg-zinc-50/90 border border-zinc-100 p-3 text-xs text-zinc-700 leading-relaxed">
        {error ? (
          <div className="text-rose-600">{error}</div>
        ) : analysis ? (
          <MarkdownPreview content={analysis} />
        ) : (
          <div className="text-zinc-400">
            Click <strong>Analyze</strong> to send current Windows & Linux logs to your local
            Ollama instance for threat correlation, MITRE ATT&CK mapping, and remediation steps.
          </div>
        )}
      </div>
    </div>
  );
}
