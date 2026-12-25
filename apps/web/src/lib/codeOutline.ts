"use client";

export interface OutlineSymbol {
  name: string;
  kind: "class" | "function" | "method" | "struct" | "table" | "heading" | "key";
  line: number;
  detail?: string;
}

export function extractCodeOutline(path: string, content: string): OutlineSymbol[] {
  if (!content) return [];
  const ext = (path.split(".").pop() || "").toLowerCase();
  const lines = content.split(/\r?\n/);
  const symbols: OutlineSymbol[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const lineNum = i + 1;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (ext === "py" || ext === "pyw") {
      const cls = /^class\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(trimmed);
      if (cls) {
        symbols.push({ name: cls[1], kind: "class", line: lineNum, detail: "class" });
        continue;
      }
      const fn = /^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(trimmed);
      if (fn) {
        symbols.push({
          name: fn[1],
          kind: raw.startsWith(" ") || raw.startsWith("\t") ? "method" : "function",
          line: lineNum,
          detail: "def",
        });
      }
      continue;
    }

    if (ext === "sql") {
      const tbl = /^CREATE\s+(?:OR\s+REPLACE\s+)?(?:TABLE|VIEW|INDEX|FUNCTION|PROCEDURE)\s+(?:IF\s+NOT\s+EXISTS\s+)?["`[]?([A-Za-z_][A-Za-z0-9_.]*)/i.exec(trimmed);
      if (tbl) {
        symbols.push({ name: tbl[1], kind: "table", line: lineNum, detail: "SQL" });
      }
      continue;
    }

    if (ext === "md" || ext === "mdx") {
      const hd = /^(#{1,4})\s+(.+)$/.exec(trimmed);
      if (hd) {
        symbols.push({
          name: hd[2].trim(),
          kind: "heading",
          line: lineNum,
          detail: `H${hd[1].length}`,
        });
      }
      continue;
    }

    if (ext === "json" || ext === "jsonc") {
      const k = /^"([^"]{1,50})"\s*:/.exec(trimmed);
      if (k && raw.search(/\S/) <= 4) {
        symbols.push({ name: k[1], kind: "key", line: lineNum, detail: "key" });
      }
      continue;
    }

    if (ext === "go") {
      const fn = /^func\s+(?:\([^)]+\)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(trimmed);
      if (fn) {
        symbols.push({ name: fn[1], kind: "function", line: lineNum, detail: "func" });
        continue;
      }
      const st = /^type\s+([A-Za-z_][A-Za-z0-9_]*)\s+(?:struct|interface)\b/.exec(trimmed);
      if (st) {
        symbols.push({ name: st[1], kind: "struct", line: lineNum, detail: "type" });
      }
      continue;
    }

    // JS / TS / Java / C / C++ / C#
    const cls = /^(?:export\s+)?(?:default\s+)?(?:public|private|protected|abstract|final|\s)*\b(?:class|interface|struct|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/.exec(trimmed);
    if (cls) {
      symbols.push({ name: cls[1], kind: "class", line: lineNum, detail: "class" });
      continue;
    }

    const jsFn = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/.exec(trimmed);
    if (jsFn) {
      symbols.push({ name: jsFn[1], kind: "function", line: lineNum, detail: "function" });
      continue;
    }

    const arrowFn = /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>/.exec(trimmed);
    if (arrowFn) {
      symbols.push({ name: arrowFn[1], kind: "function", line: lineNum, detail: "fn" });
      continue;
    }

    const cLikeFn = /^(?:(?:public|private|protected|static|virtual|inline|constexpr|async|override)\s+)*[A-Za-z_][A-Za-z0-9_<>:*&\s\[\]]*\s+([A-Za-z_][A-Za-z0-9_]*)\s*\([^;]*\)\s*(?:const\s*)?(?:\{|$)/.exec(trimmed);
    if (
      cLikeFn &&
      !["if", "for", "while", "switch", "catch", "return", "sizeof", "else"].includes(cLikeFn[1])
    ) {
      symbols.push({ name: cLikeFn[1], kind: "method", line: lineNum, detail: "fn" });
    }
  }

  return symbols.slice(0, 120);
}
