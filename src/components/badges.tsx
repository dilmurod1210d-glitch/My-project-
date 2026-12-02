import { Badge, type BadgeColor } from './ui';
import { BATCH_STATUS, LOT_STATUS } from '../lib/dict';
import { daysUntil, fmtDate } from '../lib/format';

const LOT_COLOR: Record<string, BadgeColor> = {
  quarantine: 'amber', approved: 'green', rejected: 'red', returned: 'gray', cancelled: 'gray',
};
const BATCH_COLOR: Record<string, BadgeColor> = {
  planned: 'blue', in_progress: 'teal', completed: 'amber', released: 'green', rejected: 'red', cancelled: 'gray',
};

export const LotStatus = ({ s }: { s: string }) => <Badge color={LOT_COLOR[s]}>{LOT_STATUS[s] ?? s}</Badge>;
export const BatchStatus = ({ s }: { s: string }) => <Badge color={BATCH_COLOR[s]}>{BATCH_STATUS[s] ?? s}</Badge>;
export const DocStatus = ({ s }: { s: string }) =>
  s === 'cancelled' ? <Badge color="gray">Бекор қилинган</Badge> : <Badge color="green">Ўтказилган</Badge>;

/** Expiry date coloured: red when expired, amber when within `warnDays`. */
export function Expiry({ d, warnDays = 90 }: { d: string | null | undefined; warnDays?: number }) {
  if (!d) return <span className="text-slate-400">—</span>;
  const left = daysUntil(d)!;
  if (left <= 0) return <span className="num font-semibold text-red-700">{fmtDate(d)} (ўтган)</span>;
  if (left <= warnDays) return <span className="num font-semibold text-amber-700">{fmtDate(d)} ({left} кун)</span>;
  return <span className="num">{fmtDate(d)}</span>;
}
