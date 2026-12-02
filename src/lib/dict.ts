// All user-facing labels (Uzbek, Cyrillic) for database codes.
export type Opt = { value: string; label: string };
const opts = (o: Record<string, string>): Opt[] => Object.entries(o).map(([value, label]) => ({ value, label }));

export const MATERIAL_TYPES: Record<string, string> = {
  api: 'Фаол субстанция (API)',
  excipient: 'Ёрдамчи модда',
  primary_pack: 'Бирламчи қадоқ',
  secondary_pack: 'Иккиламчи қадоқ',
};
export const UNITS: Record<string, string> = {
  kg: 'кг', g: 'г', L: 'л', mL: 'мл', pcs: 'дона', m: 'м', roll: 'рулон',
};
export const UNIT_DIM: Record<string, string> = {
  kg: 'mass', g: 'mass', L: 'volume', mL: 'volume', pcs: 'count', m: 'length', roll: 'roll',
};
export const UNIT_FACTOR: Record<string, number> = { kg: 1000, g: 1, L: 1000, mL: 1, pcs: 1, m: 1, roll: 1 };

export const PRODUCT_UNITS: Record<string, string> = { box: 'қути', pcs: 'дона' };
export const DOSAGE_FORMS: Record<string, string> = {
  tablet: 'Таблетка', capsule: 'Капсула', sachet: 'Саше (кукун)',
  suppository: 'Суппозиторий (шамча)', syrup: 'Сироп', spray: 'Спрей',
};
export const CATEGORIES: Record<string, string> = { medicine: 'Дори воситаси', supplement: 'БАД' };
export const CUSTOMER_TYPES: Record<string, string> = {
  dealer: 'Дилер', pharmacy: 'Дорихона', distributor: 'Дистрибьютор',
  employee: 'Ходим / савдо вакили', other: 'Бошқа',
};
export const ROLES: Record<string, string> = {
  admin: 'Администратор', technologist: 'Технолог', warehouse: 'Омборчи',
  qc: 'Сифат назорати (QC)', production: 'Ишлаб чиқариш', sales: 'Савдо бўлими', viewer: 'Фақат кўриш',
};
export const LOT_STATUS: Record<string, string> = {
  quarantine: 'Карантинда', approved: 'Тасдиқланган', rejected: 'Рад этилган',
  returned: 'Қайтарилган', cancelled: 'Бекор қилинган',
};
export const BATCH_STATUS: Record<string, string> = {
  planned: 'Режада', in_progress: 'Ишлаб чиқарилмоқда', completed: 'QC кутмоқда',
  released: 'Сотувга рухсат', rejected: 'Рад этилган', cancelled: 'Бекор қилинган',
};
export const LOCATION_KINDS: Record<string, string> = {
  raw: 'Хомашё омбори', quarantine: 'Карантин', finished: 'Тайёр маҳсулот', rejected: 'Брак / рад этилган', other: 'Бошқа',
};
export const CURRENCIES: Record<string, string> = { UZS: "сўм (UZS)", USD: 'АҚШ доллари (USD)', EUR: 'Евро (EUR)' };
export const DOC_TYPES: Record<string, string> = {
  inbound: 'Кирим', inbound_cancel: 'Кирим бекор', qc_transfer: 'Сифат назорати', return_supplier: 'Етказиб берувчига қайтарилди',
  production_issue: 'Ишлаб чиқаришга берилди', production_return: 'Ишлаб чиқаришдан қайтди',
  production_output: 'Ишлаб чиқарилди', shipment: 'Жўнатилди', shipment_cancel: 'Жўнатиш бекор',
  adjustment: 'Инвентар тузатиш', transfer: 'Кўчириш',
};

export const o = {
  materialTypes: opts(MATERIAL_TYPES),
  units: opts(UNITS),
  productUnits: opts(PRODUCT_UNITS),
  dosageForms: opts(DOSAGE_FORMS),
  categories: opts(CATEGORIES),
  customerTypes: opts(CUSTOMER_TYPES),
  roles: opts(ROLES),
  currencies: opts(CURRENCIES),
  locationKinds: opts(LOCATION_KINDS),
};

export const unitLabel = (u: string | null | undefined) => (u ? UNITS[u] ?? PRODUCT_UNITS[u] ?? u : '');

/** Units a material can be received in, given its stock unit. */
export function compatibleUnits(unit: string, rollLength?: number | null): string[] {
  const dim = UNIT_DIM[unit];
  const list = Object.keys(UNITS).filter((u) => UNIT_DIM[u] === dim);
  if ((unit === 'm' || unit === 'roll') && rollLength) return ['m', 'roll'];
  return list;
}

export function convertQty(qty: number, from: string, to: string, rollLength?: number | null): number | null {
  if (from === to) return qty;
  if ((from === 'roll' && to === 'm') || (from === 'm' && to === 'roll')) {
    if (!rollLength) return null;
    return from === 'roll' ? qty * rollLength : qty / rollLength;
  }
  if (UNIT_DIM[from] !== UNIT_DIM[to]) return null;
  return (qty * UNIT_FACTOR[from]) / UNIT_FACTOR[to];
}
