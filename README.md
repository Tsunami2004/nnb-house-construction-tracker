# NNB House – Construction Expense Tracker

A real-time, cross-device construction expense tracker built for the **NNB House** G+3 project (Mallapa Layout). Works seamlessly across **Laptop, Android, and iPhone** with instant cloud sync powered by **Supabase Realtime** and offline caching.

🌐 **Live App:** [https://nnb-house-construction-tracker.vercel.app/](https://nnb-house-construction-tracker.vercel.app/)

## Features

- ☁️ **Cross-Device Live Sync (Supabase Realtime)** — Add or edit entries on your Laptop, Android, or iPhone and see updates simultaneously on all devices (with offline queue fallback)
- 📱 **Mobile-Friendly Navigation** — Responsive bottom navigation bar on Android & iPhone plus full desktop sidebar
- 📊 **Dashboard** — Total spent, material cost, category breakdown, floor-wise chart
- 🗂️ **Category Buttons** — Steel, Cement, Sand, Aggregate, Block, Plumbing, Electrical, Tiles, Paint, Kitchen Slab, Mason Charge, Waterproofing, Shuttering
- 👷 **Mason Contract Tracker** — ₹3,400/sqft × 1,100 sqft = ₹37,40,000 total; tracks payments vs balance
- 🔧 **Plumbing Contract Tracker** — ₹10,000/bathroom × 4 bathrooms = ₹40,000; tracks payments vs balance
- 🗺️ **Floor Plan Viewer** — Upload and view your floor plan images
- 📋 **All Records** — Search, filter by category/floor, sort; edit/delete any entry
- 📈 **Analytics** — Monthly spend chart, category share table, top expenses
- 👷 **Vendors** — Auto-tracks spend per supplier
- 💰 **Actual vs Paid Price** — Track bill amount vs amount actually paid (partial payments)
- 🌙 **Dark / Light Theme** — Saved across sessions
- 📥 **Export CSV & JSON Backup** — Excel-ready CSV export and JSON backup/merge import
- 🖨️ **Print** — Clean print layout

## Tech Stack

- **HTML + CSS + JavaScript** — zero build step, vendored `@supabase/supabase-js` browser SDK
- **Supabase (PostgreSQL + Realtime)** — shared cloud database & instant WebSocket updates across devices
- **localStorage Cache + Offline Queue** — instant startup and automatic sync when back online
- **Vercel** — static hosting + `/api/config` serverless endpoint for environment variables

## Project Structure

```
nnb-house-construction-tracker/
├── index.html                  ← Main app
├── api/
│   └── config.js               ← Vercel serverless endpoint reading Supabase env vars
├── assets/
│   ├── style.css               ← All styles (light + dark theme + mobile nav)
│   ├── app.js                  ← App logic & cloud sync UI
│   ├── vendor/
│   │   └── supabase.js         ← Bundled @supabase/supabase-js browser SDK
│   └── floorplans/
│       └── 2nd-floor-plan.svg  ← Floor plan diagram
├── data/
│   ├── db.js                   ← Local cache + database API
│   ├── cloud-sync.js           ← Supabase Realtime sync & offline queue engine
│   └── supabase-config.js      ← Optional static Supabase config fallback
├── supabase/
│   └── schema.sql              ← SQL schema & Realtime setup for Supabase
├── package.json                ← @supabase/supabase-js dependency
├── vercel.json                 ← Vercel deployment config
└── README.md
```

## Setup Cross-Device Live Sync (Supabase + Vercel)

1. Create a free project on [supabase.com](https://supabase.com)
2. Open **SQL Editor → New Query**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**
3. Copy your **Project URL** and **anon public key** from **Project Settings → API**
4. In **Vercel → Project Settings → Environment Variables**, add:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_ANON_KEY` = your Supabase anon public key
5. Redeploy on Vercel (or open **Sync** in the app and paste the URL & Key directly)
6. Open your laptop browser first so your existing entries automatically upload to Supabase, then open [https://nnb-house-construction-tracker.vercel.app/](https://nnb-house-construction-tracker.vercel.app/) on Android & iPhone — all devices stay in sync simultaneously!

## Running Locally

```bash
# Node (npx)
npx serve .

# Python
python -m http.server 8080
```

Then open: `http://localhost:8080`

---

*Built for NNB House construction tracking — Mallapa Layout, Bangalore*
