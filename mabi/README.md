# MABI — Eat healthy, eat organic

A complete business web app for **Mabi**: a verified organic food database and calorie tracker
inspired by [MyNetDiary](https://www.mynetdiary.com/) — hero + feature story, staff-verified foods,
fast logging, barcode lookup, macro & micronutrient tracking, water/weight/exercise, recipes,
weekly meal planning with an auto grocery list, adaptive goals, accounts and an admin console.

**Available in French 🇫🇷 and English 🇬🇧** (FR | EN toggle in the navbar — your choice is saved and
dates/numbers follow the language), focused on the **big cities of the DRC only**:
**6 provinces → 8 villes → 49 communes** (Kinshasa, Lubumbashi, Likasi, Kolwezi, Goma, Beni,
Bukavu, Bunia), used for member location (register/profile), food availability filtering and
marketplace delivery — e.g. show the foods available in Kinshasa, Nord-Kivu or Haut-Katanga.

This is **not a demo**: every button, form and chart is wired to a real API with persistent storage.
Register, log meals, weigh in, plan a week — log out and back in and everything is still there.

---

## Run it

```bash
cd mabi
npm install
npm run build      # builds client/dist
npm start          # serves API + web app on http://localhost:5001
```

Development (hot reload, client on :3001 proxying the API on :5001):

```bash
npm start                 # terminal 1: API on :5001
npm run dev:client        # terminal 2: Vite on :3001
```

## First administrator (one-time setup)

On a fresh database there are **no accounts**. Open the app, go to **Log in**, and use the
“First installation — create the Mabi administrator” button (or navigate to `#/admin-setup`).
The setup page closes itself permanently once an admin exists. There are no public demo accounts.

Everyone else can either **register** or tap **Continue as guest** for an instant persistent diary.

## Test it

```bash
npm run test:api   # boots a throwaway server, runs 52 end-to-end API checks (incl. geography)
npx tsc --noEmit   # type check
npm run build      # production build
```

## Pages

| Route (hash) | What works there |
|---|---|
| `#/home` | Marketing home inspired by MyNetDiary: interactive diary preview, live database search, micronutrient explorer, goals teaser calculator, free-tier comparison table, pricing with real Plus checkout (pending → admin confirms), FAQ |
| `#/foods` | Verified database: search, category chips, organic/verified/favorites filters, nutrient sorting, barcode lookup, **province availability filter** (26 DRC provinces + “near me”), add-custom-food form with regional availability picker |
| `#/food_detail/:slug` | Full nutrition facts (18 nutrients, %DV bars, per-serving/per-100g), portion calculator, add-to-diary, favorite, edit/delete own foods, similar foods |
| `#/diary?date=YYYY-MM-DD` | Daily diary: calorie ring, macros, meal sections, add via search/barcode camera+manual/recent/favorites/quick entry, edit & delete entries, copy yesterday, day notes, water tracker, exercise log, daily weigh-in |
| `#/recipes` + `#/recipe_detail/:slug` | Browse/search recipes, create & edit recipes from database ingredients with live macro calculation, log servings to diary, deep-link a recipe into the planner |
| `#/planner` | Week grid (Mon–Sun × 4 meals): assign foods/recipes, log planned meals into the diary, auto grocery list with tick-off (saved per week), copy/print |
| `#/progress` | 7/14/30/90-day analytics: streaks, averages, daily bar chart (calories/protein/water, tap a day to open it), SVG weight-trend line, micronutrient averages vs DV, recent-days table, CSV (Plus) + JSON export |
| `#/goals` | Mifflin–St Jeor calculator: BMR, TDEE, calorie/macro/fibre/water targets, manual calorie override, dietary preferences — saved to your diary |
| `#/profile` | Edit body/goal/preferences, **DRC location (province → ville → commune cascade)**, plan & subscription status, my custom foods, my recipes, favorites, full JSON data export, account deletion |
| `#/login`, `#/register` | Email/password auth (bcrypt + JWT), guest mode, optional body details + optional DRC location at signup |
| `#/admin` | Admin only: platform stats, verify/reject member foods, manage member roles/plans/status, confirm Mabi Plus payment orders |
| `#/owner` | Shop/supermarket owner workspace (separate dark business UI): linked-store switcher, live order pipeline + courier assignment, inventory prices/stock, store-scoped finance & alerts, public shop profile. Owners only see their linked shops; admins see all |

## Languages (FR / EN) & DRC geography

- **FR/EN switch** in the navbar (saved in `localStorage.mabi_lang`). First visit auto-detects the
  browser language (French → FR, otherwise EN). Every page, modal, toast, nutrient label and date
  respects the chosen language; food/recipe names stay as stored (data, not UI).
- **Geography dataset** (`server/geography-drc.json`, compacted from the repo's
  `backend/data/drc-geography.json` — *RDC Localités, 243Comunity, CC BY 4.0*): the full national
  file (26 provinces, 179 villes, 1,044 communes) is kept, but the API serves **only the big
  cities** — 6 provinces, 8 villes (Kinshasa, Lubumbashi, Likasi, Kolwezi, Goma, Beni, Bukavu,
  Bunia), 49 communes — so registration, checkout and delivery stay focused on large towns.
- **Offline maps** (8 big cities, zoom 11–14): couriers and customers download a city's
  OpenStreetMap tiles in the app (*Offline maps* panel on the courier and order-tracking
  pages); a service worker (`client/public/sw.js`) then serves the tiles — and the app shell —
  with no signal, so live tracking keeps working outside coverage. Where tiles are not
  downloaded yet, maps fall back to online OSM and positions still draw. Admins can also
  bundle the packs on the server with `npm run tiles:download` (writes `offline-tiles/<city>/…`
  + `manifest.json`); the API then serves them at `/offline-tiles/…`, lists them at
  `GET /api/offline-maps`, and offers each pack as a ZIP at `GET /api/offline-maps/<city>.zip`
  (also usable in OSMAnd/Locus). Tiles © OpenStreetMap contributors.
- **Finance & management follow-up** (admin page, below the monitoring center): live revenue
  KPIs for 7/30/90 days (revenue, average basket, delivery fees, estimated courier payouts and
  platform commission, pending pipeline value), revenue-per-day chart, breakdowns by payment
  method, store and city, a per-courier payout table, CSV exports (orders + payouts), and
  management alerts — orders pending too long, stuck deliveries, low-stock products. Rates
  (commission %, courier share of delivery fees %, low-stock threshold) are editable under
  *Finance settings* and stored in the `settings` record (Supabase `settings` table, 18th).
  Endpoints (admin-only): `GET /api/admin/finance?days=…`,
  `PUT /api/admin/finance/settings`, `GET /api/admin/finance/export-orders.csv`,
  `GET /api/admin/finance/export-payouts.csv`.
- **Parcel delivery A → B** (*Send a parcel* + *Track a parcel* pages, courier *Parcel jobs*):
  anyone books a pickup → drop-off delivery with GPS points (tap *Use my GPS* or type the
  coordinates); the server prices it by distance/weight and issues a `PKG-…` tracking code
  plus two 4-digit handover codes. A biker accepts, navigates to A (Google Maps deep link,
  arrival detected by geofence), and proves pickup/drop-off **by entering the codes** given by
  the sender/recipient — courier API views never expose the codes. Live tracking shows the
  GPS trail travelled, remaining distance, ETA and biker speed; GPS fixes queue offline in
  the browser and flush on reconnect. Parcel fees feed the finance center (revenue, courier
  payouts, CSV exports). Endpoints: `POST /api/deliveries`,
  `GET /api/deliveries/track?code=&phone=`, `POST /api/deliveries/:id/cancel`,
  `GET /api/courier/parcels`, `POST /api/courier/parcels/:id/accept|status|simulate`,
  `GET/PATCH /api/admin/deliveries` (Supabase `deliveries` table, 19th).
- **API:** `GET /api/geography/provinces`, `/cities?provinceId=…`, `/communes?cityId=…` (400 with a
  bilingual message when `cityId` is missing), `/search?q=…`. The server resolves and validates
  locations (`resolveLocation`) — a ville must belong to its province, a commune to its ville.
- **Users** optionally save `{province, city, commune}` at register or from Profile; the Foods page
  then offers a one-tap “near me” filter. Foods carry optional `regions` (province names): listed-region
  foods plus nationwide staples match `GET /api/foods?province=…`; the food form has a province picker
  (none selected = available everywhere in the DRC). 24 seeded staples ship with regional availability.

## Barcode scanner

In the diary's **Add food → Barcode** tab: live camera scanning via the `BarcodeDetector` API where
supported, with manual digit entry everywhere else (both hit the same lookup). Seeded test barcodes
exist for core staples, e.g. avocado `6291041500001`, quinoa `6291041500049`, oats `6291041500056`.

## Data & architecture

```
mabi/
├── server/
│   ├── index.js       Express API (auth, foods, diary, water, weight, exercise,
│   │                  recipes, planner, stats, subscriptions, admin) + static client
│   ├── db.js          Persistent JSON store (atomic writes), seeded on first run
│   ├── seed.js        49 verified foods (18 nutrients/100g), 6 recipes, 12 exercises
│   ├── geography.js   Big-city geo indexes + location validation/search (6/8/49)
│   ├── geography-drc.json  Compacted DRC dataset (243Comunity, CC BY 4.0)
│   └── nutrients.js   Nutrient scaling + BMR/TDEE/target calculations
├── client/
│   ├── index.html, public/ (trimmed Mabi logo, favicon, food photos)
│   └── src/           React 19 + TypeScript + Tailwind v4 + lucide-react
│       ├── App.tsx            hash router + auth guard
│       ├── lib/api.ts         typed API client
│       ├── context/           Auth context (JWT in localStorage)
│       ├── i18n.tsx           FR/EN dictionary + provider/hooks (nutrient & meal labels)
│       ├── components/        Navbar/Footer/BottomNav, AddFoodModal (search/scan/recent/custom),
│       │                      FoodFormModal, LocationSelects (province→ville→commune), shared UI kit
│       └── pages/             Home, Foods, FoodDetail, Diary, Recipes, Planner,
│                              Progress, Goals, Auth, Profile, Admin
└── tests/smoke-test.mjs
```

- **Persistence:** `server/data/db.json` (git-ignored). Delete it to reseed factory data.
  The store module (`db.js`) is the only place to swap later for Postgres/MySQL — route handlers
  work on plain record arrays.
- **Auth:** bcrypt password hashing, 30-day JWTs, admin bootstrap locked after first admin,
  ownership checks on every mutating route (diary/water/weight/exercise/planner are per-user;
  custom foods/recipes are owner-or-admin editable).
- **Environment:** `PORT` (default `5001`), `MABI_JWT_SECRET` (set in production — a dev fallback
  is used with a console warning).

## Business notes

- **Free vs Plus:** the diary core is free and ad-free. Plus ($4.99/mo listed) is sold as a real
  order flow — checkout creates a *pending* order with an Mabi payment reference; an admin confirms
  receipt (Mobile Money/bank transfer) in `#/admin`, which flips the member to Plus. No card is
  charged automatically by this build; plug a gateway into `POST /api/subscription/checkout` to automate.
- **Verified badge** means staff-checked against published composition tables. Member foods start
  unverified and are queued in Admin for one-tap verification.
- Nutrition values are guidance, not medical advice — the app says so in the footer and signup.

## Housekeeping

- The existing **Les Commissionaires** app in this repository is untouched; Mabi lives in `mabi/`
  as a standalone product with its own server (5001), client build and tests.

## Supabase database (optional, recommended)

Set `SUPABASE_URL` + `SUPABASE_SERVICE_KEY` (see `.env.example` — locally in
`mabi/.env`, on cPanel via *Setup Node.js App → Environment variables*) and
all data lives in **Supabase Postgres** instead of the local
`server/data/db.json` file:

- **13 tables**: `users`, `foods`, `recipes`, `exercises`, `diary_entries`,
  `water_entries`, `weight_entries`, `exercise_logs`, `planner_items`,
  `favorites`, `subscriptions`, `day_notes`, `app_meta` — each record is one
  row (`id`, indexed `user_id` / `entry_date`, full record in `data` jsonb).
  Schema: `server/supabase-schema.sql`.
- On first boot the server **seeds Supabase automatically** (49 verified
  foods, 6 recipes, 12 exercises) and syncs every change (debounced upserts,
  stale-row deletion).
- If Supabase is unreachable, the server logs a warning and **falls back to
  the JSON file** — the app always starts.
- Verify the integration anytime with `npm run test:supabase` (runs the real
  server against a local PostgREST mock: seeding, sync, restart reload).

The project presentation lives at `presentation.html` (open it in any
browser — arrow keys to navigate, Ctrl+P to export a PDF).

## Supermarkets, orders & live GPS delivery (Market)

Mabi includes a full grocery marketplace:

- **8 seeded supermarkets** in the big cities (Kinshasa/Gombe, Lubumbashi, Likasi,
  Kolwezi, Goma, Beni, Bukavu, Bunia), each stocking the
  verified foods with USD prices and live stock levels. Admins manage
  stores, products and couriers from the Admin page (*Marketplace & delivery*).
- **Shop-owner workspace (`#/owner`)**: a separate owner interface (role `owner`) linked to
  the same live data — public store, customer tracking, courier app and admin finance.
  Owners register as shop owners (or activate from Owner HQ), create a shop in one of the
  8 big cities, and an admin can link an existing shop to them (`ownerId`) from
  *Admin → Marketplace & delivery*. From Owner HQ they confirm/prepare orders, assign
  free couriers, track live GPS handovers, manage inventory prices/stock, follow
  store-scoped money (revenue, payouts/commission estimates, alerts) and edit the public
  shop profile/open state. Access is strictly scoped: an owner can only read or change
  their linked stores, and `ownerId` is never exposed in the public catalogue.
  Endpoints: `POST /api/owner/activate`, `GET /api/owner/dashboard|stores|orders|products|couriers|finance`,
  `POST/PUT /api/owner/stores`, `PATCH /api/owner/orders/:id`,
  `POST/PUT/DELETE /api/owner/products[/:id]`.
- **Ordering**: basket per store → checkout with name/phone/address and the
  province → ville → commune cascade (or *Use my GPS*). Payment by Mobile
  Money (M-Pesa, Orange Money, Airtel Money) or cash on delivery. The server
  always recomputes prices, the GPS-based delivery fee (free from $60) and
  the ETA; stock is decremented on order and restored on cancellation.
- **Live GPS tracking**: couriers log in with phone + PIN (demo PIN `1234`),
  share their real phone GPS (or simulate a route), and advance the order
  status. Customers follow the courier on an OpenStreetMap of the whole DRC
  with the order code + phone — store 🏪 → courier 🛵 → home 🏠 — refreshed
  every few seconds (`#/track_order/<code>?phone=…`).
- **Data**: new `stores`, `store_products`, `orders`, `couriers` collections
  (also in Supabase via `server/supabase-schema.sql`). Covered by the smoke
  suite (112 API checks + 11 Supabase-mode checks = 123), including the full
  courier, owner, finance and parcel flows.

### Demo seed (preview / presentations)

Set `MABI_DEMO_SEED=1` before starting the server (first boot on an empty
database only) to instantly get a working seller → buyer → biker → GPS
tracking loop:

- **Admin**: `admin@mabi.test` / `admin12345`
- **Shop owner**: `owner@mabi.test` / `owner12345` (linked to Kin Mart Gombe → `#/owner`)
- **Buyer**: `buyer@mabi.test` / `buyer12345` (Kinshasa, Gombe)
- **Biker**: Jean Mukendi, `+243 810 000 001` / PIN `1234` — **Simulate
  delivery route** runs *server-side*, so the tracking page keeps updating
  even if the courier tab is closed.
- One live `on_the_way` order from Kin Mart Gombe, ready to track by its
  code + phone `+243 810 100 200`.

Never enable this on a real production deployment.

## Admin monitoring center (production)

The Admin page opens with a **live monitoring center** (auto-refresh every
8 s, admin-only via `GET /api/admin/monitoring`):

- **KPI cards**: users (+new today), orders today/total, revenue today/total,
  active deliveries, pending orders, couriers online, stores & products.
- **Live fleet map**: every courier sharing GPS appears on an OpenStreetMap
  of the DRC with their active delivery route; stores are pinned too.
- **14-day charts** of orders and revenue, orders-by-status breakdown, top
  products, recent orders and recent users.
- **System health**: storage mode (Supabase or JSON file), uptime, memory.

This is production monitoring, not demo data — it aggregates the real
`users`, `orders`, `couriers`, `stores` collections. (The optional
`MABI_DEMO_SEED=1` demo accounts exist only for presentations; leave it off
in production and create your real administrator at first installation.)
