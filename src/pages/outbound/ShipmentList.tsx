import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, q } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { CUSTOMER_TYPES } from '../../lib/dict';
import { fmtDate, fmtMoney, monthStartISO, todayISO } from '../../lib/format';
import { Card, DateInput, Empty, ErrorBox, Field, LinkButton, Loading, PageHeader } from '../../components/ui';
import { DocStatus } from '../../components/badges';

export default function ShipmentList() {
  const { can } = useAuth();
  const [from, setFrom] = useState<string | null>(monthStartISO());
  const [to, setTo] = useState<string | null>(todayISO());
  const { data, error, loading, reload } = useLoad(() => {
    let x = sb.from('shipments').select('*, customers!shipments_customer_id_fkey(name,type,regions(name))').order('doc_date', { ascending: false }).order('id', { ascending: false });
    if (from) x = x.gte('doc_date', from);
    if (to) x = x.lte('doc_date', to);
    return q<any[]>(x.limit(500));
  }, [from, to]);
  const total = (data ?? []).filter((d) => d.status === 'posted').reduce((s, d) => s + Number(d.total), 0);

  return (
    <div>
      <PageHeader title="🚚 Жўнатиш (тайёр маҳсулот чиқими)" actions={can('sales', 'warehouse') && <LinkButton to="/outbound/new" className="w-full sm:w-auto">＋ Янги жўнатиш</LinkButton>} />
      <Card>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="grid grid-cols-2 gap-3 sm:w-96">
            <Field label="Санадан"><DateInput value={from} onChange={setFrom} /></Field>
            <Field label="Санагача"><DateInput value={to} onChange={setTo} /></Field>
          </div>
          <div className="ml-auto text-right"><div className="text-sm text-slate-500">Давр бўйича жами</div><div className="num text-xl font-bold">{fmtMoney(total)} сўм</div></div>
        </div>
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loading /> : !data?.length ? <Empty>Бу даврда жўнатиш йўқ</Empty> : (
          <div className="divide-y divide-slate-100">
            {data.map((d) => (
              <Link key={d.id} to={`/outbound/${d.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="font-semibold">{d.doc_no} <span className="font-normal text-slate-500">· {fmtDate(d.doc_date)}</span></div>
                  <div className="truncate text-slate-600">{d.customers?.name} <span className="text-slate-400">· {CUSTOMER_TYPES[d.customers?.type]}{d.customers?.regions && `, ${d.customers.regions.name}`}</span></div>
                </div>
                <div className="text-right">
                  <div className="num font-semibold">{fmtMoney(d.total)} сўм</div>
                  <DocStatus s={d.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
