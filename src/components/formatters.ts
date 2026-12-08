import type { QueryResponseData } from "@/lib/types";

export function formatBRL(value: number, compact = false): string {
  if (!Number.isFinite(value)) return "R$ 0.00";
  if (compact) {
    if (Math.abs(value) >= 1_000_000) {
      return `R$ ${(value / 1_000_000).toFixed(2)}M`;
    }
    if (Math.abs(value) >= 1_000) {
      return `R$ ${(value / 1_000).toFixed(1)}K`;
    }
  }
  return `R$ ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("en-US");
}

export function humanizeColumn(col: string): string {
  return col
    .replace(/_english$/i, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function isMonetaryColumn(col: string): boolean {
  return /revenue|sale|price|freight|spending|monetary|value|aov|actual|predicted|residual|lag_|rolling_mean/i.test(
    col
  );
}

export function isTimeColumn(col: string): boolean {
  return /^(month|order_purchase_timestamp|year_month|date)$/i.test(col);
}

export function formatCellValue(
  col: string,
  val: string | number | null
): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "number") {
    if (/pct|share|rate/i.test(col)) {
      return `${val.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
    }
    if (isMonetaryColumn(col)) {
      return formatBRL(val);
    }
    if (Number.isInteger(val)) {
      return val.toLocaleString("en-US");
    }
    return val.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return String(val);
}

export function downloadCsv(
  columns: string[],
  rows: Record<string, string | number | null>[],
  filename = "querymate-results.csv"
) {
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    columns.map(escape).join(","),
    ...rows.map((r) => columns.map((c) => escape(r[c])).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export type InferredChart =
  | {
      kind: "single-kpi";
      metrics: { column: string; label: string; value: string }[];
    }
  | {
      kind: "dual-series";
      xCol: string;
      actualCol: string;
      predictedCol: string;
      points: {
        label: string;
        actual: number;
        predicted: number;
        split?: string;
      }[];
    }
  | {
      kind: "time-series";
      xCol: string;
      yCol: string;
      isCurrency: boolean;
      points: { label: string; value: number; secondary?: string }[];
    }
  | {
      kind: "bar";
      labelCol: string;
      numCol: string;
      secondaryCol?: string;
      isCurrency: boolean;
      items: { label: string; value: number; sublabel?: string }[];
    }
  | {
      kind: "table-only";
      reason: string;
    };

export function inferChartFromResult(data: QueryResponseData): InferredChart {
  if (data.rows.length === 0 || data.columns.length === 0) {
    return {
      kind: "table-only",
      reason: "Query returned zero rows.",
    };
  }

  if (data.rows.length === 1) {
    return {
      kind: "single-kpi",
      metrics: data.columns.map((col) => ({
        column: col,
        label: humanizeColumn(col),
        value: formatCellValue(col, data.rows[0][col]),
      })),
    };
  }

  const timeCol = data.columns.find(
    (c) =>
      isTimeColumn(c) &&
      data.rows.every((r) => typeof r[c] === "string" && /^\d{4}-\d{2}/.test(String(r[c])))
  );

  // Dual series (actual vs predicted)
  const actualCol = data.columns.find((c) => /^(actual_revenue|revenue|actual)$/i.test(c));
  const predCol = data.columns.find((c) => /^(predicted_revenue|predicted)$/i.test(c));
  if (timeCol && actualCol && predCol) {
    const ordered = [...data.rows].sort((a, b) =>
      String(a[timeCol]).localeCompare(String(b[timeCol]))
    );
    return {
      kind: "dual-series",
      xCol: timeCol,
      actualCol,
      predictedCol: predCol,
      points: ordered.map((r) => ({
        label: String(r[timeCol]).slice(0, 7),
        actual: Number(r[actualCol] ?? 0),
        predicted: Number(r[predCol] ?? 0),
        split: r.dataset_split ? String(r.dataset_split) : undefined,
      })),
    };
  }

  // Single time-series
  if (timeCol) {
    const yCol =
      data.columns.find(
        (c) =>
          c !== timeCol &&
          data.rows.some((r) => typeof r[c] === "number") &&
          /revenue|sale|orders|aov|value|count/i.test(c)
      ) ?? data.columns.find((c) => c !== timeCol && data.rows.some((r) => typeof r[c] === "number"));

    if (yCol) {
      const ordered = [...data.rows].sort((a, b) =>
        String(a[timeCol]).localeCompare(String(b[timeCol]))
      );
      const secondaryCol = data.columns.find(
        (c) => c !== timeCol && c !== yCol && data.rows.some((r) => typeof r[c] === "number")
      );
      return {
        kind: "time-series",
        xCol: timeCol,
        yCol,
        isCurrency: isMonetaryColumn(yCol),
        points: ordered.map((r) => ({
          label: String(r[timeCol]).slice(0, 7),
          value: Number(r[yCol] ?? 0),
          secondary: secondaryCol
            ? `${formatCellValue(secondaryCol, r[secondaryCol])} ${humanizeColumn(secondaryCol).toLowerCase()}`
            : undefined,
        })),
      };
    }
  }

  // Categorical bar chart
  const labelCol = data.columns.find((c) =>
    data.rows.some((r) => typeof r[c] === "string")
  );
  const numCol =
    data.columns.find(
      (c) =>
        data.rows.some((r) => typeof r[c] === "number") &&
        /revenue|sale|spend|monetary|orders|count|value|price|freight|pct/i.test(c)
    ) ?? data.columns.find((c) => data.rows.some((r) => typeof r[c] === "number"));

  if (!labelCol || !numCol) {
    return {
      kind: "table-only",
      reason: "Result shape is best inspected as a tabular view.",
    };
  }

  const secondaryCol = data.columns.find(
    (c) =>
      c !== labelCol &&
      c !== numCol &&
      data.rows.some((r) => typeof r[c] === "number")
  );

  return {
    kind: "bar",
    labelCol,
    numCol,
    secondaryCol,
    isCurrency: isMonetaryColumn(numCol),
    items: data.rows.slice(0, 12).map((row) => ({
      label: String(row[labelCol] ?? "Unknown"),
      value: Number(row[numCol] ?? 0),
      sublabel: secondaryCol
        ? `${formatCellValue(secondaryCol, row[secondaryCol])} ${humanizeColumn(secondaryCol).toLowerCase()}`
        : undefined,
    })),
  };
}
