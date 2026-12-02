import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, q } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { BATCH_STATUS, PRODUCT_UNITS } from '../../lib/dict';
import { fmtDate, fmtPct, fmtQty } from '../../lib/format';
import { Card, Empty, ErrorBox, LinkButton, Loading, PageHeader, Select } from '../../components/ui';
import { BatchStatus } from '../../components/badges';

export default function BatchList() {
  const { can } = useAuth();
  const [status, setStatus] = useState('');
  const { data, error, loading, reload } = useLoad(() => {
    let x = sb.from('batches').select('*, products(name,unit)').order('mfg_date', { ascending: false }).order('id', { ascending: false });
    if (status) x = x.eq('status', status);
    return q<any[]>(x.limit(300));
  }, [status]);

  return (
    <div>
      <PageHeader title="🏭 Ишлаб чиқариш (сериялар)" actions={can('production', 'technologist') && <LinkButton to="/production/new" className="w-full sm:w-auto">＋ Янги серия</LinkButton>} />
      <Card>
        <div className="mb-3 sm:max-w-xs">
          <Select value={status} onChange={setStatus} placeholder="Барча ҳолатлар" options={Object.entries(BATCH_STATUS).map(([value, label]) => ({ value, label }))} />
        </div>
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loading /> : !data?.length ? <Empty>Сериялар йўқ</Empty> : (
          <div className="divide-y divide-slate-100">
            {data.map((b) => (
              <Link key={b.id} to={`/production/${b.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="font-semibold">Серия {b.batch_no} <span className="font-normal text-slate-500">· {fmtDate(b.mfg_date)}</span></div>
                  <div className="truncate text-slate-600">{b.products?.name}</div>
                </div>
                <div className="text-right">
                  <div className="num">
                    {b.actual_qty != null
                      ? <><b>{fmtQty(b.actual_qty)}</b> / {fmtQty(b.planned_qty)} {PRODUCT_UNITS[b.products?.unit]} <span className="text-slate-500">({fmtPct((b.actual_qty / b.planned_qty) * 100)})</span></>
                      : <>режа: <b>{fmtQty(b.planned_qty)}</b> {PRODUCT_UNITS[b.products?.unit]}</>}
                  </div>
                  <BatchStatus s={b.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
