# NNB House – Construction Expense Tracker

A fully offline, browser-based construction expense tracker built for the **NNB House** G+3 project (Mallapa Layout).

## Features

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
- 📥 **Export CSV** — Organised by category with subtotals and grand total
- 🖨️ **Print** — Clean print layout

## Tech Stack

- Pure **HTML + CSS + JavaScript** — zero dependencies, no build step
- Data stored in **browser localStorage** — works fully offline
- Deployable on **Vercel** as a static site

## Project Structure

```
nnb-house-construction-tracker/
├── index.html                  ← Main app
├── assets/
│   ├── style.css               ← All styles (light + dark theme)
│   ├── app.js                  ← All app logic
│   └── floorplans/
│       └── 2nd-floor-plan.svg  ← Floor plan diagram
├── data/
│   └── db.js                   ← Local database (localStorage)
├── vercel.json                 ← Vercel deployment config
└── README.md
```

## Running Locally

Just open `index.html` in any browser — no server needed.

```
Double-click index.html
```

Or serve with any static server:

```bash
# Python
python -m http.server 8080

# Node (npx)
npx serve .
```

Then open: `http://localhost:8080`

## Deploy to Vercel

1. Push this repo to GitHub
2. Go to [vercel.com](https://vercel.com) → New Project → Import from GitHub
3. Select this repo → Framework: **Other** → Deploy

Done — no configuration needed.

## Data & Privacy

All data is stored **only in your browser's localStorage**. Nothing is sent to any server.
To back up your data, use **Export CSV** from the sidebar.

---

*Built for NNB House construction tracking — Mallapa Layout, Bangalore*
