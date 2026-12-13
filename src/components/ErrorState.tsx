import { Icon } from './Icon';

export function ErrorState({ error, onRetry }: { error?: Error; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-line bg-surface p-5">
      <span className="text-bad-ink">
        <Icon name="alert" size={20} />
      </span>
      <div>
        <p className="font-medium">Өгөгдөл ачаалж чадсангүй</p>
        <p className="mt-1 text-sm text-muted">
          Сервертэй холбогдож чадсангүй эсвэл хариу буруу байна.
          {error?.message && <span className="mt-1 block font-mono text-xs">{error.message}</span>}
        </p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-3 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-surface-2"
          >
            Дахин оролдох
          </button>
        )}
      </div>
    </div>
  );
}
