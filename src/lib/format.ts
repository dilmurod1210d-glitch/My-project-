// Number & date formatting. Thousands separator: space (1 250 000), decimal: comma.
export const TZ = 'Asia/Tashkent';
const NBSP = ' ';

function group(intPart: string) {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** Format a number with fixed decimals. */
export function fmtFixed(v: number | string | null | undefined, digits: number): string {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'string' ? Number(v) : v;
  if (!isFinite(n)) return '—';
  const neg = n < 0;
  const [i, d] = Math.abs(n).toFixed(digits).split('.');
  return (neg ? '−' : '') + group(i) + (d ? ',' + d : '');
}

/** Quantity: up to 3 decimals, trailing zeros removed (12,5 / 1 250 000). */
export function fmtQty(v: number | string | null | undefined): string {
  const s = fmtFixed(v, 3);
  return s.includes(',') ? s.replace(/,?0+$/, '') : s;
}

/** Money in so'm: always 2 decimals. */
export function fmtMoney(v: number | string | null | undefined): string {
  return fmtFixed(v, 2);
}

/** Unit price: 2–4 decimals (0,0025 / 12 500,00). */
export function fmtPrice(v: number | string | null | undefined): string {
  const s = fmtFixed(v, 4);
  return s.includes(',') ? s.replace(/0{1,2}$/, '') : s;
}

export function fmtPct(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  return fmtFixed(v, digits) + '%';
}

/** Parse what a user typed: "1 250,5" / "1250.5" → 1250.5 */
export function parseNum(s: string): number | null {
  const t = s.replace(/[\s ]/g, '').replace(',', '.');
  if (t === '' || t === '-' || t === '.') return null;
  const n = Number(t);
  return isFinite(n) ? n : null;
}

export const round3 = (n: number) => Math.round(n * 1000) / 1000;
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const num = (v: unknown) => (v === null || v === undefined || v === '' ? 0 : Number(v));

/** ISO 'YYYY-MM-DD' → 'DD.MM.YYYY' (no time zone shifting). */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}.${m}.${y}`;
}

/** Timestamp → 'DD.MM.YYYY HH:MM' in Tashkent time. */
export function fmtDateTime(ts: string | null | undefined): string {
  if (!ts) return '—';
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(ts));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('day')}.${g('month')}.${g('year')} ${g('hour')}:${g('minute')}`;
}

/** Today's date in Tashkent as ISO. */
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function addMonthsISO(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export function monthStartISO(): string {
  return todayISO().slice(0, 8) + '01';
}

/** 'DD.MM.YYYY' → ISO or null */
export function parseDate(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const [, d, mo, y] = m;
  const iso = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const dt = new Date(iso + 'T00:00:00Z');
  return isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== iso ? null : iso;
}

export function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const a = new Date(todayISO() + 'T00:00:00Z').getTime();
  const b = new Date(iso + 'T00:00:00Z').getTime();
  return Math.round((b - a) / 86400000);
}
