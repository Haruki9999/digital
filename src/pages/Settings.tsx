import { useState, type FormEvent } from 'react';
import { isMock } from '../api/client';
import { Card } from '../components/Card';
import { Icon, IconTile, type IconName } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { CONFIG_FIELDS, DEFAULT_CONFIG, type AppConfig, type ConfigField } from '../config';
import { useSettings } from '../context/SettingsContext';
import { fmtNum } from '../lib/format';

type Draft = Record<keyof AppConfig, string>;

const GROUPS: { title: string; icon: IconName; keys: (keyof AppConfig)[] }[] = [
  { title: 'Үнэ ба ялгарал', icon: 'coin', keys: ['tariffMntPerKwh', 'emissionFactorKgPerKwh', 'kgCo2PerTreePerYear'] },
  { title: 'Хэмнэлтийн тооцоо', icon: 'calculator', keys: ['idlePcWatts', 'workStartHour', 'workEndHour', 'nightsPerMonth'] },
  { title: 'Гэрлийн мэдрэгч', icon: 'bulb', keys: ['lightWattsPerSensor'] },
  { title: 'Зорилт', icon: 'target', keys: ['reductionTargetPct'] },
];

const toDraft = (cfg: AppConfig) =>
  Object.fromEntries(CONFIG_FIELDS.map((f) => [f.key, String(cfg[f.key])])) as Draft;

export default function Settings() {
  const { config, update, reset, isDefault } = useSettings();
  // Local draft so the user can type freely; saved on submit.
  const [draft, setDraft] = useState<Draft>(() => toDraft(config));
  const [saved, setSaved] = useState(false);

  const errors = Object.fromEntries(
    CONFIG_FIELDS.map((f) => {
      const v = Number(draft[f.key]);
      const bad = draft[f.key].trim() === '' || !Number.isFinite(v) || v < f.min || v > f.max;
      return [f.key, bad ? `${fmtNum(f.min)} – ${fmtNum(f.max)} хооронд тоо оруулна уу` : ''];
    }),
  ) as Draft;
  const hasErrors = Object.values(errors).some(Boolean);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (hasErrors) return;
    update(Object.fromEntries(CONFIG_FIELDS.map((f) => [f.key, Number(draft[f.key])])) as Partial<AppConfig>);
    setSaved(true);
  };

  const onReset = () => {
    reset();
    setDraft(toDraft(DEFAULT_CONFIG));
    setSaved(false);
  };

  const field = (f: ConfigField) => {
    const id = `cfg-${f.key}`;
    const placeholder = f.placeholderNote && isDefault(f.key);
    return (
      <div key={f.key} className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium">
          {f.label}
        </label>
        <div
          className={`mt-1.5 flex items-center rounded-lg border bg-surface focus-within:border-accent ${
            errors[f.key] ? 'border-bad' : 'border-line'
          }`}
        >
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
            className="tabular w-full min-w-0 bg-transparent px-3 py-2 outline-none"
          />
          <span className="pr-3 text-sm whitespace-nowrap text-muted">{f.unit}</span>
        </div>
        <p id={`${id}-help`} className={`mt-1.5 text-xs ${errors[f.key] ? 'text-bad-ink' : 'text-muted'}`}>
          {errors[f.key] ||
            (placeholder ? (
              <span className="inline-flex items-center gap-1 text-warn-ink">
                <Icon name="alert" size={13} /> Түр утга: {f.placeholderNote}
              </span>
            ) : (
              f.help
            ))}
        </p>
      </div>
    );
  };

  return (
    <>
      <PageHeader icon="sliders" title="Тохиргоо" intro="Тариф, CO₂ коэффициент, ажлын цаг зэрэг тооцоонд ашиглах утгууд. Энэ хөтөч дээр хадгалагдана." />
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Card>
          <form onSubmit={onSubmit} noValidate>
            {GROUPS.map((g, i) => (
              // Border sits on a wrapper: a <legend> is drawn on top of its fieldset's border.
              <div key={g.title} className={i > 0 ? 'mt-6 border-t border-line pt-6' : ''}>
                <fieldset>
                  <legend className="mb-4 flex items-center gap-2.5 text-sm font-semibold">
                    <IconTile name={g.icon} size="sm" />
                    {g.title}
                  </legend>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {g.keys.map((k) => field(CONFIG_FIELDS.find((f) => f.key === k)!))}
                  </div>
                </fieldset>
              </div>
            ))}
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-6">
              <button
                type="submit"
                disabled={hasErrors}
                className="brand-gradient brand-gradient-hover rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Хадгалах
              </button>
              <button
                type="button"
                onClick={onReset}
                className="rounded-lg px-4 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink"
              >
                Анхны утга руу буцаах
              </button>
              {saved && (
                <span className="inline-flex items-center gap-1 text-sm text-good-ink" role="status">
                  <Icon name="check" size={16} /> Хадгалагдлаа
                </span>
              )}
            </div>
          </form>
        </Card>

        <Card icon="wifi" title="Өгөгдлийн эх сурвалж" className="self-start">
          <p className="flex items-center gap-2 text-sm">
            <span className={`h-2 w-2 rounded-full ${isMock ? 'bg-warn' : 'bg-good'}`} aria-hidden="true" />
            {isMock ? 'Дижитал ихрийн симуляц' : 'Бодит тоолуурын API'}
          </p>
          {isMock && (
            <p className="mt-3 text-sm text-muted">
              кВт·ц хэрэглээг дижитал ихрийн загвараас (<code className="text-ink">simulation/</code>) тооцож байна.
              Бодит тоолуурын API бэлэн болоход <code className="text-ink">.env</code> файлд{' '}
              <code className="text-ink">VITE_API_URL=https://…</code> гэж бичиж, дахин эхлүүлнэ.
            </p>
          )}
          <p className="mt-3 text-sm text-muted">
            API-ийн тодорхойлолт: <code className="text-ink">API.md</code>
          </p>
        </Card>
      </div>
    </>
  );
}
