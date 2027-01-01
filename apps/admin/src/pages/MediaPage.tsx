import { useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';

export interface MediaItem {
  id: string;
  folderId: string | null;
  filename: string;
  originalName: string;
  mimeType: string;
  kind: 'IMAGE' | 'PDF';
  sizeBytes: number;
  width: number | null;
  height: number | null;
  variants: Record<string, string>;
  altText: string;
  caption: string;
  tags: string[];
  consentOnFile: boolean;
  createdAt: string;
}

interface FolderItem {
  id: string;
  name: string;
}

export function MediaPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'' | 'IMAGE' | 'PDF'>('');
  const [folderId, setFolderId] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const foldersQuery = useQuery({
    queryKey: ['admin-media-folders'],
    queryFn: () => apiFetch<{ data: FolderItem[] }>('/api/v1/admin/media/folders'),
  });

  const mediaQuery = useQuery({
    queryKey: ['admin-media', search, folderId, kindFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (folderId) qs.set('folderId', folderId);
      if (kindFilter) qs.set('kind', kindFilter);
      return apiFetch<{ data: MediaItem[] }>(`/api/v1/admin/media?${qs.toString()}`);
    },
  });

  const usageQuery = useQuery({
    queryKey: ['admin-media-usage', selected?.id],
    enabled: Boolean(selected?.id),
    queryFn: () =>
      apiFetch<{ data: Array<{ type: string; id: string; label: string }> }>(
        `/api/v1/admin/media/${selected!.id}/usage`,
      ),
  });

  const createFolderMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/admin/media/folders', {
        method: 'POST',
        body: JSON.stringify({ name: newFolderName }),
      }),
    onSuccess: () => {
      setNewFolderName('');
      void queryClient.invalidateQueries({ queryKey: ['admin-media-folders'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      altText: string;
      caption: string;
      consentOnFile: boolean;
      folderId: string | null;
    }) =>
      apiFetch<{ data: MediaItem }>(`/api/v1/admin/media/${payload.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          altText: payload.altText,
          caption: payload.caption,
          consentOnFile: payload.consentOnFile,
          folderId: payload.folderId,
        }),
      }),
    onSuccess: (res) => {
      setSelected(res.data);
      void queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/admin/media/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setSelected(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    },
    onError: (err) => {
      window.alert(err instanceof Error ? err.message : 'Cannot delete media');
    },
  });

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      if (folderId) formData.append('folderId', folderId);
      for (const f of Array.from(files)) {
        formData.append('files', f);
      }
      await apiFetch('/api/v1/admin/media/upload', {
        method: 'POST',
        body: formData,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Media Library</h1>
          <p className="mt-1 text-sm text-slate-600">
            JPG, PNG, WebP images (auto-converted to EXIF-stripped WebP) and PDFs.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center justify-center rounded-md bg-[#1F6F4A] px-4 py-2 text-sm font-medium text-white hover:bg-[#195a3c]">
          <span>{uploading ? 'Uploading...' : 'Upload Files'}</span>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={handleUpload}
            className="hidden"
          />
        </label>
      </div>

      {uploadError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {uploadError}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <input
          type="search"
          placeholder="Search filename, alt text, caption..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-[220px] flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as '' | 'IMAGE' | 'PDF')}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          aria-label="Filter by file type"
        >
          <option value="">All Types</option>
          <option value="IMAGE">Images</option>
          <option value="PDF">PDFs</option>
        </select>
        <select
          value={folderId}
          onChange={(e) => setFolderId(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          aria-label="Filter by folder"
        >
          <option value="">All folders</option>
          {foldersQuery.data?.data.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="New folder"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            className="w-36 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={!newFolderName.trim() || createFolderMutation.isPending}
            onClick={() => createFolderMutation.mutate()}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Add Folder
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {mediaQuery.isLoading ? (
            <p className="text-sm text-slate-600">Loading media...</p>
          ) : !mediaQuery.data?.data.length ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No media files yet. Upload images or PDFs above.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
              {mediaQuery.data.data.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className={`group overflow-hidden rounded-lg border bg-white text-left transition ${
                    selected?.id === item.id
                      ? 'border-[#1F6F4A] ring-2 ring-[#1F6F4A]'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="aspect-square bg-slate-100">
                    {item.kind === 'IMAGE' && item.variants.thumb ? (
                      <img
                        src={item.variants.thumb}
                        alt={item.altText || item.originalName}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs font-semibold text-slate-500">
                        PDF
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-medium text-slate-800">{item.originalName}</p>
                    {item.kind === 'IMAGE' && !item.consentOnFile && (
                      <p className="mt-0.5 text-[11px] text-amber-700">Consent not marked</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="rounded-lg border border-slate-200 bg-white p-5">
          {!selected ? (
            <p className="text-sm text-slate-500">Select a file to edit alt text, consent, or view usage.</p>
          ) : (
            <div className="space-y-4">
              <h2 className="truncate text-base font-semibold text-[#14213D]">
                {selected.originalName}
              </h2>
              <p className="text-xs text-slate-500">
                {selected.kind} · {(selected.sizeBytes / 1024).toFixed(1)} KB
                {selected.width ? ` · ${selected.width}×${selected.height}` : ''}
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700">Alt text</label>
                <input
                  type="text"
                  value={selected.altText}
                  onChange={(e) => setSelected({ ...selected, altText: e.target.value })}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Caption</label>
                <textarea
                  rows={2}
                  value={selected.caption}
                  onChange={(e) => setSelected({ ...selected, caption: e.target.value })}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Folder</label>
                <select
                  value={selected.folderId ?? ''}
                  onChange={(e) => setSelected({ ...selected, folderId: e.target.value || null })}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">Unassigned</option>
                  {foldersQuery.data?.data.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {selected.kind === 'IMAGE' && (
                <label className="flex items-start gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={selected.consentOnFile}
                    onChange={(e) => setSelected({ ...selected, consentOnFile: e.target.checked })}
                    className="mt-0.5"
                  />
                  <span>Consent on file for identifiable people / children</span>
                </label>
              )}

              {(selected.variants.large || selected.variants.medium || selected.variants.pdf) && (
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      selected.variants.large || selected.variants.medium || selected.variants.pdf || '';
                    void navigator.clipboard?.writeText(url);
                    setCopiedId(selected.id);
                    setTimeout(() => setCopiedId(null), 2000);
                  }}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === selected.id ? 'Copied URL!' : 'Copy File URL'}
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateMutation.mutate({
                      id: selected.id,
                      altText: selected.altText,
                      caption: selected.caption,
                      consentOnFile: selected.consentOnFile,
                      folderId: selected.folderId,
                    })
                  }
                  className="flex-1 rounded-md bg-[#1F6F4A] px-3 py-2 text-xs font-medium text-white hover:bg-[#195a3c]"
                >
                  Save Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Delete "${selected.originalName}"?`)) {
                      deleteMutation.mutate(selected.id);
                    }
                  }}
                  className="rounded-md border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  Delete
                </button>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <p className="text-xs font-semibold text-slate-700">Used in</p>
                {usageQuery.data?.data.length ? (
                  <ul className="mt-1 space-y-1 text-xs text-slate-600">
                    {usageQuery.data.data.map((u, idx) => (
                      <li key={`${u.type}-${u.id}-${idx}`}>
                        {u.type}: {u.label}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">Not used anywhere yet.</p>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
