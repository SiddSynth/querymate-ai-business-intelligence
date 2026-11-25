export interface SchemaTable {
  name: string;
  description: string;
  rowCount: string;
  columns: { name: string; type: string; note: string }[];
}

export const SCHEMA_TABLES: SchemaTable[] = [
  {
    name: "sales",
    description:
      "Cleaned & merged Olist Brazilian E-Commerce line-item transactions (2016–2018). Each row is an order item.",
    rowCount: "104,397 rows",
    columns: [
      { name: "order_id", type: "TEXT", note: "Order identifier (use COUNT(DISTINCT order_id) for order count)" },
      { name: "order_item_id", type: "INTEGER", note: "Item sequence within an order" },
      { name: "product_id", type: "TEXT", note: "Unique product ID" },
      { name: "seller_id", type: "TEXT", note: "Unique seller ID" },
      { name: "price", type: "REAL", note: "Item price in BRL (R$)" },
      { name: "freight_value", type: "REAL", note: "Shipping cost in BRL (R$)" },
      { name: "total_sale", type: "REAL", note: "price + freight_value in BRL (R$)" },
      { name: "order_status", type: "TEXT", note: "delivered, shipped, canceled, etc." },
      { name: "order_purchase_timestamp", type: "TEXT", note: "ISO timestamp YYYY-MM-DD HH:MM:SS" },
      { name: "order_delivered_customer_date", type: "TEXT", note: "Actual delivery timestamp" },
      { name: "order_estimated_delivery_date", type: "TEXT", note: "Estimated delivery date" },
      { name: "customer_unique_id", type: "TEXT", note: "Unique customer ID across repeat orders" },
      { name: "customer_city", type: "TEXT", note: "Customer city name" },
      { name: "customer_state", type: "TEXT", note: "2-letter Brazilian state code (SP, RJ, MG, ...)" },
      { name: "product_category_name_english", type: "TEXT", note: "English product category (e.g., bed_bath_table)" },
      { name: "purchase_year", type: "INTEGER", note: "Year of purchase (2016–2018)" },
      { name: "purchase_month", type: "INTEGER", note: "Month number (1–12)" },
      { name: "quarter", type: "INTEGER", note: "Quarter (1–4)" },
    ],
  },
  {
    name: "customer_segments",
    description:
      "RFM (Recency, Frequency, Monetary) customer segmentation built from all unique Olist customers.",
    rowCount: "87,929 rows",
    columns: [
      { name: "customer_unique_id", type: "TEXT", note: "Unique customer ID" },
      { name: "Recency", type: "INTEGER", note: "Days since last purchase" },
      { name: "Frequency", type: "INTEGER", note: "Number of distinct orders" },
      { name: "Monetary", type: "REAL", note: "Total customer spend in BRL (R$)" },
      { name: "R", type: "INTEGER", note: "Recency quintile score (1–5, 5 is most recent)" },
      { name: "F", type: "INTEGER", note: "Frequency quintile score (1–5, 5 is most frequent)" },
      { name: "M", type: "INTEGER", note: "Monetary quintile score (1–5, 5 is highest spend)" },
      { name: "RFM_Score", type: "INTEGER", note: "Concatenated R+F+M score (e.g. 545)" },
      { name: "Segment", type: "TEXT", note: "Champions, Loyal Customers, At Risk, New Customers, Others" },
    ],
  },
  {
    name: "monthly_forecast",
    description:
      "Monthly aggregated revenue series with lag/rolling features and Random Forest actual vs predicted revenue.",
    rowCount: "22 rows",
    columns: [
      { name: "order_purchase_timestamp", type: "TEXT", note: "Month start date (YYYY-MM-01)" },
      { name: "revenue", type: "REAL", note: "Actual monthly revenue in BRL (R$)" },
      { name: "predicted_revenue", type: "REAL", note: "Random Forest predicted revenue in BRL (R$)" },
      { name: "orders", type: "INTEGER", note: "Distinct orders in month" },
      { name: "customers", type: "INTEGER", note: "Unique customers in month" },
      { name: "avg_order_value", type: "REAL", note: "Average item sale value" },
      { name: "purchase_month", type: "INTEGER", note: "Month (1–12)" },
      { name: "purchase_year", type: "INTEGER", note: "Year" },
      { name: "quarter", type: "INTEGER", note: "Quarter (1–4)" },
      { name: "lag_1", type: "REAL", note: "Previous month revenue" },
      { name: "lag_2", type: "REAL", note: "Two months ago revenue" },
      { name: "rolling_mean_3", type: "REAL", note: "3-month rolling average revenue" },
      { name: "dataset_split", type: "TEXT", note: "train or test" },
    ],
  },
];

export const SCHEMA_PROMPT_TEXT = SCHEMA_TABLES.map(
  (t) =>
    `Table: ${t.name} (${t.rowCount}) — ${t.description}\nColumns:\n${t.columns
      .map((c) => `  - ${c.name} (${c.type}): ${c.note}`)
      .join("\n")}`
).join("\n\n");
