import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { sb, q } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import {
  CATEGORIES, CUSTOMER_TYPES, DOSAGE_FORMS, LOCATION_KINDS, MATERIAL_TYPES, PRODUCT_UNITS, o, unitLabel, type Opt,
} from '../lib/dict';
import { fmtMoney, fmtQty } from '../lib/format';
import {
  Badge, Button, Card, Empty, ErrorBox, Field, Input, Loading, Modal, NumInput, PageHeader, SearchSelect, Select,
  TableWrap, Textarea, useToast,
} from '../components/ui';

type Row = Record<string, any>;
type FieldDef = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'qty' | 'money' | 'int' | 'select' | 'search';
  options?: Opt[];
  required?: boolean;
  list?: boolean;
  render?: (r: Row) => ReactNode;
  hint?: string;
  default?: unknown;
  show?: (f: Row) => boolean;
  readOnly?: (f: Row) => boolean;
};

function CrudPage({ title, table, fields, canEdit, orderBy = 'name', actions, newLabel = 'Қўшиш' }: {
  title: string; table: string; fields: FieldDef[]; canEdit: boolean; orderBy?: string;
  actions?: (r: Row) => ReactNode; newLabel?: string;
}) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [edit, setEdit] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { data, error, loading, reload } = useLoad(
    () => q<Row[]>(sb.from(table).select('*').order(orderBy)), [table],
  );

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase();
    return (data ?? []).filter((r) =>
      (showInactive || r.active !== false) &&
      (!t || fields.some((f) => String(r[f.key] ?? '').toLowerCase().includes(t))));
  }, [data, search, showInactive, fields]);

  const listFields = fields.filter((f) => f.list);
  const cell = (f: FieldDef, r: Row): ReactNode => {
    if (f.render) return f.render(r);
    const v = r[f.key];
    if (v === null || v === undefined || v === '') return <span className="text-slate-400">—</span>;
    if (f.options) return f.options.find((x) => String(x.value) === String(v))?.label ?? v;
    if (f.type === 'money') return <span className="num">{fmtMoney(v)}</span>;
    if (f.type === 'qty' || f.type === 'int') return <span className="num">{fmtQty(v)}</span>;
    return String(v);
  };

  function openNew() {
    const r: Row = {};
    fields.forEach((f) => { if (f.default !== undefined) r[f.key] = f.default; });
    setErr(null); setEdit(r);
  }

  async function save() {
    if (!edit) return;
    for (const f of fields) {
      if (f.required && (f.show?.(edit) ?? true) && (edit[f.key] === null || edit[f.key] === undefined || edit[f.key] === '')) {
        setErr(`«${f.label}» майдонини тўлдиринг`); return;
      }
    }
    const payload: Row = {};
    fields.forEach((f) => {
      let v = edit[f.key];
      if (v === '') v = null;
      if ((f.type === 'select' || f.type === 'search') && v !== null && v !== undefined && /^\d+$/.test(String(v)) && f.key.endsWith('_id')) v = Number(v);
      payload[f.key] = v ?? null;
    });
    setBusy(true); setErr(null);
    try {
      if (edit.id) await q(sb.from(table).update(payload).eq('id', edit.id));
      else await q(sb.from(table).insert(payload));
      toast('Сақланди');
      setEdit(null);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(r: Row) {
    try {
      await q(sb.from(table).update({ active: !r.active }).eq('id', r.id));
      toast(r.active ? 'Нофаол қилинди' : 'Фаоллаштирилди');
      setEdit(null);
      reload();
    } catch (e) { toast((e as Error).message, 'err'); }
  }

  return (
    <div>
      <PageHeader title={title} actions={canEdit && <Button onClick={openNew} className="w-full sm:w-auto">＋ {newLabel}</Button>} />
      <Card>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input placeholder="🔍 Қидириш…" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-sm" />
          <label className="flex min-h-12 items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" className="h-5 w-5" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
            Нофаолларни ҳам кўрсатиш
          </label>
        </div>
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loading /> : rows.length === 0 ? <Empty>Ҳозирча ёзувлар йўқ</Empty> : (
          <>
            {/* phones: cards */}
            <div className="space-y-2 sm:hidden">
              {rows.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-3">
                  <button className="w-full text-left" onClick={() => { setErr(null); setEdit({ ...r }); }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold">{cell(listFields[0], r)}</div>
                      {r.active === false && <Badge>нофаол</Badge>}
                    </div>
                    <div className="mt-1 space-y-0.5 text-sm text-slate-600">
                      {listFields.slice(1).map((f) => <div key={f.key}><span className="text-slate-400">{f.label}: </span>{cell(f, r)}</div>)}
                    </div>
                  </button>
                  {actions && <div className="mt-2">{actions(r)}</div>}
                </div>
              ))}
            </div>
            {/* larger screens: table */}
            <div className="hidden sm:block">
              <TableWrap>
                <thead><tr>{listFields.map((f) => <th key={f.key}>{f.label}</th>)}<th /></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={r.active === false ? 'opacity-50' : 'hover:bg-slate-50'}>
                      {listFields.map((f) => <td key={f.key}>{cell(f, r)}</td>)}
                      <td className="whitespace-nowrap text-right">
                        {actions?.(r)}{' '}
                        <Button size="sm" variant="secondary" onClick={() => { setErr(null); setEdit({ ...r }); }}>
                          {canEdit ? 'Таҳрирлаш' : 'Кўриш'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </div>
          </>
        )}
      </Card>

      {edit && (
        <Modal
          title={edit.id ? (canEdit ? 'Таҳрирлаш' : 'Маълумот') : newLabel}
          onClose={() => setEdit(null)}
          footer={canEdit ? <>
            {edit.id && 'active' in edit && (
              <Button variant="secondary" className="mr-auto" onClick={() => toggleActive(edit)}>
                {edit.active ? 'Нофаол қилиш' : 'Фаоллаштириш'}
              </Button>
            )}
            <Button variant="secondary" onClick={() => setEdit(null)}>Бекор қилиш</Button>
            <Button onClick={save} busy={busy}>Сақлаш</Button>
          </> : <Button variant="secondary" onClick={() => setEdit(null)}>Ёпиш</Button>}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.filter((f) => f.show?.(edit) ?? true).map((f) => {
              const v = edit[f.key];
              const set = (val: unknown) => setEdit({ ...edit, [f.key]: val });
              const dis = !canEdit || (f.readOnly?.(edit) ?? false);
              let ctl: ReactNode;
              if (f.type === 'textarea') ctl = <Textarea value={v ?? ''} disabled={dis} onChange={(e) => set(e.target.value)} />;
              else if (f.type === 'select') ctl = <Select value={v} disabled={dis} onChange={set} options={f.options ?? []} placeholder={f.required ? undefined : '—'} />;
              else if (f.type === 'search') ctl = <SearchSelect value={v} disabled={dis} onChange={set} options={f.options ?? []} placeholder={f.label} />;
              else if (f.type === 'qty' || f.type === 'money' || f.type === 'int')
                ctl = <NumInput value={v} disabled={dis} onChange={set} digits={f.type === 'money' ? 2 : f.type === 'int' ? 0 : 3} />;
              else ctl = <Input value={v ?? ''} disabled={dis} onChange={(e) => set(e.target.value)} />;
              return (
                <Field key={f.key} label={f.label} required={f.required} hint={f.hint}
                  className={f.type === 'textarea' || f.key === 'name' ? 'sm:col-span-2' : ''}>
                  {ctl}
                </Field>
              );
            })}
          </div>
          {err && <ErrorBox error={err} />}
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- pages

export function Materials() {
  const { can } = useAuth();
  return (
    <CrudPage
      title="Хомашё ва қадоқ материаллари"
      table="materials"
      newLabel="Янги материал"
      canEdit={can('technologist', 'warehouse')}
      fields={[
        { key: 'name', label: 'Номи', required: true, list: true },
        { key: 'type', label: 'Тури', type: 'select', options: o.materialTypes, required: true, list: true, default: 'api',
          render: (r) => MATERIAL_TYPES[r.type] },
        { key: 'unit', label: 'Ўлчов бирлиги', type: 'select', options: o.units, required: true, list: true, default: 'kg',
          hint: 'Қолдиқ шу бирликда юритилади. Кирим бошқа бирликда бўлса (масалан, г), автомат ўгирилади.',
          readOnly: (r) => !!r.id },
        { key: 'roll_length_m', label: '1 рулондаги метр', type: 'qty', show: (r) => r.unit === 'm' || r.unit === 'roll',
          hint: 'Рулон ↔ метр ўгириш учун' },
        { key: 'min_stock', label: 'Минимал қолдиқ', type: 'qty', list: true, default: 0,
          hint: 'Қолдиқ бундан кам бўлса огоҳлантирилади', render: (r) => <span className="num">{fmtQty(r.min_stock)} {unitLabel(r.unit)}</span> },
        { key: 'notes', label: 'Изоҳ', type: 'textarea' },
      ]}
    />
  );
}

export function Products() {
  const { can } = useAuth();
  return (
    <CrudPage
      title="Тайёр маҳсулотлар"
      table="products"
      newLabel="Янги маҳсулот"
      canEdit={can('technologist')}
      actions={(r) => <Link to={`/products/${r.id}/bom`} className="inline-flex min-h-10 items-center rounded-lg bg-brand-50 px-3 text-sm font-semibold text-brand-800">📋 Рецептура</Link>}
      fields={[
        { key: 'name', label: 'Номи', required: true, list: true },
        { key: 'brand', label: 'Бренд', list: true },
        { key: 'dosage_form', label: 'Дори шакли', type: 'select', options: o.dosageForms, required: true, list: true, default: 'tablet',
          render: (r) => DOSAGE_FORMS[r.dosage_form] },
        { key: 'strength', label: 'Дозаси', hint: 'масалан: 500 мг' },
        { key: 'pack_description', label: 'Қадоқ тавсифи', hint: 'масалан: 10 таблетка × 2 блистер' },
        { key: 'unit', label: 'Ўлчов бирлиги', type: 'select', options: o.productUnits, required: true, default: 'box',
          render: (r) => PRODUCT_UNITS[r.unit] },
        { key: 'price', label: 'Сотув нархи (сўм)', type: 'money', list: true, default: 0 },
        { key: 'shelf_life_months', label: 'Яроқлилик муддати (ой)', type: 'int', required: true, default: 24 },
        { key: 'category', label: 'Тоифа', type: 'select', options: o.categories, required: true, list: true, default: 'medicine',
          render: (r) => CATEGORIES[r.category] },
        { key: 'barcode', label: 'Штрих-код' },
        { key: 'notes', label: 'Изоҳ', type: 'textarea' },
      ]}
    />
  );
}

export function Suppliers() {
  const { can } = useAuth();
  return (
    <CrudPage
      title="Етказиб берувчилар"
      table="suppliers"
      newLabel="Янги етказиб берувчи"
      canEdit={can('warehouse')}
      fields={[
        { key: 'name', label: 'Номи', required: true, list: true },
        { key: 'tin', label: 'СТИР (ИНН)', list: true },
        { key: 'phone', label: 'Телефон', list: true },
        { key: 'country', label: 'Давлат', list: true, default: 'Ўзбекистон' },
        { key: 'address', label: 'Манзил', type: 'textarea' },
        { key: 'notes', label: 'Изоҳ', type: 'textarea' },
      ]}
    />
  );
}

export function Customers() {
  const { can } = useAuth();
  const { data } = useLoad(async () => ({
    regions: await q<Row[]>(sb.from('regions').select('id,name').order('sort')),
    reps: await q<Row[]>(sb.from('customers').select('id,name').eq('type', 'employee').eq('active', true).order('name')),
  }));
  if (!data) return <Loading />;
  const regionOpts = data.regions.map((r) => ({ value: r.id, label: r.name }));
  const repOpts = data.reps.map((r) => ({ value: r.id, label: r.name }));
  return (
    <CrudPage
      title="Олувчилар (мижозлар)"
      table="customers"
      newLabel="Янги олувчи"
      canEdit={can('sales', 'warehouse')}
      fields={[
        { key: 'name', label: 'Номи', required: true, list: true },
        { key: 'type', label: 'Тури', type: 'select', options: o.customerTypes, required: true, list: true, default: 'pharmacy',
          render: (r) => CUSTOMER_TYPES[r.type] },
        { key: 'tin', label: 'СТИР (ИНН)' },
        { key: 'phone', label: 'Телефон', list: true },
        { key: 'region_id', label: 'Вилоят', type: 'select', options: regionOpts, list: true },
        { key: 'district', label: 'Туман / шаҳар' },
        { key: 'sales_rep_id', label: 'Ҳудудий савдо вакили', type: 'search', options: repOpts,
          hint: '«Ходим / савдо вакили» туридаги олувчилар рўйхатидан' },
        { key: 'contract_no', label: 'Шартнома рақами' },
        { key: 'notes', label: 'Изоҳ', type: 'textarea' },
      ]}
    />
  );
}

export function Locations() {
  const { can } = useAuth();
  return (
    <CrudPage
      title="Омборлар ва жойлар"
      table="locations"
      newLabel="Янги омбор"
      canEdit={can()}
      orderBy="id"
      fields={[
        { key: 'name', label: 'Номи', required: true, list: true },
        { key: 'kind', label: 'Вазифаси', type: 'select', options: o.locationKinds, required: true, list: true, default: 'raw',
          render: (r) => <>{LOCATION_KINDS[r.kind]} {r.is_system && <Badge color="teal">асосий</Badge>}</>,
          readOnly: (r) => !!r.is_system },
        { key: 'notes', label: 'Изоҳ', type: 'textarea', list: true },
      ]}
    />
  );
}
