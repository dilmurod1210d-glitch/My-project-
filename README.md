# AKSON — Warehouse & Production Accounting

A web app for «AKSON» МЧЖ (Akson Pharmaceutical) that answers four questions:

| Question | Where in the app |
|---|---|
| What raw materials came in? | **Кирим** (Inbound) |
| How much finished product was made? | **Ишлаб чиқариш** (Production) |
| Who received the finished products? | **Жўнатиш** (Outbound) |
| What is in stock right now? | **Қолдиқ** (Stock) |

The interface is in Uzbek (Cyrillic) and works on phones and computers.

---

## How it is built (one minute version)

* **Supabase** (free cloud service) stores all data, handles logins and file uploads (certificates).
* **The website** (React) is what people open in their browser. It is just a set of files — you can host it for free on **Vercel**.
* All stock rules live inside the database (`supabase/schema.sql`), so nobody can put stock in a wrong state, even by mistake:
  received lots go to **quarantine**, only **QC-approved, not-expired** lots can be used or sold, materials are picked **FEFO**
  (first expired, first out), every movement is recorded.

---

## Step 1 — Create the database (Supabase), ~10 minutes

1. Go to **https://supabase.com**, sign up (free), click **New project**.
   Choose a name (e.g. `akson`), set a database password (save it somewhere), region **Frankfurt** or the closest to Uzbekistan. Wait ~2 minutes.
2. In the left menu open **SQL Editor** → **New query**.
3. Open the file `supabase/schema.sql` from this project, copy **everything**, paste it into the editor, click **Run**.
   You should see "Success". (Running it again later is safe — it does not delete data.)
4. Open **Project Settings → API**. Keep this page open — you need two values:
   * **Project URL** (looks like `https://abcd1234.supabase.co`)
   * **anon public** key (a long text starting with `eyJ...`)

> Logins: by default Supabase sends a confirmation email after sign-up. The person must click the link in that email.
> If you prefer not to, turn it off in **Authentication → Sign In / Providers → Email → Confirm email**.

## Step 2 — Put the website online (Vercel), ~10 minutes

1. Go to **https://vercel.com**, sign up **with your GitHub account**.
2. Click **Add New… → Project**, choose this repository (`My-project-`), click **Import**.
3. Open **Environment Variables** and add two:
   * `VITE_SUPABASE_URL` = your Project URL
   * `VITE_SUPABASE_ANON_KEY` = your anon public key
4. Click **Deploy**. After ~1 minute you get an address like `https://my-project-xyz.vercel.app`. That is your app.
5. Back in Supabase: **Authentication → URL Configuration → Site URL** = that Vercel address (so confirmation emails link to your app).

Every time new code is pushed to GitHub, Vercel updates the site automatically.

## Step 3 — First login and users

1. Open the app, tap **«Рўйхатдан ўтинг»** (sign up). **The first person to sign up becomes the Administrator.**
2. Every other employee signs up the same way. They will see «Рухсат кутилмоқда» (waiting for approval).
3. The administrator opens **Фойдаланувчилар** (Users), taps the person, chooses a role and ticks **Фаол** (active).

| Role | Can do |
|---|---|
| Администратор | everything, users, settings |
| Технолог | products, recipes (BOM), materials, batches |
| Омборчи (warehouse) | inbound, shipments, suppliers, stock counts |
| Сифат назорати (QC) | approve / reject lots |
| Ишлаб чиқариш (production) | create batches, take materials, finish batches |
| Савдо (sales) | customers, shipments |
| Фақат кўриш (viewer) | look and reports only |

## Step 4 — Daily work, in order

1. **Маълумотномалар** (reference lists): add suppliers, materials, products, customers. Warehouses and the 14 regions of Uzbekistan are already filled in.
2. **Тайёр маҳсулотлар → Рецептура**: enter the recipe for each product (norm per 1 box + allowed loss %). Every save creates a new version; old batches keep their old version.
3. **Кирим**: receive materials (lot, expiry date, certificate, currency/rate). Each line gets an internal lot number like `RM-2026-0001` and goes to **quarantine**.
4. **Сифат назорати**: QC approves or rejects each lot.
5. **Ишлаб чиқариш → Янги серия**: enter quantity — the app calculates the materials needed and shows shortages in red.
   Then **give materials** (lots are pre-selected by FEFO), then **finish** the batch with the real numbers.
   The batch report shows norm vs actual, yield %, and a red warning if losses are above the allowed %.
6. QC approves the finished batch → it becomes available for sale.
7. **Жўнатиш**: ship to a customer; the waybill can be printed.
8. **Қолдиқ / Ҳисоботлар / Партияни кузатиш**: stock, reports (export to Excel), and lot tracing (material lot → batch → customer).

Settings (**Созламалар**): company name/details for printed documents, number formats (e.g. batch number `{SEQ2}{MM}{YY}` → `011226`), expiry warning days.

---

## Running it on your own computer (optional, for testing)

1. Install **Node.js** (LTS version) from https://nodejs.org.
2. Download this project (GitHub → green **Code** button → **Download ZIP**) and unzip it.
3. In the project folder copy `.env.example` to a new file named `.env` and paste your two Supabase values into it.
4. Open a terminal in that folder and run:

```bash
npm install
```

```bash
npm run dev
```

5. Open http://localhost:5173 in your browser.

## Technical notes

* Quantities: `NUMERIC(18,3)`; money: `NUMERIC(18,2)`; recipe norms `NUMERIC(18,6)` (a norm per one box can be smaller than 0.001); purchase unit price `NUMERIC(18,4)`.
* Dates shown as `DD.MM.YYYY`, "today" is computed in `Asia/Tashkent`. Numbers use a space as thousands separator.
* Stock = sum of `stock_movements` per lot and location. Writes go only through database functions (`create_inbound`, `qc_decide`, `create_batch`, `issue_materials`, `complete_batch`, `create_shipment`, `cancel_*`, `adjust_stock`, `transfer_stock`, `save_bom`) that check the user's role.
* Row Level Security is on for every table; inactive users see nothing.
