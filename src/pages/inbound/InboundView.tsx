import { useParams } from 'react-router-dom';
import { sb, q, rpc, openCoa, uploadCoa } from '../../lib/supabase';
import { useLoad } from '../../lib/hooks';
import { useAuth } from '../../lib/auth';
import { unitLabel } from '../../lib/dict';
import { fmtDate, fmtDateTime, fmtMoney, fmtPrice, fmtQty } from '../../lib/format';
import { Button, Card, ErrorBox, Loading, PageHeader, TableWrap, useConfirm, useToast } from '../../components/ui';
import { DocStatus, LotStatus } from '../../components/badges';
import { InfoGrid, PrintHead, Signatures } from '../../components/PrintHead';

export default function InboundView() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: d, error, loading, reload } = useLoad(() => q<any>(
    sb.from('inbound_docs')
      .select('*, suppliers(*), profiles:created_by(full_name), inbound_lines(*, materials(name,unit), lots(id,lot_no,status))')
      .eq('id', id).single(),
  ), [id]);

  if (loading && !d) return <Loading />;
  if (error || !d) return <ErrorBox error={error} onRetry={reload} />;
  const lines = [...d.inbound_lines].sort((a: any, b: any) => a.id - b.id);

  async function cancel() {
    if (!(await confirm.ask({ title: 'Киримни бекор қилиш', text: 'Ҳужжат бекор қилинади ва партиялар қолдиқдан чиқарилади. Давом этасизми?', danger: true, ok: 'Бекор қилиш' }))) return;
    try { await rpc('cancel_inbound', { p_doc: d.id }); toast('Кирим бекор қилинди'); reload(); }
    catch (e) { toast((e as Error).message, 'err'); }
  }

  async function attach(lotId: number, file: File | undefined) {
    if (!file) return;
    try {
      const path = await uploadCoa(file);
      await rpc('attach_coa', { p_lot: lotId, p_path: path });
      toast('Сертификат юкланди');
      reload();
    } catch (e) { toast((e as Error).message, 'err'); }
  }

  return (
    <div>
      {confirm.node}
      <PageHeader
        back="/inbound"
        title={`Кирим ${d.doc_no}`}
        actions={<>
          <Button variant="secondary" onClick={() => window.print()}>🖨 Чоп этиш</Button>
          {can('warehouse') && d.status === 'posted' && <Button variant="danger" onClick={cancel}>Бекор қилиш</Button>}
        </>}
      />
      <Card className="print-area">
        <PrintHead title="Хомашё кирим ҳужжати" no={d.doc_no} date={fmtDate(d.doc_date)} />
        <InfoGrid items={[
          ['Етказиб берувчи', d.suppliers?.name],
          ['СТИР', d.suppliers?.tin],
          ['Юк хати №', d.invoice_no],
          ['Валюта', d.currency === 'UZS' ? 'сўм' : `${d.currency}, курс ${fmtMoney(d.rate)}`],
          ['Ҳолати', <DocStatus s={d.status} />],
          ['Киритди', `${d.profiles?.full_name ?? ''}, ${fmtDateTime(d.created_at)}`],
        ]} />
        <TableWrap>
          <thead>
            <tr>
              <th>№</th><th>Материал</th><th>Ички партия</th><th>Етк. партияси</th><th>Яроқлилик</th>
              <th className="text-right">Миқдор</th><th className="text-right">Нарх ({d.currency})</th><th className="text-right">Сумма ({d.currency})</th>
              <th>Сифат</th><th className="no-print">Сертификат</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l: any, i: number) => (
              <tr key={l.id}>
                <td>{i + 1}</td>
                <td className="font-medium">{l.materials?.name}</td>
                <td className="num font-semibold">{l.lots?.lot_no}</td>
                <td>{l.supplier_lot || '—'}</td>
                <td className="num">{fmtDate(l.expiry_date)}</td>
                <td className="num text-right">{fmtQty(l.qty)} {unitLabel(l.unit)}</td>
                <td className="num text-right">{fmtPrice(l.price)}</td>
                <td className="num text-right">{fmtMoney(l.amount)}</td>
                <td>{l.lots && <LotStatus s={l.lots.status} />}</td>
                <td className="no-print">
                  {l.coa_path ? (
                    <Button size="sm" variant="secondary" onClick={() => openCoa(l.coa_path)}>📄 Кўриш</Button>
                  ) : can('warehouse', 'qc') && l.lots ? (
                    <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-brand-50 px-3 text-sm font-semibold text-brand-800">
                      ⬆ Юклаш
                      <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => attach(l.lots.id, e.target.files?.[0])} />
                    </label>
                  ) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-bold">
              <td colSpan={7} className="text-right">Жами:</td>
              <td className="num text-right">{fmtMoney(lines.reduce((s: number, l: any) => s + Number(l.amount), 0))}</td>
              <td colSpan={2} />
            </tr>
            {d.currency !== 'UZS' && (
              <tr className="font-bold">
                <td colSpan={7} className="text-right">Жами, сўм:</td>
                <td className="num text-right">{fmtMoney(d.total_uzs)}</td>
                <td colSpan={2} />
              </tr>
            )}
          </tfoot>
        </TableWrap>
        {d.notes && <p className="mt-3"><span className="text-slate-500">Изоҳ:</span> {d.notes}</p>}
        <Signatures roles={['Топширди (етказиб берувчи)', 'Қабул қилди (омборчи)']} />
      </Card>
    </div>
  );
}
