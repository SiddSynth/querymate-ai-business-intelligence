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
  return /revenue|sale|price|freight|spending|monetary|value|aov|actual|predicted|lag_|rolling_mean/i.test(
    col
  );
}

export function formatCellValue(
  col: string,
  val: string | number | null
): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "number") {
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
