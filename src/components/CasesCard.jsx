import React, { useState } from 'react';
import { FolderKanban, Plus } from 'lucide-react';

const STATUS_STYLE = {
  Open: 'bg-rose-50 text-rose-700 border-rose-200',
  Investigating: 'bg-amber-50 text-amber-700 border-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function CasesCard({ cases = [], onCreateCase, onUpdateStatus }) {
  const [title, setTitle] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateCase({ title: title.trim(), severity: 'High' });
    setTitle('');
  };

  return (
    <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-zinc-200/80 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <FolderKanban className="w-4 h-4 text-violet-600" />
          <h2 className="text-sm font-semibold text-zinc-900">Incident Case Management</h2>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New incident case title..."
            className="px-2.5 py-1 rounded-lg border border-zinc-200 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Case
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {cases.slice(0, 6).map((c) => (
          <div
            key={c.id}
            className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 flex flex-col justify-between gap-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-semibold text-zinc-900">{c.title}</div>
              <select
                value={c.status}
                onChange={(e) => onUpdateStatus(c.id, e.target.value)}
                className={`text-[10px] font-medium px-2 py-0.5 rounded-full border cursor-pointer ${
                  STATUS_STYLE[c.status] || STATUS_STYLE.Open
                }`}
              >
                <option value="Open">Open</option>
                <option value="Investigating">Investigating</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
            {c.notes && <div className="text-[11px] text-zinc-500 truncate">{c.notes}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
