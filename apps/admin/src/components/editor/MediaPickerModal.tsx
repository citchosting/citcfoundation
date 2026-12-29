import { useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api.js';
import type { MediaItem } from '../../pages/MediaPage.js';

export function MediaPickerField({
  label,
  value,
  accept = 'image',
  help,
  onChange,
}: {
  label: string;
  value: string | null | undefined;
  accept?: 'image' | 'pdf';
  help?: string;
  onChange: (mediaId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);

  const selectedQuery = useQuery({
    queryKey: ['admin-media-list-all'],
    queryFn: () => apiFetch<{ data: MediaItem[] }>('/api/v1/admin/media?pageSize=100'),
    staleTime: 30_000,
  });

  const current = selectedQuery.data?.data.find((m) => m.id === value);

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      {help && <p className="text-[11px] text-slate-500">{help}</p>}
      <div className="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-2.5">
        {current?.kind === 'IMAGE' && current.variants.thumb ? (
          <img
            src={current.variants.thumb}
            alt={current.altText || current.originalName}
            className="h-12 w-12 rounded object-cover"
          />
        ) : current?.kind === 'PDF' ? (
          <div className="flex h-12 w-12 items-center justify-center rounded bg-slate-200 text-xs font-bold text-slate-600">
            PDF
          </div>
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded border border-dashed border-slate-300 text-[10px] text-slate-400">
            None
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-slate-800">
            {current ? current.originalName : 'No file selected'}
          </p>
          {current?.altText && (
            <p className="truncate text-[11px] text-slate-500">Alt: {current.altText}</p>
          )}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {current ? 'Change' : 'Choose'}
          </button>
          {current && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="rounded border border-slate-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {open && (
        <MediaPickerModal
          accept={accept}
          onClose={() => setOpen(false)}
          onSelect={(id) => {
            onChange(id);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

export function MediaPickerModal({
  accept = 'image',
  onClose,
  onSelect,
}: {
  accept?: 'image' | 'pdf';
  onClose: () => void;
  onSelect: (mediaId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const kind = accept === 'pdf' ? 'PDF' : 'IMAGE';
  const mediaQuery = useQuery({
    queryKey: ['admin-media-picker', kind, search],
    queryFn: () => {
      const qs = new URLSearchParams({ kind, pageSize: '48' });
      if (search) qs.set('search', search);
      return apiFetch<{ data: MediaItem[] }>(`/api/v1/admin/media?${qs.toString()}`);
    },
  });

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('files', file);
      const res = await apiFetch<{ data: { created: MediaItem[] } }>('/api/v1/admin/media/upload', {
        method: 'POST',
        body: formData,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-media-picker'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-media-list-all'] });
      if (res.data.created[0]?.id) {
        onSelect(res.data.created[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Select media"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-base font-semibold text-[#14213D]">
            Choose {accept === 'pdf' ? 'Document (PDF)' : 'Image'}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-slate-500">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3">
          <input
            type="search"
            placeholder="Search by filename or alt text..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-[200px] flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
          />
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-[#1F6F4A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#195a3c]">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload New'}</span>
            <input
              type="file"
              accept={accept === 'pdf' ? 'application/pdf' : 'image/jpeg,image/png,image/webp'}
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        </div>

        {error && (
          <div className="mx-5 mt-3 rounded bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {mediaQuery.isLoading ? (
            <p className="text-sm text-slate-500">Loading media...</p>
          ) : !mediaQuery.data?.data.length ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No matching files found. Upload one above.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {mediaQuery.data.data.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelect(m.id)}
                  className="group overflow-hidden rounded-md border border-slate-200 text-left hover:border-[#1F6F4A]"
                >
                  <div className="aspect-square bg-slate-100">
                    {m.kind === 'IMAGE' && m.variants.thumb ? (
                      <img
                        src={m.variants.thumb}
                        alt={m.altText || m.originalName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-bold text-slate-500">
                        PDF
                      </div>
                    )}
                  </div>
                  <p className="truncate p-2 text-xs text-slate-700">{m.originalName}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
