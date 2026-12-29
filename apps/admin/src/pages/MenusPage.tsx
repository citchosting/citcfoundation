import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api.js';

interface MenuItemDraft {
  id: string;
  parentId: string | null;
  label: string;
  linkType: 'PAGE' | 'POST' | 'PROGRAM' | 'ALBUM' | 'EXTERNAL';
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
          <h1 className="text-2xl font-bold text-[#14213D]">Menus & Navigation</h1>
          <p className="mt-1 text-sm text-slate-600">
            Internal links are stored by ID; unpublished targets are hidden automatically.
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
              className={`rounded-md px-3 py-2 text-sm font-medium capitalize ${
                activeKey === k ? 'bg-[#14213D] text-white' : 'bg-white text-slate-700 border border-slate-300'
              }`}
            >
              {k} Menu
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-md border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700">
          {statusMsg}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex justify-between">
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
                        : [];

              return (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-6 sm:items-center"
                >
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, label: e.target.value } : x)),
                      )
                    }
                    placeholder="Label"
                    className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                  />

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
                    className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    <option value="PAGE">Page</option>
                    <option value="PROGRAM">Program</option>
                    <option value="ALBUM">Album</option>
                    <option value="POST">News Post</option>
                    <option value="EXTERNAL">External URL</option>
                  </select>

                  {item.linkType === 'EXTERNAL' ? (
                    <input
                      type="url"
                      value={item.externalUrl ?? ''}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, externalUrl: e.target.value } : x)),
                        )
                      }
                      placeholder="https://..."
                      className="sm:col-span-2 rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  ) : (
                    <select
                      value={item.targetId ?? ''}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === item.id ? { ...x, targetId: e.target.value || null } : x)),
                        )
                      }
                      className="sm:col-span-2 rounded border border-slate-300 px-2 py-1.5 text-sm"
                    >
                      <option value="">Select target...</option>
                      {targetOptions.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.status})
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    value={item.parentId ?? ''}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === item.id ? { ...x, parentId: e.target.value || null } : x)),
                      )
                    }
                    className="rounded border border-slate-300 px-2 py-1.5 text-xs"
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

                  <div className="flex items-center justify-end gap-2 text-xs">
                    <button type="button" onClick={() => moveItem(idx, -1)} className="px-1.5 py-1 border rounded">
                      ↑
                    </button>
                    <button type="button" onClick={() => moveItem(idx, 1)} className="px-1.5 py-1 border rounded">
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
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
