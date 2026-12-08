"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { formatCellValue, humanizeColumn } from "./formatters";

interface DataTableProps {
  columns: string[];
  rows: Record<string, string | number | null>[];
  caption: string;
  tableId: string;
  responsiveStack?: boolean;
  onCellInspect?: (column: string, value: string) => void;
}

type SortDirection = "asc" | "desc" | null;

export function DataTable({
  columns,
  rows,
  caption,
  tableId,
  responsiveStack = true,
  onCellInspect,
}: DataTableProps) {
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>(null);

  const sortedRows = useMemo(() => {
    if (!sortCol || !sortDir) return rows;
    return [...rows].sort((a, b) => {
      const av = a[sortCol];
      const bv = b[sortCol];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === "number" && typeof bv === "number") {
        return sortDir === "asc" ? av - bv : bv - av;
      }
      return sortDir === "asc"
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [rows, sortCol, sortDir]);

  const handleSort = (col: string) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir("desc");
    } else if (sortDir === "desc") {
      setSortDir("asc");
    } else {
      setSortCol(null);
      setSortDir(null);
    }
  };

  if (columns.length === 0) {
    return null;
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={`${tableId}-caption`}
      className="qm-table-wrapper"
    >
      <table
        className={`qm-table ${responsiveStack ? "qm-table-responsive" : ""}`}
      >
        <caption id={`${tableId}-caption`} className="visually-hidden">
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((col) => {
              const isSorted = sortCol === col;
              return (
                <th
                  key={col}
                  scope="col"
                  {...(isSorted && sortDir
                    ? {
                        "aria-sort":
                          sortDir === "asc" ? "ascending" : "descending",
                      }
                    : {})}
                >
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort(col)}
                    className="inline-flex items-center gap-1.5 text-left font-semibold text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
                  >
                    <span>{humanizeColumn(col)}</span>
                    {isSorted && sortDir === "asc" ? (
                      <ArrowUp
                        className="h-3.5 w-3.5 text-[#C8F65D]"
                        aria-hidden="true"
                      />
                    ) : isSorted && sortDir === "desc" ? (
                      <ArrowDown
                        className="h-3.5 w-3.5 text-[#C8F65D]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ArrowUpDown
                        className="h-3.5 w-3.5 text-[#A3ADC2]/50"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sortedRows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="py-8 text-center text-sm text-[#A3ADC2]"
              >
                Nothing found. Try adjusting the query filter.
              </td>
            </tr>
          ) : (
            sortedRows.map((row, idx) => (
              <tr key={idx}>
                {columns.map((col, colIdx) => {
                  const val = row[col];
                  const formatted = formatCellValue(col, val);
                  const isNum = typeof val === "number";
                  const label = humanizeColumn(col);
                  const canDrill =
                    Boolean(onCellInspect) &&
                    typeof val === "string" &&
                    /category|state|segment|month/i.test(col);

                  if (colIdx === 0) {
                    return (
                      <th
                        key={col}
                        scope="row"
                        data-label={label}
                        className={`font-medium text-[#F1F4FB] ${
                          isNum ? "tabular-nums" : ""
                        }`}
                      >
                        {canDrill ? (
                          <button
                            type="button"
                            onClick={() => onCellInspect?.(col, String(val))}
                            className="truncate max-w-[260px] inline-block align-bottom text-left text-[#F1F4FB] hover:text-[#C8F65D] underline decoration-[#537CFF]/50 underline-offset-4 cursor-pointer"
                            title={`Branch investigation on ${formatted}`}
                          >
                            {formatted}
                          </button>
                        ) : (
                          <span
                            className="truncate max-w-[260px] inline-block align-bottom"
                            title={formatted}
                          >
                            {formatted}
                          </span>
                        )}
                      </th>
                    );
                  }
                  return (
                    <td
                      key={col}
                      data-label={label}
                      className={`text-[#A3ADC2] ${isNum ? "tabular-nums" : ""}`}
                    >
                      {formatted}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
