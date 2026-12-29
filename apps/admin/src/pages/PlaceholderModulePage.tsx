export function PlaceholderModulePage({ title }: { title: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-bold text-[#14213D]">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">
        This module will be implemented in an upcoming build phase.
      </p>
    </div>
  );
}
