import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';

interface FormSchemaResponse {
  data: {
    key: string;
    title: string;
    description: string;
    consentText: string;
    fields: Array<{ name: string; label: string; type: 'text' | 'email' | 'tel' | 'textarea'; required: boolean }>;
  };
}

export function PublicForm({ formKey }: { formKey: string }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState('');
  const [consented, setConsented] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['public-form', formKey],
    queryFn: async () => {
      const res = await fetch(`/api/v1/public/forms/${encodeURIComponent(formKey)}`);
      if (!res.ok) throw new Error('Form not found');
      return (await res.json()) as FormSchemaResponse;
    },
  });

  if (isLoading) return <p className="text-sm opacity-70">Loading form...</p>;
  if (!data?.data) return <p className="text-sm opacity-70">Form unavailable.</p>;

  const form = data.data;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consented) {
      setError('Please confirm consent before submitting.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/public/forms/${encodeURIComponent(formKey)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, _hp: honeypot }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message || 'Submission failed');
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        Thank you for reaching out. Your submission has been received.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && (
        <div role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Honeypot field hidden from human users */}
      <div className="hidden" aria-hidden="true">
        <label>
          Leave blank
          <input type="text" tabIndex={-1} value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
        </label>
      </div>

      {form.fields.map((f) => (
        <div key={f.name}>
          <label htmlFor={`form-${formKey}-${f.name}`} className="block text-xs font-semibold">
            {f.label} {f.required && <span className="text-red-600">*</span>}
          </label>
          {f.type === 'textarea' ? (
            <textarea
              id={`form-${formKey}-${f.name}`}
              rows={2}
              required={f.required}
              value={values[f.name] ?? ''}
              onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              className="mt-1 w-full rounded-md border border-black/20 bg-white px-3 py-1.5 text-sm text-[var(--color-ink)]"
            />
          ) : (
            <input
              id={`form-${formKey}-${f.name}`}
              type={f.type}
              required={f.required}
              value={values[f.name] ?? ''}
              onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              className="mt-1 w-full rounded-md border border-black/20 bg-white px-3 py-1.5 text-sm text-[var(--color-ink)]"
            />
          )}
        </div>
      ))}

      <label className="flex items-start gap-2 text-xs">
        <input
          type="checkbox"
          checked={consented}
          onChange={(e) => setConsented(e.target.checked)}
          className="mt-0.5"
        />
        <span>{form.consentText}</span>
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-[var(--color-leaf)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
      >
        {submitting ? 'Submitting...' : 'Submit'}
      </button>
    </form>
  );
}
