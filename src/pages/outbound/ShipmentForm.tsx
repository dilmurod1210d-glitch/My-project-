import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sb, q, rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { CUSTOMER_TYPES, PRODUCT_UNITS } from '../../lib/dict';
import { fmtDate, fmtMoney, fmtQty, num, round2, todayISO } from '../../lib/format';
import {
  Button, Card, DateInput, ErrorBox, Field, Input, Loading, NumInput, PageHeader, SearchSelect, Select, Textarea, useToast,
} from '../../components/ui';

type Line = { product_id: number | null; qty: number | null; price: number | null; lot_id: string };
const empty = (): Line => ({ product_id: null, qty: null, price: null, lot_id: '' });

export default function ShipmentForm() {
  const nav = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const { data, error } = useLoad(async () => {
    const [customers, products, lots] = await Promise.all([
      q<any[]>(sb.from('customers').select('id,name,type,tin,contract_no,sales_rep_id,regions(name)').eq('active', true).order('name')),
      q<any[]>(sb.from('v_product_totals').select('*').order('name')),
      q<any[]>(sb.from('v_available_lots').select('*').eq('item_kind', 'product')),
    ]);
    return { customers, products, lots };
  });
  const [date, setDate] = useState<string | null>(todayISO());
  const [customer, setCustomer] = useState('');
  const [rep, setRep] = useState('');
  const [contract, setContract] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([empty()]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const prodById = useMemo(() => new Map((data?.products ?? []).map((p) => [p.product_id, p])), [data]);
  if (!can('sales', 'warehouse')) return <ErrorBox error="Жўнатиш учун «Савдо» ёки «Омборчи» роли керак" />;
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((s, l) => s + round2(num(l.qty) * num(l.price)), 0);
  const reps = data.customers.filter((c) => c.type === 'employee');

  async function submit() {
    setErr(null);
    if (!date) return setErr('Санани киритинг');
    if (!customer) return setErr('Олувчини танланг');
    const used = lines.filter((l) => l.product_id);
    if (!used.length) return setErr('Камида битта маҳсулот киритинг');
    const need = new Map<number, number>();
    for (const [i, l] of used.entries()) {
      if (!l.qty || l.qty <= 0) return setErr(`${i + 1}-қатор: миқдорни киритинг`);
      need.set(l.product_id!, num(need.get(l.product_id!)) + l.qty);
    }
    for (const [pid, n] of need) {
      const p = prodById.get(pid);
      if (n > num(p?.available)) return setErr(`${p?.name}: сотувга мавжуд ${fmtQty(p?.available)}, сўралди ${fmtQty(n)}`);
    }
    setBusy(true);
    try {
      const id = await rpc<number>('create_shipment', { p: {
        doc_date: date, customer_id: Number(customer), sales_rep_id: rep ? Number(rep) : null, contract_no: contract || null, notes: notes || null,
        lines: used.map((l) => ({ product_id: l.product_id, qty: l.qty, price: l.price ?? prodById.get(l.product_id!)?.price ?? 0, lot_id: l.lot_id ? Number(l.lot_id) : null })),
      } });
      toast('Жўнатиш сақланди');
      nav(`/outbound/${id}`, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <PageHeader back="/outbound" title="Янги жўнатиш" subtitle="Фақат QC тасдиқлаган ва муддати ўтмаган маҳсулот жўнатилади (FEFO)" />
      <Card title="Ҳужжат">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Сана" required><DateInput value={date} onChange={setDate} /></Field>
          <Field label="Олувчи" required>
            <SearchSelect value={customer} placeholder="Олувчини танланг"
              options={data.customers.map((c) => ({ value: c.id, label: c.name, hint: [CUSTOMER_TYPES[c.type], c.regions?.name, c.tin && `СТИР ${c.tin}`].filter(Boolean).join(' · ') }))}
              onChange={(v) => {
                setCustomer(v);
                const c = data.customers.find((x) => String(x.id) === v);
                setRep(c?.sales_rep_id ? String(c.sales_rep_id) : '');
                setContract(c?.contract_no ?? '');
              }} />
          </Field>
          <Field label="Савдо вакили">
            <Select value={rep} onChange={setRep} placeholder="—" options={reps.map((r) => ({ value: r.id, label: r.name }))} />
          </Field>
          <Field label="Шартнома рақами"><Input value={contract} onChange={(e) => setContract(e.target.value)} /></Field>
        </div>
      </Card>

      {lines.map((l, i) => {
        const p = l.product_id ? prodById.get(l.product_id) : null;
        const lots = data.lots.filter((x) => x.product_id === l.product_id)
          .sort((a, b) => (a.expiry_date ?? '9999').localeCompare(b.expiry_date ?? '9999'));
        const pu = p ? PRODUCT_UNITS[p.unit] : '';
        return (
          <Card key={i} title={`${i + 1}. Маҳсулот`} actions={lines.length > 1 && (
            <Button size="sm" variant="secondary" className="text-red-700" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Ўчириш</Button>
          )}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Маҳсулот" required className="sm:col-span-2">
                <SearchSelect value={l.product_id} placeholder="Маҳсулотни танланг"
                  options={data.products.map((x) => ({ value: x.product_id, label: x.name, hint: `мавжуд: ${fmtQty(x.available)} ${PRODUCT_UNITS[x.unit]}` }))}
                  onChange={(v) => { const pp = prodById.get(Number(v)); setLine(i, { product_id: Number(v), price: pp ? Number(pp.price) : null, lot_id: '' }); }} />
              </Field>
              <Field label={`Миқдор${pu ? ` (${pu})` : ''}`} required hint={p ? `Сотувга мавжуд: ${fmtQty(p.available)} ${pu}` : undefined}>
                <NumInput value={l.qty} onChange={(v) => setLine(i, { qty: v })} />
              </Field>
              <Field label="Нархи (сўм)"><NumInput value={l.price} digits={2} onChange={(v) => setLine(i, { price: v })} /></Field>
              <Field label="Серия (партия)" className="sm:col-span-2" hint="Автомат: энг аввал муддати тугайдиган сериядан олинади">
                <Select value={l.lot_id} onChange={(v) => setLine(i, { lot_id: v })} disabled={!p}
                  options={[{ value: '', label: 'Автомат (FEFO)' }, ...lots.map((x) => ({ value: String(x.lot_id), label: `${x.lot_no} — ${fmtQty(x.qty)} ${pu}, яроқли ${fmtDate(x.expiry_date)}` }))]} />
              </Field>
              <Field label="Сумма (сўм)" className="sm:col-span-2"><div className="num flex min-h-12 items-center rounded-xl bg-slate-50 px-3 font-semibold">{fmtMoney(round2(num(l.qty) * num(l.price)))}</div></Field>
            </div>
            {p && num(l.qty) > num(p.available) && <p className="mt-2 font-semibold text-red-700">⚠ Етарли эмас: {fmtQty(num(l.qty) - num(p.available))} {pu} етишмайди</p>}
          </Card>
        );
      })}
      <Button variant="secondary" className="w-full" onClick={() => setLines([...lines, empty()])}>＋ Яна маҳсулот қўшиш</Button>

      <Card>
        <Field label="Изоҳ"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div><div className="text-slate-500">Жами:</div><div className="num text-2xl font-bold">{fmtMoney(total)} сўм</div></div>
          <Button size="lg" onClick={submit} busy={busy} className="w-full sm:w-auto">✓ Жўнатишни сақлаш</Button>
        </div>
        <ErrorBox error={err} />
      </Card>
    </div>
  );
}
