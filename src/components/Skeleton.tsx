export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`rounded-lg bg-surface-2 ${className}`} aria-hidden="true" />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Ачаалж байна">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-80" />
      <span className="sr-only">Ачаалж байна…</span>
    </div>
  );
}
