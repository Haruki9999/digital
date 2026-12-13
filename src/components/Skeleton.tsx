export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`rounded-xl bg-surface-2 ${className}`} aria-hidden="true" />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Ачаалж байна">
      <div className="grid gap-4 lg:grid-cols-4">
        <Skeleton className="h-44 lg:col-span-2" />
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
      <Skeleton className="h-96" />
      <span className="sr-only">Ачаалж байна…</span>
    </div>
  );
}
