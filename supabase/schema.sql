-- =====================================================================
--  AKSON Warehouse & Production Accounting — database schema
--  Paste this whole file into Supabase → SQL Editor → Run (once).
--
--  Design notes
--  * Every quantity is NUMERIC(18,3); money NUMERIC(18,2); exchange rates
--    NUMERIC(18,4). BOM norms per 1 unit of product use NUMERIC(18,6)
--    because a norm per one box can be smaller than 0.001 of a unit.
--  * Stock is a ledger: stock_movements holds signed quantities per
--    (lot, location). The balance is simply SUM(qty). Nobody writes to the
--    ledger directly — only the SECURITY DEFINER functions below, which
--    check the user's role and keep every document atomic.
--  * Error messages raised here are shown to users, so they are in
--    Uzbek (Cyrillic).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Helpers that do not depend on tables
-- ---------------------------------------------------------------------
create or replace function public.today_tk() returns date
language sql stable as $$
  select (now() at time zone 'Asia/Tashkent')::date
$$;

-- ---------------------------------------------------------------------
-- Users & roles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'viewer'
              check (role in ('admin','technologist','warehouse','qc','production','sales','viewer')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

-- Admin always passes. Usage: has_role('qc','warehouse')
create or replace function public.has_role(variadic roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'admin' or public.app_role() = any(roles), false)
$$;

create or replace function public.require_role(variadic roles text[]) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(variadic roles) then
    raise exception 'Сизда бу амал учун рухсат йўқ';
  end if;
end $$;

-- New auth user → profile. The very first user becomes admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Everyone after the first user starts INACTIVE: an admin must switch
  -- them on and give them a role before they can see any data.
  insert into public.profiles (id, email, full_name, role, active)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when exists (select 1 from public.profiles) then 'viewer' else 'admin' end,
    not exists (select 1 from public.profiles)
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Settings & document numbering
-- ---------------------------------------------------------------------
create table if not exists public.settings (
  key   text primary key,
  value text not null
);

insert into public.settings (key, value) values
  ('company_name',          '«AKSON» МЧЖ'),
  ('company_details',       'Akson Pharmaceutical, Ўзбекистон'),
  -- Tokens: {YYYY} {YY} {MM} {DD} {SEQn} (n = number of digits).
  -- The counter restarts whenever the rest of the number changes
  -- (e.g. every month for {SEQ2}{MM}{YY}).
  ('batch_no_format',       '{SEQ2}{MM}{YY}'),
  ('lot_no_format',         'RM-{YYYY}-{SEQ4}'),
  ('inbound_no_format',     'КР-{YYYY}-{SEQ4}'),
  ('shipment_no_format',    'ЖН-{YYYY}-{SEQ4}'),
  ('expiry_warning_days',   '90')
on conflict (key) do nothing;

create table if not exists public.doc_counters (
  scope text primary key,
  last  integer not null
);

create or replace function public.next_number(p_kind text, p_date date) returns text
language plpgsql security definer set search_path = public as $$
declare
  fmt text; base text; m text[]; width int; n int;
begin
  select value into fmt from settings where key = p_kind || '_no_format';
  fmt := coalesce(nullif(fmt, ''), upper(p_kind) || '-{YYYY}-{SEQ4}');
  base := replace(replace(replace(replace(fmt,
            '{YYYY}', to_char(p_date, 'YYYY')),
            '{YY}',   to_char(p_date, 'YY')),
            '{MM}',   to_char(p_date, 'MM')),
            '{DD}',   to_char(p_date, 'DD'));
  m := regexp_match(base, '\{SEQ(\d)\}');
  width := coalesce(m[1]::int, 4);
  insert into doc_counters (scope, last) values (p_kind || '|' || base, 1)
  on conflict (scope) do update set last = doc_counters.last + 1
  returning last into n;
  if m is null then
    return base || lpad(n::text, width, '0');
  end if;
  return regexp_replace(base, '\{SEQ\d\}', lpad(n::text, width, '0'));
end $$;

-- ---------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------
create table if not exists public.units (
  code      text primary key,          -- kg, g, L, mL, pcs, m, roll
  dimension text not null,             -- mass, volume, count, length, roll
  factor    numeric(18,6) not null,    -- to the dimension's base unit
  sort      int not null default 0
);
insert into public.units (code, dimension, factor, sort) values
  ('kg','mass',1000,1), ('g','mass',1,2),
  ('L','volume',1000,3), ('mL','volume',1,4),
  ('pcs','count',1,5), ('m','length',1,6), ('roll','roll',1,7)
on conflict (code) do nothing;

create table if not exists public.regions (
  id   bigint generated always as identity primary key,
  name text not null unique,
  sort int not null default 0
);
insert into public.regions (name, sort) values
  ('Тошкент шаҳри',1), ('Тошкент вилояти',2), ('Андижон вилояти',3),
  ('Наманган вилояти',4), ('Фарғона вилояти',5), ('Сирдарё вилояти',6),
  ('Жиззах вилояти',7), ('Самарқанд вилояти',8), ('Қашқадарё вилояти',9),
  ('Сурхондарё вилояти',10), ('Бухоро вилояти',11), ('Навоий вилояти',12),
  ('Хоразм вилояти',13), ('Қорақалпоғистон Республикаси',14)
on conflict (name) do nothing;

create table if not exists public.locations (
  id        bigint generated always as identity primary key,
  name      text not null unique,
  kind      text not null check (kind in ('raw','quarantine','finished','rejected','other')),
  is_system boolean not null default false,
  active    boolean not null default true,
  notes     text
);
insert into public.locations (name, kind, is_system) values
  ('Хомашё омбори','raw',true),
  ('Карантин','quarantine',true),
  ('Тайёр маҳсулот омбори','finished',true),
  ('Брак / Рад этилганлар','rejected',true)
on conflict (name) do nothing;

create or replace function public.system_location(p_kind text) returns bigint
language sql stable security definer set search_path = public as $$
  select id from locations where kind = p_kind order by is_system desc, id limit 1
$$;

-- ---------------------------------------------------------------------
-- Master data
-- ---------------------------------------------------------------------
create table if not exists public.suppliers (
  id         bigint generated always as identity primary key,
  name       text not null,
  tin        text,
  phone      text,
  address    text,
  country    text default 'Ўзбекистон',
  notes      text,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.customers (
  id           bigint generated always as identity primary key,
  name         text not null,
  type         text not null default 'pharmacy'
               check (type in ('dealer','pharmacy','distributor','employee','other')),
  tin          text,
  phone        text,
  region_id    bigint references public.regions(id),
  district     text,
  sales_rep_id bigint references public.customers(id),
  contract_no  text,
  notes        text,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create table if not exists public.materials (
  id            bigint generated always as identity primary key,
  name          text not null,
  type          text not null check (type in ('api','excipient','primary_pack','secondary_pack')),
  unit          text not null references public.units(code),
  min_stock     numeric(18,3) not null default 0,
  roll_length_m numeric(18,3),          -- metres in 1 roll (only for roll/m materials)
  notes         text,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.products (
  id                bigint generated always as identity primary key,
  name              text not null,
  brand             text,
  dosage_form       text not null check (dosage_form in ('tablet','capsule','sachet','suppository','syrup','spray')),
  strength          text,
  pack_description  text,
  unit              text not null default 'box' check (unit in ('box','pcs')),
  price             numeric(18,2) not null default 0,
  shelf_life_months int not null default 24 check (shelf_life_months > 0),
  barcode           text,
  category          text not null default 'medicine' check (category in ('medicine','supplement')),
  notes             text,
  active            boolean not null default true,
  created_at        timestamptz not null default now()
);

-- Bill of materials, versioned. Exactly one active version per product.
create table if not exists public.boms (
  id          bigint generated always as identity primary key,
  product_id  bigint not null references public.products(id),
  version     int not null,
  batch_size  numeric(18,3) not null check (batch_size > 0),  -- in product units (boxes / pcs)
  batch_mass  text,                                           -- free text, e.g. "100 кг масса"
  notes       text,
  is_active   boolean not null default true,
  created_by  uuid references public.profiles(id),
  created_at  timestamptz not null default now(),
  archived_at timestamptz,
  unique (product_id, version)
);
create unique index if not exists boms_one_active on public.boms(product_id) where is_active;

create table if not exists public.bom_lines (
  id           bigint generated always as identity primary key,
  bom_id       bigint not null references public.boms(id) on delete cascade,
  material_id  bigint not null references public.materials(id),
  qty_per_unit numeric(18,6) not null check (qty_per_unit > 0),  -- in the material's unit
  loss_pct     numeric(6,2) not null default 0 check (loss_pct >= 0 and loss_pct < 100),
  notes        text,
  unique (bom_id, material_id)
);

-- ---------------------------------------------------------------------
-- Lots & stock ledger
-- ---------------------------------------------------------------------
create table if not exists public.lots (
  id            bigint generated always as identity primary key,
  lot_no        text not null unique,
  item_kind     text not null check (item_kind in ('material','product')),
  material_id   bigint references public.materials(id),
  product_id    bigint references public.products(id),
  supplier_id   bigint references public.suppliers(id),
  supplier_lot  text,
  mfg_date      date,
  expiry_date   date,
  status        text not null default 'quarantine'
                check (status in ('quarantine','approved','rejected','returned','cancelled')),
  qc_note       text,
  qc_by         uuid references public.profiles(id),
  qc_at         timestamptz,
  unit_cost_uzs numeric(18,2) not null default 0,   -- per 1 unit of the item
  coa_path      text,                               -- storage path of certificate of analysis
  batch_id      bigint,                             -- for product lots
  created_at    timestamptz not null default now(),
  check ((item_kind = 'material' and material_id is not null and product_id is null)
      or (item_kind = 'product'  and product_id  is not null and material_id is null))
);

create table if not exists public.stock_movements (
  id          bigint generated always as identity primary key,
  lot_id      bigint not null references public.lots(id),
  location_id bigint not null references public.locations(id),
  qty         numeric(18,3) not null check (qty <> 0),
  doc_type    text not null check (doc_type in (
                'inbound','inbound_cancel','qc_transfer','return_supplier',
                'production_issue','production_return','production_output',
                'shipment','shipment_cancel','adjustment','transfer')),
  doc_id      bigint,
  note        text,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists stock_movements_lot on public.stock_movements(lot_id, location_id);
create index if not exists stock_movements_doc on public.stock_movements(doc_type, doc_id);

create or replace function public.lot_balance(p_lot bigint, p_location bigint) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(qty), 0) from stock_movements where lot_id = p_lot and location_id = p_location
$$;

create or replace function public.move_stock(p_lot bigint, p_location bigint, p_qty numeric,
                                             p_doc_type text, p_doc_id bigint, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_qty = 0 then return; end if;
  if p_qty < 0 and lot_balance(p_lot, p_location) + p_qty < 0 then
    raise exception 'Омборда етарли миқдор йўқ (партия %)', (select lot_no from lots where id = p_lot);
  end if;
  insert into stock_movements (lot_id, location_id, qty, doc_type, doc_id, note)
  values (p_lot, p_location, p_qty, p_doc_type, p_doc_id, p_note);
end $$;

-- ---------------------------------------------------------------------
-- Unit conversion
-- ---------------------------------------------------------------------
create or replace function public.convert_qty(p_qty numeric, p_from text, p_to text, p_roll_m numeric)
returns numeric language plpgsql stable set search_path = public as $$
declare uf record; ut record;
begin
  if p_from = p_to then return p_qty; end if;
  select * into uf from units where code = p_from;
  select * into ut from units where code = p_to;
  if uf is null or ut is null then
    raise exception 'Нотўғри ўлчов бирлиги: % → %', p_from, p_to;
  end if;
  if p_from = 'roll' and p_to = 'm' or p_from = 'm' and p_to = 'roll' then
    if coalesce(p_roll_m, 0) <= 0 then
      raise exception 'Материал учун 1 рулондаги метр миқдори киритилмаган';
    end if;
    return case when p_from = 'roll' then p_qty * p_roll_m else p_qty / p_roll_m end;
  end if;
  if uf.dimension <> ut.dimension then
    raise exception 'Ўлчов бирлигини ўзгартириб бўлмайди: % → %', p_from, p_to;
  end if;
  return p_qty * uf.factor / ut.factor;
end $$;

-- ---------------------------------------------------------------------
-- INBOUND
-- ---------------------------------------------------------------------
create table if not exists public.inbound_docs (
  id          bigint generated always as identity primary key,
  doc_no      text not null unique,
  doc_date    date not null,
  supplier_id bigint not null references public.suppliers(id),
  invoice_no  text,
  currency    text not null default 'UZS' check (currency in ('UZS','USD','EUR')),
  rate        numeric(18,4) not null default 1 check (rate > 0),
  notes       text,
  status      text not null default 'posted' check (status in ('posted','cancelled')),
  total_uzs   numeric(18,2) not null default 0,
  created_by  uuid references public.profiles(id) default auth.uid(),
  created_at  timestamptz not null default now()
);

create table if not exists public.inbound_lines (
  id           bigint generated always as identity primary key,
  doc_id       bigint not null references public.inbound_docs(id) on delete cascade,
  material_id  bigint not null references public.materials(id),
  qty          numeric(18,3) not null check (qty > 0),
  unit         text not null references public.units(code),
  price        numeric(18,4) not null default 0,      -- in document currency, per unit (4 dp: e.g. 0.0025 USD per g)
  amount       numeric(18,2) not null default 0,      -- in document currency
  amount_uzs   numeric(18,2) not null default 0,
  supplier_lot text,
  mfg_date     date,
  expiry_date  date,
  coa_path     text,
  lot_id       bigint references public.lots(id)
);

create or replace function public.create_inbound(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_doc bigint; v_date date; v_rate numeric; v_cur text; l jsonb; m record;
  v_qty numeric; v_base numeric; v_amount numeric; v_amount_uzs numeric;
  v_lot bigint; v_line bigint; v_total numeric := 0; v_quar bigint;
begin
  perform require_role('warehouse');
  v_date := coalesce((p->>'doc_date')::date, today_tk());
  v_cur  := coalesce(p->>'currency', 'UZS');
  v_rate := case when v_cur = 'UZS' then 1 else (p->>'rate')::numeric end;
  if v_rate is null or v_rate <= 0 then raise exception 'Валюта курсини киритинг'; end if;
  if p->>'supplier_id' is null then raise exception 'Етказиб берувчини танланг'; end if;
  if jsonb_array_length(coalesce(p->'lines','[]')) = 0 then raise exception 'Камида битта қатор киритинг'; end if;
  v_quar := system_location('quarantine');

  insert into inbound_docs (doc_no, doc_date, supplier_id, invoice_no, currency, rate, notes)
  values (next_number('inbound', v_date), v_date, (p->>'supplier_id')::bigint,
          p->>'invoice_no', v_cur, v_rate, p->>'notes')
  returning id into v_doc;

  for l in select * from jsonb_array_elements(p->'lines') loop
    select * into m from materials where id = (l->>'material_id')::bigint;
    if m is null then raise exception 'Материал танланмаган'; end if;
    v_qty := round((l->>'qty')::numeric, 3);
    if v_qty is null or v_qty <= 0 then raise exception 'Миқдор нолдан катта бўлиши керак (%)', m.name; end if;
    if (l->>'expiry_date') is not null and (l->>'expiry_date')::date <= v_date then
      raise exception 'Яроқлилик муддати ўтган материални қабул қилиб бўлмайди (%)', m.name;
    end if;
    v_base := round(convert_qty(v_qty, coalesce(l->>'unit', m.unit), m.unit, m.roll_length_m), 3);
    v_amount := round(v_qty * coalesce((l->>'price')::numeric, 0), 2);
    v_amount_uzs := round(v_amount * v_rate, 2);
    v_total := v_total + v_amount_uzs;

    insert into lots (lot_no, item_kind, material_id, supplier_id, supplier_lot, mfg_date, expiry_date,
                      status, unit_cost_uzs, coa_path)
    values (next_number('lot', v_date), 'material', m.id, (p->>'supplier_id')::bigint,
            l->>'supplier_lot', (l->>'mfg_date')::date, (l->>'expiry_date')::date,
            'quarantine', case when v_base > 0 then round(v_amount_uzs / v_base, 2) else 0 end,
            l->>'coa_path')
    returning id into v_lot;

    insert into inbound_lines (doc_id, material_id, qty, unit, price, amount, amount_uzs,
                               supplier_lot, mfg_date, expiry_date, coa_path, lot_id)
    values (v_doc, m.id, v_qty, coalesce(l->>'unit', m.unit), coalesce((l->>'price')::numeric, 0),
            v_amount, v_amount_uzs, l->>'supplier_lot', (l->>'mfg_date')::date,
            (l->>'expiry_date')::date, l->>'coa_path', v_lot)
    returning id into v_line;

    perform move_stock(v_lot, v_quar, v_base, 'inbound', v_doc);
  end loop;

  update inbound_docs set total_uzs = v_total where id = v_doc;
  return v_doc;
end $$;

-- Cancel an inbound document — only while none of its lots were used.
create or replace function public.cancel_inbound(p_doc bigint) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform require_role('warehouse');
  if (select status from inbound_docs where id = p_doc) <> 'posted' then
    raise exception 'Ҳужжат аллақачон бекор қилинган';
  end if;
  if exists (select 1 from stock_movements sm join inbound_lines il on il.lot_id = sm.lot_id
             where il.doc_id = p_doc
               and sm.doc_type not in ('inbound','qc_transfer')) then
    raise exception 'Бу кирим партияларидан фойдаланилган — бекор қилиб бўлмайди';
  end if;
  for r in select sm.lot_id, sm.location_id, sum(sm.qty) q
           from stock_movements sm join inbound_lines il on il.lot_id = sm.lot_id
           where il.doc_id = p_doc group by 1, 2 having sum(sm.qty) <> 0 loop
    perform move_stock(r.lot_id, r.location_id, -r.q, 'inbound_cancel', p_doc);
  end loop;
  update lots set status = 'cancelled' where id in (select lot_id from inbound_lines where doc_id = p_doc);
  update inbound_docs set status = 'cancelled' where id = p_doc;
end $$;

create or replace function public.attach_coa(p_lot bigint, p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_role('warehouse','qc');
  update lots set coa_path = p_path where id = p_lot;
  update inbound_lines set coa_path = p_path where lot_id = p_lot;
end $$;

-- ---------------------------------------------------------------------
-- QUALITY CONTROL
-- ---------------------------------------------------------------------
-- Approve: quarantine → raw (materials) / finished (products).
-- Reject:  any non-rejected location → rejected.
create or replace function public.qc_decide(p_lot bigint, p_decision text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_lot record; v_target bigint; r record;
begin
  perform require_role('qc');
  select * into v_lot from lots where id = p_lot for update;
  if v_lot is null then raise exception 'Партия топилмади'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Нотўғри қарор'; end if;
  if p_decision = 'approved' and v_lot.status <> 'quarantine' then
    raise exception 'Фақат карантиндаги партияни тасдиқлаш мумкин';
  end if;
  if p_decision = 'rejected' and v_lot.status not in ('quarantine','approved') then
    raise exception 'Бу партияни рад этиб бўлмайди';
  end if;
  if p_decision = 'rejected' and coalesce(trim(p_note), '') = '' then
    raise exception 'Рад этиш сабабини ёзинг';
  end if;

  if p_decision = 'approved' then
    v_target := system_location(case when v_lot.item_kind = 'material' then 'raw' else 'finished' end);
  else
    v_target := system_location('rejected');
  end if;

  for r in select sm.location_id, sum(sm.qty) q from stock_movements sm
           join locations l on l.id = sm.location_id
           where sm.lot_id = p_lot and l.kind <> 'rejected'
             and (p_decision = 'rejected' or l.kind = 'quarantine')
           group by 1 having sum(sm.qty) > 0 loop
    perform move_stock(p_lot, r.location_id, -r.q, 'qc_transfer', p_lot, p_note);
    perform move_stock(p_lot, v_target,       r.q, 'qc_transfer', p_lot, p_note);
  end loop;

  update lots set status = p_decision, qc_note = p_note, qc_by = auth.uid(), qc_at = now() where id = p_lot;

  if v_lot.item_kind = 'product' and v_lot.batch_id is not null then
    update batches set status = case when p_decision = 'approved' then 'released' else 'rejected' end
    where id = v_lot.batch_id and status in ('completed','released');
  end if;
end $$;

create or replace function public.return_to_supplier(p_lot bigint, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform require_role('warehouse','qc');
  if (select status from lots where id = p_lot) <> 'rejected' then
    raise exception 'Фақат рад этилган партияни қайтариш мумкин';
  end if;
  for r in select location_id, sum(qty) q from stock_movements where lot_id = p_lot
           group by 1 having sum(qty) > 0 loop
    perform move_stock(p_lot, r.location_id, -r.q, 'return_supplier', p_lot, p_note);
  end loop;
  update lots set status = 'returned', qc_note = coalesce(p_note, qc_note) where id = p_lot;
end $$;

-- ---------------------------------------------------------------------
-- STOCK adjustments / transfers
-- ---------------------------------------------------------------------
create or replace function public.adjust_stock(p_lot bigint, p_location bigint, p_new_qty numeric, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare d numeric;
begin
  perform require_role('warehouse');
  if coalesce(trim(p_note), '') = '' then raise exception 'Тузатиш сабабини ёзинг'; end if;
  if p_new_qty < 0 then raise exception 'Миқдор манфий бўлиши мумкин эмас'; end if;
  d := round(p_new_qty, 3) - lot_balance(p_lot, p_location);
  perform move_stock(p_lot, p_location, d, 'adjustment', null, p_note);
end $$;

create or replace function public.transfer_stock(p_lot bigint, p_from bigint, p_to bigint, p_qty numeric, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare k_from text; k_to text;
begin
  perform require_role('warehouse');
  select kind into k_from from locations where id = p_from;
  select kind into k_to   from locations where id = p_to;
  if k_from in ('quarantine','rejected') or k_to in ('quarantine','rejected') then
    raise exception 'Карантин ва брак омборига кўчириш фақат сифат назорати орқали';
  end if;
  if p_qty <= 0 then raise exception 'Миқдор нолдан катта бўлиши керак'; end if;
  perform move_stock(p_lot, p_from, -round(p_qty, 3), 'transfer', null, p_note);
  perform move_stock(p_lot, p_to,    round(p_qty, 3), 'transfer', null, p_note);
end $$;

-- ---------------------------------------------------------------------
-- BOM (versioned)
-- ---------------------------------------------------------------------
-- p = {product_id, batch_size, batch_mass, notes, lines:[{material_id, qty_per_unit, loss_pct, notes}]}
create or replace function public.save_bom(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_product bigint; v_ver int; v_bom bigint; l jsonb;
begin
  perform require_role('technologist');
  v_product := (p->>'product_id')::bigint;
  if jsonb_array_length(coalesce(p->'lines','[]')) = 0 then
    raise exception 'Рецептурага камида битта материал қўшинг';
  end if;
  perform 1 from products where id = v_product for update;
  select coalesce(max(version), 0) + 1 into v_ver from boms where product_id = v_product;
  update boms set is_active = false, archived_at = now() where product_id = v_product and is_active;
  insert into boms (product_id, version, batch_size, batch_mass, notes, created_by)
  values (v_product, v_ver, (p->>'batch_size')::numeric, p->>'batch_mass', p->>'notes', auth.uid())
  returning id into v_bom;
  for l in select * from jsonb_array_elements(p->'lines') loop
    insert into bom_lines (bom_id, material_id, qty_per_unit, loss_pct, notes)
    values (v_bom, (l->>'material_id')::bigint, (l->>'qty_per_unit')::numeric,
            coalesce((l->>'loss_pct')::numeric, 0), l->>'notes');
  end loop;
  return v_bom;
exception when unique_violation then
  raise exception 'Рецептурада бир материал икки марта киритилган';
end $$;

-- ---------------------------------------------------------------------
-- PRODUCTION
-- ---------------------------------------------------------------------
create table if not exists public.batches (
  id                   bigint generated always as identity primary key,
  batch_no             text not null unique,
  product_id           bigint not null references public.products(id),
  bom_id               bigint not null references public.boms(id),
  planned_qty          numeric(18,3) not null check (planned_qty > 0),
  mfg_date             date not null,
  expiry_date          date not null,
  responsible          text,
  status               text not null default 'planned'
                       check (status in ('planned','in_progress','completed','released','rejected','cancelled')),
  actual_qty           numeric(18,3),
  waste_qty            numeric(18,3),
  waste_reason         text,
  qc_sample_qty        numeric(18,3),
  retention_sample_qty numeric(18,3),
  product_lot_id       bigint references public.lots(id),
  notes                text,
  created_by           uuid references public.profiles(id) default auth.uid(),
  created_at           timestamptz not null default now(),
  completed_at         timestamptz
);
alter table public.lots drop constraint if exists lots_batch_fk;
alter table public.lots add constraint lots_batch_fk foreign key (batch_id) references public.batches(id);

-- Snapshot of the BOM at the moment the batch was planned.
create table if not exists public.batch_materials (
  id           bigint generated always as identity primary key,
  batch_id     bigint not null references public.batches(id) on delete cascade,
  material_id  bigint not null references public.materials(id),
  qty_per_unit numeric(18,6) not null,
  loss_pct     numeric(6,2) not null,
  norm_qty     numeric(18,3) not null,   -- planned_qty × norm
  allowed_qty  numeric(18,3) not null,   -- norm_qty × (1 + loss%)
  actual_qty   numeric(18,3),            -- filled on completion
  unique (batch_id, material_id)
);

create table if not exists public.batch_issues (
  id          bigint generated always as identity primary key,
  batch_id    bigint not null references public.batches(id) on delete cascade,
  material_id bigint not null references public.materials(id),
  lot_id      bigint not null references public.lots(id),
  location_id bigint not null references public.locations(id),
  qty_issued  numeric(18,3) not null check (qty_issued > 0),
  qty_used    numeric(18,3),
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);

-- Available (usable) material per lot: approved, not expired, in a raw location.
create or replace view public.v_available_lots with (security_invoker = true) as
select l.id as lot_id, l.lot_no, l.item_kind, l.material_id, l.product_id, l.supplier_lot,
       l.expiry_date, l.mfg_date, sm.location_id, loc.name as location_name, sum(sm.qty) as qty
from lots l
join stock_movements sm on sm.lot_id = l.id
join locations loc on loc.id = sm.location_id
where l.status = 'approved'
  and (l.expiry_date is null or l.expiry_date > today_tk())
  and loc.kind = case when l.item_kind = 'material' then 'raw' else 'finished' end
  and loc.active
group by l.id, sm.location_id, loc.name
having sum(sm.qty) > 0;

-- Requirement vs. stock for a plan (used before creating a batch).
create or replace function public.plan_requirements(p_product bigint, p_qty numeric)
returns table (material_id bigint, material_name text, unit text, qty_per_unit numeric, loss_pct numeric,
               norm_qty numeric, required_qty numeric, available_qty numeric, quarantine_qty numeric,
               shortage numeric)
language sql stable security invoker set search_path = public as $$
  with b as (select id from boms where product_id = p_product and is_active),
  req as (
    select bl.material_id, m.name, m.unit, bl.qty_per_unit, bl.loss_pct,
           round(p_qty * bl.qty_per_unit, 3) as norm_qty,
           round(p_qty * bl.qty_per_unit * (1 + bl.loss_pct / 100), 3) as required_qty
    from bom_lines bl join b on b.id = bl.bom_id join materials m on m.id = bl.material_id
  ),
  av as (select material_id, sum(qty) q from v_available_lots where item_kind = 'material' group by 1),
  qu as (select l.material_id, sum(sm.qty) q from lots l join stock_movements sm on sm.lot_id = l.id
         where l.status = 'quarantine' and l.item_kind = 'material' group by 1)
  select r.material_id, r.name, r.unit, r.qty_per_unit, r.loss_pct, r.norm_qty, r.required_qty,
         coalesce(av.q, 0), coalesce(qu.q, 0),
         greatest(r.required_qty - coalesce(av.q, 0), 0)
  from req r left join av on av.material_id = r.material_id left join qu on qu.material_id = r.material_id
  order by r.name
$$;

-- p = {product_id, planned_qty, mfg_date, responsible, notes}
create or replace function public.create_batch(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_prod record; v_bom record; v_qty numeric; v_date date; v_id bigint;
begin
  perform require_role('production','technologist');
  select * into v_prod from products where id = (p->>'product_id')::bigint;
  if v_prod is null then raise exception 'Маҳсулотни танланг'; end if;
  select * into v_bom from boms where product_id = v_prod.id and is_active;
  if v_bom is null then raise exception 'Бу маҳсулот учун рецептура (технологик карта) киритилмаган'; end if;
  v_qty := round((p->>'planned_qty')::numeric, 3);
  if v_qty is null or v_qty <= 0 then raise exception 'Режа миқдорини киритинг'; end if;
  v_date := coalesce((p->>'mfg_date')::date, today_tk());

  insert into batches (batch_no, product_id, bom_id, planned_qty, mfg_date, expiry_date, responsible, notes)
  values (coalesce(nullif(trim(p->>'batch_no'), ''), next_number('batch', v_date)),
          v_prod.id, v_bom.id, v_qty, v_date,
          (v_date + make_interval(months => v_prod.shelf_life_months))::date,
          p->>'responsible', p->>'notes')
  returning id into v_id;

  insert into batch_materials (batch_id, material_id, qty_per_unit, loss_pct, norm_qty, allowed_qty)
  select v_id, material_id, qty_per_unit, loss_pct,
         round(v_qty * qty_per_unit, 3), round(v_qty * qty_per_unit * (1 + loss_pct / 100), 3)
  from bom_lines where bom_id = v_bom.id;
  return v_id;
exception when unique_violation then
  raise exception 'Бундай серия рақами аллақачон мавжуд';
end $$;

-- p_issues = [{lot_id, location_id, qty}]
create or replace function public.issue_materials(p_batch bigint, p_issues jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_b record; i jsonb; v_lot record; v_qty numeric; v_loc record;
begin
  perform require_role('production','warehouse','technologist');
  select * into v_b from batches where id = p_batch for update;
  if not found then raise exception 'Серия топилмади'; end if;
  if v_b.status not in ('planned','in_progress') then
    raise exception 'Бу серияга материал бериб бўлмайди (ҳолати: %)', v_b.status;
  end if;
  for i in select * from jsonb_array_elements(p_issues) loop
    v_qty := round((i->>'qty')::numeric, 3);
    continue when v_qty is null or v_qty <= 0;
    select * into v_lot from lots where id = (i->>'lot_id')::bigint;
    select * into v_loc from locations where id = (i->>'location_id')::bigint;
    if v_lot is null or v_lot.item_kind <> 'material' then raise exception 'Партия топилмади'; end if;
    if v_lot.status <> 'approved' then
      raise exception 'Партия % сифат назоратидан ўтмаган — ишлатиб бўлмайди', v_lot.lot_no;
    end if;
    if v_lot.expiry_date is not null and v_lot.expiry_date <= today_tk() then
      raise exception 'Партия % нинг яроқлилик муддати ўтган', v_lot.lot_no;
    end if;
    if v_loc.kind <> 'raw' then raise exception 'Материални фақат хомашё омборидан бериш мумкин'; end if;
    if not exists (select 1 from batch_materials where batch_id = p_batch and material_id = v_lot.material_id) then
      raise exception 'Партия % рецептурада йўқ материалга тегишли', v_lot.lot_no;
    end if;
    perform move_stock(v_lot.id, v_loc.id, -v_qty, 'production_issue', p_batch);
    insert into batch_issues (batch_id, material_id, lot_id, location_id, qty_issued)
    values (p_batch, v_lot.material_id, v_lot.id, v_loc.id, v_qty);
  end loop;
  update batches set status = 'in_progress' where id = p_batch;
end $$;

-- p = {batch_id, actual_qty, waste_qty, waste_reason, qc_sample_qty, retention_sample_qty, notes,
--      usage:[{issue_id, qty_used}]}
create or replace function public.complete_batch(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_b record; u jsonb; v_iss record; v_used numeric; v_actual numeric; v_qc numeric; v_ret numeric;
        v_to_stock numeric; v_cost numeric; v_lot bigint;
begin
  perform require_role('production','technologist');
  select * into v_b from batches where id = (p->>'batch_id')::bigint for update;
  if v_b is null then raise exception 'Серия топилмади'; end if;
  if v_b.status <> 'in_progress' then raise exception 'Аввал материалларни ишлаб чиқаришга беринг'; end if;
  v_actual := round(coalesce((p->>'actual_qty')::numeric, 0), 3);
  v_qc     := round(coalesce((p->>'qc_sample_qty')::numeric, 0), 3);
  v_ret    := round(coalesce((p->>'retention_sample_qty')::numeric, 0), 3);
  if v_actual <= 0 then raise exception 'Ҳақиқий ишлаб чиқарилган миқдорни киритинг'; end if;
  v_to_stock := v_actual - v_qc - v_ret;
  if v_to_stock < 0 then raise exception 'Намуналар ишлаб чиқарилган миқдордан кўп'; end if;

  -- default: everything issued was used
  update batch_issues set qty_used = qty_issued where batch_id = v_b.id;
  for u in select * from jsonb_array_elements(coalesce(p->'usage', '[]')) loop
    select * into v_iss from batch_issues where id = (u->>'issue_id')::bigint and batch_id = v_b.id;
    if v_iss is null then continue; end if;
    v_used := round((u->>'qty_used')::numeric, 3);
    if v_used < 0 or v_used > v_iss.qty_issued then
      raise exception 'Сарф берилган миқдордан ошиб кетди (партия %). Аввал қўшимча материал беринг',
        (select lot_no from lots where id = v_iss.lot_id);
    end if;
    update batch_issues set qty_used = v_used where id = v_iss.id;
    if v_iss.qty_issued - v_used > 0 then
      perform move_stock(v_iss.lot_id, v_iss.location_id, v_iss.qty_issued - v_used, 'production_return', v_b.id);
    end if;
  end loop;

  update batch_materials bm set actual_qty = coalesce(
    (select sum(qty_used) from batch_issues bi where bi.batch_id = bm.batch_id and bi.material_id = bm.material_id), 0)
  where bm.batch_id = v_b.id;

  select coalesce(sum(bi.qty_used * l.unit_cost_uzs), 0) into v_cost
  from batch_issues bi join lots l on l.id = bi.lot_id where bi.batch_id = v_b.id;

  insert into lots (lot_no, item_kind, product_id, mfg_date, expiry_date, status, unit_cost_uzs, batch_id)
  values (v_b.batch_no, 'product', v_b.product_id, v_b.mfg_date, v_b.expiry_date, 'quarantine',
          round(v_cost / v_actual, 2), v_b.id)
  returning id into v_lot;
  if v_to_stock > 0 then
    perform move_stock(v_lot, system_location('quarantine'), v_to_stock, 'production_output', v_b.id);
  end if;

  update batches set status = 'completed', actual_qty = v_actual,
    waste_qty = round(coalesce((p->>'waste_qty')::numeric, 0), 3), waste_reason = p->>'waste_reason',
    qc_sample_qty = v_qc, retention_sample_qty = v_ret, product_lot_id = v_lot,
    notes = coalesce(p->>'notes', notes), completed_at = now()
  where id = v_b.id;
  return v_lot;
end $$;

create or replace function public.cancel_batch(p_batch bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v_b record; r record;
begin
  perform require_role('production','technologist');
  select * into v_b from batches where id = p_batch for update;
  if v_b.status not in ('planned','in_progress') then
    raise exception 'Якунланган серияни бекор қилиб бўлмайди';
  end if;
  for r in select * from batch_issues where batch_id = p_batch loop
    perform move_stock(r.lot_id, r.location_id, r.qty_issued, 'production_return', p_batch, 'Серия бекор қилинди');
  end loop;
  delete from batch_issues where batch_id = p_batch;
  update batches set status = 'cancelled' where id = p_batch;
end $$;

-- ---------------------------------------------------------------------
-- OUTBOUND (shipments)
-- ---------------------------------------------------------------------
create table if not exists public.shipments (
  id           bigint generated always as identity primary key,
  doc_no       text not null unique,
  doc_date     date not null,
  customer_id  bigint not null references public.customers(id),
  sales_rep_id bigint references public.customers(id),
  contract_no  text,
  notes        text,
  status       text not null default 'posted' check (status in ('posted','cancelled')),
  total        numeric(18,2) not null default 0,
  created_by   uuid references public.profiles(id) default auth.uid(),
  created_at   timestamptz not null default now()
);

create table if not exists public.shipment_lines (
  id          bigint generated always as identity primary key,
  shipment_id bigint not null references public.shipments(id) on delete cascade,
  product_id  bigint not null references public.products(id),
  lot_id      bigint not null references public.lots(id),
  location_id bigint not null references public.locations(id),
  qty         numeric(18,3) not null check (qty > 0),
  price       numeric(18,2) not null default 0,
  amount      numeric(18,2) not null default 0
);

-- p = {doc_date, customer_id, sales_rep_id, contract_no, notes,
--      lines:[{product_id, qty, price, lot_id?}]}   lot_id empty → FEFO
create or replace function public.create_shipment(p jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_date date; l jsonb; v_prod record; v_need numeric; v_take numeric;
        v_price numeric; r record; v_total numeric := 0; v_lot bigint;
begin
  perform require_role('sales','warehouse');
  if p->>'customer_id' is null then raise exception 'Олувчини танланг'; end if;
  if jsonb_array_length(coalesce(p->'lines','[]')) = 0 then raise exception 'Камида битта қатор киритинг'; end if;
  v_date := coalesce((p->>'doc_date')::date, today_tk());

  insert into shipments (doc_no, doc_date, customer_id, sales_rep_id, contract_no, notes)
  values (next_number('shipment', v_date), v_date, (p->>'customer_id')::bigint,
          (p->>'sales_rep_id')::bigint, p->>'contract_no', p->>'notes')
  returning id into v_id;

  for l in select * from jsonb_array_elements(p->'lines') loop
    select * into v_prod from products where id = (l->>'product_id')::bigint;
    if v_prod is null then raise exception 'Маҳсулотни танланг'; end if;
    v_need := round((l->>'qty')::numeric, 3);
    if v_need is null or v_need <= 0 then raise exception 'Миқдорни киритинг (%)', v_prod.name; end if;
    v_price := coalesce((l->>'price')::numeric, v_prod.price);
    v_lot := nullif(l->>'lot_id', '')::bigint;

    for r in select * from v_available_lots a
             where a.item_kind = 'product' and a.product_id = v_prod.id
               and (v_lot is null or a.lot_id = v_lot)
             order by a.expiry_date nulls last, a.lot_no, a.location_id loop
      exit when v_need <= 0;
      v_take := least(v_need, r.qty);
      perform move_stock(r.lot_id, r.location_id, -v_take, 'shipment', v_id);
      insert into shipment_lines (shipment_id, product_id, lot_id, location_id, qty, price, amount)
      values (v_id, v_prod.id, r.lot_id, r.location_id, v_take, v_price, round(v_take * v_price, 2));
      v_total := v_total + round(v_take * v_price, 2);
      v_need := v_need - v_take;
    end loop;

    if v_need > 0 then
      raise exception 'Омборда етарли эмас: % — % етишмайди', v_prod.name, v_need;
    end if;
  end loop;

  update shipments set total = v_total where id = v_id;
  return v_id;
end $$;

create or replace function public.cancel_shipment(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform require_role('warehouse');
  if (select status from shipments where id = p_id) <> 'posted' then
    raise exception 'Ҳужжат аллақачон бекор қилинган';
  end if;
  for r in select * from shipment_lines where shipment_id = p_id loop
    perform move_stock(r.lot_id, r.location_id, r.qty, 'shipment_cancel', p_id);
  end loop;
  update shipments set status = 'cancelled' where id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- Reporting views
-- ---------------------------------------------------------------------
create or replace view public.v_stock with (security_invoker = true) as
select sm.lot_id, sm.location_id, sum(sm.qty) as qty,
       l.lot_no, l.item_kind, l.material_id, l.product_id, l.status, l.expiry_date, l.mfg_date,
       l.supplier_lot, l.unit_cost_uzs,
       coalesce(m.name, p.name) as item_name,
       coalesce(m.unit, p.unit) as unit,
       m.type as material_type,
       loc.name as location_name, loc.kind as location_kind,
       (l.expiry_date is not null and l.expiry_date <= today_tk()) as is_expired
from stock_movements sm
join lots l on l.id = sm.lot_id
join locations loc on loc.id = sm.location_id
left join materials m on m.id = l.material_id
left join products p on p.id = l.product_id
group by sm.lot_id, sm.location_id, l.id, m.id, p.id, loc.id
having sum(sm.qty) <> 0;

create or replace view public.v_material_totals with (security_invoker = true) as
select m.id as material_id, m.name, m.type, m.unit, m.min_stock,
  coalesce(sum(s.qty) filter (where s.location_kind not in ('quarantine','rejected') and s.status = 'approved' and not s.is_expired), 0) as available,
  coalesce(sum(s.qty) filter (where s.location_kind = 'quarantine'), 0) as quarantine,
  coalesce(sum(s.qty) filter (where s.location_kind = 'rejected' or s.status = 'rejected'), 0) as rejected,
  coalesce(sum(s.qty) filter (where s.is_expired and s.location_kind <> 'rejected'), 0) as expired,
  coalesce(sum(s.qty), 0) as total,
  round(coalesce(sum(s.qty * s.unit_cost_uzs) filter (where s.location_kind <> 'rejected'), 0), 2) as value_uzs
from materials m left join v_stock s on s.material_id = m.id
where m.active
group by m.id;

create or replace view public.v_product_totals with (security_invoker = true) as
select p.id as product_id, p.name, p.unit, p.price, p.category, p.dosage_form,
  coalesce(sum(s.qty) filter (where s.location_kind = 'finished' and s.status = 'approved' and not s.is_expired), 0) as available,
  coalesce(sum(s.qty) filter (where s.location_kind = 'quarantine'), 0) as quarantine,
  coalesce(sum(s.qty) filter (where s.location_kind = 'rejected' or s.status = 'rejected'), 0) as rejected,
  coalesce(sum(s.qty) filter (where s.is_expired and s.location_kind <> 'rejected'), 0) as expired,
  coalesce(sum(s.qty), 0) as total
from products p left join v_stock s on s.product_id = p.id
where p.active
group by p.id;

-- ---------------------------------------------------------------------
-- Row Level Security
-- Everyone with an active profile can read. Writes to master data are
-- allowed by role; documents & stock only through the functions above.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','settings','doc_counters','units','regions','locations','suppliers',
    'customers','materials','products','boms','bom_lines','lots','stock_movements','inbound_docs',
    'inbound_lines','batches','batch_materials','batch_issues','shipments','shipment_lines'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists read_all on public.%I', t);
    execute format('create policy read_all on public.%I for select to authenticated using (public.app_role() is not null)', t);
  end loop;
end $$;

-- a user can always read their own profile (even before activation)
drop policy if exists read_own on public.profiles;
create policy read_own on public.profiles for select to authenticated using (id = auth.uid());

drop policy if exists admin_write on public.profiles;
create policy admin_write on public.profiles for update to authenticated
  using (public.app_role() = 'admin') with check (public.app_role() = 'admin');

do $$
declare spec record;
begin
  for spec in select * from (values
      ('settings',  array[]::text[]),
      ('locations', array[]::text[]),
      ('regions',   array[]::text[]),
      ('suppliers', array['warehouse']),
      ('customers', array['sales','warehouse']),
      ('materials', array['technologist','warehouse']),
      ('products',  array['technologist'])
    ) as s(tbl, roles) loop
    execute format('drop policy if exists role_insert on public.%I', spec.tbl);
    execute format('drop policy if exists role_update on public.%I', spec.tbl);
    execute format('create policy role_insert on public.%I for insert to authenticated with check (public.has_role(variadic %L::text[]))', spec.tbl, spec.roles);
    execute format('create policy role_update on public.%I for update to authenticated using (public.has_role(variadic %L::text[])) with check (public.has_role(variadic %L::text[]))', spec.tbl, spec.roles, spec.roles);
  end loop;
end $$;

-- Newer Supabase projects no longer grant table access to the API roles
-- automatically. Grant it explicitly; RLS policies above still decide
-- which rows each user may see or change.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- Internal helpers must not be callable from the browser.
revoke execute on function public.move_stock(bigint,bigint,numeric,text,bigint,text) from public, anon, authenticated;
revoke execute on function public.next_number(text,date) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage bucket for certificates of analysis (PDF / images)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('certificates', 'certificates', false)
on conflict (id) do nothing;

drop policy if exists coa_read on storage.objects;
create policy coa_read on storage.objects for select to authenticated
  using (bucket_id = 'certificates' and public.app_role() is not null);
drop policy if exists coa_write on storage.objects;
create policy coa_write on storage.objects for insert to authenticated
  with check (bucket_id = 'certificates' and public.has_role('warehouse','qc'));
