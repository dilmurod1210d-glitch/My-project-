import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { sb, q, rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { DOSAGE_FORMS, PRODUCT_UNITS, unitLabel } from '../../lib/dict';
import { fmtDate, fmtDateTime, fmtMoney, fmtPct, fmtQty, num, round3 } from '../../lib/format';
import {
  Badge, Button, Card, ErrorBox, Field, Input, Loading, NumInput, PageHeader, Stat, TableWrap, cx, useConfirm, useToast,
} from '../../components/ui';
import { BatchStatus, Expiry, LotStatus } from '../../components/badges';
import { InfoGrid, PrintHead, Signatures } from '../../components/PrintHead';

type Avail = { lot_id: number; lot_no: string; material_id: number; expiry_date: string | null; location_id: number; location_name: string; qty: number; supplier_lot: string | null };

/** FEFO: earliest expiry first; lots without expiry last. */
export function fefo(need: number, lots: Avail[]): Record<string, number> {
  const out: Record<string, number> = {};
  const sorted = [...lots].sort((a, b) =>
    (a.expiry_date ?? '9999-12-31').localeCompare(b.expiry_date ?? '9999-12-31') || a.lot_no.localeCompare(b.lot_no));
  let left = round3(need);
  for (const l of sorted) {
    if (left <= 0) break;
    const take = round3(Math.min(left, Number(l.qty)));
    out[`${l.lot_id}:${l.location_id}`] = take;
    left = round3(left - take);
  }
  return out;
}

const STEPS = [
  { s: 'planned', label: 'Режа' },
  { s: 'in_progress', label: 'Материал берилди' },
  { s: 'completed', label: 'Якунланди / QC' },
  { s: 'released', label: 'Сотувга рухсат' },
];

export default function BatchView() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();

  const { data, error, loading, reload } = useLoad(async () => {
    const b = await q<any>(sb.from('batches').select(`*, products(*), boms(version),
        batch_materials(*, materials(name,unit)),
        batch_issues(*, lots(lot_no,expiry_date,supplier_lot,unit_cost_uzs), locations(name)),
        product_lot:lots!batches_product_lot_id_fkey(id,lot_no,status,qc_note,qc_at,unit_cost_uzs),
        profiles:created_by(full_name)`).eq('id', id).single());
    let avail: Avail[] = [];
    if (['planned', 'in_progress'].includes(b.status)) {
      avail = await q<Avail[]>(sb.from('v_available_lots').select('*').eq('item_kind', 'material')
        .in('material_id', b.batch_materials.map((m: any) => m.material_id)));
    }
    b.batch_materials.sort((x: any, y: any) => x.materials.name.localeCompare(y.materials.name));
    b.batch_issues.sort((x: any, y: any) => x.id - y.id);
    return { b, avail };
  }, [id]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  const { b, avail } = data;
  const pu = PRODUCT_UNITS[b.products.unit];
  const stepIdx = b.status === 'rejected' ? 3 : STEPS.findIndex((s) => s.s === b.status);

  async function cancel() {
    if (!(await confirm.ask({ title: 'Серияни бекор қилиш', text: 'Берилган барча материаллар омборга қайтарилади.', danger: true, ok: 'Бекор қилиш' }))) return;
    try { await rpc('cancel_batch', { p_batch: b.id }); toast('Серия бекор қилинди'); reload(); }
    catch (e) { toast((e as Error).message, 'err'); }
  }

  return (
    <div className="space-y-4">
      {confirm.node}
      <PageHeader
        back="/production"
        title={`Серия ${b.batch_no}`}
        subtitle={b.products.name}
        actions={<>
          {['completed', 'released', 'rejected'].includes(b.status) && <Button variant="secondary" onClick={() => window.print()}>🖨 Ҳисоботни чоп этиш</Button>}
          {can('production', 'technologist') && ['planned', 'in_progress'].includes(b.status) && <Button variant="danger" onClick={cancel}>Бекор қилиш</Button>}
        </>}
      />

      {b.status !== 'cancelled' && (
        <div className="no-print grid grid-cols-4 gap-1">
          {STEPS.map((s, i) => (
            <div key={s.s} className={cx('rounded-lg px-2 py-2 text-center text-xs font-semibold sm:text-sm',
              i < stepIdx ? 'bg-brand-100 text-brand-800' : i === stepIdx ? (b.status === 'rejected' ? 'bg-red-600 text-white' : 'bg-brand-700 text-white') : 'bg-slate-200 text-slate-500')}>
              {i === 3 && b.status === 'rejected' ? 'Рад этилди' : s.label}
            </div>
          ))}
        </div>
      )}

      <Card className="print-area">
        <div className="hidden print:block"><PrintHead title="Серия ҳисоботи" no={b.batch_no} date={fmtDate(b.mfg_date)} /></div>
        <InfoGrid items={[
          ['Маҳсулот', `${b.products.name}${b.products.strength ? ', ' + b.products.strength : ''}`],
          ['Дори шакли', DOSAGE_FORMS[b.products.dosage_form]],
          ['Серия рақами', <b className="num">{b.batch_no}</b>],
          ['Ҳолати', <BatchStatus s={b.status} />],
          ['Ишлаб чиқарилган', fmtDate(b.mfg_date)],
          ['Яроқлилик муддати', <Expiry d={b.expiry_date} />],
          ['Режа', `${fmtQty(b.planned_qty)} ${pu}`],
          ['Рецептура', `версия v${b.boms?.version}`],
          ['Масъул', b.responsible],
          ['Яратди', `${b.profiles?.full_name ?? ''}, ${fmtDateTime(b.created_at)}`],
        ]} />
        {b.notes && <p className="text-slate-700"><span className="text-slate-500">Изоҳ:</span> {b.notes}</p>}
        {['completed', 'released', 'rejected'].includes(b.status) && <Report b={b} />}
      </Card>

      {['planned', 'in_progress'].includes(b.status) && can('production', 'warehouse', 'technologist') && (
        <IssuePanel b={b} avail={avail} onDone={reload} />
      )}
      {b.batch_issues.length > 0 && <IssuedList b={b} />}
      {b.status === 'in_progress' && can('production', 'technologist') && <CompletePanel b={b} onDone={reload} />}
      {b.status === 'completed' && (
        <Card>
          <p className="text-lg">⏳ Тайёр маҳсулот <b>карантинда</b>. Сотиш учун сифат назорати тасдиғи керак.</p>
          {can('qc') && <Link to="/qc" className="mt-3 inline-flex min-h-12 items-center rounded-xl bg-brand-700 px-5 font-semibold text-white">🔬 Сифат назоратига ўтиш</Link>}
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- material issue
function IssuePanel({ b, avail, onDone }: { b: any; avail: Avail[]; onDone: () => void }) {
  const toast = useToast();
  const issuedBy = useMemo(() => {
    const m = new Map<number, number>();
    b.batch_issues.forEach((i: any) => m.set(i.material_id, num(m.get(i.material_id)) + num(i.qty_issued)));
    return m;
  }, [b]);
  const suggest = () => {
    const out: Record<string, number> = {};
    b.batch_materials.forEach((bm: any) => {
      const left = round3(num(bm.allowed_qty) - num(issuedBy.get(bm.material_id)));
      if (left > 0) Object.assign(out, fefo(left, avail.filter((a) => a.material_id === bm.material_id)));
    });
    return out;
  };
  const [qty, setQty] = useState<Record<string, number | null>>({});
  useEffect(() => { setQty(suggest()); }, [b, avail]); // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    const issues = avail.filter((a) => num(qty[`${a.lot_id}:${a.location_id}`]) > 0)
      .map((a) => ({ lot_id: a.lot_id, location_id: a.location_id, qty: qty[`${a.lot_id}:${a.location_id}`] }));
    if (!issues.length) return setErr('Бериладиган миқдорларни киритинг');
    for (const a of avail) {
      if (num(qty[`${a.lot_id}:${a.location_id}`]) > num(a.qty)) return setErr(`Партия ${a.lot_no}: омборда фақат ${fmtQty(a.qty)}`);
    }
    setBusy(true); setErr(null);
    try { await rpc('issue_materials', { p_batch: b.id, p_issues: issues }); toast('Материаллар ишлаб чиқаришга берилди'); onDone(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Card title="1. Материалларни ишлаб чиқаришга бериш" actions={<Button size="sm" variant="secondary" onClick={() => setQty(suggest())}>↻ FEFO бўйича тўлдириш</Button>}>
      <p className="mb-3 text-sm text-slate-600">Партиялар FEFO тартибида (биринчи бўлиб муддати тугайдиган) таклиф қилинди. Миқдорни ўзгартиришингиз мумкин. Карантиндаги ва муддати ўтган партиялар рўйхатда йўқ.</p>
      <div className="space-y-4">
        {b.batch_materials.map((bm: any) => {
          const issued = num(issuedBy.get(bm.material_id));
          const lots = avail.filter((a) => a.material_id === bm.material_id)
            .sort((x, y) => (x.expiry_date ?? '9999').localeCompare(y.expiry_date ?? '9999'));
          const chosen = lots.reduce((s, a) => s + num(qty[`${a.lot_id}:${a.location_id}`]), 0);
          const need = round3(num(bm.allowed_qty) - issued);
          const u = unitLabel(bm.materials.unit);
          return (
            <div key={bm.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-semibold">{bm.materials.name}</div>
                <div className="num text-sm">
                  керак: <b>{fmtQty(bm.allowed_qty)} {u}</b> · берилган: {fmtQty(issued)} · танланди: <b className={chosen + issued < num(bm.allowed_qty) - 0.0005 ? 'text-red-700' : 'text-emerald-700'}>{fmtQty(chosen)}</b>
                </div>
              </div>
              {lots.length === 0 ? (
                need > 0 && <div className="mt-2 rounded-lg bg-red-50 p-2 text-sm font-semibold text-red-800">⚠ Тасдиқланган партия йўқ — {fmtQty(need)} {u} етишмайди</div>
              ) : (
                <div className="mt-2 space-y-2">
                  {lots.map((a) => {
                    const k = `${a.lot_id}:${a.location_id}`;
                    return (
                      <div key={k} className="grid grid-cols-[1fr_9rem] items-center gap-2 sm:grid-cols-[1fr_auto_10rem]">
                        <div className="text-sm">
                          <span className="num font-semibold">{a.lot_no}</span>
                          {a.supplier_lot && <span className="text-slate-500"> ({a.supplier_lot})</span>}
                          <div className="text-slate-500">яроқли: <Expiry d={a.expiry_date} /> · {a.location_name}</div>
                        </div>
                        <div className="num hidden text-sm text-slate-500 sm:block">бор: {fmtQty(a.qty)} {u}</div>
                        <NumInput value={qty[k] ?? null} onChange={(v) => setQty({ ...qty, [k]: v })} />
                      </div>
                    );
                  })}
                  {chosen + issued < num(bm.allowed_qty) - 0.0005 && (
                    <div className="text-sm font-semibold text-red-700">⚠ {fmtQty(num(bm.allowed_qty) - issued - chosen)} {u} етишмайди</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <ErrorBox error={err} />
      <Button size="lg" className="mt-4 w-full" onClick={submit} busy={busy}>📤 Танланган материалларни бериш</Button>
    </Card>
  );
}

function IssuedList({ b }: { b: any }) {
  return (
    <Card title="Берилган материаллар (партиялар)" className="print-area">
      <TableWrap>
        <thead><tr><th>Материал</th><th>Партия</th><th>Яроқлилик</th><th className="text-right">Берилди</th><th className="text-right">Ишлатилди</th></tr></thead>
        <tbody>
          {b.batch_issues.map((i: any) => {
            const bm = b.batch_materials.find((m: any) => m.material_id === i.material_id);
            const u = unitLabel(bm?.materials.unit);
            return (
              <tr key={i.id}>
                <td>{bm?.materials.name}</td>
                <td className="num">{i.lots?.lot_no}{i.lots?.supplier_lot && <span className="text-slate-500"> ({i.lots.supplier_lot})</span>}</td>
                <td className="num">{fmtDate(i.lots?.expiry_date)}</td>
                <td className="num text-right">{fmtQty(i.qty_issued)} {u}</td>
                <td className="num text-right">{i.qty_used != null ? `${fmtQty(i.qty_used)} ${u}` : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
    </Card>
  );
}

// ---------------------------------------------------------------- completion
function CompletePanel({ b, onDone }: { b: any; onDone: () => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [actual, setActual] = useState<number | null>(null);
  const [waste, setWaste] = useState<number | null>(0);
  const [reason, setReason] = useState('');
  const [qcS, setQcS] = useState<number | null>(0);
  const [retS, setRetS] = useState<number | null>(0);
  const [notes, setNotes] = useState('');
  const [used, setUsed] = useState<Record<number, number | null>>(
    Object.fromEntries(b.batch_issues.map((i: any) => [i.id, num(i.qty_issued)])));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pu = PRODUCT_UNITS[b.products.unit];

  async function submit() {
    setErr(null);
    if (!actual || actual <= 0) return setErr('Ҳақиқий ишлаб чиқарилган миқдорни киритинг');
    if (num(qcS) + num(retS) > actual) return setErr('Намуналар ишлаб чиқарилган миқдордан кўп');
    if (num(waste) > 0 && !reason.trim()) return setErr('Брак сабабини ёзинг');
    for (const i of b.batch_issues) {
      if (num(used[i.id]) > num(i.qty_issued)) return setErr(`Партия ${i.lots?.lot_no}: берилганидан кўп ишлатиб бўлмайди. Аввал қўшимча материал беринг.`);
    }
    if (!(await confirm.ask({ title: 'Серияни якунлаш', text: `${fmtQty(actual - num(qcS) - num(retS))} ${pu} тайёр маҳсулот карантинга ўтказилади. Ишлатилмаган материаллар омборга қайтарилади.`, ok: 'Якунлаш' }))) return;
    setBusy(true);
    try {
      await rpc('complete_batch', { p: {
        batch_id: b.id, actual_qty: actual, waste_qty: waste ?? 0, waste_reason: reason || null,
        qc_sample_qty: qcS ?? 0, retention_sample_qty: retS ?? 0, notes: notes || null,
        usage: b.batch_issues.map((i: any) => ({ issue_id: i.id, qty_used: num(used[i.id]) })),
      } });
      toast('Серия якунланди. Маҳсулот QC текширувини кутмоқда');
      onDone();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Card title="2. Серияни якунлаш (ҳақиқий натижалар)">
      {confirm.node}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label={`Ҳақиқий ишлаб чиқарилди (${pu})`} required hint={`Режа: ${fmtQty(b.planned_qty)} ${pu}`}><NumInput value={actual} onChange={setActual} /></Field>
        <Field label={`Брак / чиқит (${pu})`}><NumInput value={waste} onChange={setWaste} /></Field>
        <Field label="Брак сабаби"><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Field label={`QC таҳлил намуналари (${pu})`}><NumInput value={qcS} onChange={setQcS} /></Field>
        <Field label={`Архив (сақлов) намуналари (${pu})`}><NumInput value={retS} onChange={setRetS} /></Field>
        <Field label="Изоҳ"><Input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      {actual ? (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Stat label="Чиқиш (yield)" value={fmtPct((actual / num(b.planned_qty)) * 100)} />
          <Stat label="Омборга (карантин)" value={`${fmtQty(actual - num(qcS) - num(retS))} ${pu}`} />
        </div>
      ) : null}

      <h3 className="mb-2 mt-5 font-semibold">Ҳақиқий сарфланган материаллар</h3>
      <p className="mb-2 text-sm text-slate-600">Ҳар бир партиядан қанча ишлатилганини киритинг. Ортиб қолгани омборга қайтарилади.</p>
      <div className="space-y-2">
        {b.batch_issues.map((i: any) => {
          const bm = b.batch_materials.find((m: any) => m.material_id === i.material_id);
          return (
            <div key={i.id} className="grid grid-cols-[1fr_9rem] items-center gap-2 rounded-xl border border-slate-200 p-2 sm:grid-cols-[1fr_10rem]">
              <div className="text-sm">
                <div className="font-semibold">{bm?.materials.name}</div>
                <div className="text-slate-500">партия <span className="num">{i.lots?.lot_no}</span> · берилган {fmtQty(i.qty_issued)} {unitLabel(bm?.materials.unit)}</div>
              </div>
              <NumInput value={used[i.id] ?? null} onChange={(v) => setUsed({ ...used, [i.id]: v })} />
            </div>
          );
        })}
      </div>
      <ErrorBox error={err} />
      <Button size="lg" className="mt-4 w-full" onClick={submit} busy={busy}>✓ Серияни якунлаш</Button>
    </Card>
  );
}

// ---------------------------------------------------------------- report
function Report({ b }: { b: any }) {
  const pu = PRODUCT_UNITS[b.products.unit];
  const actualOut = num(b.actual_qty);
  const yieldPct = (actualOut / num(b.planned_qty)) * 100;
  const cost = b.batch_issues.reduce((s: number, i: any) => s + num(i.qty_used) * num(i.lots?.unit_cost_uzs), 0);
  const rows = b.batch_materials.map((bm: any) => {
    const normActual = actualOut * num(bm.qty_per_unit);
    const fact = num(bm.actual_qty);
    const diff = fact - normActual;
    const pct = normActual > 0 ? (diff / normActual) * 100 : 0;
    return { bm, normActual, fact, diff, pct, over: pct > num(bm.loss_pct) + 1e-9 };
  });
  const overCount = rows.filter((r: any) => r.over).length;

  return (
    <div className="mt-4">
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Режа" value={`${fmtQty(b.planned_qty)} ${pu}`} />
        <Stat label="Ҳақиқатда" value={`${fmtQty(actualOut)} ${pu}`} />
        <Stat label="Чиқиш (yield)" value={fmtPct(yieldPct)} color={yieldPct < 95 ? 'red' : 'green'} />
        <Stat label="Брак / чиқит" value={`${fmtQty(b.waste_qty)} ${pu}`} hint={b.waste_reason} color={num(b.waste_qty) > 0 ? 'amber' : 'slate'} />
        <Stat label="QC намуналари" value={`${fmtQty(b.qc_sample_qty)} ${pu}`} />
        <Stat label="Архив намуналари" value={`${fmtQty(b.retention_sample_qty)} ${pu}`} />
        <Stat label="Материал таннархи" value={`${fmtMoney(cost)} сўм`} />
        <Stat label={`1 ${pu} таннархи`} value={`${fmtMoney(actualOut ? cost / actualOut : 0)} сўм`} />
      </div>

      {overCount > 0 ? (
        <div className="mb-3 rounded-xl border-2 border-red-300 bg-red-50 p-3 font-semibold text-red-800">
          ⚠ {overCount} та материал бўйича йўқотиш рухсат этилган меъёрдан ошган!
        </div>
      ) : (
        <div className="mb-3 rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">✓ Барча материаллар сарфи меъёр доирасида</div>
      )}

      <h3 className="mb-2 font-semibold">Норма ва ҳақиқий сарф</h3>
      <p className="mb-2 text-xs text-slate-500">Норма ҳақиқий ишлаб чиқарилган миқдор ({fmtQty(actualOut)} {pu}) бўйича ҳисобланган.</p>
      <TableWrap>
        <thead>
          <tr><th>Материал</th><th className="text-right">Норма</th><th className="text-right">Ҳақиқий</th><th className="text-right">Фарқ</th><th className="text-right">Фарқ %</th><th className="text-right">Рухсат %</th></tr>
        </thead>
        <tbody>
          {rows.map(({ bm, normActual, fact, diff, pct, over }: any) => {
            const u = unitLabel(bm.materials.unit);
            return (
              <tr key={bm.id} className={over ? 'bg-red-50 font-semibold text-red-800' : ''}>
                <td>{over && '⚠ '}{bm.materials.name}</td>
                <td className="num text-right">{fmtQty(normActual)} {u}</td>
                <td className="num text-right">{fmtQty(fact)} {u}</td>
                <td className="num text-right">{diff > 0 ? '+' : ''}{fmtQty(diff)} {u}</td>
                <td className="num text-right">{diff > 0 ? '+' : ''}{fmtPct(pct, 2)}</td>
                <td className="num text-right">{fmtQty(bm.loss_pct)}%</td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>

      {b.product_lot && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-slate-500">Тайёр маҳсулот партияси:</span>
          <span className="num font-semibold">{b.product_lot.lot_no}</span>
          <LotStatus s={b.product_lot.status} />
          {b.product_lot.qc_note && <Badge>{b.product_lot.qc_note}</Badge>}
          {b.product_lot.qc_at && <span className="text-sm text-slate-500">QC: {fmtDateTime(b.product_lot.qc_at)}</span>}
        </div>
      )}
      <Signatures roles={['Ишлаб чиқариш бошлиғи', 'Технолог', 'Сифат назорати', 'Омборчи']} />
    </div>
  );
}
