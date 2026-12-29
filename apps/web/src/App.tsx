import { useQuery } from '@tanstack/react-query';

export function App() {
  const { data } = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const res = await fetch('/api/v1/health');
      return res.json();
    },
  });

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-16">
      <h1 className="text-4xl font-bold tracking-tight text-[var(--color-ink)]">
        CITC Foundation
      </h1>
      <p className="mt-4 text-lg text-[var(--color-ink)]/80">
        [Placeholder: Website foundation initialized.]
      </p>
      <div className="mt-8 inline-flex items-center gap-2 rounded-md bg-[var(--color-mist)] px-4 py-2 text-sm">
        <span>API Status:</span>
        <strong className="text-[var(--color-leaf)]">
          {data?.data?.status === 'ok' ? 'Connected' : 'Checking...'}
        </strong>
      </div>
    </main>
  );
}
