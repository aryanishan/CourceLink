import type { SQLQueryResult, SQLResultSet } from "@/types/ide";

export function formatSqlResultSetsAsAscii(result: SQLQueryResult): string {
  const sets: SQLResultSet[] =
    result.result_sets && result.result_sets.length > 0
      ? result.result_sets
      : result.columns.length > 0
      ? [
          {
            columns: result.columns,
            column_types: result.column_types,
            rows: result.rows,
            row_count: result.row_count,
          },
        ]
      : [];

  if (sets.length === 0) {
    return "";
  }

  return sets
    .map((rs) => {
      const widths = rs.columns.map((col, idx) => {
        let maxW = col.length;
        for (const r of rs.rows) {
          const txt = r[idx] === null ? "NULL" : String(r[idx]);
          if (txt.length > maxW) maxW = txt.length;
        }
        return maxW;
      });

      const sep = `+${widths.map((w) => "-".repeat(w + 2)).join("+")}+`;
      const header = `|${rs.columns.map((c, idx) => ` ${c.padEnd(widths[idx], " ")} `).join("|")}|`;
      const body = rs.rows.map((r) => {
        const cells = rs.columns.map((_, idx) => {
          const raw = r[idx];
          const txt = raw === null ? "NULL" : String(raw);
          const isNumeric =
            typeof raw === "number" ||
            (typeof raw === "string" && /^-?\d+(\.\d+)?$/.test(raw.trim()));
          return ` ${isNumeric ? txt.padStart(widths[idx], " ") : txt.padEnd(widths[idx], " ")} `;
        });
        return `|${cells.join("|")}|`;
      });

      return [sep, header, sep, ...body, sep].join("\n");
    })
    .join("\n\n");
}
