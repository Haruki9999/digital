// Default configuration. The Settings page (Тохиргоо) can override every value;
// overrides are stored in localStorage. Components must read these via
// useSettings() – never hardcode them.

export interface AppConfig {
  /** Electricity tariff, ₮ per kWh. */
  tariffMntPerKwh: number;
  /** Grid emission factor, kg CO₂ per kWh. */
  emissionFactorKgPerKwh: number;
  /** Power draw of one idle PC left on, watts. */
  idlePcWatts: number;
  /** Semester consumption reduction target, %. */
  reductionTargetPct: number;
  /** Hour when PCs are switched on again in the morning (savings calculator). */
  workStartHour: number;
  /** Nights per month counted in the savings calculator. */
  nightsPerMonth: number;
  /** CO₂ absorbed by one tree per year, kg. */
  kgCo2PerTreePerYear: number;
}

export const DEFAULT_CONFIG: AppConfig = {
  // PLACEHOLDER – тохируулах шаардлагатай: replace with the university's actual contract tariff.
  tariffMntPerKwh: 250,
  // PLACEHOLDER – албан эх сурвалжаас шалгах: Mongolian central grid (coal-heavy) factor,
  // must be checked against an official source (e.g. Energy Regulatory Commission / UNFCCC data).
  emissionFactorKgPerKwh: 0.9,
  idlePcWatts: 60,
  reductionTargetPct: 10,
  workStartHour: 8,
  nightsPerMonth: 30,
  // PLACEHOLDER – эх сурвалж иш татах: commonly quoted ≈ 22 kg CO₂ per mature tree per year;
  // the value used in the report must be cited.
  kgCo2PerTreePerYear: 22,
};

export interface ConfigField {
  key: keyof AppConfig;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** Warning shown while the value is still the placeholder default. */
  placeholderNote?: string;
  help?: string;
}

export const CONFIG_FIELDS: ConfigField[] = [
  {
    key: 'tariffMntPerKwh',
    label: 'Цахилгааны тариф',
    unit: '₮/кВт·ц',
    min: 0,
    max: 5000,
    step: 0.01,
    placeholderNote: 'тохируулах шаардлагатай',
    help: 'Их сургуулийн гэрээнд заасан 1 кВт·ц-ийн үнэ.',
  },
  {
    key: 'emissionFactorKgPerKwh',
    label: 'CO₂ ялгаруулалтын коэффициент',
    unit: 'кг CO₂/кВт·ц',
    min: 0,
    max: 3,
    step: 0.001,
    placeholderNote: 'албан эх сурвалжаас шалгах',
    help: 'Төвийн эрчим хүчний системийн 1 кВт·ц-д ногдох CO₂.',
  },
  {
    key: 'idlePcWatts',
    label: 'Сул зогсож буй компьютерын чадал',
    unit: 'Вт',
    min: 0,
    max: 500,
    step: 1,
    help: 'Асаалттай боловч ашиглагдаагүй үеийн дундаж чадал.',
  },
  {
    key: 'reductionTargetPct',
    label: 'Улирлын хэмнэлтийн зорилт',
    unit: '%',
    min: 0,
    max: 100,
    step: 0.5,
    help: 'Өмнөх оны мөн үетэй харьцуулахад бууруулах хувь.',
  },
  {
    key: 'workStartHour',
    label: 'Ажлын өдөр эхлэх цаг',
    unit: 'цаг',
    min: 0,
    max: 12,
    step: 0.5,
    help: 'Компьютерыг өглөө асаах цаг (хэмнэлтийн тооцоонд).',
  },
  {
    key: 'nightsPerMonth',
    label: 'Сард тооцох шөнийн тоо',
    unit: 'шөнө',
    min: 0,
    max: 31,
    step: 1,
    help: 'Хэмнэлтийн тооцоонд сард хэдэн шөнө унтраахыг тооцох.',
  },
  {
    key: 'kgCo2PerTreePerYear',
    label: 'Нэг модны жилд шингээх CO₂',
    unit: 'кг/жил',
    min: 0.1,
    max: 100,
    step: 0.1,
    placeholderNote: 'эх сурвалж иш татах',
    help: 'Хэмнэлтийг модоор илэрхийлэхэд ашиглана.',
  },
];
