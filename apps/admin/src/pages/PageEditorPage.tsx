import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  closestCenter,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  BLOCK_CATALOG,
  hasPermission,
  type Block,
  type BlockType,
} from '@citcf/shared';
import { BlockRenderer } from '@citcf/blocks';
import { apiFetch } from '../lib/api.js';
import { useAuth } from '../contexts/AuthContext.js';
import { TiptapEditor } from '../components/TiptapEditor.js';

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

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-2 rounded-md border bg-white p-3 text-sm ${
        selected ? 'border-[#1F6F4A] ring-1 ring-[#1F6F4A]' : 'border-slate-200'
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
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
          {block.type.replace(/_/g, ' ')} {block.hidden ? '(Hidden)' : ''}
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-xs">
        <button type="button" onClick={onToggleHide} className="text-slate-500 hover:underline">
          {block.hidden ? 'Show' : 'Hide'}
        </button>
        <button type="button" onClick={onDuplicate} className="text-slate-500 hover:underline">
          Copy
        </button>
        <button type="button" onClick={onDelete} className="text-red-600 hover:underline">
          Remove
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
  const [previewWidth, setPreviewWidth] = useState<'desktop' | 'tablet' | 'mobile' | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const pageQuery = useQuery({
    queryKey: ['admin-page', id],
    enabled: Boolean(id),
    queryFn: () => apiFetch<{ data: PageDetail }>(`/api/v1/admin/pages/${id}`),
  });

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
      setBlocks(Array.isArray(p.draftBlocks) ? p.draftBlocks : []);
      setVersion(p.version);
    }
  }, [pageQuery.data, dirty]);

  // Warn on unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
      }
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
    },
    onError: (err) => setStatusMsg(err instanceof Error ? err.message : 'Save failed'),
  });

  // 10s autosave when dirty
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => {
      if (!saveMutation.isPending) {
        saveMutation.mutate(false);
      }
    }, 10000);
    return () => clearTimeout(timer);
  }, [dirty, blocks, title, slug, seoTitle, seoDescription, saveMutation]);

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (dirty) {
        await saveMutation.mutateAsync(false);
      }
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

  const updateSelectedBlock = (updater: (b: Block) => Block) => {
    if (!selectedBlockId) return;
    setBlocks((prev) => prev.map((b) => (b.id === selectedBlockId ? updater(b) : b)));
    setDirty(true);
  };

  if (pageQuery.isLoading) return <p className="text-sm text-slate-600">Loading editor...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <Link to="/pages" className="text-xs font-medium text-[#1F6F4A] hover:underline">
            ← All Pages
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-[#14213D]">{title || 'Edit Page'}</h1>
          {statusMsg && <p className="text-xs text-slate-600">{statusMsg}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewWidth(previewWidth ? null : 'desktop')}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            {previewWidth ? 'Close Preview' : 'Preview'}
          </button>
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

      {previewWidth ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['desktop', 'tablet', 'mobile'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPreviewWidth(w)}
                className={`rounded px-3 py-1 text-xs font-medium ${
                  previewWidth === w ? 'bg-[#14213D] text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
          <div
            className="mx-auto overflow-hidden rounded-lg border border-slate-300 bg-white shadow"
            style={{
              width: previewWidth === 'mobile' ? 375 : previewWidth === 'tablet' ? 768 : '100%',
            }}
          >
            <BlockRenderer blocks={blocks} />
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#14213D]">Blocks ({blocks.length})</h2>
              <select
                aria-label="Add block"
                value=""
                onChange={(e) => {
                  if (e.target.value) addBlock(e.target.value as BlockType);
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm"
              >
                <option value="">+ Add block...</option>
                {BLOCK_CATALOG.map((entry) => (
                  <option key={entry.type} value={entry.type}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </div>

            <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {blocks.map((block) => (
                    <SortableBlockItem
                      key={block.id}
                      block={block}
                      selected={block.id === selectedBlockId}
                      onSelect={() => setSelectedBlockId(block.id)}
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
                        setBlocks((prev) => prev.filter((b) => b.id !== block.id));
                        if (selectedBlockId === block.id) setSelectedBlockId(null);
                        setDirty(true);
                      }}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            {selectedBlock && (
              <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-[#14213D]">
                  Edit {selectedBlock.type.replace(/_/g, ' ')}
                </h3>

                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={selectedBlock.settings.background}
                    onChange={(e) =>
                      updateSelectedBlock((b) => ({
                        ...b,
                        settings: { ...b.settings, background: e.target.value as Block['settings']['background'] },
                      }))
                    }
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="white">BG: White</option>
                    <option value="mist">BG: Mist</option>
                    <option value="ink">BG: Ink</option>
                    <option value="leaf">BG: Leaf</option>
                  </select>
                  <select
                    value={selectedBlock.settings.spacing}
                    onChange={(e) =>
                      updateSelectedBlock((b) => ({
                        ...b,
                        settings: { ...b.settings, spacing: e.target.value as Block['settings']['spacing'] },
                      }))
                    }
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="compact">Spacing: Compact</option>
                    <option value="normal">Spacing: Normal</option>
                    <option value="spacious">Spacing: Spacious</option>
                  </select>
                  <select
                    value={selectedBlock.settings.alignment}
                    onChange={(e) =>
                      updateSelectedBlock((b) => ({
                        ...b,
                        settings: { ...b.settings, alignment: e.target.value as Block['settings']['alignment'] },
                      }))
                    }
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                  >
                    <option value="left">Align: Left</option>
                    <option value="center">Align: Center</option>
                  </select>
                </div>

                {selectedBlock.type === 'rich_text' ? (
                  <TiptapEditor
                    value={selectedBlock.data.content}
                    onChange={(html) =>
                      updateSelectedBlock((b) =>
                        b.type === 'rich_text' ? { ...b, data: { ...b.data, content: html } } : b,
                      )
                    }
                  />
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Block Data (JSON)
                    </label>
                    <textarea
                      rows={8}
                      value={JSON.stringify(selectedBlock.data, null, 2)}
                      onChange={(e) => {
                        try {
                          const parsedData = JSON.parse(e.target.value);
                          updateSelectedBlock((b) => ({ ...b, data: parsedData }) as Block);
                        } catch {
                          // allow typing invalid JSON temporarily
                        }
                      }}
                      className="mt-1 w-full rounded-md border border-slate-300 p-2 font-mono text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="space-y-6">
            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <h2 className="text-sm font-semibold text-[#14213D]">Page Settings & SEO</h2>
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
                <label className="block text-xs font-medium text-slate-700">Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value);
                    setDirty(true);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm font-mono"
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
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => {
                    setSeoDescription(e.target.value);
                    setDirty(true);
                  }}
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
              <h2 className="text-sm font-semibold text-[#14213D]">Revision History</h2>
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
          </aside>
        </div>
      )}
    </div>
  );
}
