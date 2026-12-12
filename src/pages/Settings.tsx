import { useState, type FormEvent } from 'react';
import { isMock } from '../api/client';
import { Card } from '../components/Card';
import { PageHeader } from '../components/PageHeader';
import { CONFIG_FIELDS, DEFAULT_CONFIG, type AppConfig } from '../config';
import { useSettings } from '../context/SettingsContext';
import { fmtNum } from '../lib/format';

export default function Settings() {
  const { config, update, reset, isDefault } = useSettings();
  // Local draft so the user can type freely; saved on submit.
  const [draft, setDraft] = useState<Record<keyof AppConfig, string>>(
    () => Object.fromEntries(CONFIG_FIELDS.map((f) => [f.key, String(config[f.key])])) as Record<keyof AppConfig, string>,
  );
  const [saved, setSaved] = useState(false);

  const errors = Object.fromEntries(
    CONFIG_FIELDS.map((f) => {
      const v = Number(draft[f.key]);
      const bad = draft[f.key].trim() === '' || !Number.isFinite(v) || v < f.min || v > f.max;
      return [f.key, bad ? `${fmtNum(f.min)} – ${fmtNum(f.max)} хооронд тоо оруулна уу` : ''];
    }),
  ) as Record<keyof AppConfig, string>;
  const hasErrors = Object.values(errors).some(Boolean);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (hasErrors) return;
    update(Object.fromEntries(CONFIG_FIELDS.map((f) => [f.key, Number(draft[f.key])])) as Partial<AppConfig>);
    setSaved(true);
  };

  const onReset = () => {
    reset();
    setDraft(Object.fromEntries(CONFIG_FIELDS.map((f) => [f.key, String(DEFAULT_CONFIG[f.key])])) as Record<keyof AppConfig, string>);
    setSaved(false);
  };

  return (
    <>
      <PageHeader
        title="Тохиргоо"
        intro="Тооцоонд ашиглах утгууд. Энэ хөтөч дээр хадгалагдана (localStorage)."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {CONFIG_FIELDS.map((f) => {
              const id = `cfg-${f.key}`;
              const showPlaceholder = f.placeholderNote && isDefault(f.key);
              return (
                <div key={f.key}>
                  <label htmlFor={id} className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {f.label}
                    {showPlaceholder && (
                      <span className="rounded bg-warn-soft px-1.5 py-0.5 text-xs font-normal text-warn-ink">
                        ⚠ түр утга — {f.placeholderNote}
                      </span>
                    )}
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      id={id}
                      type="number"
                      inputMode="decimal"
                      step={f.step}
                      min={f.min}
                      max={f.max}
                      value={draft[f.key]}
                      onChange={(e) => {
                        setDraft((d) => ({ ...d, [f.key]: e.target.value }));
                        setSaved(false);
                      }}
                      aria-invalid={!!errors[f.key]}
                      aria-describedby={`${id}-help`}
                      className={`tabular w-40 rounded-lg border bg-surface px-2 py-2 ${errors[f.key] ? 'border-bad' : 'border-line'}`}
                    />
                    <span className="text-sm text-muted">{f.unit}</span>
                  </div>
                  <p id={`${id}-help`} className={`mt-1 text-xs ${errors[f.key] ? 'text-bad-ink' : 'text-muted'}`}>
                    {errors[f.key] || f.help}
                  </p>
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <button
                type="submit"
                disabled={hasErrors}
                className="rounded-lg bg-good px-4 py-2 font-medium text-white disabled:opacity-50"
              >
                Хадгалах
              </button>
              <button type="button" onClick={onReset} className="rounded-lg border border-line px-4 py-2">
                Анхны утга руу буцаах
              </button>
              {saved && (
                <span className="text-sm text-good-ink" role="status">
                  ✓ Хадгалагдлаа
                </span>
              )}
            </div>
          </form>
        </Card>

        <Card title="Өгөгдлийн эх сурвалж">
          <p className="text-sm">
            {isMock ? (
              <>
                Одоо <strong>туршилтын (mock) өгөгдөл</strong> ашиглаж байна. Бодит серверт холбохдоо төслийн үндсэн хавтаст{' '}
                <code className="rounded bg-surface-2 px-1">.env</code> файл үүсгээд{' '}
                <code className="rounded bg-surface-2 px-1">VITE_API_URL=https://…</code> гэж бичиж, дахин build хийнэ.
              </>
            ) : (
              <>Бодит API-тай холбогдсон.</>
            )}
          </p>
          <p className="mt-2 text-sm text-muted">API-ийн тодорхойлолт: төслийн API.md файл.</p>
        </Card>
      </div>
    </>
  );
}
