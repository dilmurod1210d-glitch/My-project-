import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, q } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { fmtDate, fmtMoney, monthStartISO, todayISO } from '../../lib/format';
import { Card, DateInput, Empty, ErrorBox, Field, LinkButton, Loading, PageHeader } from '../../components/ui';
import { DocStatus } from '../../components/badges';

export default function InboundList() {
  const { can } = useAuth();
  const [from, setFrom] = useState<string | null>(monthStartISO());
  const [to, setTo] = useState<string | null>(todayISO());
  const { data, error, loading, reload } = useLoad(() => {
    let x = sb.from('inbound_docs').select('*, suppliers(name), inbound_lines(count)').order('doc_date', { ascending: false }).order('id', { ascending: false });
    if (from) x = x.gte('doc_date', from);
    if (to) x = x.lte('doc_date', to);
    return q<any[]>(x.limit(500));
  }, [from, to]);

  return (
    <div>
      <PageHeader title="📥 Кирим (хомашё қабул қилиш)" actions={can('warehouse') && <LinkButton to="/inbound/new" className="w-full sm:w-auto">＋ Янги кирим</LinkButton>} />
      <Card>
        <div className="mb-4 grid grid-cols-2 gap-3 sm:max-w-md">
          <Field label="Санадан"><DateInput value={from} onChange={setFrom} /></Field>
          <Field label="Санагача"><DateInput value={to} onChange={setTo} /></Field>
        </div>
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loading /> : !data?.length ? <Empty>Бу даврда кирим йўқ</Empty> : (
          <div className="divide-y divide-slate-100">
            {data.map((d) => (
              <Link key={d.id} to={`/inbound/${d.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="font-semibold">{d.doc_no} <span className="font-normal text-slate-500">· {fmtDate(d.doc_date)}</span></div>
                  <div className="truncate text-slate-600">{d.suppliers?.name} {d.invoice_no && `· юк хати ${d.invoice_no}`}</div>
                </div>
                <div className="text-right">
                  <div className="num font-semibold">{fmtMoney(d.total_uzs)} сўм</div>
                  <div className="text-sm text-slate-500">{d.inbound_lines?.[0]?.count ?? 0} қатор · <DocStatus s={d.status} /></div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
