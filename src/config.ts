// Default configuration. The Settings page (Тохиргоо) can override every value;
// overrides are stored in localStorage. Components must read these via
// useSettings() – never hardcode them.
//
// Tariff and CO₂ factor default to the digital twin's values
// (simulation/num_building_8_power_consumption.ipynb), so the dashboard and the
// notebook give the same numbers.

import { AVG_ROOM_LIGHT_WATTS, NIGHT_PC_WATTS } from './lib/simulation';
import { twin } from './lib/twin';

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
  /** End of the working day; light on after this counts as "after hours". */
  workEndHour: number;
  /** Power of the lights watched by one light sensor, watts. */
  lightWattsPerSensor: number;
  /** Nights per month counted in the savings calculator. */
  nightsPerMonth: number;
  /** CO₂ absorbed by one tree per year, kg. */
  kgCo2PerTreePerYear: number;
}

export const DEFAULT_CONFIG: AppConfig = {
  // From the digital twin notebook (280 ₮/kWh).
  tariffMntPerKwh: twin.meta.tariffMntPerKwh,
  // From the digital twin notebook (0.824 kg CO₂e/kWh). Cite the source in the report.
  emissionFactorKgPerKwh: twin.meta.co2FactorKgPerKwh,
  // From the simulation: twin PC power (345 W) × share of equipment left on at night.
  idlePcWatts: NIGHT_PC_WATTS,
  reductionTargetPct: 10,
  workStartHour: 8,
  workEndHour: 18,
  // From the twin: average light power of a room (lights × 15 W). Only used for
  // sensor rooms whose light count is missing in the equipment CSV (e.g. 8-201).
  lightWattsPerSensor: AVG_ROOM_LIGHT_WATTS,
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
    help: 'Анхдагч утга нь дижитал ихрийн загвараас (280 ₮).',
  },
  {
    key: 'emissionFactorKgPerKwh',
    label: 'CO₂ ялгаруулалтын коэффициент',
    unit: 'кг CO₂/кВт·ц',
    min: 0,
    max: 3,
    step: 0.001,
    help: 'Анхдагч утга нь дижитал ихрийн загвараас (0.824). Тайланд эх сурвалжийг иш татна.',
  },
  {
    key: 'idlePcWatts',
    label: 'Шөнө асаалттай компьютерын дундаж чадал',
    unit: 'Вт',
    min: 0,
    max: 500,
    step: 1,
    help: 'Симуляцаас: компьютерын чадал (345 Вт) × шөнө асаалттай үлддэг хувь.',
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
    key: 'workEndHour',
    label: 'Ажлын өдөр дуусах цаг',
    unit: 'цаг',
    min: 12,
    max: 24,
    step: 0.5,
    help: 'Үүнээс хойш гэрэл асаалттай бол «ажлын бус цаг» гэж тооцно.',
  },
  {
    key: 'lightWattsPerSensor',
    label: 'Өрөөний гэрлийн дундаж чадал',
    unit: 'Вт',
    min: 0,
    max: 5000,
    step: 1,
    help: 'Дижитал ихрээс. Гэрлийн тоо нь бүртгэгдээгүй мэдрэгчтэй өрөөнд ашиглана (8-201).',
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
