export function ErrorState({ error, onRetry }: { error?: Error; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-bad bg-bad-soft p-5">
      <p className="font-semibold text-bad-ink">⚠ Өгөгдөл ачаалахад алдаа гарлаа</p>
      <p className="mt-1 text-sm text-muted">
        Сервертэй холбогдож чадсангүй эсвэл хариу буруу байна.
        {error?.message && <span className="block font-mono text-xs">{error.message}</span>}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 rounded-lg bg-surface px-3 py-1.5 text-sm font-medium ring-1 ring-line hover:bg-surface-2"
        >
          Дахин оролдох
        </button>
      )}
    </div>
  );
}
