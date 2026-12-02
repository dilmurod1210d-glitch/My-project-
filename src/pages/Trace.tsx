import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { sb, q } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { CUSTOMER_TYPES, DOC_TYPES, unitLabel } from '../lib/dict';
import { fmtDate, fmtDateTime, fmtQty, num } from '../lib/format';
import { Badge, Button, Card, Empty, ErrorBox, Input, Loading, PageHeader, TableWrap } from '../components/ui';
import { Expiry, LotStatus } from '../components/badges';

/** Lot traceability: material lot → batches → customers, and back. */
export default function Trace() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const term = params.get('q') ?? '';
  const lotId = params.get('lot');

  const found = useLoad(async () => {
    if (!term) return [];
    const t = term.replace(/[%,()]/g, '');
    return q<any[]>(sb.from('lots').select('id,lot_no,supplier_lot,item_kind,status,materials(name),products(name)')
      .or(`lot_no.ilike.%${t}%,supplier_lot.ilike.%${t}%`).order('id', { ascending: false }).limit(50));
  }, [term]);

  return (
    <div className="space-y-4">
      <PageHeader title="🔎 Партияни кузатиш" subtitle="Хомашё партияси қайси серияга кетгани ва серия кимга жўнатилганини кўриш" />
      <Card>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setParams(text.trim() ? { q: text.trim() } : {}); }}>
          <Input placeholder="Партия ёки серия рақами (масалан RM-2026-0001, 011226)" value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit">Қидириш</Button>
        </form>
        {found.loading && term ? <Loading /> : term && !lotId && (
          <div className="mt-3 divide-y divide-slate-100">
            {!found.data?.length && <Empty>Ҳеч нарса топилмади</Empty>}
            {found.data?.map((l) => (
              <button key={l.id} onClick={() => setParams({ q: term, lot: String(l.id) })} className="flex w-full items-center justify-between gap-2 py-3 text-left hover:bg-slate-50">
                <span><b className="num">{l.lot_no}</b> {l.supplier_lot && <span className="text-slate-500">({l.supplier_lot})</span>} — {(l.materials ?? l.products)?.name}</span>
                <LotStatus s={l.status} />
              </button>
            ))}
          </div>
        )}
      </Card>
      {lotId && <LotTrace id={Number(lotId)} />}
    </div>
  );
}

function LotTrace({ id }: { id: number }) {
  const { data, error, loading } = useLoad(async () => {
    const lot = await q<any>(sb.from('lots').select('*, materials(name,unit), products(name,unit), suppliers(name), inbound_lines(doc_id, inbound_docs(doc_no,doc_date))').eq('id', id).single());
    const moves = await q<any[]>(sb.from('stock_movements').select('*, locations(name)').eq('lot_id', id).order('id'));
    let batches: any[] = [];
    let materials: any[] = [];
    let productLots: number[] = [];
    if (lot.item_kind === 'material') {
      batches = await q<any[]>(sb.from('batch_issues').select('qty_issued, qty_used, batches(id,batch_no,mfg_date,status,product_lot_id,products(name))').eq('lot_id', id));
      productLots = batches.map((b) => b.batches?.product_lot_id).filter(Boolean);
    } else {
      productLots = [id];
      if (lot.batch_id) {
        materials = await q<any[]>(sb.from('batch_issues').select('qty_issued, qty_used, lots(id,lot_no,supplier_lot,expiry_date,materials(name,unit),suppliers(name))').eq('batch_id', lot.batch_id));
      }
    }
    const ships = productLots.length ? await q<any[]>(sb.from('shipment_lines')
      .select('qty, lot_id, lots(lot_no), products(name,unit), shipments!inner(id,doc_no,doc_date,status, customer:customers!shipments_customer_id_fkey(name,type,phone,regions(name)))')
      .in('lot_id', productLots).eq('shipments.status', 'posted')) : [];
    return { lot, moves, batches, materials, ships };
  }, [id]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const { lot, moves, batches, materials, ships } = data;
  const item = lot.materials ?? lot.products;
  const u = unitLabel(item?.unit);
  const balance = moves.reduce((s, m) => s + num(m.qty), 0);
  const inb = lot.inbound_lines?.[0];

  return (
    <>
      <Card title={<>{item?.name} — <span className="num">{lot.lot_no}</span> <LotStatus s={lot.status} /></>}>
        <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {lot.supplier_lot && <div><span className="text-slate-500">Етказиб берувчи партияси:</span> {lot.supplier_lot}</div>}
          {lot.suppliers && <div><span className="text-slate-500">Етказиб берувчи:</span> {lot.suppliers.name}</div>}
          {inb && <div><span className="text-slate-500">Кирим:</span> <Link className="text-brand-700 underline" to={`/inbound/${inb.doc_id}`}>{inb.inbound_docs.doc_no}</Link> ({fmtDate(inb.inbound_docs.doc_date)})</div>}
          {lot.batch_id && <div><span className="text-slate-500">Серия ҳисоботи:</span> <Link className="text-brand-700 underline" to={`/production/${lot.batch_id}`}>{lot.lot_no}</Link></div>}
          <div><span className="text-slate-500">Ишлаб чиқарилган:</span> {fmtDate(lot.mfg_date)}</div>
          <div><span className="text-slate-500">Яроқлилик:</span> <Expiry d={lot.expiry_date} /></div>
          <div><span className="text-slate-500">Ҳозирги қолдиқ:</span> <b className="num">{fmtQty(balance)} {u}</b></div>
          {lot.qc_note && <div><span className="text-slate-500">QC изоҳи:</span> {lot.qc_note}</div>}
        </dl>
      </Card>

      {lot.item_kind === 'material' && (
        <Card title="Қайси серияларда ишлатилган">
          {!batches.length ? <Empty>Ҳали ишлатилмаган</Empty> : (
            <TableWrap>
              <thead><tr><th>Серия</th><th>Маҳсулот</th><th>Сана</th><th className="text-right">Ишлатилган</th></tr></thead>
              <tbody>{batches.map((b, i) => (
                <tr key={i}><td><Link className="num font-semibold text-brand-700 underline" to={`/production/${b.batches.id}`}>{b.batches.batch_no}</Link></td>
                  <td>{b.batches.products?.name}</td><td className="num">{fmtDate(b.batches.mfg_date)}</td>
                  <td className="num text-right">{fmtQty(b.qty_used ?? b.qty_issued)} {u}</td></tr>
              ))}</tbody>
            </TableWrap>
          )}
        </Card>
      )}

      {lot.item_kind === 'product' && (
        <Card title="Ишлатилган хомашё партиялари">
          {!materials.length ? <Empty>Маълумот йўқ</Empty> : (
            <TableWrap>
              <thead><tr><th>Материал</th><th>Партия</th><th>Етказиб берувчи</th><th className="text-right">Ишлатилган</th></tr></thead>
              <tbody>{materials.map((m, i) => (
                <tr key={i}><td>{m.lots?.materials?.name}</td>
                  <td className="num">{m.lots?.lot_no}{m.lots?.supplier_lot && <span className="text-slate-500"> ({m.lots.supplier_lot})</span>}</td>
                  <td>{m.lots?.suppliers?.name ?? '—'}</td>
                  <td className="num text-right">{fmtQty(m.qty_used ?? m.qty_issued)} {unitLabel(m.lots?.materials?.unit)}</td></tr>
              ))}</tbody>
            </TableWrap>
          )}
        </Card>
      )}

      <Card title="Кимга жўнатилган">
        {!ships.length ? <Empty>Жўнатилмаган</Empty> : (
          <TableWrap>
            <thead><tr><th>Ҳужжат</th><th>Сана</th><th>Олувчи</th><th>Серия</th><th className="text-right">Миқдор</th></tr></thead>
            <tbody>{ships.map((s, i) => (
              <tr key={i}>
                <td><Link className="num font-semibold text-brand-700 underline" to={`/outbound/${s.shipments.id}`}>{s.shipments.doc_no}</Link></td>
                <td className="num">{fmtDate(s.shipments.doc_date)}</td>
                <td>{s.shipments.customer?.name}<div className="text-xs text-slate-500">{CUSTOMER_TYPES[s.shipments.customer?.type]}{s.shipments.customer?.regions && `, ${s.shipments.customer.regions.name}`}{s.shipments.customer?.phone && ` · ${s.shipments.customer.phone}`}</div></td>
                <td className="num">{s.lots?.lot_no}</td>
                <td className="num text-right">{fmtQty(s.qty)} {unitLabel(s.products?.unit)}</td>
              </tr>
            ))}</tbody>
          </TableWrap>
        )}
      </Card>

      <Card title="Ҳаракатлар тарихи">
        <TableWrap>
          <thead><tr><th>Вақт</th><th>Амал</th><th>Омбор</th><th className="text-right">Миқдор</th></tr></thead>
          <tbody>{moves.map((m) => (
            <tr key={m.id}><td className="num text-sm">{fmtDateTime(m.created_at)}</td>
              <td>{DOC_TYPES[m.doc_type]}{m.note && <div className="text-xs text-slate-500">{m.note}</div>}</td><td>{m.locations?.name}</td>
              <td className={`num text-right font-semibold ${num(m.qty) < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{num(m.qty) > 0 ? '+' : ''}{fmtQty(m.qty)} {u}</td></tr>
          ))}</tbody>
        </TableWrap>
        {ships.length > 0 && <div className="mt-2"><Badge color="blue">Жами жўнатилган: {fmtQty(ships.reduce((s, x) => s + num(x.qty), 0))}</Badge></div>}
      </Card>
    </>
  );
}
