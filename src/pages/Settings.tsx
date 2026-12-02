import { useEffect, useState } from 'react';
import { sb, q } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { loadSettings } from '../lib/settings';
import { todayISO } from '../lib/format';
import { Button, Card, ErrorBox, Field, Input, Loading, PageHeader, useToast } from '../components/ui';

const FIELDS: { key: string; label: string; hint?: string; format?: boolean }[] = [
  { key: 'company_name', label: 'Корхона номи' },
  { key: 'company_details', label: 'Реквизитлар (ҳужжатлар тепасида)', hint: 'Манзил, СТИР, телефон' },
  { key: 'batch_no_format', label: 'Серия рақами формати', format: true },
  { key: 'lot_no_format', label: 'Хомашё ички партия рақами формати', format: true },
  { key: 'inbound_no_format', label: 'Кирим ҳужжати рақами формати', format: true },
  { key: 'shipment_no_format', label: 'Жўнатиш ҳужжати рақами формати', format: true },
  { key: 'expiry_warning_days', label: 'Яроқлилик муддати огоҳлантириши (кун)' },
];

/** Same rules as next_number() in the database, with counter = 1. */
function preview(fmt: string) {
  const [y, m, d] = todayISO().split('-');
  let s = fmt.replace('{YYYY}', y).replace('{YY}', y.slice(2)).replace('{MM}', m).replace('{DD}', d);
  const seq = s.match(/\{SEQ(\d)\}/);
  s = seq ? s.replace(/\{SEQ\d\}/, '1'.padStart(Number(seq[1]), '0')) : s + '0001';
  return s;
}

export default function Settings() {
  const { can } = useAuth();
  const toast = useToast();
  const [vals, setVals] = useState<Record<string, string> | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { loadSettings(true).then(setVals); }, []);
  if (!can()) return <ErrorBox error="Бу бўлим фақат администратор учун" />;
  if (!vals) return <Loading />;

  async function save() {
    setBusy(true);
    try {
      await q(sb.from('settings').upsert(FIELDS.map((f) => ({ key: f.key, value: vals![f.key] ?? '' }))));
      await loadSettings(true);
      toast('Созламалар сақланди');
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader title="⚙️ Созламалар" />
      <Card>
        <p className="mb-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          Рақам форматидаги белгилар: <b>{'{YYYY}'}</b> — йил (2026), <b>{'{YY}'}</b> — йил (26), <b>{'{MM}'}</b> — ой, <b>{'{DD}'}</b> — кун,
          <b> {'{SEQ2}'}</b> — тартиб рақами (2 хона). Тартиб рақами формат бошқа қисмлари ўзгарганда (масалан, ҳар ой) 1 дан бошланади.
          Масалан <b>{'{SEQ2}{MM}{YY}'}</b> → 011226.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <Field key={f.key} label={f.label} hint={f.format ? `Намуна: ${preview(vals[f.key] ?? '')}` : f.hint}>
              <Input value={vals[f.key] ?? ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
            </Field>
          ))}
        </div>
        <Button className="mt-4 w-full sm:w-auto" onClick={save} busy={busy}>💾 Сақлаш</Button>
      </Card>
    </div>
  );
}
