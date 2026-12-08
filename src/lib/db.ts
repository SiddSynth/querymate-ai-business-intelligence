import fs from "node:fs";
import path from "node:path";
import initSqlJs, { type Database } from "sql.js";

export interface QueryExecutionResult {
  columns: string[];
  rows: Record<string, string | number | null>[];
  rowCount: number;
  truncated: boolean;
  executionMs: number;
}

const globalForDb = globalThis as unknown as {
  __querymateDbPromise?: Promise<Database>;
};

async function loadDatabase(): Promise<Database> {
  const wasmPath = path.join(
    process.cwd(),
    "node_modules",
    "sql.js",
    "dist",
    "sql-wasm.wasm"
  );
  const dbPath = path.join(process.cwd(), "db", "querymate.db");

  if (!fs.existsSync(dbPath)) {
    throw new Error(`SQLite database not found at ${dbPath}`);
  }

  const wasmBinary = fs.readFileSync(wasmPath);
  const SQL = await initSqlJs({
    wasmBinary: wasmBinary.buffer.slice(
      wasmBinary.byteOffset,
      wasmBinary.byteOffset + wasmBinary.byteLength
    ),
  });

  const dbFileBuffer = fs.readFileSync(dbPath);
  const db = new SQL.Database(new Uint8Array(dbFileBuffer));
  // Ensure customer_unique_id indexes exist in memory so JOINs between sales and customer_segments stay sub-100ms
  db.run("CREATE INDEX IF NOT EXISTS idx_sales_cust ON sales(customer_unique_id)");
  db.run("CREATE INDEX IF NOT EXISTS idx_rfm_cust ON customer_segments(customer_unique_id)");
  return db;
}

export async function getDb(): Promise<Database> {
  if (!globalForDb.__querymateDbPromise) {
    globalForDb.__querymateDbPromise = loadDatabase().catch((err) => {
      globalForDb.__querymateDbPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__querymateDbPromise;
}

export async function executeReadOnlyQuery(
  sql: string
): Promise<QueryExecutionResult> {
  const db = await getDb();
  const start = performance.now();

  const stmt = db.prepare(sql);
  try {
    const columns = stmt.getColumnNames();
    const rows: Record<string, string | number | null>[] = [];
    const MAX_ROWS = 200;
    let truncated = false;

    while (stmt.step()) {
      if (rows.length >= MAX_ROWS) {
        truncated = true;
        break;
      }
      const obj = stmt.getAsObject() as Record<string, unknown>;
      const cleanRow: Record<string, string | number | null> = {};
      for (const col of columns) {
        const val = obj[col];
        if (val === null || val === undefined) {
          cleanRow[col] = null;
        } else if (typeof val === "number") {
          cleanRow[col] = Number.isInteger(val)
            ? val
            : Math.round(val * 100) / 100;
        } else if (val instanceof Uint8Array) {
          cleanRow[col] = `[binary ${val.length}B]`;
        } else {
          cleanRow[col] = String(val);
        }
      }
      rows.push(cleanRow);
    }

    const executionMs = Math.round((performance.now() - start) * 10) / 10;
    return {
      columns,
      rows,
      rowCount: rows.length,
      truncated,
      executionMs,
    };
  } finally {
    stmt.free();
  }
}
