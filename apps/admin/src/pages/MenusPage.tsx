import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';

interface MenuItemDraft {
  id: string;
  parentId: string | null;
  label: string;
  linkType: 'PAGE' | 'POST' | 'PROGRAM' | 'ALBUM' | 'CAMPAIGN' | 'EXTERNAL';
  targetId: string | null;
  externalUrl: string | null;
  openInNewTab: boolean;
  sortOrder: number;
}

interface TargetOption {
  id: string;
  title: string;
  slug: string;
  status: string;
}

interface MenusResponse {
  data: {
    menus: Array<{ id: string; key: string; name: string; items: MenuItemDraft[] }>;
    targets: {
      pages: TargetOption[];
      programs: TargetOption[];
      albums: TargetOption[];
      posts: TargetOption[];
      campaigns: TargetOption[];
    };
  };
}

export function MenusPage() {
  const queryClient = useQueryClient();
  const [activeKey, setActiveKey] = useState<'header' | 'footer'>('header');
  const [items, setItems] = useState<MenuItemDraft[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-menus'],
    queryFn: () => apiFetch<MenusResponse>('/api/v1/admin/menus'),
  });

  useEffect(() => {
    const menu = data?.data.menus.find((m) => m.key === activeKey);
    if (menu) {
      setItems(menu.items);
    }
  }, [data, activeKey]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/admin/menus/${activeKey}`, {
        method: 'PUT',
        body: JSON.stringify({
          items: items.map((item, idx) => ({ ...item, sortOrder: idx })),
        }),
      }),
    onSuccess: () => {
      setStatusMsg('Menu saved');
      void queryClient.invalidateQueries({ queryKey: ['admin-menus'] });
      void queryClient.invalidateQueries({ queryKey: ['public-site-context'] });
    },
    onError: (err) => setStatusMsg(err instanceof Error ? err.message : 'Save failed'),
  });

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        parentId: null,
        label: 'New Link',
        linkType: 'PAGE',
        targetId: data?.data.targets.pages[0]?.id ?? null,
        externalUrl: null,
        openInNewTab: false,
        sortOrder: prev.length,
      },
    ]);
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const next = index + dir;
    if (next < 0 || next >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    if (moved) copy.splice(next, 0, moved);
    setItems(copy);
  };

  const targets = data?.data.targets;
  const topLevelItems = items.filter((i) => !i.parentId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Menus &amp; Navigation</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage Header and Footer links. Unpublished targets are automatically hidden from visitors.
          </p>
        </div>

        <div className="flex gap-2">
          {(['header', 'footer'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setActiveKey(k);
                setStatusMsg(null);
              }}
              className={`rounded-md px-3.5 py-2 text-sm font-medium capitalize ${
                activeKey === k ? 'bg-[#14213D] text-white' : 'border border-slate-300 bg-white text-slate-700'
              }`}
            >
              {k} Menu
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-[#1F6F4A]">
          {statusMsg}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={addItem}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            + Add Menu Item
          </button>
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="rounded-md bg-[#1F6F4A] px-4 py-1.5 text-sm font-medium text-white hover:bg-[#195a3c]"
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Menu'}
          </button>
        </div>

        {isLoading ? (
          <p className="text-sm text-slate-500">Loading menus...</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No items in this menu yet.</p>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => {
              const targetOptions =
                item.linkType === 'PAGE'
                  ? targets?.pages ?? []
                  : item.linkType === 'PROGRAM'
                    ? targets?.programs ?? []
                    : item.linkType === 'ALBUM'
                      ? targets?.albums ?? []
                      : item.linkType === 'POST'
                        ? targets?.posts ?? []
                        : item.linkType === 'CAMPAIGN'
                          ? targets?.campaigns ?? []
                          : [];

              return (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-md border border-slate-200 bg-slate-50/40 p-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-center"
                >
                  <div className="lg:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-500 lg:hidden">Label</label>
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, label: e.target.value } : x)),
                        )
                      }
                      placeholder="Label"
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-500 lg:hidden">Type</label>
                    <select
                      value={item.linkType}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id
                              ? { ...x, linkType: e.target.value as MenuItemDraft['linkType'], targetId: null }
                              : x,
                          ),
                        )
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                    >
                      <option value="PAGE">Page</option>
                      <option value="CAMPAIGN">Campaign</option>
                      <option value="PROGRAM">Program</option>
                      <option value="ALBUM">Album</option>
                      <option value="POST">News Post</option>
                      <option value="EXTERNAL">External URL</option>
                    </select>
                  </div>

                  <div className="lg:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-500 lg:hidden">Destination</label>
                    {item.linkType === 'EXTERNAL' ? (
                      <input
                        type="url"
                        value={item.externalUrl ?? ''}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, externalUrl: e.target.value } : x)),
                          )
                        }
                        placeholder="https://... or /gallery"
                        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    ) : (
                      <select
                        value={item.targetId ?? ''}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, targetId: e.target.value || null } : x)),
                          )
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                      >
                        <option value="">Select target...</option>
                        {targetOptions.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} ({t.status})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-500 lg:hidden">Parent</label>
                    <select
                      value={item.parentId ?? ''}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, parentId: e.target.value || null } : x)),
                        )
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="">Top level</option>
                      {topLevelItems
                        .filter((p) => p.id !== item.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            Under: {p.label}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs lg:col-span-2 lg:justify-end">
                    <label className="flex items-center gap-1 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={item.openInNewTab}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, openInNewTab: e.target.checked } : x)),
                          )
                        }
                      />
                      New tab
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveItem(idx, -1)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-100"
                        aria-label="Move up"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(idx, 1)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 hover:bg-slate-100"
                        aria-label="Move down"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
