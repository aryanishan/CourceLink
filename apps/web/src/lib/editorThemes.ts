"use client";

export type EditorThemeId =
  | "courcelink-dark"
  | "vs-dark"
  | "monokai"
  | "github-dark"
  | "dracula"
  | "vs-light";

export interface EditorThemeMeta {
  id: EditorThemeId;
  label: string;
  base: "vs-dark" | "vs";
  bg: string;
  surface: string;
  raised: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  lineHighlight: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rules: any[];
}

export const EDITOR_THEMES: EditorThemeMeta[] = [
  {
    id: "courcelink-dark",
    label: "CourceLink Dark (Black & Yellow)",
    base: "vs-dark",
    bg: "#0a0c10",
    surface: "#11141a",
    raised: "#181c24",
    border: "#232834",
    text: "#f0f2f5",
    muted: "#8b949e",
    accent: "#F2B441",
    lineHighlight: "#11141a",
    rules: [],
  },
  {
    id: "vs-dark",
    label: "Dark+ (Default Dark)",
    base: "vs-dark",
    bg: "#1e1e1e",
    surface: "#252526",
    raised: "#2d2d30",
    border: "#3c3c3c",
    text: "#d4d4d4",
    muted: "#9da5b4",
    accent: "#007acc",
    lineHighlight: "#2a2d2e",
    rules: [],
  },
  {
    id: "monokai",
    label: "Monokai",
    base: "vs-dark",
    bg: "#272822",
    surface: "#1e1f1c",
    raised: "#2e2f29",
    border: "#3e3d32",
    text: "#f8f8f2",
    muted: "#90908a",
    accent: "#a6e22e",
    lineHighlight: "#3e3d32",
    rules: [
      { token: "comment", foreground: "75715e" },
      { token: "string", foreground: "e6db74" },
      { token: "keyword", foreground: "f92672" },
      { token: "number", foreground: "ae81ff" },
      { token: "type", foreground: "66d9ef" },
    ],
  },
  {
    id: "github-dark",
    label: "GitHub Dark Default",
    base: "vs-dark",
    bg: "#0d1117",
    surface: "#161b22",
    raised: "#21262d",
    border: "#30363d",
    text: "#e6edf3",
    muted: "#8b949e",
    accent: "#58a6ff",
    lineHighlight: "#161b22",
    rules: [
      { token: "comment", foreground: "8b949e" },
      { token: "string", foreground: "a5d6ff" },
      { token: "keyword", foreground: "ff7b72" },
      { token: "number", foreground: "79c0ff" },
      { token: "type", foreground: "ffa657" },
    ],
  },
  {
    id: "dracula",
    label: "Dracula",
    base: "vs-dark",
    bg: "#282a36",
    surface: "#21222c",
    raised: "#343746",
    border: "#44475a",
    text: "#f8f8f2",
    muted: "#6272a4",
    accent: "#bd93f9",
    lineHighlight: "#44475a66",
    rules: [
      { token: "comment", foreground: "6272a4" },
      { token: "string", foreground: "f1fa8c" },
      { token: "keyword", foreground: "ff79c6" },
      { token: "number", foreground: "bd93f9" },
      { token: "type", foreground: "8be9fd" },
    ],
  },
  {
    id: "vs-light",
    label: "Light+ (Default Light)",
    base: "vs",
    bg: "#ffffff",
    surface: "#f3f3f3",
    raised: "#e8e8e8",
    border: "#d4d4d4",
    text: "#1f2328",
    muted: "#57606a",
    accent: "#0969da",
    lineHighlight: "#f6f8fa",
    rules: [],
  },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerAllMonacoThemes(monaco: any) {
  for (const t of EDITOR_THEMES) {
    monaco.editor.defineTheme(t.id, {
      base: t.base,
      inherit: true,
      rules: t.rules,
      colors: {
        "editor.background": t.bg,
        "editorGutter.background": t.bg,
        "editor.foreground": t.text,
        "editorLineNumber.foreground": t.muted,
        "editorLineNumber.activeForeground": t.text,
        "editor.lineHighlightBackground": t.lineHighlight,
        "editorCursor.foreground": t.accent,
      },
    });
  }
}
