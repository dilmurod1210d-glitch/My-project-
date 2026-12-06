-- =====================================================================
--  DEMO / TRAINING DATA — for the TEST project only, never for the real one.
--
--  How to use:
--   1. Create a separate Supabase project for testing and run schema.sql.
--   2. Sign up on the TEST site once (the first user becomes admin).
--   3. Paste this whole file into the TEST project's SQL Editor → Run.
--
--  All names, prices and numbers below are invented examples.
--  The script acts as the first admin, so every document goes through the
--  same functions (and checks) the app uses. Running it twice does nothing.
-- =====================================================================
do $$
declare
  v_admin uuid;
  s_cn bigint; s_uz bigint;
  c1 bigint; c2 bigint; c3 bigint;
  m_para bigint; m_starch bigint; m_mg bigint; m_foil bigint; m_pvc bigint; m_box bigint; m_leaf bigint;
  p_para bigint;
  d1 bigint; d2 bigint; d3 bigint;
  r record;
  v_batch bigint; v_fg bigint; v_raw bigint;
  v_issues jsonb;
begin
  select id into v_admin from public.profiles where role = 'admin' and active order by created_at limit 1;
  if v_admin is null then
    raise exception 'Аввал тест сайтида рўйхатдан ўтинг (биринчи фойдаланувчи администратор бўлади), кейин бу файлни қайта ишга туширинг';
  end if;
  if exists (select 1 from public.suppliers where name = 'Hebei Pharma Co. (демо)') then
    raise notice 'Демо маълумотлар аллақачон киритилган';
    return;
  end if;

  -- act as the admin for the role checks inside the functions
  perform set_config('request.jwt.claim.sub', v_admin::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- ----------------------------------------------------------- master data
  insert into suppliers (name, tin, phone, country, address)
    values ('Hebei Pharma Co. (демо)', null, '+86 311 000 0000', 'Хитой', 'Shijiazhuang')
    returning id into s_cn;
  insert into suppliers (name, tin, phone, country, address)
    values ('«Қадоқ Плюс» МЧЖ (демо)', '300000001', '+998 71 000 00 01', 'Ўзбекистон', 'Тошкент ш.')
    returning id into s_uz;

  insert into customers (name, type, tin, phone, region_id, district, contract_no)
    values ('«Шифо Фарм» МЧЖ (демо)', 'distributor', '300000002', '+998 66 000 00 02',
            (select id from regions where name = 'Самарқанд вилояти'), 'Самарқанд ш.', 'Ш-01/2026')
    returning id into c1;
  insert into customers (name, type, phone, region_id, district, contract_no)
    values ('«Мадад» дорихонаси (демо)', 'pharmacy', '+998 71 000 00 03',
            (select id from regions where name = 'Тошкент шаҳри'), 'Чилонзор', 'М-02/2026')
    returning id into c2;
  insert into customers (name, type, phone, region_id, district, contract_no)
    values ('«Саломатлик» дорихонаси (демо)', 'pharmacy', '+998 73 000 00 04',
            (select id from regions where name = 'Фарғона вилояти'), 'Фарғона ш.', 'С-03/2026')
    returning id into c3;

  insert into materials (name, type, unit, min_stock) values ('Парацетамол субстанция', 'api', 'kg', 100) returning id into m_para;
  insert into materials (name, type, unit, min_stock) values ('Крахмал картошка', 'excipient', 'kg', 20) returning id into m_starch;
  insert into materials (name, type, unit, min_stock) values ('Магний стеарат', 'excipient', 'kg', 2) returning id into m_mg;
  insert into materials (name, type, unit, min_stock, roll_length_m) values ('Алюминий фольга', 'primary_pack', 'm', 1000, 1000) returning id into m_foil;
  insert into materials (name, type, unit, min_stock, roll_length_m) values ('ПВХ плёнка', 'primary_pack', 'm', 1000, 500) returning id into m_pvc;
  insert into materials (name, type, unit, min_stock) values ('Картон қути', 'secondary_pack', 'pcs', 10000) returning id into m_box;
  insert into materials (name, type, unit, min_stock) values ('Йўриқнома', 'secondary_pack', 'pcs', 10000) returning id into m_leaf;

  insert into products (name, brand, dosage_form, strength, pack_description, unit, price, shelf_life_months, category)
    values ('Парацетамол 500 мг таблетка', 'Akson', 'tablet', '500 мг', '10 таблетка × 2 блистер', 'box', 25000, 36, 'medicine')
    returning id into p_para;

  -- recipe: per 1 box (20 tablets × 0.5 g)
  perform save_bom(jsonb_build_object(
    'product_id', p_para, 'batch_size', 10000, 'batch_mass', '230 кг масса', 'notes', 'Демо рецептура',
    'lines', jsonb_build_array(
      jsonb_build_object('material_id', m_para,   'qty_per_unit', 0.01,   'loss_pct', 2),
      jsonb_build_object('material_id', m_starch, 'qty_per_unit', 0.002,  'loss_pct', 1),
      jsonb_build_object('material_id', m_mg,     'qty_per_unit', 0.0002, 'loss_pct', 1),
      jsonb_build_object('material_id', m_foil,   'qty_per_unit', 0.1,    'loss_pct', 3),
      jsonb_build_object('material_id', m_pvc,    'qty_per_unit', 0.1,    'loss_pct', 3),
      jsonb_build_object('material_id', m_box,    'qty_per_unit', 1,      'loss_pct', 0.5),
      jsonb_build_object('material_id', m_leaf,   'qty_per_unit', 1,      'loss_pct', 0.5))));

  -- ------------------------------------------------------------- inbound
  d1 := create_inbound(jsonb_build_object(
    'doc_date', current_date - 20, 'supplier_id', s_cn, 'invoice_no', 'INV-DEMO-001',
    'currency', 'USD', 'rate', 12800, 'notes', 'Демо кирим (валютада)',
    'lines', jsonb_build_array(
      jsonb_build_object('material_id', m_para, 'qty', 250, 'unit', 'kg', 'price', 4.5,
        'supplier_lot', 'HB-2611-07', 'mfg_date', current_date - 60, 'expiry_date', current_date + 900),
      jsonb_build_object('material_id', m_mg, 'qty', 10, 'unit', 'kg', 'price', 6,
        'supplier_lot', 'HB-MG-12', 'mfg_date', current_date - 90, 'expiry_date', current_date + 600))));
  d2 := create_inbound(jsonb_build_object(
    'doc_date', current_date - 18, 'supplier_id', s_uz, 'invoice_no', 'ҲФ-DEMO-17',
    'currency', 'UZS', 'rate', 1, 'notes', 'Демо кирим (сўмда)',
    'lines', jsonb_build_array(
      jsonb_build_object('material_id', m_starch, 'qty', 60, 'unit', 'kg', 'price', 18000,
        'supplier_lot', 'KR-0326', 'expiry_date', current_date + 400),
      jsonb_build_object('material_id', m_foil, 'qty', 3, 'unit', 'roll', 'price', 1500000, 'supplier_lot', 'AL-55'),
      jsonb_build_object('material_id', m_pvc, 'qty', 4, 'unit', 'roll', 'price', 600000, 'supplier_lot', 'PVC-81'),
      jsonb_build_object('material_id', m_box, 'qty', 30000, 'unit', 'pcs', 'price', 350),
      jsonb_build_object('material_id', m_leaf, 'qty', 30000, 'unit', 'pcs', 'price', 80))));

  -- quality control: approve everything from the first two deliveries
  for r in select lot_id from inbound_lines where doc_id in (d1, d2) loop
    perform qc_decide(r.lot_id, 'approved', 'Демо: талабга жавоб беради');
  end loop;

  -- a third delivery is left in quarantine, to practise quality control
  d3 := create_inbound(jsonb_build_object(
    'doc_date', current_date - 1, 'supplier_id', s_uz, 'invoice_no', 'ҲФ-DEMO-18',
    'currency', 'UZS', 'rate', 1, 'notes', 'Демо: сифат назоратини кутмоқда',
    'lines', jsonb_build_array(
      jsonb_build_object('material_id', m_starch, 'qty', 40, 'unit', 'kg', 'price', 18500,
        'supplier_lot', 'KR-0412', 'expiry_date', current_date + 500))));

  -- ---------------------------------------------------------- production
  v_batch := create_batch(jsonb_build_object(
    'product_id', p_para, 'planned_qty', 10000, 'mfg_date', current_date - 10,
    'responsible', 'Демо масъул', 'notes', 'Демо серия'));
  v_raw := system_location('raw');
  select jsonb_agg(jsonb_build_object('lot_id', il.lot_id, 'location_id', v_raw, 'qty', bm.allowed_qty))
    into v_issues
  from batch_materials bm
  join inbound_lines il on il.material_id = bm.material_id and il.doc_id in (d1, d2)
  where bm.batch_id = v_batch;
  perform issue_materials(v_batch, v_issues);
  v_fg := complete_batch(jsonb_build_object(
    'batch_id', v_batch, 'actual_qty', 9800, 'waste_qty', 120, 'waste_reason', 'Синган таблеткалар',
    'qc_sample_qty', 40, 'retention_sample_qty', 20));
  perform qc_decide(v_fg, 'approved', 'Демо: сотувга рухсат');

  -- a second batch that is only planned (to practise issuing materials)
  perform create_batch(jsonb_build_object(
    'product_id', p_para, 'planned_qty', 10000, 'mfg_date', current_date,
    'responsible', 'Демо масъул', 'notes', 'Демо: режалаштирилган серия'));

  -- ------------------------------------------------------------ shipments
  perform create_shipment(jsonb_build_object(
    'doc_date', current_date - 5, 'customer_id', c1, 'contract_no', 'Ш-01/2026',
    'lines', jsonb_build_array(jsonb_build_object('product_id', p_para, 'lot_id', v_fg, 'qty', 3000, 'price', 25000))));
  perform create_shipment(jsonb_build_object(
    'doc_date', current_date - 2, 'customer_id', c2, 'contract_no', 'М-02/2026',
    'lines', jsonb_build_array(jsonb_build_object('product_id', p_para, 'lot_id', v_fg, 'qty', 500, 'price', 26000))));

  raise notice 'Демо маълумотлар киритилди';
end $$;
