import type { SQLQueryResult, SQLTableColumn, SQLTableSchema } from "@/types/ide";
import { safeUuid } from "@/lib/workspaceProvider";

// Browser-local SQL engines:
// 1. PGlite (PostgreSQL 17 WASM) - Primary PostgreSQL practice engine in browser (Section 6.1 & 22)
// 2. DuckDB-Wasm - Analytical SQL & CSV exploration in browser

export interface BrowserSQLEngine {
  engineId: "pglite" | "duckdb";
  init(seedSql?: string): Promise<void>;
  reset(seedSql?: string): Promise<void>;
  execute(sql: string): Promise<SQLQueryResult>;
  getSchema(): Promise<SQLTableSchema[]>;
  importCSV(tableName: string, csvText: string): Promise<void>;
}

function splitSql(sqlText: string): string[] {
  const stmts: string[] = [];
  let cur = "";
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    if (ch === ";" && !inSingle && !inDouble) {
      if (cur.trim()) stmts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

function parseCsvRows(csvText: string): { headers: string[]; rows: string[][] } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const splitLine = (line: string) => {
    const cols: string[] = [];
    let cur = "";
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') quoted = !quoted;
      else if (ch === "," && !quoted) {
        cols.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  };
  const headers = splitLine(lines[0]).map((h) => h.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase() || "col");
  const rows = lines.slice(1).map(splitLine);
  return { headers, rows };
}

export class PGliteBrowserEngine implements BrowserSQLEngine {
  engineId = "pglite" as const;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private db: any = null;

  async init(seedSql?: string): Promise<void> {
    const { PGlite } = await import("@electric-sql/pglite");
    this.db = new PGlite();
    await this.db.waitReady;
    if (seedSql) {
      await this.db.exec(seedSql);
    }
  }

  async reset(seedSql?: string): Promise<void> {
    if (this.db) {
      try {
        await this.db.close();
      } catch {
        // ignore
      }
    }
    await this.init(seedSql);
  }

  async execute(sql: string): Promise<SQLQueryResult> {
    if (!this.db) await this.init();
    const started = performance.now();
    const queryId = safeUuid();
    const stmts = splitSql(sql);
    if (stmts.length === 0) {
      return {
        query_id: queryId,
        session_id: "browser-pglite",
        status: "error",
        columns: [],
        column_types: [],
        rows: [],
        row_count: 0,
        affected_rows: 0,
        duration_ms: 0,
        messages: ["Provide a SQL statement to execute."],
        error: "Empty SQL query",
      };
    }

    try {
      const messages: string[] = [];
      let totalAffected = 0;
      for (let i = 0; i < stmts.length; i++) {
        const stmt = stmts[i];
        const isLast = i === stmts.length - 1;
        const res = await this.db.query(stmt);
        const affected = typeof res.affectedRows === "number" ? res.affectedRows : 0;
        totalAffected += affected;

        if (isLast && res.fields && res.fields.length > 0) {
          const columns: string[] = res.fields.map((f: { name: string }) => f.name);
          const colTypes: string[] = res.fields.map((f: { dataTypeID?: number }) => String(f.dataTypeID ?? "pg"));
          const rawRows = (res.rows ?? []) as Record<string, unknown>[];
          const truncated = rawRows.length > 500;
          const sliced = truncated ? rawRows.slice(0, 500) : rawRows;
          const rows = sliced.map((r) =>
            columns.map((c) => {
              const v = r[c];
              if (v === undefined || v === null) return null;
              if (typeof v === "object") return JSON.stringify(v);
              return v as string | number | boolean;
            })
          );
          const durationMs = Math.round(performance.now() - started);
          messages.push(`PostgreSQL (PGlite): returned ${rows.length} row(s) in ${durationMs} ms.`);
          return {
            query_id: queryId,
            session_id: "browser-pglite",
            status: "success",
            columns,
            column_types: colTypes,
            rows,
            row_count: rows.length,
            affected_rows: totalAffected,
            duration_ms: durationMs,
            messages,
            truncated,
          };
        }
        messages.push(`Statement ${i + 1} executed (${affected} row(s) affected).`);
      }

      const durationMs = Math.round(performance.now() - started);
      return {
        query_id: queryId,
        session_id: "browser-pglite",
        status: "success",
        columns: [],
        column_types: [],
        rows: [],
        row_count: 0,
        affected_rows: totalAffected,
        duration_ms: durationMs,
        messages,
      };
    } catch (err) {
      const durationMs = Math.round(performance.now() - started);
      const msg = err instanceof Error ? err.message : String(err);
      return {
        query_id: queryId,
        session_id: "browser-pglite",
        status: "error",
        columns: [],
        column_types: [],
        rows: [],
        row_count: 0,
        affected_rows: 0,
        duration_ms: durationMs,
        messages: [msg],
        error: msg,
      };
    }
  }

  async getSchema(): Promise<SQLTableSchema[]> {
    if (!this.db) return [];
    const tblRes = await this.db.query(`
      SELECT table_schema, table_name
      FROM information_schema.tables
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
        AND table_type = 'BASE TABLE'
      ORDER BY table_schema, table_name;
    `);
    const out: SQLTableSchema[] = [];
    for (const t of tblRes.rows as { table_schema: string; table_name: string }[]) {
      const colRes = await this.db.query(
        `
        SELECT c.column_name, c.data_type, c.is_nullable,
               EXISTS (
                 SELECT 1 FROM information_schema.table_constraints tc
                 JOIN information_schema.key_column_usage kcu
                   ON tc.constraint_name = kcu.constraint_name
                   AND tc.table_schema = kcu.table_schema
                 WHERE tc.constraint_type = 'PRIMARY KEY'
                   AND tc.table_schema = c.table_schema
                   AND tc.table_name = c.table_name
                   AND kcu.column_name = c.column_name
               ) AS is_pk
        FROM information_schema.columns c
        WHERE c.table_schema = $1 AND c.table_name = $2
        ORDER BY c.ordinal_position;
      `,
        [t.table_schema, t.table_name]
      );
      let rowCount = 0;
      try {
        const cntRes = await this.db.query(
          `SELECT COUNT(*)::int AS cnt FROM "${t.table_schema}"."${t.table_name}"`
        );
        rowCount = Number(cntRes.rows[0]?.cnt ?? 0);
      } catch {
        rowCount = 0;
      }

      const columns: SQLTableColumn[] = (
        colRes.rows as { column_name: string; data_type: string; is_nullable: string; is_pk: boolean }[]
      ).map((c) => ({
        name: c.column_name,
        type: c.data_type.toUpperCase(),
        nullable: c.is_nullable === "YES",
        primary_key: Boolean(c.is_pk),
      }));

      out.push({
        schema_name: t.table_schema,
        table_name: t.table_name,
        row_count: rowCount,
        columns,
        indexes: [],
      });
    }
    return out;
  }

  async importCSV(tableName: string, csvText: string): Promise<void> {
    if (!this.db) await this.init();
    const cleanTable = tableName.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase() || "imported_csv";
    const { headers, rows } = parseCsvRows(csvText);
    if (headers.length === 0) throw new Error("CSV file has no header row");
    if (rows.length > 5000) throw new Error("CSV exceeds 5,000 row browser import limit");

    const colsDDL = headers.map((h) => `"${h}" TEXT`).join(", ");
    await this.db.exec(`DROP TABLE IF EXISTS "${cleanTable}"; CREATE TABLE "${cleanTable}" (${colsDDL});`);
    for (const r of rows) {
      const vals = headers.map((_, idx) => `'${(r[idx] ?? "").replace(/'/g, "''")}'`).join(", ");
      await this.db.exec(`INSERT INTO "${cleanTable}" VALUES (${vals});`);
    }
  }
}

export class DuckDBBrowserEngine implements BrowserSQLEngine {
  engineId = "duckdb" as const;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private db: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private conn: any = null;

  async init(seedSql?: string): Promise<void> {
    const duckdb = await import("@duckdb/duckdb-wasm");
    const bundles = duckdb.getJsDelivrBundles();
    const bundle = await duckdb.selectBundle(bundles);
    const workerUrl = URL.createObjectURL(
      new Blob([`importScripts("${bundle.mainWorker!}");`], { type: "text/javascript" })
    );
    const worker = new Worker(workerUrl);
    const logger = new duckdb.ConsoleLogger();
    this.db = new duckdb.AsyncDuckDB(logger, worker);
    await this.db.instantiate(bundle.mainModule, bundle.pthreadWorker);
    URL.revokeObjectURL(workerUrl);
    this.conn = await this.db.connect();
    if (seedSql) {
      for (const s of splitSql(seedSql)) {
        await this.conn.query(s);
      }
    }
  }

  async reset(seedSql?: string): Promise<void> {
    if (this.conn) {
      try {
        await this.conn.close();
      } catch {
        // ignore
      }
    }
    if (this.db) {
      try {
        await this.db.terminate();
      } catch {
        // ignore
      }
    }
    await this.init(seedSql);
  }

  async execute(sql: string): Promise<SQLQueryResult> {
    if (!this.conn) await this.init();
    const started = performance.now();
    const queryId = safeUuid();
    const stmts = splitSql(sql);
    try {
      let lastCols: string[] = [];
      let lastTypes: string[] = [];
      let lastRows: (string | number | boolean | null)[][] = [];
      for (const s of stmts) {
        const table = await this.conn.query(s);
        const schema = table.schema;
        lastCols = schema.fields.map((f: { name: string }) => f.name);
        lastTypes = schema.fields.map((f: { type: unknown }) => String(f.type));
        const arr = table.toArray();
        lastRows = arr.slice(0, 500).map((row: Record<string, unknown>) =>
          lastCols.map((c) => {
            const v = row[c];
            if (v === undefined || v === null) return null;
            if (typeof v === "bigint") return Number(v);
            if (typeof v === "object") return JSON.stringify(v);
            return v as string | number | boolean;
          })
        );
      }
      const durationMs = Math.round(performance.now() - started);
      return {
        query_id: queryId,
        session_id: "browser-duckdb",
        status: "success",
        columns: lastCols,
        column_types: lastTypes,
        rows: lastRows,
        row_count: lastRows.length,
        affected_rows: 0,
        duration_ms: durationMs,
        messages: [`DuckDB-Wasm: executed in ${durationMs} ms (${lastRows.length} row(s)).`],
      };
    } catch (err) {
      const durationMs = Math.round(performance.now() - started);
      const msg = err instanceof Error ? err.message : String(err);
      return {
        query_id: queryId,
        session_id: "browser-duckdb",
        status: "error",
        columns: [],
        column_types: [],
        rows: [],
        row_count: 0,
        affected_rows: 0,
        duration_ms: durationMs,
        messages: [msg],
        error: msg,
      };
    }
  }

  async getSchema(): Promise<SQLTableSchema[]> {
    if (!this.conn) return [];
    const res = await this.execute(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'main' ORDER BY table_name;`
    );
    const out: SQLTableSchema[] = [];
    for (const r of res.rows) {
      const tbl = String(r[0]);
      const colsRes = await this.execute(
        `SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = '${tbl.replace(/'/g, "''")}' ORDER BY ordinal_position;`
      );
      const cntRes = await this.execute(`SELECT COUNT(*) FROM "${tbl.replace(/"/g, '""')}";`);
      const cnt = Number(cntRes.rows[0]?.[0] ?? 0);
      out.push({
        schema_name: "main",
        table_name: tbl,
        row_count: cnt,
        columns: colsRes.rows.map((cr) => ({
          name: String(cr[0]),
          type: String(cr[1]),
          nullable: String(cr[2]) === "YES",
          primary_key: false,
        })),
        indexes: [],
      });
    }
    return out;
  }

  async importCSV(tableName: string, csvText: string): Promise<void> {
    if (!this.db || !this.conn) await this.init();
    const cleanTable = tableName.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase() || "imported_csv";
    await this.db.registerFileText(`${cleanTable}.csv`, csvText);
    await this.conn.query(
      `CREATE OR REPLACE TABLE "${cleanTable}" AS SELECT * FROM read_csv_auto('${cleanTable}.csv');`
    );
  }
}
