import { Link } from 'react-router-dom';
import { sb, q } from '../lib/supabase';
import { useLoad } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { addDaysISO, fmtMoney, fmtQty, monthStartISO, num, todayISO } from '../lib/format';
import { unitLabel } from '../lib/dict';
import { useSettings, warnDays } from '../lib/settings';
import { ErrorBox, Loading, cx } from '../components/ui';
import { Expiry } from '../components/badges';

export default function Dashboard() {
  const { can, profile } = useAuth();
  const settings = useSettings();
  const wd = warnDays(settings);
  const { data, error, reload } = useLoad(async () => {
    const m0 = monthStartISO();
    const [inb, batches, ships, prods, mats, quarantine, expiring] = await Promise.all([
      q<any[]>(sb.from('inbound_docs').select('total_uzs').eq('status', 'posted').gte('doc_date', m0)),
      q<any[]>(sb.from('batches').select('actual_qty,status').gte('mfg_date', m0).neq('status', 'cancelled')),
      q<any[]>(sb.from('shipments').select('total').eq('status', 'posted').gte('doc_date', m0)),
      q<any[]>(sb.from('v_product_totals').select('name,available,price,unit')),
      q<any[]>(sb.from('v_material_totals').select('material_id,name,available,min_stock,unit')),
      q<any[]>(sb.from('v_stock').select('lot_id').eq('location_kind', 'quarantine')),
      q<any[]>(sb.from('v_stock').select('lot_id,lot_no,item_name,expiry_date,qty,unit,location_kind')
        .neq('location_kind', 'rejected').lte('expiry_date', addDaysISO(todayISO(), wd)).order('expiry_date').limit(20)),
    ]);
    return { inb, batches, ships, prods, mats, quarantine, expiring };
  }, [wd]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const low = data.mats.filter((m) => num(m.available) < num(m.min_stock));
  const qcCount = new Set(data.quarantine.map((r) => r.lot_id)).size;
  const inStock = data.prods.filter((p) => num(p.available) > 0);
  const tiles = [
    { to: '/inbound', icon: '📥', q: 'Қандай хомашё келди?', v: `${fmtMoney(data.inb.reduce((s, r) => s + num(r.total_uzs), 0))} сўм`, h: `шу ой: ${data.inb.length} та кирим`, c: 'from-sky-600 to-sky-800' },
    { to: '/production', icon: '🏭', q: 'Қанча ишлаб чиқарилди?', v: fmtQty(data.batches.reduce((s, r) => s + num(r.actual_qty), 0)), h: `шу ой: ${data.batches.length} та серия`, c: 'from-brand-600 to-brand-800' },
    { to: '/outbound', icon: '🚚', q: 'Кимга жўнатилди?', v: `${fmtMoney(data.ships.reduce((s, r) => s + num(r.total), 0))} сўм`, h: `шу ой: ${data.ships.length} та жўнатиш`, c: 'from-violet-600 to-violet-800' },
    { to: '/stock', icon: '📦', q: 'Омборда нима бор?', v: `${inStock.length} та маҳсулот`, h: `сотувга тайёр · ${data.mats.filter((m) => num(m.available) > 0).length} хил хомашё`, c: 'from-amber-500 to-amber-700' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Ассалому алайкум{profile?.full_name ? `, ${profile.full_name}` : ''}!</h1>
        <p className="text-slate-500">Шу ойнинг кўрсаткичлари</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.to} to={t.to} className={cx('rounded-2xl bg-gradient-to-br p-5 text-white shadow-md transition active:scale-[0.98]', t.c)}>
            <div className="flex items-center justify-between"><span className="text-lg font-semibold">{t.q}</span><span className="text-3xl">{t.icon}</span></div>
            <div className="num mt-3 text-2xl font-bold">{t.v}</div>
            <div className="text-sm opacity-90">{t.h}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {can('warehouse') && <QuickBtn to="/inbound/new" icon="📥" label="Янги кирим" />}
        {can('production', 'technologist') && <QuickBtn to="/production/new" icon="🏭" label="Янги серия" />}
        {can('sales', 'warehouse') && <QuickBtn to="/outbound/new" icon="🚚" label="Янги жўнатиш" />}
        {can('qc') && <QuickBtn to="/qc" icon="🔬" label="Сифат назорати" badge={qcCount} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Alert title="🔬 Сифат назоратини кутмоқда" to="/qc" count={qcCount} color="amber"
          empty="Карантинда партия йўқ">{qcCount > 0 && <p>{qcCount} та партия текширувни кутмоқда. Улар тасдиқлангунча ишлатилмайди ва сотилмайди.</p>}</Alert>
        <Alert title="⚠ Минимумдан кам хомашё" to="/stock" count={low.length} color="red" empty="Барча хомашё етарли">
          <ul className="space-y-1">{low.slice(0, 8).map((m) => (
            <li key={m.material_id} className="flex justify-between gap-2"><span className="truncate">{m.name}</span>
              <span className="num shrink-0 font-semibold text-red-700">{fmtQty(m.available)} / {fmtQty(m.min_stock)} {unitLabel(m.unit)}</span></li>))}</ul>
        </Alert>
        <Alert title={`⏰ Муддати ${wd} кунда тугайди`} to="/stock" count={data.expiring.length} color="red" empty="Муддати яқин партия йўқ">
          <ul className="space-y-1">{data.expiring.slice(0, 8).map((r) => (
            <li key={`${r.lot_id}${r.location_kind}`} className="flex justify-between gap-2"><span className="truncate">{r.item_name} <span className="num text-slate-500">{r.lot_no}</span></span>
              <span className="shrink-0"><Expiry d={r.expiry_date} warnDays={wd} /></span></li>))}</ul>
        </Alert>
      </div>
    </div>
  );
}

function QuickBtn({ to, icon, label, badge }: { to: string; icon: string; label: string; badge?: number }) {
  return (
    <Link to={to} className="relative flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl bg-white p-3 text-center font-semibold shadow-sm ring-1 ring-slate-200 active:bg-slate-50">
      <span className="text-3xl">{icon}</span>{label}
      {!!badge && <span className="absolute right-2 top-2 rounded-full bg-red-600 px-2 text-sm text-white">{badge}</span>}
    </Link>
  );
}

function Alert({ title, to, count, color, empty, children }: {
  title: string; to: string; count: number; color: 'red' | 'amber'; empty: string; children: React.ReactNode;
}) {
  return (
    <Link to={to} className={cx('block rounded-2xl bg-white p-4 shadow-sm ring-1', count ? (color === 'red' ? 'ring-red-200' : 'ring-amber-200') : 'ring-slate-200')}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-bold">{title}</h2>
        <span className={cx('rounded-full px-2.5 text-sm font-bold', count ? (color === 'red' ? 'bg-red-600 text-white' : 'bg-amber-500 text-white') : 'bg-emerald-100 text-emerald-800')}>{count || '✓'}</span>
      </div>
      {count ? children : <p className="text-slate-500">{empty}</p>}
    </Link>
  );
}
