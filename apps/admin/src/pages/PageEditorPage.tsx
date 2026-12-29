import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  BLOCK_CATALOG,
  BLOCK_FIELD_SCHEMAS,
  hasPermission,
  type Block,
  type BlockType,
} from '@citcf/shared';
import { BlockRenderer, type ResolvedBlockContext } from '@citcf/blocks';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { SchemaBlockForm } from '../components/editor/SchemaBlockForm.js';
import { BlockPickerModal } from '../components/editor/BlockPickerModal.js';
import type { MediaItem } from './MediaPage.js';

interface PageDetail {
  id: string;
  title: string;
  slug: string;
  isHome: boolean;
  template: 'DEFAULT' | 'FULL_WIDTH' | 'LANDING';
  status: string;
  version: number;
  draftBlocks: Block[];
  seoTitle: string | null;
  seoDescription: string | null;
  noindex: boolean;
}

function SortableBlockItem({
  block,
  selected,
  onSelect,
  onToggleHide,
  onDuplicate,
  onDelete,
}: {
  block: Block;
  selected: boolean;
  onSelect: () => void;
  onToggleHide: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: block.id });
  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
  };
  const label = BLOCK_FIELD_SCHEMAS[block.type]?.label ?? block.type.replace(/_/g, ' ');

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-2 rounded-md border bg-white p-2.5 text-xs ${
        selected ? 'border-[#1F6F4A] ring-1 ring-[#1F6F4A]' : 'border-slate-200'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab px-1 text-slate-400 hover:text-slate-600"
          aria-label="Drag to reorder"
        >
          ⋮⋮
        </button>
        <button type="button" onClick={onSelect} className="truncate text-left font-medium text-slate-800">
          {label} {block.hidden ? '(Hidden)' : ''}
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
        <button type="button" onClick={onToggleHide} className="text-slate-500 hover:underline">
          {block.hidden ? 'Show' : 'Hide'}
        </button>
        <button type="button" onClick={onDuplicate} className="text-slate-500 hover:underline">
          Copy
        </button>
        <button type="button" onClick={onDelete} className="text-red-600 hover:underline">
          Delete
        </button>
      </div>
    </div>
  );
}

export function PageEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canPublish = user ? hasPermission(user.role, 'pages.publish') : false;

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [version, setVersion] = useState(1);
  const [dirty, setDirty] = useState(false);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'block' | 'settings' | 'revisions'>('block');
  const [mobilePanel, setMobilePanel] = useState<'blocks' | 'preview' | 'fields'>('fields');
  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deletedUndo, setDeletedUndo] = useState<{ block: Block; index: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const pageQuery = useQuery({
    queryKey: ['admin-page', id],
    enabled: Boolean(id),
    queryFn: () => apiFetch<{ data: PageDetail }>(`/api/v1/admin/pages/${id}`),
  });

  const previewQuery = useQuery({
    queryKey: ['admin-page-preview', id],
    enabled: Boolean(id),
    queryFn: () =>
      apiFetch<{ data: { context: ResolvedBlockContext } }>(`/api/v1/admin/pages/${id}/preview`),
  });

  const mediaListQuery = useQuery({
    queryKey: ['admin-media-list-all'],
    queryFn: () => apiFetch<{ data: MediaItem[] }>('/api/v1/admin/media?pageSize=100'),
    staleTime: 30_000,
  });

  const mergedContext = useMemo<ResolvedBlockContext | undefined>(() => {
    const base = previewQuery.data?.data.context;
    const mediaRows = mediaListQuery.data?.data;
    if (!base && !mediaRows) return undefined;
    const media: NonNullable<ResolvedBlockContext['media']> = { ...(base?.media ?? {}) };
    if (mediaRows) {
      for (const m of mediaRows) {
        media[m.id] = {
          id: m.id,
          altText: m.altText,
          caption: m.caption,
          variants: m.variants,
        };
      }
    }
    return { ...(base ?? {}), media };
  }, [previewQuery.data, mediaListQuery.data]);

  const revisionsQuery = useQuery({
    queryKey: ['admin-page-revisions', id],
    enabled: Boolean(id),
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; version: number; title: string; createdAt: string }> }>(
        `/api/v1/admin/pages/${id}/revisions`,
      ),
  });

  useEffect(() => {
    const p = pageQuery.data?.data;
    if (p && !dirty) {
      setTitle(p.title);
      setSlug(p.slug);
      setSeoTitle(p.seoTitle ?? '');
      setSeoDescription(p.seoDescription ?? '');
      const loaded = Array.isArray(p.draftBlocks) ? p.draftBlocks : [];
      setBlocks(loaded);
      if (loaded[0]?.id && !selectedBlockId) {
        setSelectedBlockId(loaded[0].id);
      }
      setVersion(p.version);
    }
  }, [pageQuery.data, dirty, selectedBlockId]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const saveMutation = useMutation({
    mutationFn: (saveRevision: boolean) =>
      apiFetch<{ data: PageDetail }>(`/api/v1/admin/pages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title,
          slug,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null,
          draftBlocks: blocks,
          version,
          saveRevision,
        }),
      }),
    onSuccess: (res) => {
      setVersion(res.data.version);
      setDirty(false);
      setStatusMsg('Draft saved');
      void queryClient.invalidateQueries({ queryKey: ['admin-page-revisions', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin-page-preview', id] });
    },
    onError: (err) => setStatusMsg(err instanceof Error ? err.message : 'Save failed'),
  });

  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      if (!saveMutation.isPending) saveMutation.mutate(false);
    }, 10000);
    return () => clearTimeout(timer);
  }, [dirty, blocks, title, slug, seoTitle, seoDescription, saveMutation]);

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (dirty) await saveMutation.mutateAsync(false);
      return apiFetch<{ data: PageDetail }>(`/api/v1/admin/pages/${id}/publish`, {
        method: 'POST',
      });
    },
    onSuccess: (res) => {
      setVersion(res.data.version);
      setStatusMsg('Published live!');
      void queryClient.invalidateQueries({ queryKey: ['admin-page', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin-page-revisions', id] });
    },
    onError: (err) => setStatusMsg(err instanceof Error ? err.message : 'Publish failed'),
  });

  const restoreRevisionMutation = useMutation({
    mutationFn: (revId: string) =>
      apiFetch<{ data: PageDetail }>(`/api/v1/admin/pages/${id}/revisions/${revId}/restore`, {
        method: 'POST',
      }),
    onSuccess: () => {
      setDirty(false);
      void queryClient.invalidateQueries({ queryKey: ['admin-page', id] });
      setStatusMsg('Revision restored to draft');
    },
  });

  const addBlock = (type: BlockType) => {
    const entry = BLOCK_CATALOG.find((b) => b.type === type);
    if (!entry) return;
    const newBlock = {
      id: crypto.randomUUID(),
      type,
      version: 1,
      hidden: false,
      settings: { background: 'white', spacing: 'normal', alignment: 'left' },
      data: structuredClone(entry.defaultData),
    } as Block;
    setBlocks((prev) => [...prev, newBlock]);
    setSelectedBlockId(newBlock.id);
    setRightTab('block');
    setPickerOpen(false);
    setDirty(true);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setBlocks((items) => {
        const oldIdx = items.findIndex((i) => i.id === active.id);
        const newIdx = items.findIndex((i) => i.id === over.id);
        return arrayMove(items, oldIdx, newIdx);
      });
      setDirty(true);
    }
  };

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) ?? null;

  if (pageQuery.isLoading) return <p className="text-sm text-slate-600">Loading editor...</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div>
          <Link to="/pages" className="text-xs font-medium text-[#1F6F4A] hover:underline">
            ← All Pages
          </Link>
          <h1 className="mt-0.5 text-xl font-bold text-[#14213D]">{title || 'Edit Page'}</h1>
          {statusMsg && <p className="text-xs text-slate-600">{statusMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-slate-300 bg-white p-0.5 text-xs">
            {(['desktop', 'tablet', 'mobile'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPreviewWidth(w)}
                className={`rounded px-2.5 py-1 capitalize ${
                  previewWidth === w ? 'bg-[#14213D] text-white' : 'text-slate-600'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => saveMutation.mutate(true)}
            disabled={saveMutation.isPending}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Draft'}
          </button>
          {canPublish && (
            <button
              type="button"
              onClick={() => publishMutation.mutate()}
              disabled={publishMutation.isPending}
              className="rounded-md bg-[#1F6F4A] px-4 py-2 text-xs font-medium text-white hover:bg-[#195a3c]"
            >
              {publishMutation.isPending ? 'Publishing...' : 'Publish'}
            </button>
          )}
        </div>
      </div>

      {deletedUndo && (
        <div className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <span>Block removed.</span>
          <button
            type="button"
            onClick={() => {
              setBlocks((prev) => {
                const copy = [...prev];
                copy.splice(deletedUndo.index, 0, deletedUndo.block);
                return copy;
              });
              setSelectedBlockId(deletedUndo.block.id);
              setDeletedUndo(null);
              setDirty(true);
            }}
            className="font-semibold underline"
          >
            Undo delete
          </button>
        </div>
      )}

      {/* Mobile / Tablet panel switcher (< xl) so nothing feels cramped */}
      <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1 text-xs font-medium xl:hidden">
        {(
          [
            { key: 'blocks', label: `Blocks (${blocks.length})` },
            { key: 'fields', label: 'Edit Fields / SEO' },
            { key: 'preview', label: 'Live Preview' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setMobilePanel(tab.key)}
            className={`flex-1 rounded-md px-3 py-2 text-center transition-colors ${
              mobilePanel === tab.key ? 'bg-[#14213D] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 3-Column Editor Layout on xl+, tabbed single-panel on < xl */}
      <div className="grid gap-4 xl:grid-cols-12 xl:items-start">
        {/* Left: Block List */}
        <div
          className={`space-y-3 xl:sticky xl:top-4 xl:col-span-3 xl:block xl:max-h-[calc(100vh-8rem)] xl:overflow-y-auto xl:pr-1 ${
            mobilePanel === 'blocks' ? 'block' : 'hidden'
          }`}
        >
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="w-full rounded-md bg-[#14213D] px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            + Add Block
          </button>

          <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {blocks.map((block, idx) => (
                  <SortableBlockItem
                    key={block.id}
                    block={block}
                    selected={block.id === selectedBlockId}
                    onSelect={() => {
                      setSelectedBlockId(block.id);
                      setRightTab('block');
                      setMobilePanel('fields');
                    }}
                    onToggleHide={() => {
                      setBlocks((prev) =>
                        prev.map((b) => (b.id === block.id ? { ...b, hidden: !b.hidden } : b)),
                      );
                      setDirty(true);
                    }}
                    onDuplicate={() => {
                      const copy = { ...structuredClone(block), id: crypto.randomUUID() };
                      setBlocks((prev) => [...prev, copy]);
                      setDirty(true);
                    }}
                    onDelete={() => {
                      setDeletedUndo({ block, index: idx });
                      setBlocks((prev) => prev.filter((b) => b.id !== block.id));
                      if (selectedBlockId === block.id) setSelectedBlockId(null);
                      setDirty(true);
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        {/* Center: Live Preview (click block to select) */}
        <div
          className={`overflow-x-auto rounded-lg border border-slate-200 bg-slate-100 p-3 xl:col-span-5 xl:block ${
            mobilePanel === 'preview' ? 'block' : 'hidden'
          }`}
        >
          <div
            className="mx-auto overflow-hidden rounded border border-slate-200 bg-white shadow-xs transition-all"
            style={{
              width: previewWidth === 'mobile' ? 375 : previewWidth === 'tablet' ? 768 : '100%',
            }}
          >
            <BlockRenderer
              blocks={blocks}
              context={mergedContext}
              selectedBlockId={selectedBlockId}
              onSelectBlock={(bid) => {
                setSelectedBlockId(bid);
                setRightTab('block');
                setMobilePanel('fields');
              }}
            />
          </div>
        </div>

        {/* Right: Schema-Driven Block Form / Settings / Revisions */}
        <aside
          className={`rounded-lg border border-slate-200 bg-white p-4 xl:sticky xl:top-4 xl:col-span-4 xl:block xl:max-h-[calc(100vh-8rem)] xl:overflow-y-auto ${
            mobilePanel === 'fields' ? 'block' : 'hidden'
          }`}
        >
          <div className="mb-4 flex gap-1 border-b border-slate-200 pb-2 text-xs font-medium">
            {(['block', 'settings', 'revisions'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setRightTab(t)}
                className={`rounded px-2.5 py-1 capitalize ${
                  rightTab === t ? 'bg-[#14213D] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t === 'block' ? 'Block Fields' : t === 'settings' ? 'Page SEO' : 'Revisions'}
              </button>
            ))}
          </div>

          {rightTab === 'block' &&
            (selectedBlock ? (
              <SchemaBlockForm
                block={selectedBlock}
                onChange={(next) => {
                  setBlocks((prev) => prev.map((b) => (b.id === next.id ? next : b)));
                  setDirty(true);
                }}
              />
            ) : (
              <p className="text-xs text-slate-500">
                Select a block from the list or click one in the preview to edit its fields.
              </p>
            ))}

          {rightTab === 'settings' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setDirty(true);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">URL Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value);
                    setDirty(true);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">SEO Title</label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => {
                    setSeoTitle(e.target.value);
                    setDirty(true);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">SEO Description</label>
                <textarea
                  rows={3}
                  value={seoDescription}
                  onChange={(e) => {
                    setSeoDescription(e.target.value);
                    setDirty(true);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
          )}

          {rightTab === 'revisions' && (
            <div className="space-y-2">
              {revisionsQuery.data?.data.length ? (
                <ul className="space-y-2 text-xs">
                  {revisionsQuery.data.data.map((rev) => (
                    <li key={rev.id} className="flex items-center justify-between gap-2">
                      <span>
                        v{rev.version} · {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => restoreRevisionMutation.mutate(rev.id)}
                        className="font-medium text-[#1F6F4A] hover:underline"
                      >
                        Restore
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">No revisions saved yet.</p>
              )}
            </div>
          )}
        </aside>
      </div>

      {pickerOpen && <BlockPickerModal onClose={() => setPickerOpen(false)} onSelect={addBlock} />}
    </div>
  );
}
