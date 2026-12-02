import { useParams } from 'react-router-dom';
import { sb, q, rpc } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { CUSTOMER_TYPES, PRODUCT_UNITS } from '../../lib/dict';
import { fmtDate, fmtDateTime, fmtMoney, fmtQty } from '../../lib/format';
import { Button, Card, ErrorBox, Loading, PageHeader, TableWrap, useConfirm, useToast } from '../../components/ui';
import { DocStatus } from '../../components/badges';
import { InfoGrid, PrintHead, Signatures } from '../../components/PrintHead';

export default function ShipmentView() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: d, error, loading, reload } = useLoad(() => q<any>(sb.from('shipments').select(`*,
      customer:customers!shipments_customer_id_fkey(*, regions(name)),
      rep:customers!shipments_sales_rep_id_fkey(name, phone),
      profiles:created_by(full_name),
      shipment_lines(*, products(name,unit,strength,pack_description), lots(lot_no,expiry_date))`).eq('id', id).single()), [id]);

  if (loading && !d) return <Loading />;
  if (error || !d) return <ErrorBox error={error} onRetry={reload} />;
  const lines = [...d.shipment_lines].sort((a: any, b: any) => a.id - b.id);

  async function cancel() {
    if (!(await confirm.ask({ title: 'Жўнатишни бекор қилиш', text: 'Маҳсулот омборга қайтарилади. Давом этасизми?', danger: true, ok: 'Бекор қилиш' }))) return;
    try { await rpc('cancel_shipment', { p_id: d.id }); toast('Жўнатиш бекор қилинди'); reload(); }
    catch (e) { toast((e as Error).message, 'err'); }
  }

  return (
    <div>
      {confirm.node}
      <PageHeader back="/outbound" title={`Жўнатиш ${d.doc_no}`} actions={<>
        <Button variant="secondary" onClick={() => window.print()}>🖨 Юк хатини чоп этиш</Button>
        {can('warehouse') && d.status === 'posted' && <Button variant="danger" onClick={cancel}>Бекор қилиш</Button>}
      </>} />
      <Card className="print-area">
        <PrintHead title="Юк хати (накладная)" no={d.doc_no} date={fmtDate(d.doc_date)} />
        <InfoGrid items={[
          ['Олувчи', d.customer?.name],
          ['Тури', CUSTOMER_TYPES[d.customer?.type]],
          ['СТИР', d.customer?.tin],
          ['Ҳудуд', [d.customer?.regions?.name, d.customer?.district].filter(Boolean).join(', ')],
          ['Телефон', d.customer?.phone],
          ['Шартнома №', d.contract_no],
          ['Савдо вакили', d.rep?.name],
          ['Ҳолати', <DocStatus s={d.status} />],
        ]} />
        <TableWrap>
          <thead><tr><th>№</th><th>Маҳсулот</th><th>Серия</th><th>Яроқлилик</th><th className="text-right">Миқдор</th><th className="text-right">Нарх</th><th className="text-right">Сумма</th></tr></thead>
          <tbody>
            {lines.map((l: any, i: number) => (
              <tr key={l.id}>
                <td>{i + 1}</td>
                <td className="font-medium">{l.products?.name}{l.products?.pack_description && <div className="text-xs text-slate-500">{l.products.pack_description}</div>}</td>
                <td className="num font-semibold">{l.lots?.lot_no}</td>
                <td className="num">{fmtDate(l.lots?.expiry_date)}</td>
                <td className="num text-right">{fmtQty(l.qty)} {PRODUCT_UNITS[l.products?.unit]}</td>
                <td className="num text-right">{fmtMoney(l.price)}</td>
                <td className="num text-right">{fmtMoney(l.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td colSpan={4} className="text-right">Жами:</td>
              <td className="num text-right">{fmtQty(lines.reduce((s: number, l: any) => s + Number(l.qty), 0))}</td>
              <td />
              <td className="num text-right">{fmtMoney(d.total)} сўм</td>
            </tr>
          </tfoot>
        </TableWrap>
        {d.notes && <p className="mt-3"><span className="text-slate-500">Изоҳ:</span> {d.notes}</p>}
        <p className="no-print mt-2 text-sm text-slate-500">Киритди: {d.profiles?.full_name}, {fmtDateTime(d.created_at)}</p>
        <Signatures roles={['Топширди (омборчи)', 'Қабул қилди (олувчи)']} />
      </Card>
    </div>
  );
}
