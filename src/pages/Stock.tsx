import { useMemo, useState } from 'react';
import { sb, q, rpc } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { CATEGORIES, LOT_STATUS, MATERIAL_TYPES, o, unitLabel } from '../lib/dict';
import { fmtDate, fmtMoney, fmtQty, num } from '../lib/format';
import { downloadCsv } from '../lib/csv';
import { useSettings, warnDays } from '../lib/settings';
import {
  Badge, Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, NumInput, PageHeader, Select, TableWrap, Tabs, Textarea, cx, useToast,
} from '../components/ui';
import { Expiry, LotStatus } from '../components/badges';

type Tab = 'materials' | 'products' | 'lots';

export default function Stock() {
  const [tab, setTab] = useState<Tab>('materials');
  return (
    <div>
      <PageHeader title="📦 Қолдиқ (ҳозир омборда нима бор)" />
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'materials', label: 'Хомашё ва қадоқ' }, { value: 'products', label: 'Тайёр маҳсулот' }, { value: 'lots', label: 'Партиялар бўйича' },
      ]} />
      {tab === 'materials' && <MaterialTotals />}
      {tab === 'products' && <ProductTotals />}
      {tab === 'lots' && <Lots />}
    </div>
  );
}

function MaterialTotals() {
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const { data, error, loading, reload } = useLoad(() => q<any[]>(sb.from('v_material_totals').select('*').order('name')));
  const rows = useMemo(() => (data ?? []).filter((r) =>
    (!type || r.type === type) && (!search || r.name.toLowerCase().includes(search.toLowerCase())) &&
    (!lowOnly || num(r.available) < num(r.min_stock))), [data, type, search, lowOnly]);
  const value = rows.reduce((s, r) => s + num(r.value_uzs), 0);

  return (
    <Card actions={<Button size="sm" variant="secondary" onClick={() => downloadCsv('xomashyo-qoldiq', ['Материал', 'Тури', 'Бирлик', 'Мавжуд', 'Карантин', 'Рад/брак', 'Муддати ўтган', 'Минимал', 'Қиймати, сўм'],
      rows.map((r) => [r.name, MATERIAL_TYPES[r.type], unitLabel(r.unit), num(r.available), num(r.quarantine), num(r.rejected), num(r.expired), num(r.min_stock), num(r.value_uzs)]))}>⬇ Excel</Button>}>
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <Input placeholder="🔍 Қидириш…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={type} onChange={setType} placeholder="Барча турлар" options={o.materialTypes} />
        <label className="flex min-h-12 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Фақат минимумдан камлари</label>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : !rows.length ? <Empty>Маълумот йўқ</Empty> : (
        <>
          <TableWrap>
            <thead><tr><th>Материал</th><th className="text-right">Ишлатишга мавжуд</th><th className="text-right">Карантинда</th><th className="text-right">Брак / муддати ўтган</th><th className="text-right">Минимал</th><th className="text-right">Қиймати, сўм</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const low = num(r.available) < num(r.min_stock);
                const u = unitLabel(r.unit);
                return (
                  <tr key={r.material_id} className={low ? 'bg-red-50' : ''}>
                    <td><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{MATERIAL_TYPES[r.type]}</div></td>
                    <td className={cx('num text-right font-bold', low && 'text-red-700')}>{fmtQty(r.available)} {u}{low && <div className="text-xs font-semibold">⚠ минимумдан кам</div>}</td>
                    <td className="num text-right text-amber-700">{num(r.quarantine) ? `${fmtQty(r.quarantine)} ${u}` : '—'}</td>
                    <td className="num text-right text-red-700">{num(r.rejected) + num(r.expired) ? `${fmtQty(num(r.rejected) + num(r.expired))} ${u}` : '—'}</td>
                    <td className="num text-right text-slate-500">{fmtQty(r.min_stock)}</td>
                    <td className="num text-right">{fmtMoney(r.value_uzs)}</td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
          <div className="mt-3 text-right">Жами қиймати: <b className="num">{fmtMoney(value)} сўм</b></div>
        </>
      )}
    </Card>
  );
}

function ProductTotals() {
  const [search, setSearch] = useState('');
  const { data, error, loading, reload } = useLoad(() => q<any[]>(sb.from('v_product_totals').select('*').order('name')));
  const rows = (data ?? []).filter((r) => !search || r.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <Card actions={<Button size="sm" variant="secondary" onClick={() => downloadCsv('tayyor-mahsulot-qoldiq', ['Маҳсулот', 'Тоифа', 'Бирлик', 'Сотувга мавжуд', 'Карантин', 'Рад/брак', 'Муддати ўтган', 'Нарх', 'Сумма'],
      rows.map((r) => [r.name, CATEGORIES[r.category], unitLabel(r.unit), num(r.available), num(r.quarantine), num(r.rejected), num(r.expired), num(r.price), num(r.available) * num(r.price)]))}>⬇ Excel</Button>}>
      <Input placeholder="🔍 Қидириш…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-3 sm:max-w-sm" />
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : !rows.length ? <Empty>Маълумот йўқ</Empty> : (
        <TableWrap>
          <thead><tr><th>Маҳсулот</th><th className="text-right">Сотувга мавжуд</th><th className="text-right">Карантинда (QC)</th><th className="text-right">Брак / муддати ўтган</th><th className="text-right">Сотув қиймати, сўм</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.product_id}>
                <td><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{CATEGORIES[r.category]}</div></td>
                <td className="num text-right font-bold">{fmtQty(r.available)} {unitLabel(r.unit)}</td>
                <td className="num text-right text-amber-700">{num(r.quarantine) ? fmtQty(r.quarantine) : '—'}</td>
                <td className="num text-right text-red-700">{num(r.rejected) + num(r.expired) ? fmtQty(num(r.rejected) + num(r.expired)) : '—'}</td>
                <td className="num text-right">{fmtMoney(num(r.available) * num(r.price))}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </Card>
  );
}

function Lots() {
  const { can } = useAuth();
  const toast = useToast();
  const settings = useSettings();
  const [kind, setKind] = useState('');
  const [loc, setLoc] = useState('');
  const [search, setSearch] = useState('');
  const [expiring, setExpiring] = useState(false);
  const [act, setAct] = useState<null | { mode: 'adjust' | 'transfer'; row: any }>(null);
  const [newQty, setNewQty] = useState<number | null>(null);
  const [target, setTarget] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const { data, error, loading, reload } = useLoad(async () => ({
    stock: await q<any[]>(sb.from('v_stock').select('*').order('expiry_date', { nullsFirst: false })),
    locations: await q<any[]>(sb.from('locations').select('*').eq('active', true).order('id')),
  }));
  const wd = warnDays(settings);
  const rows = useMemo(() => (data?.stock ?? []).filter((r) => {
    if (kind && r.item_kind !== kind) return false;
    if (loc && String(r.location_id) !== loc) return false;
    if (expiring && !(r.expiry_date && (new Date(r.expiry_date).getTime() - Date.now()) / 86400000 <= wd)) return false;
    const t = search.trim().toLowerCase();
    return !t || [r.item_name, r.lot_no, r.supplier_lot].some((x) => String(x ?? '').toLowerCase().includes(t));
  }), [data, kind, loc, search, expiring, wd]);

  async function apply() {
    if (!act) return;
    setBusy(true);
    try {
      if (act.mode === 'adjust') {
        await rpc('adjust_stock', { p_lot: act.row.lot_id, p_location: act.row.location_id, p_new_qty: newQty ?? 0, p_note: note });
      } else {
        await rpc('transfer_stock', { p_lot: act.row.lot_id, p_from: act.row.location_id, p_to: Number(target), p_qty: newQty ?? 0, p_note: note || null });
      }
      toast('Сақланди'); setAct(null); reload();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  }

  return (
    <Card actions={<Button size="sm" variant="secondary" onClick={() => downloadCsv('partiyalar', ['Номи', 'Партия', 'Етк. партияси', 'Омбор', 'Ҳолат', 'Миқдор', 'Бирлик', 'Яроқлилик'],
      rows.map((r) => [r.item_name, r.lot_no, r.supplier_lot, r.location_name, LOT_STATUS[r.status], num(r.qty), unitLabel(r.unit), fmtDate(r.expiry_date)]))}>⬇ Excel</Button>}>
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input placeholder="🔍 Номи ёки партия…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={kind} onChange={setKind} placeholder="Хомашё ва маҳсулот" options={[{ value: 'material', label: 'Хомашё / қадоқ' }, { value: 'product', label: 'Тайёр маҳсулот' }]} />
        <Select value={loc} onChange={setLoc} placeholder="Барча омборлар" options={(data?.locations ?? []).map((l) => ({ value: l.id, label: l.name }))} />
        <label className="flex min-h-12 items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={expiring} onChange={(e) => setExpiring(e.target.checked)} /> Муддати {wd} кунда тугайдиганлар</label>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : !rows.length ? <Empty>Партиялар йўқ</Empty> : (
        <TableWrap>
          <thead><tr><th>Номи</th><th>Партия</th><th>Омбор</th><th>Ҳолат</th><th>Яроқлилик</th><th className="text-right">Миқдор</th>{can('warehouse') && <th />}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.lot_id}:${r.location_id}`} className={r.is_expired ? 'bg-red-50' : ''}>
                <td className="font-medium">{r.item_name}{r.item_kind === 'product' && <> <Badge color="blue">ТМ</Badge></>}</td>
                <td className="num">{r.lot_no}{r.supplier_lot && <div className="text-xs text-slate-500">{r.supplier_lot}</div>}</td>
                <td>{r.location_name}</td>
                <td><LotStatus s={r.status} /></td>
                <td><Expiry d={r.expiry_date} warnDays={wd} /></td>
                <td className="num text-right font-semibold">{fmtQty(r.qty)} {unitLabel(r.unit)}</td>
                {can('warehouse') && (
                  <td className="whitespace-nowrap text-right">
                    <Button size="sm" variant="secondary" onClick={() => { setAct({ mode: 'adjust', row: r }); setNewQty(num(r.qty)); setNote(''); }}>Тузатиш</Button>{' '}
                    {!['quarantine', 'rejected'].includes(r.location_kind) && (
                      <Button size="sm" variant="secondary" onClick={() => { setAct({ mode: 'transfer', row: r }); setNewQty(num(r.qty)); setTarget(''); setNote(''); }}>Кўчириш</Button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      {act && (
        <Modal title={act.mode === 'adjust' ? 'Инвентаризация: қолдиқни тузатиш' : 'Бошқа омборга кўчириш'} onClose={() => setAct(null)}
          footer={<><Button variant="secondary" onClick={() => setAct(null)}>Бекор қилиш</Button>
            <Button onClick={apply} busy={busy} disabled={act.mode === 'adjust' ? !note.trim() : !target}>Сақлаш</Button></>}>
          <p className="mb-3"><b>{act.row.item_name}</b>, партия <span className="num">{act.row.lot_no}</span>, {act.row.location_name}: ҳозир <b className="num">{fmtQty(act.row.qty)} {unitLabel(act.row.unit)}</b></p>
          <div className="grid gap-4">
            {act.mode === 'transfer' && (
              <Field label="Қайси омборга" required>
                <Select value={target} onChange={setTarget} placeholder="Танланг"
                  options={(data?.locations ?? []).filter((l) => l.id !== act.row.location_id && !['quarantine', 'rejected'].includes(l.kind)).map((l) => ({ value: l.id, label: l.name }))} />
              </Field>
            )}
            <Field label={act.mode === 'adjust' ? 'Ҳақиқий санаб чиқилган миқдор' : 'Кўчириладиган миқдор'} required><NumInput value={newQty} onChange={setNewQty} /></Field>
            <Field label={act.mode === 'adjust' ? 'Сабаб' : 'Изоҳ'} required={act.mode === 'adjust'}><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </div>
        </Modal>
      )}
    </Card>
  );
}
