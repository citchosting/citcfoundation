import { useState } from 'react';
import { X } from 'lucide-react';
import { BLOCK_CATALOG, BLOCK_FIELD_SCHEMAS, type BlockType } from '@citcf/shared';

export function BlockPickerModal({
  onClose,
  onSelect,
}: {
  onClose: () => void;
  onSelect: (type: BlockType) => void;
}) {
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const filtered = BLOCK_CATALOG.filter(
    (b) => b.label.toLowerCase().includes(q) || b.description.toLowerCase().includes(q),
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add block"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-[#14213D]">Add a Content Block</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-500">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-5 py-3">
          <input
            type="search"
            autoFocus
            placeholder="Search blocks (e.g. Hero, Gallery, FAQ, Form)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid flex-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((entry) => {
            const meta = BLOCK_FIELD_SCHEMAS[entry.type];
            return (
              <button
                key={entry.type}
                type="button"
                onClick={() => onSelect(entry.type)}
                className="flex flex-col items-start rounded-lg border border-slate-200 p-3.5 text-left transition hover:border-[#1F6F4A] hover:bg-emerald-50/40"
              >
                <span className="text-sm font-semibold text-[#14213D]">
                  {meta?.label ?? entry.label}
                </span>
                <span className="mt-1 text-xs text-slate-600">
                  {meta?.description ?? entry.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
