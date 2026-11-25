# QueryMate AI: Natural Language Business Intelligence System

An end-to-end AI-powered Business Intelligence application built on the **Olist Brazilian E-Commerce Dataset** (104,397 sales items · 90,900 orders · 87,929 unique customers). Combines **Data Analytics, RFM Customer Segmentation, Random Forest Revenue Forecasting, SQLite, and Google Gemini AI** inside a Vercel-ready Next.js fullstack web application.

---

## Project Overview

QueryMate AI lets business stakeholders ask questions in plain English—such as:

> *"Top 5 product categories by revenue"* or *"Revenue breakdown by RFM customer segment"*

The system automatically:
- Translates natural language into **read-only SQLite SQL** using **Google Gemini (`@google/genai`)** with automatic SQL safety guardrails and 1-step self-repair
- Executes queries live against the embedded **SQLite** database (`db/querymate.db` via `sql.js`)
- Renders sortable data tables, CSV exports, and auto-detected interactive charts
- Generates executive **AI business insights** grounded in the actual query output

---

## Features

- **Ask QueryMate AI**: Live Natural Language to SQL + Auto-Chart + Inline SQL Editor + Session Query History + Schema Explorer
- **Executive Overview (EDA)**: KPI summary (`R$ 10.73M` revenue, `90,900` orders, `87,929` customers, `R$ 117.99` AOV), 22-month revenue trend, top categories, and top Brazilian states
- **Customer RFM Segmentation**: 87,929 customers segmented into *Champions*, *Loyal Customers*, *New Customers*, *At Risk*, and *Others* with actionable retention playbooks
- **Monthly Revenue Forecasting**: Random Forest Regressor (`300` trees) using lag, rolling mean, and calendar features with feature importance analysis

---

## Tech Stack

- **Web App & API**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **AI Engine**: Google Gemini (`@google/genai`)
- **Database**: SQLite (`sql.js` WebAssembly for serverless Vercel compatibility)
- **Data Science & ML (Notebooks)**: Python, Pandas, NumPy, Scikit-learn, Matplotlib, Jupyter Notebook

---

## Project Structure

```text
Sales-Analytics-QueryMate/
├── db/
│   └── querymate.db              # Compact indexed SQLite DB (sales, customer_segments, monthly_forecast)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── analytics/        # Precomputed EDA, RFM, and Forecasting payload
│   │   │   ├── health/           # DB & Gemini connectivity health check
│   │   │   └── query/            # Live NL-to-SQL + SQLite execution + AI Insight endpoint
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/               # Interactive charts, sortable data table, QueryMate UI
│   ├── data/
│   │   └── analytics-snapshot.json
│   └── lib/                      # SQLite loader, SQL safety guard, Gemini client, schema
├── notebooks/
│   ├── 01_EDA.ipynb
│   ├── 02_RFM.ipynb
│   ├── 03_Forecasting.ipynb
│   └── 04_QueryMate.ipynb
├── data/
│   ├── raw/
│   └── processed/
├── images/
├── next.config.ts
├── vercel.json
└── package.json
```

---

## Run Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Create `.env.local` (or `.env`) with your Gemini API key:
   ```env
   GOOGLE_API_KEY=your_gemini_api_key_here
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Deploy to Vercel

1. Push this repository to GitHub (make sure `db/querymate.db` is committed).
2. Import the repository in **Vercel** (`Framework Preset: Next.js`).
3. Add Environment Variable in **Vercel Project Settings → Environment Variables**:
   - `GOOGLE_API_KEY` = your Google Gemini API key
4. Click **Deploy**. `next.config.ts` automatically traces `db/querymate.db` and `sql-wasm.wasm` into `/api/**` serverless functions.

---

## Analytics Highlights

### Monthly Revenue Trend
![Monthly Revenue Trend](images/monthly_revenue_trend.png)

### Top Product Categories
![Top Categories](images/top_categories.png)

### Customer Segmentation (RFM)
![Customer Segments](images/customer_segments.png)

### Monthly Revenue Forecasting & Feature Importance
![Forecasting](images/actual_vs_predicted.png)
![Feature Importance](images/feature_importance.png)

---

## Author

**Siddharth Sharma**
- GitHub: https://github.com/SiddSynth
