import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, q, rpc, openCoa } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { MATERIAL_TYPES, unitLabel } from '../lib/dict';
import { fmtDate, fmtDateTime, fmtQty } from '../lib/format';
import { useSettings, warnDays } from '../lib/settings';
import { Badge, Button, Card, Empty, ErrorBox, Input, Loading, PageHeader, Tabs, useConfirm, useToast } from '../components/ui';
import { Expiry, LotStatus } from '../components/badges';

type Tab = 'quarantine' | 'approved' | 'rejected';

export default function Qc() {
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const settings = useSettings();
  const [tab, setTab] = useState<Tab>('quarantine');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const stock = await q<any[]>(sb.from('v_stock').select('lot_id,qty,location_name').eq('status', tab));
    const qty = new Map<number, number>();
    stock.forEach((s) => qty.set(s.lot_id, (qty.get(s.lot_id) ?? 0) + Number(s.qty)));
    const ids = [...qty.keys()];
    if (!ids.length) return [];
    const lots = await q<any[]>(sb.from('lots')
      .select('*, materials(name,unit,type), products(name,unit), suppliers(name), inbound_lines(doc_id, inbound_docs(doc_no, doc_date))')
      .in('id', ids).order('created_at', { ascending: tab !== 'quarantine' ? false : true }));
    return lots.map((l) => ({ ...l, qty: qty.get(l.id) ?? 0 }));
  }, [tab]);

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase();
    return (data ?? []).filter((l) => !t || [l.lot_no, l.supplier_lot, l.materials?.name, l.products?.name, l.suppliers?.name]
      .some((x) => String(x ?? '').toLowerCase().includes(t)));
  }, [data, search]);

  async function decide(l: any, decision: 'approved' | 'rejected') {
    const name = l.materials?.name ?? l.products?.name;
    const res = decision === 'approved'
      ? await confirm.ask({ title: 'Партияни тасдиқлаш', text: `${name}, партия ${l.lot_no}. Тасдиқлангандан кейин ${l.item_kind === 'material' ? 'ишлаб чиқаришда ишлатиш' : 'сотиш'} мумкин бўлади.`, ok: '✓ Тасдиқлаш' })
      : await confirm.ask({ title: 'Партияни рад этиш', text: `${name}, партия ${l.lot_no} «Брак / рад этилганлар» омборига ўтказилади.`, reason: 'Рад этиш сабаби', danger: true, ok: '✗ Рад этиш' });
    if (!res) return;
    setBusyId(l.id);
    try {
      await rpc('qc_decide', { p_lot: l.id, p_decision: decision, p_note: res === 'ok' ? null : res });
      toast(decision === 'approved' ? 'Партия тасдиқланди' : 'Партия рад этилди');
      reload();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusyId(null); }
  }

  async function giveBack(l: any) {
    const res = await confirm.ask({ title: 'Етказиб берувчига қайтариш', text: `Партия ${l.lot_no} қолдиқдан чиқарилади.`, reason: 'Изоҳ (қайтариш ҳужжати, сана…)', ok: 'Қайтариш' });
    if (!res) return;
    try { await rpc('return_to_supplier', { p_lot: l.id, p_note: res }); toast('Қайтарилди'); reload(); }
    catch (e) { toast((e as Error).message, 'err'); }
  }

  return (
    <div>
      {confirm.node}
      <PageHeader title="🔬 Сифат назорати (QC)" subtitle="Карантиндаги партиялар тасдиқлангунча ишлатилмайди ва сотилмайди" />
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'quarantine', label: 'Карантинда' }, { value: 'approved', label: 'Тасдиқланган' }, { value: 'rejected', label: 'Рад этилган' },
      ]} />
      <Card>
        <Input placeholder="🔍 Партия, материал, етказиб берувчи…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-3" />
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loading /> : rows.length === 0 ? <Empty>{tab === 'quarantine' ? 'Текширувни кутаётган партиялар йўқ 👍' : 'Партиялар йўқ'}</Empty> : (
          <div className="grid gap-3 md:grid-cols-2">
            {rows.map((l) => {
              const item = l.materials ?? l.products;
              const inb = l.inbound_lines?.[0];
              return (
                <div key={l.id} className="flex flex-col rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-lg font-bold">{item?.name}</div>
                      <div className="text-sm text-slate-500">
                        {l.item_kind === 'material' ? MATERIAL_TYPES[l.materials.type] : <Badge color="blue">Тайёр маҳсулот</Badge>}
                      </div>
                    </div>
                    <LotStatus s={l.status} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                    <dt className="text-slate-500">{l.item_kind === 'material' ? 'Ички партия' : 'Серия'}</dt><dd className="num font-semibold">{l.lot_no}</dd>
                    <dt className="text-slate-500">Миқдор</dt><dd className="num font-semibold">{fmtQty(l.qty)} {unitLabel(item?.unit)}</dd>
                    {l.supplier_lot && <><dt className="text-slate-500">Етк. партияси</dt><dd>{l.supplier_lot}</dd></>}
                    {l.suppliers && <><dt className="text-slate-500">Етказиб берувчи</dt><dd>{l.suppliers.name}</dd></>}
                    {inb && <><dt className="text-slate-500">Кирим</dt><dd><Link className="text-brand-700 underline" to={`/inbound/${inb.doc_id}`}>{inb.inbound_docs?.doc_no}</Link> · {fmtDate(inb.inbound_docs?.doc_date)}</dd></>}
                    {l.batch_id && <><dt className="text-slate-500">Ишлаб чиқариш</dt><dd><Link className="text-brand-700 underline" to={`/production/${l.batch_id}`}>серия ҳисоботи</Link></dd></>}
                    <dt className="text-slate-500">Ишлаб чиқ. санаси</dt><dd className="num">{fmtDate(l.mfg_date)}</dd>
                    <dt className="text-slate-500">Яроқлилик</dt><dd><Expiry d={l.expiry_date} warnDays={warnDays(settings)} /></dd>
                    {l.qc_at && <><dt className="text-slate-500">QC қарори</dt><dd>{fmtDateTime(l.qc_at)}{l.qc_note && ` — ${l.qc_note}`}</dd></>}
                  </dl>
                  <div className="mt-auto flex flex-wrap gap-2 pt-4">
                    {l.coa_path
                      ? <Button size="sm" variant="secondary" onClick={() => openCoa(l.coa_path)}>📄 Сертификат</Button>
                      : l.item_kind === 'material' && <Badge color="amber">Сертификат юкланмаган</Badge>}
                  </div>
                  {can('qc') && tab === 'quarantine' && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button variant="success" size="lg" busy={busyId === l.id} onClick={() => decide(l, 'approved')}>✓ Тасдиқлаш</Button>
                      <Button variant="danger" size="lg" disabled={busyId === l.id} onClick={() => decide(l, 'rejected')}>✗ Рад этиш</Button>
                    </div>
                  )}
                  {can('qc') && tab === 'approved' && (
                    <Button variant="secondary" className="mt-3 text-red-700" onClick={() => decide(l, 'rejected')}>Блоклаш / рад этиш</Button>
                  )}
                  {can('warehouse', 'qc') && tab === 'rejected' && l.item_kind === 'material' && (
                    <Button variant="secondary" className="mt-3" onClick={() => giveBack(l)}>↩ Етказиб берувчига қайтариш</Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
