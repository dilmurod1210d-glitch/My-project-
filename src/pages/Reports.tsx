import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, q } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { BATCH_STATUS, CUSTOMER_TYPES, DOC_TYPES, PRODUCT_UNITS, convertQty, unitLabel } from '../lib/dict';
import { fmtDate, fmtDateTime, fmtMoney, fmtPct, fmtQty, monthStartISO, num, todayISO } from '../lib/format';
import { downloadCsv } from '../lib/csv';
import { Button, Card, DateInput, Empty, ErrorBox, Field, Loading, PageHeader, Select, Stat, TableWrap, Tabs } from '../components/ui';
import { BatchStatus } from '../components/badges';

type Tab = 'inbound' | 'production' | 'outbound' | 'moves';

export default function Reports() {
  const [tab, setTab] = useState<Tab>('inbound');
  const [from, setFrom] = useState<string | null>(monthStartISO());
  const [to, setTo] = useState<string | null>(todayISO());
  const f = from ?? '2000-01-01';
  const t = to ?? '2999-12-31';
  return (
    <div>
      <PageHeader title="📊 Ҳисоботлар" />
      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Field label="Санадан"><DateInput value={from} onChange={setFrom} /></Field>
          <Field label="Санагача"><DateInput value={to} onChange={setTo} /></Field>
        </div>
      </Card>
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'inbound', label: 'Кирим' }, { value: 'production', label: 'Ишлаб чиқариш' },
        { value: 'outbound', label: 'Жўнатиш' }, { value: 'moves', label: 'Ҳаракатлар' },
      ]} />
      {tab === 'inbound' && <InboundReport from={f} to={t} />}
      {tab === 'production' && <ProductionReport from={f} to={t} />}
      {tab === 'outbound' && <OutboundReport from={f} to={t} />}
      {tab === 'moves' && <Moves from={f} to={t} />}
    </div>
  );
}

type P = { from: string; to: string };
const period = (p: P) => `${fmtDate(p.from)}–${fmtDate(p.to)}`;

function InboundReport(p: P) {
  const { data, error, loading } = useLoad(() => q<any[]>(sb.from('inbound_lines')
    .select('*, materials(name,unit,roll_length_m), inbound_docs!inner(doc_no,doc_date,status,currency,suppliers(name))')
    .gte('inbound_docs.doc_date', p.from).lte('inbound_docs.doc_date', p.to).eq('inbound_docs.status', 'posted')), [p.from, p.to]);
  const byMat = useMemo(() => {
    const m = new Map<string, { name: string; unit: string; qty: number; uzs: number; lots: number }>();
    (data ?? []).forEach((l) => {
      const k = String(l.material_id);
      const cur = m.get(k) ?? { name: l.materials.name, unit: l.materials.unit, qty: 0, uzs: 0, lots: 0 };
      cur.qty += convertQty(num(l.qty), l.unit, l.materials.unit, l.materials.roll_length_m) ?? 0;
      cur.uzs += num(l.amount_uzs); cur.lots += 1;
      m.set(k, cur);
    });
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);
  const bySup = useMemo(() => {
    const m = new Map<string, number>();
    (data ?? []).forEach((l) => m.set(l.inbound_docs.suppliers?.name ?? '—', num(m.get(l.inbound_docs.suppliers?.name ?? '—')) + num(l.amount_uzs)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [data]);
  if (error) return <ErrorBox error={error} />;
  if (loading && !data) return <Loading />;
  const total = byMat.reduce((s, r) => s + r.uzs, 0);
  return (
    <div className="space-y-4">
      <Card title={`Қандай хомашё келди (${period(p)})`} actions={<Button size="sm" variant="secondary" onClick={() =>
        downloadCsv(`kirim-${p.from}-${p.to}`, ['Материал', 'Миқдор', 'Бирлик', 'Партиялар сони', 'Сумма, сўм'], byMat.map((r) => [r.name, r.qty, unitLabel(r.unit), r.lots, r.uzs]))}>⬇ Excel</Button>}>
        {!byMat.length ? <Empty>Бу даврда кирим йўқ</Empty> : (
          <TableWrap>
            <thead><tr><th>Материал</th><th className="text-right">Миқдор</th><th className="text-right">Партиялар</th><th className="text-right">Сумма, сўм</th></tr></thead>
            <tbody>{byMat.map((r) => (
              <tr key={r.name}><td>{r.name}</td><td className="num text-right">{fmtQty(r.qty)} {unitLabel(r.unit)}</td><td className="num text-right">{r.lots}</td><td className="num text-right">{fmtMoney(r.uzs)}</td></tr>
            ))}</tbody>
            <tfoot><tr className="font-bold"><td colSpan={3} className="text-right">Жами:</td><td className="num text-right">{fmtMoney(total)}</td></tr></tfoot>
          </TableWrap>
        )}
      </Card>
      {bySup.length > 0 && (
        <Card title="Етказиб берувчилар бўйича">
          <TableWrap>
            <thead><tr><th>Етказиб берувчи</th><th className="text-right">Сумма, сўм</th></tr></thead>
            <tbody>{bySup.map(([n, v]) => <tr key={n}><td>{n}</td><td className="num text-right">{fmtMoney(v)}</td></tr>)}</tbody>
          </TableWrap>
        </Card>
      )}
    </div>
  );
}

function ProductionReport(p: P) {
  const { data, error, loading } = useLoad(() => q<any[]>(sb.from('batches')
    .select('*, products(name,unit), batch_materials(qty_per_unit,loss_pct,actual_qty)')
    .gte('mfg_date', p.from).lte('mfg_date', p.to).neq('status', 'cancelled').order('mfg_date')), [p.from, p.to]);
  const rows = useMemo(() => (data ?? []).map((b) => {
    const out = num(b.actual_qty);
    const over = b.actual_qty != null && b.batch_materials.some((m: any) => {
      const norm = out * num(m.qty_per_unit);
      return norm > 0 && ((num(m.actual_qty) - norm) / norm) * 100 > num(m.loss_pct) + 1e-9;
    });
    return { ...b, yieldPct: b.actual_qty != null ? (out / num(b.planned_qty)) * 100 : null, over };
  }), [data]);
  const byProd = useMemo(() => {
    const m = new Map<string, { name: string; unit: string; planned: number; actual: number; n: number }>();
    rows.forEach((b) => {
      const cur = m.get(b.products.name) ?? { name: b.products.name, unit: b.products.unit, planned: 0, actual: 0, n: 0 };
      cur.planned += num(b.planned_qty); cur.actual += num(b.actual_qty); cur.n += 1;
      m.set(b.products.name, cur);
    });
    return [...m.values()];
  }, [rows]);
  if (error) return <ErrorBox error={error} />;
  if (loading && !data) return <Loading />;
  return (
    <div className="space-y-4">
      <Card title={`Қанча маҳсулот ишлаб чиқарилди (${period(p)})`}>
        {!byProd.length ? <Empty>Бу даврда серия йўқ</Empty> : (
          <TableWrap>
            <thead><tr><th>Маҳсулот</th><th className="text-right">Сериялар</th><th className="text-right">Режа</th><th className="text-right">Ҳақиқий</th><th className="text-right">Чиқиш %</th></tr></thead>
            <tbody>{byProd.map((r) => (
              <tr key={r.name}><td>{r.name}</td><td className="num text-right">{r.n}</td><td className="num text-right">{fmtQty(r.planned)} {PRODUCT_UNITS[r.unit]}</td>
                <td className="num text-right font-semibold">{fmtQty(r.actual)} {PRODUCT_UNITS[r.unit]}</td><td className="num text-right">{r.planned ? fmtPct((r.actual / r.planned) * 100) : '—'}</td></tr>
            ))}</tbody>
          </TableWrap>
        )}
      </Card>
      {rows.length > 0 && (
        <Card title="Сериялар" actions={<Button size="sm" variant="secondary" onClick={() => downloadCsv(`ishlab-chiqarish-${p.from}-${p.to}`,
          ['Серия', 'Сана', 'Маҳсулот', 'Режа', 'Ҳақиқий', 'Чиқиш %', 'Брак', 'Ҳолат', 'Меъёрдан ошган'],
          rows.map((b) => [b.batch_no, fmtDate(b.mfg_date), b.products.name, num(b.planned_qty), b.actual_qty != null ? num(b.actual_qty) : null,
            b.yieldPct != null ? Math.round(b.yieldPct * 10) / 10 : null, num(b.waste_qty), BATCH_STATUS[b.status], b.over ? 'ҲА' : '']))}>⬇ Excel</Button>}>
          <TableWrap>
            <thead><tr><th>Серия</th><th>Сана</th><th>Маҳсулот</th><th className="text-right">Режа</th><th className="text-right">Ҳақиқий</th><th className="text-right">Чиқиш</th><th>Ҳолат</th></tr></thead>
            <tbody>{rows.map((b) => (
              <tr key={b.id} className={b.over ? 'bg-red-50' : ''}>
                <td className="num"><Link className="font-semibold text-brand-700 underline" to={`/production/${b.id}`}>{b.batch_no}</Link>{b.over && <div className="text-xs font-semibold text-red-700">⚠ сарф меъёрдан ошган</div>}</td>
                <td className="num">{fmtDate(b.mfg_date)}</td><td>{b.products.name}</td>
                <td className="num text-right">{fmtQty(b.planned_qty)}</td><td className="num text-right">{b.actual_qty != null ? fmtQty(b.actual_qty) : '—'}</td>
                <td className="num text-right">{fmtPct(b.yieldPct)}</td><td><BatchStatus s={b.status} /></td>
              </tr>
            ))}</tbody>
          </TableWrap>
        </Card>
      )}
    </div>
  );
}

function OutboundReport(p: P) {
  const [by, setBy] = useState<'customer' | 'region' | 'product' | 'rep'>('customer');
  const { data, error, loading } = useLoad(() => q<any[]>(sb.from('shipment_lines')
    .select(`*, products(name,unit), shipments!inner(doc_no,doc_date,status,
      customer:customers!shipments_customer_id_fkey(name,type,regions(name)), rep:customers!shipments_sales_rep_id_fkey(name))`)
    .gte('shipments.doc_date', p.from).lte('shipments.doc_date', p.to).eq('shipments.status', 'posted')), [p.from, p.to]);
  const groups = useMemo(() => {
    const m = new Map<string, { key: string; hint?: string; qty: number; sum: number; docs: Set<string> }>();
    (data ?? []).forEach((l) => {
      const s = l.shipments;
      const key = by === 'customer' ? s.customer?.name : by === 'region' ? s.customer?.regions?.name ?? 'Ҳудуд кўрсатилмаган'
        : by === 'product' ? l.products?.name : s.rep?.name ?? 'Вакилсиз';
      const cur = m.get(key) ?? { key, hint: by === 'customer' ? CUSTOMER_TYPES[s.customer?.type] : undefined, qty: 0, sum: 0, docs: new Set() };
      cur.qty += num(l.qty); cur.sum += num(l.amount); cur.docs.add(s.doc_no);
      m.set(key, cur);
    });
    return [...m.values()].sort((a, b) => b.sum - a.sum);
  }, [data, by]);
  if (error) return <ErrorBox error={error} />;
  if (loading && !data) return <Loading />;
  const total = groups.reduce((s, g) => s + g.sum, 0);
  const labels = { customer: 'Олувчи', region: 'Вилоят', product: 'Маҳсулот', rep: 'Савдо вакили' };
  return (
    <Card title={`Тайёр маҳсулотни ким олди (${period(p)})`} actions={<Button size="sm" variant="secondary" onClick={() =>
      downloadCsv(`jonatish-${by}-${p.from}-${p.to}`, [labels[by], 'Ҳужжатлар', 'Миқдор', 'Сумма, сўм'], groups.map((g) => [g.key, g.docs.size, g.qty, g.sum]))}>⬇ Excel</Button>}>
      <div className="mb-3 sm:max-w-xs">
        <Select value={by} onChange={(v) => setBy(v as typeof by)} options={[
          { value: 'customer', label: 'Олувчилар бўйича' }, { value: 'region', label: 'Вилоятлар бўйича' },
          { value: 'product', label: 'Маҳсулотлар бўйича' }, { value: 'rep', label: 'Савдо вакиллари бўйича' }]} />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Жами сумма" value={`${fmtMoney(total)} сўм`} />
        <Stat label="Ҳужжатлар" value={new Set((data ?? []).map((l) => l.shipments.doc_no)).size} />
      </div>
      {!groups.length ? <Empty>Бу даврда жўнатиш йўқ</Empty> : (
        <TableWrap>
          <thead><tr><th>{labels[by]}</th><th className="text-right">Ҳужжатлар</th><th className="text-right">Миқдор</th><th className="text-right">Сумма, сўм</th><th className="text-right">Улуш</th></tr></thead>
          <tbody>{groups.map((g) => (
            <tr key={g.key}><td>{g.key}{g.hint && <div className="text-xs text-slate-500">{g.hint}</div>}</td><td className="num text-right">{g.docs.size}</td>
              <td className="num text-right">{fmtQty(g.qty)}</td><td className="num text-right font-semibold">{fmtMoney(g.sum)}</td><td className="num text-right">{fmtPct(total ? (g.sum / total) * 100 : 0)}</td></tr>
          ))}</tbody>
        </TableWrap>
      )}
    </Card>
  );
}

function Moves(p: P) {
  const { data, error, loading } = useLoad(() => q<any[]>(sb.from('stock_movements')
    .select('*, lots(lot_no, item_kind, materials(name,unit), products(name,unit)), locations(name)')
    .gte('created_at', `${p.from}T00:00:00+05:00`).lte('created_at', `${p.to}T23:59:59.999+05:00`)
    .order('id', { ascending: false }).limit(2000)), [p.from, p.to]);
  if (error) return <ErrorBox error={error} />;
  if (loading && !data) return <Loading />;
  const rows = data ?? [];
  const item = (r: any) => r.lots?.materials ?? r.lots?.products;
  return (
    <Card title={`Омбор ҳаракатлари журнали (${period(p)})`} actions={<Button size="sm" variant="secondary" onClick={() =>
      downloadCsv(`harakatlar-${p.from}-${p.to}`, ['Вақт', 'Амал', 'Номи', 'Партия', 'Омбор', 'Миқдор', 'Бирлик', 'Изоҳ'],
        rows.map((r) => [fmtDateTime(r.created_at), DOC_TYPES[r.doc_type], item(r)?.name, r.lots?.lot_no, r.locations?.name, num(r.qty), unitLabel(item(r)?.unit), r.note]))}>⬇ Excel</Button>}>
      {!rows.length ? <Empty>Ҳаракатлар йўқ</Empty> : (
        <TableWrap>
          <thead><tr><th>Вақт</th><th>Амал</th><th>Номи</th><th>Партия</th><th>Омбор</th><th className="text-right">Миқдор</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td className="num text-sm">{fmtDateTime(r.created_at)}</td><td>{DOC_TYPES[r.doc_type]}{r.note && <div className="text-xs text-slate-500">{r.note}</div>}</td>
              <td>{item(r)?.name}</td><td className="num">{r.lots?.lot_no}</td><td>{r.locations?.name}</td>
              <td className={`num text-right font-semibold ${num(r.qty) < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{num(r.qty) > 0 ? '+' : ''}{fmtQty(r.qty)} {unitLabel(item(r)?.unit)}</td>
            </tr>
          ))}</tbody>
        </TableWrap>
      )}
    </Card>
  );
}
