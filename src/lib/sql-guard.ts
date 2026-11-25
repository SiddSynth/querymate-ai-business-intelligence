export interface SqlValidationResult {
  valid: boolean;
  sql: string;
  error?: string;
}

const FORBIDDEN_KEYWORDS = [
  "DROP",
  "DELETE",
  "UPDATE",
  "INSERT",
  "ALTER",
  "CREATE",
  "REPLACE",
  "TRUNCATE",
  "ATTACH",
  "DETACH",
  "PRAGMA",
  "VACUUM",
  "REINDEX",
  "SAVEPOINT",
  "RELEASE",
  "ROLLBACK",
  "COMMIT",
  "BEGIN",
];

/**
 * Cleans LLM output into a single read-only SQLite SELECT/WITH query.
 */
export function sanitizeAndValidateSql(raw: string): SqlValidationResult {
  if (!raw || typeof raw !== "string") {
    return { valid: false, sql: "", error: "Empty SQL generated." };
  }

  let sql = raw.trim();

  // Strip markdown code fences if present
  sql = sql.replace(/^```(?:sql|sqlite|sqlite3)?\s*/i, "");
  sql = sql.replace(/```\s*$/i, "").trim();

  // Strip leading "sql:" or "sqlite:" prefix
  sql = sql.replace(/^(?:sqlite3?|sql)\s*:\s*/i, "").trim();

  // Extract starting from first SELECT or WITH if LLM added preamble
  const match = sql.match(/\b(WITH|SELECT)\b/i);
  if (!match || match.index === undefined) {
    return {
      valid: false,
      sql,
      error: "Only read-only SELECT or WITH queries are permitted.",
    };
  }
  sql = sql.slice(match.index).trim();

  // Remove trailing semicolon
  sql = sql.replace(/;+\s*$/, "").trim();

  // Reject multiple statements (any remaining semicolon outside quotes)
  const withoutQuoted = sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"/g, "");
  if (withoutQuoted.includes(";")) {
    return {
      valid: false,
      sql,
      error: "Multiple SQL statements are not allowed.",
    };
  }

  // Check forbidden write/DDL keywords outside string literals
  for (const kw of FORBIDDEN_KEYWORDS) {
    const regex = new RegExp(`\\b${kw}\\b`, "i");
    if (regex.test(withoutQuoted)) {
      return {
        valid: false,
        sql,
        error: `Forbidden SQL operation detected: ${kw}`,
      };
    }
  }

  // Enforce a safe row cap if no LIMIT clause exists at the end
  if (!/\bLIMIT\s+\d+(?:\s*,\s*\d+|\s+OFFSET\s+\d+)?\s*$/i.test(withoutQuoted)) {
    sql = `${sql} LIMIT 200`;
  }

  return { valid: true, sql };
}
