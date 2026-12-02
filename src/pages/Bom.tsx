import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { sb, q, rpc } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { DOSAGE_FORMS, MATERIAL_TYPES, PRODUCT_UNITS, unitLabel } from '../lib/dict';
import { fmtDateTime, fmtQty } from '../lib/format';
import {
  Badge, Button, Card, Empty, ErrorBox, Field, Input, Loading, NumInput, PageHeader, SearchSelect, TableWrap,
  useConfirm, useToast,
} from '../components/ui';

type Line = { material_id: number | null; qty_per_unit: number | null; loss_pct: number | null; notes?: string | null };
type Bom = {
  id: number; version: number; batch_size: number; batch_mass: string | null; notes: string | null;
  is_active: boolean; created_at: string; archived_at: string | null;
  bom_lines: (Line & { materials: { name: string; unit: string } })[];
  profiles: { full_name: string | null } | null;
};

export default function BomPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const editable = can('technologist');

  const { data, error, loading, reload } = useLoad(async () => {
    const [product, boms, materials] = await Promise.all([
      q<any>(sb.from('products').select('*').eq('id', id).single()),
      q<Bom[]>(sb.from('boms').select('*, bom_lines(*, materials(name,unit)), profiles:created_by(full_name)')
        .eq('product_id', id).order('version', { ascending: false })),
      q<any[]>(sb.from('materials').select('id,name,unit,type').eq('active', true).order('name')),
    ]);
    return { product, boms, materials };
  }, [id]);

  const active = data?.boms.find((b) => b.is_active) ?? null;
  const [viewId, setViewId] = useState<number | null>(null);
  const [batchSize, setBatchSize] = useState<number | null>(null);
  const [batchMass, setBatchMass] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setBatchSize(active?.batch_size ?? null);
    setBatchMass(active?.batch_mass ?? '');
    setNotes(active?.notes ?? '');
    setLines(active ? active.bom_lines.map((l) => ({ material_id: l.material_id, qty_per_unit: l.qty_per_unit, loss_pct: l.loss_pct, notes: l.notes }))
      : [{ material_id: null, qty_per_unit: null, loss_pct: 0 }]);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const matById = useMemo(() => new Map((data?.materials ?? []).map((m) => [m.id, m])), [data]);
  const matOpts = useMemo(() => (data?.materials ?? []).map((m) => ({
    value: m.id, label: m.name, hint: `${MATERIAL_TYPES[m.type]}, ${unitLabel(m.unit)}`,
  })), [data]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox error={error} onRetry={reload} />;
  const p = data.product;
  const viewed = viewId ? data.boms.find((b) => b.id === viewId) : null;
  const pu = PRODUCT_UNITS[p.unit];

  const setLine = (i: number, patch: Partial<Line>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  async function save() {
    setErr(null);
    if (!batchSize || batchSize <= 0) return setErr('Стандарт серия ҳажмини киритинг');
    const clean = lines.filter((l) => l.material_id);
    if (!clean.length) return setErr('Камида битта материал қўшинг');
    if (clean.some((l) => !l.qty_per_unit || l.qty_per_unit <= 0)) return setErr('Ҳар бир материал учун сарф нормасини киритинг');
    const ids = clean.map((l) => l.material_id);
    if (new Set(ids).size !== ids.length) return setErr('Бир материал икки марта киритилган');
    const ok = await confirm.ask({
      title: 'Рецептурани сақлаш',
      text: active ? `Янги версия (v${active.version + 1}) яратилади. Эски версия архивга ўтади — у билан ишлаб чиқарилган сериялар ўзгармайди.` : 'Биринчи версия яратилади.',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await rpc('save_bom', { p: { product_id: Number(id), batch_size: batchSize, batch_mass: batchMass || null, notes: notes || null, lines: clean } });
      toast('Рецептура сақланди');
      reload();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        back="/products"
        title={`Рецептура: ${p.name}`}
        subtitle={[DOSAGE_FORMS[p.dosage_form], p.strength, p.pack_description].filter(Boolean).join(' · ')}
      />
      {confirm.node}

      <Card title={<>Технологик карта {active ? <Badge color="green">амалдаги версия v{active.version}</Badge> : <Badge color="amber">киритилмаган</Badge>}</>}>
        {!editable && <p className="mb-3 text-sm text-slate-500">Рецептурани фақат Технолог ёки Администратор ўзгартира олади.</p>}
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Field label={`Стандарт серия ҳажми (${pu})`} required>
            <NumInput value={batchSize} onChange={setBatchSize} disabled={!editable} />
          </Field>
          <Field label="Масса ҳажми (ихтиёрий)" hint="масалан: 100 кг масса">
            <Input value={batchMass} onChange={(e) => setBatchMass(e.target.value)} disabled={!editable} />
          </Field>
          <Field label="Изоҳ">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} disabled={!editable} />
          </Field>
        </div>

        <div className="space-y-3">
          {lines.map((l, i) => {
            const m = l.material_id ? matById.get(Number(l.material_id)) : null;
            const perBatch = (l.qty_per_unit ?? 0) * (batchSize ?? 0);
            return (
              <div key={i} className="rounded-xl border border-slate-200 p-3">
                <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                  <Field label="Материал" className="sm:col-span-5">
                    <SearchSelect value={l.material_id} options={matOpts} disabled={!editable}
                      onChange={(v) => setLine(i, { material_id: Number(v) })} placeholder="Материални танланг" />
                  </Field>
                  <Field label={`Норма: 1 ${pu} учун${m ? ', ' + unitLabel(m.unit) : ''}`} className="sm:col-span-3">
                    <NumInput value={l.qty_per_unit} digits={6} disabled={!editable} onChange={(v) => setLine(i, { qty_per_unit: v })} />
                  </Field>
                  <Field label="Йўл қўйилган йўқотиш, %" className="sm:col-span-2">
                    <NumInput value={l.loss_pct} digits={2} disabled={!editable} onChange={(v) => setLine(i, { loss_pct: v })} />
                  </Field>
                  {editable && (
                    <div className="sm:col-span-2">
                      <Button variant="secondary" className="w-full text-red-700" onClick={() => setLines(lines.filter((_, j) => j !== i))}>Ўчириш</Button>
                    </div>
                  )}
                </div>
                {m && batchSize ? (
                  <div className="mt-2 text-sm text-slate-600">
                    Серияга ({fmtQty(batchSize)} {pu}): <b className="num">{fmtQty(perBatch)} {unitLabel(m.unit)}</b>,
                    йўқотиш билан: <b className="num">{fmtQty(perBatch * (1 + (l.loss_pct ?? 0) / 100))} {unitLabel(m.unit)}</b>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {editable && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => setLines([...lines, { material_id: null, qty_per_unit: null, loss_pct: 0 }])}>＋ Материал қўшиш</Button>
            <Button onClick={save} busy={busy} className="sm:ml-auto">💾 Янги версия сифатида сақлаш</Button>
          </div>
        )}
        <ErrorBox error={err} />
      </Card>

      <Card title="Версиялар тарихи">
        {data.boms.length === 0 ? <Empty>Ҳали версиялар йўқ</Empty> : (
          <div className="space-y-2">
            {data.boms.map((b) => (
              <button key={b.id} onClick={() => setViewId(viewId === b.id ? null : b.id)}
                className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50">
                <span className="font-semibold">v{b.version} {b.is_active ? <Badge color="green">амалда</Badge> : <Badge>архив</Badge>}</span>
                <span className="text-sm text-slate-500">{fmtDateTime(b.created_at)} · {b.profiles?.full_name ?? ''} · серия {fmtQty(b.batch_size)} {pu}</span>
              </button>
            ))}
          </div>
        )}
        {viewed && (
          <div className="mt-4">
            <h3 className="mb-2 font-semibold">Версия v{viewed.version} таркиби</h3>
            <TableWrap>
              <thead><tr><th>Материал</th><th>Норма 1 {pu}</th><th>Йўқотиш %</th><th>Серияга</th></tr></thead>
              <tbody>
                {viewed.bom_lines.map((l) => (
                  <tr key={l.material_id}>
                    <td>{l.materials.name}</td>
                    <td className="num">{String(l.qty_per_unit).replace('.', ',')} {unitLabel(l.materials.unit)}</td>
                    <td className="num">{fmtQty(l.loss_pct)}</td>
                    <td className="num">{fmtQty((l.qty_per_unit ?? 0) * viewed.batch_size)} {unitLabel(l.materials.unit)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </div>
        )}
      </Card>
    </div>
  );
}
