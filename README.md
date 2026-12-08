# QueryMate — The Discovery Canvas

**Live App:** https://querymate-ai-business-intelligence.vercel.app/

An interactive data exploration workspace built on the **historical Olist Brazilian E-Commerce Dataset** (`2016-09-04` to `2018-09-03` · `104,397` sales items · `90,900` orders · `87,929` unique customers). Designed around the idea that **one question leads to another**, QueryMate pairs a branching visual investigation canvas with read-only SQLite execution (`sql.js`), Google Gemini natural-language-to-SQL translation, RFM customer cohort analysis, and historical Random Forest revenue forecast evaluation.

---

## Product Views

### 1. Explore — The Discovery Canvas
![QueryMate Discovery Canvas](images/discovery_canvas.png)

### 2. Market Overview
![QueryMate Market Overview](images/market_overview.png)

### 3. Customers — The Segment Galaxy
![QueryMate Segment Galaxy](images/segment_galaxy.png)

### 4. Forecast — The Time Horizon
![QueryMate Time Horizon](images/time_horizon.png)

---

## Core Experiences

- **Explore — The Discovery Canvas**:
  - Ask natural-language business questions and inspect results inside a branching investigation tree (`Canvas` view with deterministic tidy-tree layout and SVG connectors, plus an accessible `List` view and vertical mobile hierarchy).
  - Click suggested follow-up prompts or click directly on chart bars, time points, and table cells to branch scoped child investigations while preserving earlier findings.
  - **Result Inspector**: Four-tab deep dive (`Visualization`, `Data`, `SQL`, `Insight`) with sortable tables, row truncation indicators, CSV export, and a live read-only SQLite editor (`Run & Update` or `Run as New Branch`).
  - **Query Anatomy**: Transparent execution trace (`Question → Translation → SQL Guard → SQLite → Insight Layer`), surfacing live Gemini vs. deterministic template mode, row-limit enforcement, and automatic SQL self-repair attempts when they occur.
- **Market Overview**:
  - Asymmetric exploratory overview featuring the 22-month historical revenue trajectory (`R$ 10,725,718.58` total revenue, `90,900` orders, `R$ 117.99` AOV), interactive top product category bars, and ranked comparison across all `27` Brazilian states with macro-region concentration and 1-click branching into the Canvas.
- **Customers — The Segment Galaxy**:
  - Area-proportional aggregate bubble comparison (`Champions`, `Loyal Customers`, `New Customers`, `At Risk`, `Others` across `87,929` customers) paired with an accessible metrics table, clearly separating observed RFM metrics from suggested retention strategies.
- **Forecast — The Time Horizon**:
  - Interactive historical evaluation of a 300-tree `RandomForestRegressor` (`17` training months `2016-12` to `2018-04`, `5` held-out test months `2018-05` to `2018-09`), contrasting solid observed series against dashed model predictions, explaining complete-month MAE (`R$ 39,021.40`) vs. the incomplete September 2018 cutoff (`R$ 166.46` observed), and inspecting the 9 feature importances.

---

## Architecture & Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Typography & Visual System**: Midnight Navy (`#10172A`) / Workspace Surface (`#182137`) / Electric Blue (`#537CFF`) / Acid Lime (`#C8F65D`) / Soft Coral (`#FF9275`), using `Space Grotesk`, `DM Sans`, and `JetBrains Mono`
- **Database**: Embedded SQLite (`db/querymate.db`) executed in-memory via `sql.js` WebAssembly with cold-start `customer_unique_id` indexes for fast cross-table RFM joins
- **AI & Fallbacks**: Google Gemini (`@google/genai`) with 1-step SQL self-repair, independent deterministic insight fallback when AI insight generation fails, and a parameterized deterministic template engine (`src/lib/demo-templates.ts`) so curated and branched investigations run live against SQLite even without an API key
- **SQL Guardrails (`src/lib/sql-guard.ts`)**: Single-statement read-only enforcement (`SELECT` / `WITH` only), comment/quote stripping, forbidden DDL/DML/admin keyword blocking, quote balance validation, and automatic `LIMIT 200` row caps
- **Data Science & ML (Preserved)**: Python notebooks in `notebooks/` (`01_EDA.ipynb`, `02_RFM.ipynb`, `03_Forecasting.ipynb`, `04_QueryMate.ipynb`)

```text
querymate-ai-business-intelligence/
├── db/
│   └── querymate.db                # Indexed SQLite DB (sales, customer_segments, monthly_forecast)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analytics/          # Precomputed EDA, 27-state, RFM & forecast snapshot + schema
│   │   │   ├── health/             # SQLite + Gemini readiness check
│   │   │   └── query/              # NL-to-SQL / Demo Template / Direct SQL + Query Anatomy
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/                 # DiscoveryCanvas, ResultInspector, QueryAnatomy, MarketOverview, SegmentGalaxy, TimeHorizon, Charts, DataTable
│   ├── data/
│   │   └── analytics-snapshot.json
│   └── lib/                        # db.ts, sql-guard.ts, gemini.ts, demo-templates.ts, followups.ts, schema.ts, types.ts
├── notebooks/                      # Original Python EDA, RFM, Forecasting, and SQLite notebooks
├── data/                           # Raw & processed Olist CSV datasets
├── next.config.ts                  # Traces db/querymate.db & sql-wasm.wasm into /api/**
└── vercel.json
```

---

## Run Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Optional — configure Gemini API key**:
   Create `.env.local` for live free-form natural-language SQL generation:
   ```env
   GOOGLE_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   Without `GOOGLE_API_KEY`, QueryMate runs in **Demo Mode + Live SQLite**: all starter questions, scoped category/state/month/segment branches, and direct read-only SQL queries execute directly against `db/querymate.db`. You can also supply a temporary in-memory key from the header drawer (never persisted in browser storage).

3. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

4. **Verify typecheck and production build**:
   ```bash
   npx tsc --noEmit && npm run build
   ```

---

## Limitations & Notes

- **Historical Archive Only**: The embedded Olist dataset covers September 4, 2016 through September 3, 2018; it is not live business data.
- **Historical Backtest, Not Future Forecasting**: The Random Forest model in *Forecast* evaluates chronological held-out months (`May–Sep 2018`). September 2018 includes only 3 days of orders (`R$ 166.46`), which affects aggregate held-out R² (`0.444`) and overall test MAE (`R$ 123,761.21`) compared to the complete-month test MAE (`R$ 39,021.40`).
- **Demo Mode Coverage**: Without `GOOGLE_API_KEY`, free-form questions outside the deterministic template patterns return a clear prompt explaining supported alternatives.

---

## Author

Built out of curiosity by **Siddharth Sharma ([SiddSynth](https://github.com/SiddSynth))**.
