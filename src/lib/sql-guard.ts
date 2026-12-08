export interface SqlValidationResult {
  valid: boolean;
  sql: string;
  limitEnforced?: boolean;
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
  "EXPLAIN",
  "LOAD_EXTENSION",
];

/**
 * Strips SQL string literals and comments so keyword and multi-statement checks
 * cannot be bypassed via comments or confused by string content.
 */
function stripQuotesAndComments(sql: string): string {
  return sql
    .replace(/'(?:''|[^'])*'|"(?:""|[^"])*"/g, " '' ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\r\n]*/g, " ");
}

/**
 * Cleans LLM or user SQL into a single read-only SQLite SELECT/WITH query.
 */
export function sanitizeAndValidateSql(raw: string): SqlValidationResult {
  if (!raw || typeof raw !== "string") {
    return { valid: false, sql: "", error: "Empty SQL generated." };
  }

  if (raw.length > 4000) {
    return {
      valid: false,
      sql: raw.slice(0, 200),
      error: "SQL query exceeds maximum allowed length (4,000 characters).",
    };
  }

  let sql = raw.trim();

  // Strip markdown code fences if present
  sql = sql.replace(/^```(?:sql|sqlite|sqlite3)?\s*/i, "");
  sql = sql.replace(/```\s*$/i, "").trim();

  // Strip leading "sql:" or "sqlite:" prefix
  sql = sql.replace(/^(?:sqlite3?|sql)\s*:\s*/i, "").trim();

  // Strip SQL comments before keyword extraction so leading comments don't confuse parsing
  sql = sql
    .replace(/^\s*(?:--[^\r\n]*[\r\n]+|\/\*[\s\S]*?\*\/\s*)*/g, "")
    .trim();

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

  // Remove trailing semicolon(s)
  sql = sql.replace(/;+\s*$/, "").trim();

  const stripped = stripQuotesAndComments(sql).trim();

  // Reject multiple statements (any remaining semicolon outside quotes/comments)
  if (stripped.includes(";")) {
    return {
      valid: false,
      sql,
      error: "Multiple SQL statements are not allowed.",
    };
  }

  // Reject unbalanced single quotes
  const withoutEscapedQuotes = sql.replace(/''/g, "");
  const singleQuoteCount = (withoutEscapedQuotes.match(/'/g) || []).length;
  if (singleQuoteCount % 2 !== 0) {
    return {
      valid: false,
      sql,
      error: "Malformed SQL: unmatched string quote.",
    };
  }

  // Check forbidden write/DDL/admin keywords outside string literals
  for (const kw of FORBIDDEN_KEYWORDS) {
    const regex = new RegExp(`\\b${kw}\\b`, "i");
    if (regex.test(stripped)) {
      return {
        valid: false,
        sql,
        error: `Forbidden SQL operation detected: ${kw}`,
      };
    }
  }

  // Enforce a safe row cap if no trailing LIMIT clause exists
  let limitEnforced = false;
  if (!/\bLIMIT\s+\d+(?:\s*,\s*\d+|\s+OFFSET\s+\d+)?\s*$/i.test(stripped)) {
    // Remove trailing line comment before appending LIMIT
    sql = sql.replace(/--[^\r\n]*$/, "").trim();
    sql = `${sql} LIMIT 200`;
    limitEnforced = true;
  }

  return { valid: true, sql, limitEnforced };
}
