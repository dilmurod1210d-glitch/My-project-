import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sb, q, rpc, uploadCoa } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { MATERIAL_TYPES, compatibleUnits, convertQty, o, unitLabel } from '../../lib/dict';
import { fmtMoney, fmtQty, round2, todayISO } from '../../lib/format';
import {
  Button, Card, DateInput, ErrorBox, Field, Input, Loading, NumInput, PageHeader, SearchSelect, Select, Textarea, useToast,
} from '../../components/ui';

type Line = {
  material_id: number | null; qty: number | null; unit: string; price: number | null;
  supplier_lot: string; mfg_date: string | null; expiry_date: string | null; file: File | null;
};
const empty = (): Line => ({ material_id: null, qty: null, unit: '', price: null, supplier_lot: '', mfg_date: null, expiry_date: null, file: null });

export default function InboundForm() {
  const nav = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const { data, error } = useLoad(async () => ({
    suppliers: await q<any[]>(sb.from('suppliers').select('id,name,tin').eq('active', true).order('name')),
    materials: await q<any[]>(sb.from('materials').select('id,name,unit,type,roll_length_m').eq('active', true).order('name')),
  }));
  const [date, setDate] = useState<string | null>(todayISO());
  const [supplier, setSupplier] = useState<string>('');
  const [invoice, setInvoice] = useState('');
  const [currency, setCurrency] = useState('UZS');
  const [rate, setRate] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([empty()]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const matById = useMemo(() => new Map((data?.materials ?? []).map((m) => [m.id, m])), [data]);
  if (!can('warehouse')) return <ErrorBox error="Кирим киритиш учун «Омборчи» роли керак" />;
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const r = currency === 'UZS' ? 1 : rate ?? 0;
  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((s, l) => s + round2((l.qty ?? 0) * (l.price ?? 0)), 0);

  async function submit() {
    setErr(null);
    if (!date) return setErr('Санани киритинг');
    if (!supplier) return setErr('Етказиб берувчини танланг');
    if (currency !== 'UZS' && (!rate || rate <= 0)) return setErr('Валюта курсини киритинг');
    const used = lines.filter((l) => l.material_id);
    if (!used.length) return setErr('Камида битта материал киритинг');
    for (const [i, l] of used.entries()) {
      const m = matById.get(l.material_id!);
      if (!l.qty || l.qty <= 0) return setErr(`${i + 1}-қатор: миқдорни киритинг`);
      if (convertQty(l.qty, l.unit || m.unit, m.unit, m.roll_length_m) === null) return setErr(`${i + 1}-қатор: ўлчов бирлигини ўгириб бўлмайди`);
      if (l.expiry_date && l.expiry_date <= date) return setErr(`${i + 1}-қатор: яроқлилик муддати ўтган`);
      if (l.mfg_date && l.expiry_date && l.mfg_date >= l.expiry_date) return setErr(`${i + 1}-қатор: ишлаб чиқарилган сана яроқлилик муддатидан олдин бўлиши керак`);
    }
    setBusy(true);
    try {
      const payloadLines = [];
      for (const l of used) {
        const coa_path = l.file ? await uploadCoa(l.file) : null;
        const m = matById.get(l.material_id!);
        payloadLines.push({
          material_id: l.material_id, qty: l.qty, unit: l.unit || m.unit, price: l.price ?? 0,
          supplier_lot: l.supplier_lot || null, mfg_date: l.mfg_date, expiry_date: l.expiry_date, coa_path,
        });
      }
      const id = await rpc<number>('create_inbound', {
        p: { doc_date: date, supplier_id: Number(supplier), invoice_no: invoice || null, currency, rate: r, notes: notes || null, lines: payloadLines },
      });
      toast('Кирим сақланди. Партиялар карантинга жойланди');
      nav(`/inbound/${id}`, { replace: true });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader back="/inbound" title="Янги кирим" subtitle="Қабул қилинган хомашё карантинга тушади ва сифат назоратидан кейин ишлатилади" />
      <Card title="Ҳужжат">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Сана" required><DateInput value={date} onChange={setDate} /></Field>
          <Field label="Етказиб берувчи" required>
            <SearchSelect value={supplier} onChange={setSupplier} placeholder="Етказиб берувчини танланг"
              options={data.suppliers.map((s) => ({ value: s.id, label: s.name, hint: s.tin ? `СТИР ${s.tin}` : undefined }))} />
          </Field>
          <Field label="Юк хати / ҳисоб-фактура рақами"><Input value={invoice} onChange={(e) => setInvoice(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Валюта"><Select value={currency} onChange={setCurrency} options={o.currencies} /></Field>
            {currency !== 'UZS' && <Field label={`Курс (1 ${currency} = ? сўм)`} required><NumInput value={rate} onChange={setRate} digits={4} /></Field>}
          </div>
        </div>
        {data.suppliers.length === 0 && <p className="mt-2 text-sm text-amber-700">Аввал «Етказиб берувчилар» бўлимида етказиб берувчи қўшинг.</p>}
      </Card>

      {lines.map((l, i) => {
        const m = l.material_id ? matById.get(l.material_id) : null;
        const unit = l.unit || m?.unit || '';
        const units = m ? compatibleUnits(m.unit, m.roll_length_m) : [];
        const amount = round2((l.qty ?? 0) * (l.price ?? 0));
        const base = m && l.qty ? convertQty(l.qty, unit, m.unit, m.roll_length_m) : null;
        return (
          <Card key={i} title={`${i + 1}. Материал`} actions={lines.length > 1 && (
            <Button size="sm" variant="secondary" className="text-red-700" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Ўчириш</Button>
          )}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Материал" required className="sm:col-span-2">
                <SearchSelect value={l.material_id} placeholder="Материални танланг"
                  options={data.materials.map((x) => ({ value: x.id, label: x.name, hint: `${MATERIAL_TYPES[x.type]}, ${unitLabel(x.unit)}` }))}
                  onChange={(v) => { const mm = matById.get(Number(v)); setLine(i, { material_id: Number(v), unit: mm?.unit ?? '' }); }} />
              </Field>
              <Field label="Миқдор" required><NumInput value={l.qty} onChange={(v) => setLine(i, { qty: v })} /></Field>
              <Field label="Ўлчов бирлиги">
                <Select value={unit} onChange={(v) => setLine(i, { unit: v })} disabled={!m}
                  options={units.map((u) => ({ value: u, label: unitLabel(u) }))} />
              </Field>
              <Field label={`Нархи (1 ${unitLabel(unit) || 'бирлик'}, ${currency})`}><NumInput value={l.price} digits={4} onChange={(v) => setLine(i, { price: v })} /></Field>
              <Field label={`Сумма, ${currency}`}><div className="num flex min-h-12 items-center rounded-xl bg-slate-50 px-3 font-semibold">{fmtMoney(amount)}</div></Field>
              <Field label="Етказиб берувчи партия рақами"><Input value={l.supplier_lot} onChange={(e) => setLine(i, { supplier_lot: e.target.value })} /></Field>
              <Field label="Ишлаб чиқарилган сана"><DateInput value={l.mfg_date} onChange={(v) => setLine(i, { mfg_date: v })} /></Field>
              <Field label="Яроқлилик муддати"><DateInput value={l.expiry_date} onChange={(v) => setLine(i, { expiry_date: v })} /></Field>
              <Field label="Сифат сертификати (PDF / расм)" className="sm:col-span-2 lg:col-span-3">
                <span className="flex min-h-12 items-center gap-3">
                  <span className="inline-flex min-h-12 cursor-pointer items-center rounded-xl bg-brand-50 px-4 font-semibold text-brand-800">📎 Файл танлаш</span>
                  <span className="truncate text-sm text-slate-600">{l.file ? l.file.name : 'Файл танланмаган'}</span>
                </span>
                <input type="file" accept="application/pdf,image/*" className="sr-only"
                  onChange={(e) => setLine(i, { file: e.target.files?.[0] ?? null })} />
              </Field>
            </div>
            {m && base !== null && unit !== m.unit && (
              <p className="mt-2 text-sm text-slate-600">Омборга: <b className="num">{fmtQty(base)} {unitLabel(m.unit)}</b></p>
            )}
          </Card>
        );
      })}

      <Button variant="secondary" className="w-full" onClick={() => setLines([...lines, empty()])}>＋ Яна материал қўшиш</Button>

      <Card>
        <Field label="Изоҳ"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-slate-500">Жами:</div>
            <div className="num text-2xl font-bold">{fmtMoney(total)} {currency}</div>
            {currency !== 'UZS' && <div className="num text-slate-600">= {fmtMoney(total * r)} сўм</div>}
          </div>
          <Button size="lg" onClick={submit} busy={busy} className="w-full sm:w-auto">✓ Киримни сақлаш</Button>
        </div>
        <ErrorBox error={err} />
      </Card>
    </div>
  );
}
