import { useState, type ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { hasPermission } from '@citcf/shared';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';

interface AlbumItemRow {
  id: string;
  mediaId: string;
  caption: string;
  altTextOverride: string | null;
  sortOrder: number;
  media: {
    id: string;
    originalName: string;
    altText: string;
    consentOnFile: boolean;
    variants: { thumb?: string; medium?: string };
  };
}

interface AlbumDetail {
  id: string;
  title: string;
  slug: string;
  description: string;
  status: string;
  items: AlbumItemRow[];
}

function SortablePhotoCard({
  item,
  checked,
  onToggleCheck,
  onToggleConsent,
  onSaveMeta,
}: {
  item: AlbumItemRow;
  checked: boolean;
  onToggleCheck: () => void;
  onToggleConsent: (next: boolean) => void;
  onSaveMeta: (caption: string, altTextOverride: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id });
  const [caption, setCaption] = useState(item.caption);
  const [alt, setAlt] = useState(item.altTextOverride ?? item.media.altText);

  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={checked} onChange={onToggleCheck} />
          <span className="truncate max-w-[120px]">{item.media.originalName}</span>
        </label>
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab px-1 text-slate-400"
          aria-label="Drag to reorder photo"
        >
          ⋮⋮
        </button>
      </div>

      <div className="aspect-[4/3] overflow-hidden rounded bg-slate-100">
        {item.media.variants.thumb && (
          <img src={item.media.variants.thumb} alt={alt} className="h-full w-full object-cover" />
        )}
      </div>

      <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
        <input
          type="checkbox"
          checked={item.media.consentOnFile}
          onChange={(e) => onToggleConsent(e.target.checked)}
        />
        <span className={item.media.consentOnFile ? 'text-emerald-700' : 'text-amber-700'}>
          {item.media.consentOnFile ? 'Consent on file' : 'Consent not marked'}
        </span>
      </label>

      <input
        type="text"
        placeholder="Caption"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
      />
      <input
        type="text"
        placeholder="Alt text"
        value={alt}
        onChange={(e) => setAlt(e.target.value)}
        className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
      />
      <button
        type="button"
        onClick={() => onSaveMeta(caption, alt)}
        className="w-full rounded border border-slate-300 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
      >
        Save Caption/Alt
      </button>
    </div>
  );
}

export function AlbumEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canPublish = user ? hasPermission(user.role, 'albums.publish') : false;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetAlbumId, setTargetAlbumId] = useState('');
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadConsent, setUploadConsent] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const albumQuery = useQuery({
    queryKey: ['admin-album', id],
    enabled: Boolean(id),
    queryFn: () => apiFetch<{ data: AlbumDetail }>(`/api/v1/admin/albums/${id}`),
  });

  const allAlbumsQuery = useQuery({
    queryKey: ['admin-albums'],
    queryFn: () => apiFetch<{ data: Array<{ id: string; title: string }> }>('/api/v1/admin/albums'),
  });

  const publishMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ data: AlbumDetail; warnings?: string[] }>(`/api/v1/admin/albums/${id}/publish`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setPublishError(null);
      setWarnings(res.warnings ?? []);
      void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
    },
    onError: (err) => {
      setPublishError(err instanceof Error ? err.message : 'Failed to publish album');
    },
  });

  const handleBulkUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files.length || !id) return;
    setUploading(true);
    setUploadErrors([]);

    const uploadedMediaIds: string[] = [];
    const errs: string[] = [];

    for (const f of Array.from(files)) {
      const formData = new FormData();
      if (uploadConsent) formData.append('consentOnFile', 'true');
      formData.append('files', f);
      try {
        const res = await apiFetch<{ data: { created: Array<{ id: string }> } }>(
          '/api/v1/admin/media/upload',
          { method: 'POST', body: formData },
        );
        if (res.data.created[0]?.id) uploadedMediaIds.push(res.data.created[0].id);
      } catch (err) {
        errs.push(`${f.name}: ${err instanceof Error ? err.message : 'Failed'}`);
      }
    }

    if (uploadedMediaIds.length > 0) {
      await apiFetch(`/api/v1/admin/albums/${id}/items`, {
        method: 'POST',
        body: JSON.stringify({ mediaIds: uploadedMediaIds }),
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
    }

    setUploadErrors(errs);
    setUploading(false);
    e.target.value = '';
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    const items = albumQuery.data?.data.items;
    if (!items || !over || active.id === over.id || !id) return;
    const oldIdx = items.findIndex((i) => i.id === active.id);
    const newIdx = items.findIndex((i) => i.id === over.id);
    const reordered = arrayMove(items, oldIdx, newIdx);

    await apiFetch(`/api/v1/admin/albums/${id}/items/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({
        items: reordered.map((item, idx) => ({ id: item.id, sortOrder: idx })),
      }),
    });
    void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
  };

  const handleBulkDelete = async () => {
    if (!id || selectedIds.length === 0) return;
    if (!window.confirm(`Remove ${selectedIds.length} photo(s) from this album?`)) return;
    await apiFetch(`/api/v1/admin/albums/${id}/items/bulk-delete`, {
      method: 'POST',
      body: JSON.stringify({ itemIds: selectedIds }),
    });
    setSelectedIds([]);
    void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
  };

  const handleMove = async () => {
    if (!id || !targetAlbumId || selectedIds.length === 0) return;
    await apiFetch(`/api/v1/admin/albums/${id}/items/move`, {
      method: 'POST',
      body: JSON.stringify({ itemIds: selectedIds, targetAlbumId }),
    });
    setSelectedIds([]);
    void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
  };

  const album = albumQuery.data?.data;
  if (albumQuery.isLoading) return <p className="text-sm text-slate-600">Loading album...</p>;
  if (!album) return <p className="text-sm text-red-600">Album not found.</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <Link to="/gallery" className="text-xs font-medium text-[#1F6F4A] hover:underline">
            ← All Albums
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-[#14213D]">{album.title}</h1>
          <p className="text-xs text-slate-500">Status: {album.status}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={uploadConsent}
              onChange={(e) => setUploadConsent(e.target.checked)}
            />
            <span>Consent on file for uploads</span>
          </label>
          <label className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <span>{uploading ? 'Uploading...' : '+ Bulk Upload Photos'}</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleBulkUpload}
              className="hidden"
            />
          </label>
          {album.items.some((i) => !i.media.consentOnFile) && (
            <button
              type="button"
              onClick={async () => {
                const pending = album.items.filter((i) => !i.media.consentOnFile);
                await Promise.all(
                  pending.map((i) =>
                    apiFetch(`/api/v1/admin/media/${i.mediaId}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ consentOnFile: true }),
                    }),
                  ),
                );
                setPublishError(null);
                void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
              }}
              className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
            >
              Mark All Consent on File
            </button>
          )}
          {canPublish && (
            <button
              type="button"
              onClick={() => publishMutation.mutate()}
              className="rounded-md bg-[#1F6F4A] px-4 py-2 text-xs font-medium text-white hover:bg-[#195a3c]"
            >
              Publish Album
            </button>
          )}
        </div>
      </div>

      {publishError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {publishError}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {warnings.join(' ')}
        </div>
      )}

      {uploadErrors.length > 0 && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {uploadErrors.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </div>
      )}

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-slate-100 p-3 text-xs">
          <span className="font-semibold">{selectedIds.length} selected</span>
          <select
            value={targetAlbumId}
            onChange={(e) => setTargetAlbumId(e.target.value)}
            className="rounded border border-slate-300 bg-white px-2 py-1"
          >
            <option value="">Move to album...</option>
            {allAlbumsQuery.data?.data
              .filter((a) => a.id !== id)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
          </select>
          <button
            type="button"
            disabled={!targetAlbumId}
            onClick={handleMove}
            className="rounded bg-[#14213D] px-3 py-1 font-medium text-white disabled:opacity-50"
          >
            Move
          </button>
          <button
            type="button"
            onClick={handleBulkDelete}
            className="rounded bg-red-600 px-3 py-1 font-medium text-white"
          >
            Remove from Album
          </button>
        </div>
      )}

      <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={album.items.map((i) => i.id)} strategy={rectSortingStrategy}>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {album.items.map((item) => (
              <SortablePhotoCard
                key={item.id}
                item={item}
                checked={selectedIds.includes(item.id)}
                onToggleCheck={() =>
                  setSelectedIds((prev) =>
                    prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id],
                  )
                }
                onToggleConsent={async (next) => {
                  await apiFetch(`/api/v1/admin/media/${item.mediaId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ consentOnFile: next }),
                  });
                  setPublishError(null);
                  void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
                }}
                onSaveMeta={async (caption, altTextOverride) => {
                  await apiFetch(`/api/v1/admin/albums/${id}/items/${item.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ caption, altTextOverride }),
                  });
                  void queryClient.invalidateQueries({ queryKey: ['admin-album', id] });
                }}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
