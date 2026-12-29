import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BLOCK_FIELD_SCHEMAS,
  BlockSchema,
  type Block,
  type FieldDef,
} from '@citcf/shared';
import { apiFetch } from '../../lib/api.js';
import { TiptapEditor } from '../TiptapEditor.js';
import { MediaPickerField } from './MediaPickerModal.js';
import { LinkPicker } from './LinkPicker.js';

const BACKGROUND_SWATCHES: Array<{ value: Block['settings']['background']; label: string; color: string }> = [
  { value: 'white', label: 'White', color: '#FFFFFF' },
  { value: 'primary', label: 'Primary (Blue)', color: '#14213D' },
  { value: 'cream', label: 'Page Base', color: '#FFFFFF' },
  { value: 'pink', label: 'Pink', color: '#F5A9C0' },
  { value: 'butter', label: 'Butter', color: '#FFE494' },
  { value: 'coral', label: 'Coral', color: '#F98E75' },
  { value: 'mist', label: 'Mist', color: '#EEF4F1' },
  { value: 'ink', label: 'Ink', color: '#14213D' },
  { value: 'leaf', label: 'Leaf', color: '#1F6F4A' },
];

function ContentPickerField({
  label,
  resource,
  value,
  onChange,
}: {
  label: string;
  resource: 'programs' | 'posts' | 'albums' | 'categories' | 'campaigns';
  value: string | null | undefined;
  onChange: (val: string | null) => void;
}) {
  const endpoint =
    resource === 'albums'
      ? '/api/v1/admin/albums'
      : resource === 'campaigns'
        ? '/api/v1/admin/campaigns'
        : `/api/v1/admin/content/${resource}`;

  const { data } = useQuery({
    queryKey: ['admin-content-picker', resource],
    queryFn: () => apiFetch<{ data: Array<{ id: string; title?: string; name?: string }> }>(endpoint),
    staleTime: 30_000,
  });

  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-slate-700">{label}</label>
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
      >
        <option value="">All / Latest</option>
        {data?.data.map((item) => (
          <option key={item.id} value={item.id}>
            {item.title ?? item.name ?? 'Untitled'}
          </option>
        ))}
      </select>
    </div>
  );
}

function RepeaterField({
  field,
  items,
  onChange,
}: {
  field: Extract<FieldDef, { kind: 'repeater' }>;
  items: Array<Record<string, unknown>>;
  onChange: (next: Array<Record<string, unknown>>) => void;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const addItem = () => {
    if (field.maxItems && items.length >= field.maxItems) return;
    const blank: Record<string, unknown> = {};
    for (const sub of field.fields) {
      if (sub.kind === 'toggle') blank[sub.name] = false;
      else if (sub.kind === 'number') blank[sub.name] = sub.min ?? 1;
      else if (sub.kind === 'image' || sub.kind === 'content_picker') blank[sub.name] = null;
      else if (sub.kind === 'button') blank[sub.name] = undefined;
      else blank[sub.name] = '';
    }
    onChange([...items, blank]);
    setOpenIndex(items.length);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    if (moved) copy.splice(target, 0, moved);
    onChange(copy);
    setOpenIndex(target);
  };

  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">
          {field.label} ({items.length})
        </span>
        <button
          type="button"
          onClick={addItem}
          disabled={Boolean(field.maxItems && items.length >= field.maxItems)}
          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#1F6F4A] hover:bg-slate-50 disabled:opacity-50"
        >
          + Add Item
        </button>
      </div>

      {items.map((item, idx) => {
        const isOpen = openIndex === idx;
        const summary = String(item[field.itemLabelField] ?? '').trim() || `Item ${idx + 1}`;
        return (
          <div key={idx} className="rounded border border-slate-200 bg-white">
            <div className="flex items-center justify-between px-3 py-2 text-xs">
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex-1 truncate text-left font-medium text-slate-800"
              >
                {isOpen ? '▾' : '▸'} {summary}
              </button>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => moveItem(idx, -1)} className="px-1 text-slate-500">
                  ↑
                </button>
                <button type="button" onClick={() => moveItem(idx, 1)} className="px-1 text-slate-500">
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => onChange([...items, structuredClone(item)])}
                  className="text-slate-500 hover:underline"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, i) => i !== idx))}
                  className="text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>

            {isOpen && (
              <div className="space-y-3 border-t border-slate-100 p-3">
                {field.fields.map((sub) => (
                  <FieldControl
                    key={sub.name}
                    field={sub}
                    value={item[sub.name]}
                    onChange={(val) => {
                      const next = items.map((row, i) =>
                        i === idx ? { ...row, [sub.name]: val } : row,
                      );
                      onChange(next);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function FieldControl({
  field,
  value,
  error,
  onChange,
}: {
  field: FieldDef;
  value: unknown;
  error?: string;
  onChange: (val: unknown) => void;
}) {
  switch (field.kind) {
    case 'text': {
      const str = typeof value === 'string' ? value : '';
      return (
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <label className="font-medium text-slate-700">{field.label}</label>
            {field.maxLength && (
              <span className="text-[11px] text-slate-400">
                {str.length}/{field.maxLength}
              </span>
            )}
          </div>
          <input
            type="text"
            value={str}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      );
    }

    case 'textarea': {
      const str = typeof value === 'string' ? value : '';
      return (
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <label className="font-medium text-slate-700">{field.label}</label>
            {field.maxLength && (
              <span className="text-[11px] text-slate-400">
                {str.length}/{field.maxLength}
              </span>
            )}
          </div>
          <textarea
            rows={3}
            value={str}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      );
    }

    case 'rich_text':
      return (
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-700">{field.label}</label>
          <TiptapEditor value={typeof value === 'string' ? value : ''} onChange={onChange} />
        </div>
      );

    case 'image':
      return (
        <MediaPickerField
          label={field.label}
          accept={field.accept}
          help={field.help}
          value={typeof value === 'string' ? value : null}
          onChange={onChange}
        />
      );

    case 'link':
      return (
        <LinkPicker
          label={field.label}
          value={typeof value === 'string' ? value : ''}
          onChange={onChange}
        />
      );

    case 'button': {
      const btn = (value as { label?: string; url?: string } | undefined) ?? undefined;
      return (
        <div className="space-y-2 rounded border border-slate-200 p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">{field.label}</span>
            {field.optional && btn && (
              <button
                type="button"
                onClick={() => onChange(undefined)}
                className="text-[11px] text-red-600 hover:underline"
              >
                Remove button
              </button>
            )}
          </div>
          {!btn && field.optional ? (
            <button
              type="button"
              onClick={() => onChange({ label: 'Learn More', url: '/' })}
              className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
            >
              + Add {field.label}
            </button>
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Button label"
                value={btn?.label ?? ''}
                onChange={(e) => onChange({ label: e.target.value, url: btn?.url ?? '/' })}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <LinkPicker
                label="Button destination"
                value={btn?.url ?? ''}
                onChange={(url) => onChange({ label: btn?.label ?? 'Learn More', url })}
              />
            </div>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      );
    }

    case 'choice':
      return (
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-700">{field.label}</label>
          <select
            value={String(value ?? field.options[0]?.value ?? '')}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            {field.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );

    case 'toggle':
      return (
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span>{field.label}</span>
        </label>
      );

    case 'number':
      return (
        <div className="space-y-1">
          <label className="block text-xs font-medium text-slate-700">{field.label}</label>
          <input
            type="number"
            min={field.min}
            max={field.max}
            value={typeof value === 'number' ? value : field.min ?? 1}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-28 rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
      );

    case 'content_picker':
      return (
        <ContentPickerField
          label={field.label}
          resource={field.resource}
          value={typeof value === 'string' ? value : null}
          onChange={onChange}
        />
      );

    case 'repeater':
      return (
        <RepeaterField
          field={field}
          items={Array.isArray(value) ? (value as Array<Record<string, unknown>>) : []}
          onChange={onChange}
        />
      );
  }
}

export function SchemaBlockForm({
  block,
  onChange,
}: {
  block: Block;
  onChange: (next: Block) => void;
}) {
  const meta = BLOCK_FIELD_SCHEMAS[block.type];

  // Friendly fallback for unknown or legacy invalid blocks (preserves data)
  if (!meta) {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <p className="font-semibold">Unknown block type: “{String((block as { type?: unknown }).type)}”</p>
        <p className="mt-1">
          Its saved content is preserved safely. You can keep, hide, or remove this block.
        </p>
      </div>
    );
  }

  const parsed = BlockSchema.safeParse(block);
  const fieldErrors: Record<string, string> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[issue.path.length - 1] ?? '');
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
  }

  const data = (block.data ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h3 className="text-sm font-semibold text-[#14213D]">{meta.label}</h3>
        <p className="text-xs text-slate-500">{meta.description}</p>
      </div>

      {/* Block fields */}
      <div className="space-y-4">
        {meta.fields.map((field) => (
          <FieldControl
            key={field.name}
            field={field}
            value={data[field.name]}
            error={fieldErrors[field.name]}
            onChange={(val) =>
              onChange({
                ...block,
                data: { ...data, [field.name]: val },
              } as Block)
            }
          />
        ))}
      </div>

      {/* Section Appearance Settings */}
      <div className="space-y-3 border-t border-slate-200 pt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Section Appearance
        </p>

        <div>
          <span className="block text-xs font-medium text-slate-700">Background</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {BACKGROUND_SWATCHES.map((sw) => (
              <button
                key={sw.value}
                type="button"
                onClick={() =>
                  onChange({
                    ...block,
                    settings: { ...block.settings, background: sw.value },
                  })
                }
                className={`flex items-center gap-1.5 rounded border px-2 py-1 text-xs ${
                  block.settings.background === sw.value
                    ? 'border-[#1F6F4A] ring-1 ring-[#1F6F4A]'
                    : 'border-slate-300'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/20"
                  style={{ backgroundColor: sw.color }}
                />
                <span>{sw.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Spacing</label>
            <select
              value={block.settings.spacing}
              onChange={(e) =>
                onChange({
                  ...block,
                  settings: {
                    ...block.settings,
                    spacing: e.target.value as Block['settings']['spacing'],
                  },
                })
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="compact">Compact</option>
              <option value="normal">Normal</option>
              <option value="spacious">Spacious</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Alignment</label>
            <select
              value={block.settings.alignment}
              onChange={(e) =>
                onChange({
                  ...block,
                  settings: {
                    ...block.settings,
                    alignment: e.target.value as Block['settings']['alignment'],
                  },
                })
              }
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
