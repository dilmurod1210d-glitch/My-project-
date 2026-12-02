import { useState } from 'react';
import { sb, q } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { ROLES, o } from '../lib/dict';
import { fmtDateTime } from '../lib/format';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Modal, PageHeader, Select, useToast } from '../components/ui';

const ROLE_HELP: Record<string, string> = {
  admin: 'Ҳамма нарса, фойдаланувчилар ва созламалар',
  technologist: 'Маҳсулотлар, рецептура, материаллар, сериялар',
  warehouse: 'Кирим, жўнатиш, етказиб берувчилар, инвентаризация',
  qc: 'Партияларни тасдиқлаш / рад этиш',
  production: 'Серия яратиш, материал олиш, серияни якунлаш',
  sales: 'Олувчилар ва жўнатиш',
  viewer: 'Фақат кўриш ва ҳисоботлар',
};

export default function Users() {
  const { can, profile } = useAuth();
  const toast = useToast();
  const [edit, setEdit] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useLoad(() => q<any[]>(sb.from('profiles').select('*').order('active').order('created_at')));
  if (!can()) return <ErrorBox error="Бу бўлим фақат администратор учун" />;

  async function save() {
    setBusy(true);
    try {
      await q(sb.from('profiles').update({ role: edit.role, active: edit.active, full_name: edit.full_name }).eq('id', edit.id));
      toast('Сақланди'); setEdit(null); reload();
    } catch (e) { toast((e as Error).message, 'err'); } finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader title="🔐 Фойдаланувчилар" subtitle="Янги ходим ўзи «Рўйхатдан ўтиш» орқали ҳисоб очади, кейин шу ерда унга рол берасиз ва фаоллаштирасиз" />
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : (
        <Card>
          <div className="divide-y divide-slate-100">
            {data?.map((u) => (
              <button key={u.id} onClick={() => setEdit({ ...u })} className="flex w-full flex-wrap items-center justify-between gap-2 py-3 text-left hover:bg-slate-50">
                <div>
                  <div className="font-semibold">{u.full_name || '—'} {u.id === profile?.id && <Badge color="teal">сиз</Badge>}</div>
                  <div className="text-sm text-slate-500">{u.email} · {fmtDateTime(u.created_at)}</div>
                </div>
                <div className="flex gap-2">
                  {u.active ? <Badge color="green">{ROLES[u.role]}</Badge> : <Badge color="amber">Тасдиқлаш кутмоқда</Badge>}
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}
      {edit && (
        <Modal title={edit.email} onClose={() => setEdit(null)} footer={<>
          <Button variant="secondary" onClick={() => setEdit(null)}>Бекор қилиш</Button>
          <Button onClick={save} busy={busy}>Сақлаш</Button></>}>
          <div className="grid gap-4">
            <Field label="Исм-фамилия"><Input value={edit.full_name ?? ''} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} /></Field>
            <Field label="Рол" hint={ROLE_HELP[edit.role]}>
              <Select value={edit.role} onChange={(v) => setEdit({ ...edit, role: v })} options={o.roles} disabled={edit.id === profile?.id} />
            </Field>
            <label className="flex min-h-12 items-center gap-3 text-lg">
              <input type="checkbox" className="h-6 w-6" checked={edit.active} disabled={edit.id === profile?.id}
                onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />
              Фаол (тизимга кира олади)
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}
