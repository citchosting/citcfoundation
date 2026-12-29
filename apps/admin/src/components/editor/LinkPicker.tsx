import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api.js';

interface TargetsResponse {
  data: {
    targets: {
      pages: Array<{ id: string; title: string; slug: string; status: string }>;
      programs: Array<{ id: string; title: string; slug: string; status: string }>;
      albums: Array<{ id: string; title: string; slug: string; status: string }>;
      posts: Array<{ id: string; title: string; slug: string; status: string }>;
    };
  };
}

export function LinkPicker({
  label = 'Link Destination',
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const targetsQuery = useQuery({
    queryKey: ['admin-link-targets'],
    queryFn: () => apiFetch<TargetsResponse>('/api/v1/admin/menus'),
    staleTime: 30_000,
  });

  const targets = targetsQuery.data?.data.targets;
  const presets: Array<{ label: string; url: string }> = [
    { label: 'Home (/)', url: '/' },
    { label: 'Gallery (/gallery)', url: '/gallery' },
    ...(targets?.pages.map((p) => ({
      label: `Page: ${p.title}`,
      url: p.slug === 'home' ? '/' : `/${p.slug}`,
    })) ?? []),
    ...(targets?.programs.map((p) => ({
      label: `Program: ${p.title}`,
      url: `/programs/${p.slug}`,
    })) ?? []),
    ...(targets?.albums.map((a) => ({
      label: `Album: ${a.title}`,
      url: `/gallery/${a.slug}`,
    })) ?? []),
    ...(targets?.posts.map((p) => ({
      label: `News: ${p.title}`,
      url: `/news/${p.slug}`,
    })) ?? []),
  ];

  const isPreset = presets.some((p) => p.url === value);

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      <select
        value={isPreset ? value : '__custom__'}
        onChange={(e) => {
          if (e.target.value !== '__custom__') onChange(e.target.value);
        }}
        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
      >
        <option value="__custom__">Custom or external URL</option>
        {presets.map((p) => (
          <option key={p.url} value={p.url}>
            {p.label}
          </option>
        ))}
      </select>
      <input
        type="text"
        placeholder="/about or https://..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
      />
    </div>
  );
}
