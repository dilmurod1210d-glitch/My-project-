import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { sb, q, rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { PRODUCT_UNITS, unitLabel } from '../../lib/dict';
import { addMonthsISO, fmtDate, fmtQty, todayISO } from '../../lib/format';
import {
  Button, Card, DateInput, ErrorBox, Field, Input, Loading, NumInput, PageHeader, SearchSelect, TableWrap, Textarea, useToast,
} from '../../components/ui';

export default function BatchNew() {
  const nav = useNavigate();
  const toast = useToast();
  const { can, profile } = useAuth();
  const { data, error } = useLoad(() =>
    q<any[]>(sb.from('boms').select('id, version, batch_size, products!inner(id,name,unit,shelf_life_months,active)').eq('is_active', true).eq('products.active', true)));
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(todayISO());
  const [responsible, setResponsible] = useState(profile?.full_name ?? '');
  const [batchNo, setBatchNo] = useState('');
  const [notes, setNotes] = useState('');
  const [req, setReq] = useState<any[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const bom = data?.find((b) => String(b.products.id) === productId);

  useEffect(() => {
    if (!productId || !qty || qty <= 0) { setReq(null); return; }
    const t = setTimeout(() => {
      rpc<any[]>('plan_requirements', { p_product: Number(productId), p_qty: qty }).then(setReq).catch((e) => setErr(e.message));
    }, 350);
    return () => clearTimeout(t);
  }, [productId, qty]);

  if (!can('production', 'technologist')) return <ErrorBox error="Серия яратиш учун «Ишлаб чиқариш» ёки «Технолог» роли керак" />;
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const shortages = (req ?? []).filter((r) => Number(r.shortage) > 0);
  const pu = bom ? PRODUCT_UNITS[bom.products.unit] : '';

  async function submit() {
    setErr(null);
    if (!productId) return setErr('Маҳсулотни танланг');
    if (!qty || qty <= 0) return setErr('Режа миқдорини киритинг');
    if (!date) return setErr('Санани киритинг');
    setBusy(true);
    try {
      const id = await rpc<number>('create_batch', { p: { product_id: Number(productId), planned_qty: qty, mfg_date: date, responsible, batch_no: batchNo || null, notes: notes || null } });
      toast('Серия яратилди');
      nav(`/production/${id}`, { replace: true });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <PageHeader back="/production" title="Янги серия режаси" />
      <Card>
        {data.length === 0 && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-amber-900">Рецептураси киритилган маҳсулот йўқ. Аввал «Тайёр маҳсулотлар» → «Рецептура» бўлимини тўлдиринг.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Маҳсулот" required className="sm:col-span-2">
            <SearchSelect value={productId} placeholder="Маҳсулотни танланг"
              options={data.map((b) => ({ value: b.products.id, label: b.products.name, hint: `рецептура v${b.version}, серия ${fmtQty(b.batch_size)} ${PRODUCT_UNITS[b.products.unit]}` }))}
              onChange={(v) => { setProductId(v); const b = data.find((x) => String(x.products.id) === v); if (b && !qty) setQty(Number(b.batch_size)); }} />
          </Field>
          <Field label={`Режа миқдори${pu ? ` (${pu})` : ''}`} required hint={bom ? `Стандарт серия: ${fmtQty(bom.batch_size)} ${pu}` : undefined}>
            <NumInput value={qty} onChange={setQty} />
          </Field>
          <Field label="Ишлаб чиқариш санаси" required
            hint={bom && date ? `Яроқлилик муддати: ${fmtDate(addMonthsISO(date, bom.products.shelf_life_months))} (${bom.products.shelf_life_months} ой)` : undefined}>
            <DateInput value={date} onChange={setDate} />
          </Field>
          <Field label="Масъул шахс"><Input value={responsible} onChange={(e) => setResponsible(e.target.value)} /></Field>
          <Field label="Серия рақами" hint="Бўш қолдирилса автомат берилади"><Input value={batchNo} onChange={(e) => setBatchNo(e.target.value)} placeholder="автомат" /></Field>
          <Field label="Изоҳ" className="sm:col-span-2"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
      </Card>

      {req && (
        <Card title="Керакли материаллар (рецептура бўйича)">
          {shortages.length > 0
            ? <p className="mb-3 rounded-xl bg-red-50 p-3 font-semibold text-red-800">⚠ {shortages.length} та материал етарли эмас. Серияни режалаштириш мумкин, лекин материал бериш учун кирим ва QC тасдиғи керак.</p>
            : <p className="mb-3 rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">✓ Барча материаллар омборда етарли</p>}
          <TableWrap>
            <thead><tr><th>Материал</th><th className="text-right">Норма</th><th className="text-right">Йўқотиш билан керак</th><th className="text-right">Омборда (тасдиқланган)</th><th className="text-right">Етишмайди</th></tr></thead>
            <tbody>
              {req.map((r) => {
                const short = Number(r.shortage) > 0;
                return (
                  <tr key={r.material_id} className={short ? 'bg-red-50' : ''}>
                    <td className="font-medium">{r.material_name}{short && <div className="text-sm font-bold text-red-700">етишмайди: {fmtQty(r.shortage)} {unitLabel(r.unit)}</div>}{Number(r.quarantine_qty) > 0 && <div className="text-xs text-amber-700">карантинда: {fmtQty(r.quarantine_qty)} {unitLabel(r.unit)}</div>}</td>
                    <td className="num text-right">{fmtQty(r.norm_qty)} {unitLabel(r.unit)}</td>
                    <td className="num text-right font-semibold">{fmtQty(r.required_qty)} {unitLabel(r.unit)} <span className="text-xs text-slate-500">(+{fmtQty(r.loss_pct)}%)</span></td>
                    <td className="num text-right">{fmtQty(r.available_qty)} {unitLabel(r.unit)}</td>
                    <td className={`num text-right font-bold ${short ? 'text-red-700' : 'text-emerald-700'}`}>{short ? `−${fmtQty(r.shortage)} ${unitLabel(r.unit)}` : '✓'}</td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        </Card>
      )}

      <ErrorBox error={err} />
      <Button size="lg" className="w-full" onClick={submit} busy={busy}>✓ Серияни яратиш</Button>
    </div>
  );
}
