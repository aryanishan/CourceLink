"use client";

export interface AnsiSegment {
  text: string;
  fg?: string;
  bg?: string;
  bold?: boolean;
  dim?: boolean;
  italic?: boolean;
  underline?: boolean;
  isUrl?: boolean;
}

const ANSI_16: Record<number, string> = {
  30: "#1e1e1e",
  31: "#f44747",
  32: "#4ec9b0",
  33: "#f2b441",
  34: "#569cd6",
  35: "#c586c0",
  36: "#4fc1ff",
  37: "#d4d4d4",
  90: "#8b949e",
  91: "#ff7a8a",
  92: "#72d690",
  93: "#facc15",
  94: "#6fa8ff",
  95: "#d2a8ff",
  96: "#56d4dd",
  97: "#ffffff",
};

const ANSI_BG_16: Record<number, string> = {
  40: "#1e1e1e",
  41: "#8b1d24",
  42: "#1f5e3b",
  43: "#6b4f12",
  44: "#1e4b7a",
  45: "#5d2b66",
  46: "#165768",
  47: "#c9d1d9",
  100: "#484f58",
  101: "#da3633",
  102: "#2ea043",
  103: "#bb8009",
  104: "#388bfd",
  105: "#a371f7",
  106: "#39c5cf",
  107: "#f0f6fc",
};

function color256(n: number): string | undefined {
  if (n < 0 || n > 255) return undefined;
  if (n < 8) return ANSI_16[30 + n];
  if (n < 16) return ANSI_16[90 + (n - 8)];
  if (n >= 232) {
    const v = 8 + (n - 232) * 10;
    return `rgb(${v},${v},${v})`;
  }
  const idx = n - 16;
  const r = Math.floor(idx / 36);
  const g = Math.floor((idx % 36) / 6);
  const b = idx % 6;
  const step = (c: number) => (c === 0 ? 0 : 55 + c * 40);
  return `rgb(${step(r)},${step(g)},${step(b)})`;
}

// Collapse standalone '\r' overwrites per line so progress spinners never leave raw artifacts
function normalizeCarriageReturns(input: string): string {
  const norm = input.replace(/\r\n/g, "\n");
  if (!norm.includes("\r")) return norm;
  return norm
    .split("\n")
    .map((line) => {
      if (!line.includes("\r")) return line;
      const parts = line.split("\r");
      let acc = "";
      for (const p of parts) {
        if (p.length >= acc.length) {
          acc = p;
        } else {
          acc = p + acc.slice(p.length);
        }
      }
      return acc;
    })
    .join("\n");
}

// Strip non-SGR terminal control sequences (OSC titles, hyperlinks, cursor movement) cleanly
function stripNonSgrEscapes(text: string): string {
  return text
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "") // OSC sequences
    .replace(/\x1b\[[0-9;?]*[A-LN-Za-ln-z~]/g, (seq) => (seq.endsWith("m") ? seq : "")) // Non-m CSI
    .replace(/\x1b[\(\)][AB012]/g, ""); // Charset selectors
}

const URL_REGEX = /(https?:\/\/[^\s"'<>()]+[^\s"'<>().,;:!?])/g;

function splitUrls(seg: AnsiSegment): AnsiSegment[] {
  if (!seg.text.includes("http://") && !seg.text.includes("https://")) {
    return [seg];
  }
  const out: AnsiSegment[] = [];
  let last = 0;
  URL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = URL_REGEX.exec(seg.text)) !== null) {
    if (match.index > last) {
      out.push({ ...seg, text: seg.text.slice(last, match.index) });
    }
    out.push({ ...seg, text: match[0], isUrl: true, underline: true });
    last = match.index + match[0].length;
  }
  if (last < seg.text.length) {
    out.push({ ...seg, text: seg.text.slice(last) });
  }
  return out;
}

export function parseAnsiSegments(raw: string, baseFg?: string): AnsiSegment[] {
  if (!raw) return [];
  const cleaned = normalizeCarriageReturns(stripNonSgrEscapes(raw));

  const segments: AnsiSegment[] = [];
  let fg: string | undefined = baseFg;
  let bg: string | undefined;
  let bold = false;
  let dim = false;
  let italic = false;
  let underline = false;

  const sgrRegex = /\x1b\[([0-9;]*)m/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  const pushText = (txt: string) => {
    if (!txt) return;
    const baseSeg: AnsiSegment = {
      text: txt,
      fg,
      bg,
      bold,
      dim,
      italic,
      underline,
    };
    for (const s of splitUrls(baseSeg)) {
      segments.push(s);
    }
  };

  while ((m = sgrRegex.exec(cleaned)) !== null) {
    if (m.index > lastIdx) {
      pushText(cleaned.slice(lastIdx, m.index));
    }
    const rawParams = m[1];
    const codes = rawParams === "" ? [0] : rawParams.split(";").map((x) => parseInt(x, 10) || 0);

    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (c === 0) {
        fg = baseFg;
        bg = undefined;
        bold = false;
        dim = false;
        italic = false;
        underline = false;
      } else if (c === 1) {
        bold = true;
      } else if (c === 2) {
        dim = true;
      } else if (c === 3) {
        italic = true;
      } else if (c === 4) {
        underline = true;
      } else if (c === 22) {
        bold = false;
        dim = false;
      } else if (c === 23) {
        italic = false;
      } else if (c === 24) {
        underline = false;
      } else if (c === 39) {
        fg = baseFg;
      } else if (c === 49) {
        bg = undefined;
      } else if (ANSI_16[c]) {
        fg = ANSI_16[c];
      } else if (ANSI_BG_16[c]) {
        bg = ANSI_BG_16[c];
      } else if (c === 38 && i + 1 < codes.length) {
        if (codes[i + 1] === 5 && i + 2 < codes.length) {
          fg = color256(codes[i + 2]);
          i += 2;
        } else if (codes[i + 1] === 2 && i + 4 < codes.length) {
          fg = `rgb(${codes[i + 2]},${codes[i + 3]},${codes[i + 4]})`;
          i += 4;
        }
      } else if (c === 48 && i + 1 < codes.length) {
        if (codes[i + 1] === 5 && i + 2 < codes.length) {
          bg = color256(codes[i + 2]);
          i += 2;
        } else if (codes[i + 1] === 2 && i + 4 < codes.length) {
          bg = `rgb(${codes[i + 2]},${codes[i + 3]},${codes[i + 4]})`;
          i += 4;
        }
      }
    }
    lastIdx = sgrRegex.lastIndex;
  }

  if (lastIdx < cleaned.length) {
    pushText(cleaned.slice(lastIdx));
  }

  return segments;
}
