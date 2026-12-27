"use client";

export type EditorThemeId = string;

export interface EditorThemeMeta {
  id: EditorThemeId;
  label: string;
  publisher: string;
  category: "Dark" | "Light" | "High Contrast";
  description: string;
  downloads: string;
  rating: string;
  defaultInstalled?: boolean;
  base: "vs-dark" | "vs" | "hc-black" | "hc-light";
  bg: string;
  surface: string;
  raised: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  lineHighlight: string;
  tokens: {
    comment: string;
    string: string;
    keyword: string;
    number: string;
    type: string;
    func: string;
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rules: any[];
}

interface RawThemeSeed {
  id: string;
  label: string;
  publisher: string;
  category?: "Dark" | "Light" | "High Contrast";
  desc: string;
  downloads?: string;
  rating?: string;
  installed?: boolean;
  base?: "vs-dark" | "vs" | "hc-black" | "hc-light";
  bg: string;
  surface: string;
  raised: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  comment?: string;
  string?: string;
  keyword?: string;
  number?: string;
  type?: string;
  func?: string;
}

const stripHash = (hex: string) => hex.replace(/^#/, "");

function buildTheme(s: RawThemeSeed): EditorThemeMeta {
  const base =
    s.base ||
    (s.category === "Light"
      ? "vs"
      : s.category === "High Contrast"
      ? "hc-black"
      : "vs-dark");
  const isLight = base === "vs" || base === "hc-light";
  const tokens = {
    comment: s.comment || (isLight ? "#6a737d" : "#7f848e"),
    string: s.string || (isLight ? "#0a3069" : "#98c379"),
    keyword: s.keyword || (isLight ? "#cf222e" : "#c678dd"),
    number: s.number || (isLight ? "#0550ae" : "#d19a66"),
    type: s.type || (isLight ? "#953800" : "#e5c07b"),
    func: s.func || (isLight ? "#8250df" : "#61afef"),
  };

  return {
    id: s.id,
    label: s.label,
    publisher: s.publisher,
    category: s.category || (isLight ? "Light" : "Dark"),
    description: s.desc,
    downloads: s.downloads || "420K",
    rating: s.rating || "4.8",
    defaultInstalled: Boolean(s.installed),
    base,
    bg: s.bg,
    surface: s.surface,
    raised: s.raised,
    border: s.border,
    text: s.text,
    muted: s.muted,
    accent: s.accent,
    lineHighlight: s.surface,
    tokens,
    rules: [
      { token: "comment", foreground: stripHash(tokens.comment), fontStyle: "italic" },
      { token: "comment.doc", foreground: stripHash(tokens.comment), fontStyle: "italic" },
      { token: "comment.line", foreground: stripHash(tokens.comment), fontStyle: "italic" },
      { token: "comment.block", foreground: stripHash(tokens.comment), fontStyle: "italic" },
      { token: "string", foreground: stripHash(tokens.string) },
      { token: "string.value", foreground: stripHash(tokens.string) },
      { token: "string.value.json", foreground: stripHash(tokens.string) },
      { token: "string.quoted", foreground: stripHash(tokens.string) },
      { token: "string.js", foreground: stripHash(tokens.string) },
      { token: "string.ts", foreground: stripHash(tokens.string) },
      { token: "string.python", foreground: stripHash(tokens.string) },
      { token: "string.sql", foreground: stripHash(tokens.string) },
      { token: "string.html", foreground: stripHash(tokens.string) },
      { token: "string.css", foreground: stripHash(tokens.string) },
      { token: "string.yaml", foreground: stripHash(tokens.string) },
      { token: "string.key", foreground: stripHash(tokens.func) },
      { token: "string.key.json", foreground: stripHash(tokens.func) },
      { token: "key", foreground: stripHash(tokens.func) },
      { token: "attribute.value", foreground: stripHash(tokens.string) },
      { token: "attribute.value.html", foreground: stripHash(tokens.string) },
      { token: "attribute.value.css", foreground: stripHash(tokens.string) },
      { token: "attribute.value.number.css", foreground: stripHash(tokens.number) },
      { token: "attribute.value.unit.css", foreground: stripHash(tokens.keyword) },
      { token: "keyword", foreground: stripHash(tokens.keyword) },
      { token: "keyword.control", foreground: stripHash(tokens.keyword) },
      { token: "keyword.operator", foreground: stripHash(tokens.keyword) },
      { token: "keyword.json", foreground: stripHash(tokens.keyword) },
      { token: "storage", foreground: stripHash(tokens.keyword) },
      { token: "tag", foreground: stripHash(tokens.keyword) },
      { token: "tag.html", foreground: stripHash(tokens.keyword) },
      { token: "tag.css", foreground: stripHash(tokens.keyword) },
      { token: "metatag", foreground: stripHash(tokens.keyword) },
      { token: "metatag.html", foreground: stripHash(tokens.keyword) },
      { token: "markup.heading", foreground: stripHash(tokens.keyword), fontStyle: "bold" },
      { token: "number", foreground: stripHash(tokens.number) },
      { token: "number.json", foreground: stripHash(tokens.number) },
      { token: "number.float", foreground: stripHash(tokens.number) },
      { token: "number.hex", foreground: stripHash(tokens.number) },
      { token: "constant", foreground: stripHash(tokens.number) },
      { token: "constant.numeric", foreground: stripHash(tokens.number) },
      { token: "type", foreground: stripHash(tokens.type) },
      { token: "type.identifier", foreground: stripHash(tokens.type) },
      { token: "entity.name.type", foreground: stripHash(tokens.type) },
      { token: "identifier", foreground: stripHash(s.text) },
      { token: "variable", foreground: stripHash(s.text) },
      { token: "identifier.function", foreground: stripHash(tokens.func) },
      { token: "support.function", foreground: stripHash(tokens.func) },
      { token: "entity.name.function", foreground: stripHash(tokens.func) },
      { token: "attribute.name", foreground: stripHash(tokens.func) },
      { token: "attribute.name.html", foreground: stripHash(tokens.func) },
      { token: "attribute.name.css", foreground: stripHash(tokens.func) },
      { token: "operator", foreground: stripHash(tokens.keyword) },
      { token: "delimiter", foreground: stripHash(s.muted) },
      { token: "delimiter.html", foreground: stripHash(s.muted) },
      { token: "delimiter.bracket", foreground: stripHash(s.muted) },
      { token: "delimiter.bracket.json", foreground: stripHash(s.muted) },
      { token: "delimiter.array.json", foreground: stripHash(s.muted) },
      { token: "delimiter.colon.json", foreground: stripHash(s.muted) },
      { token: "delimiter.comma.json", foreground: stripHash(s.muted) },
      { token: "delimiter.parenthesis", foreground: stripHash(s.muted) },
      { token: "delimiter.curly", foreground: stripHash(s.muted) },
      { token: "delimiter.square", foreground: stripHash(s.muted) },
    ],
  };
}

const RAW_THEMES: RawThemeSeed[] = [
  // 1-10 Signature & Built-ins
  { id: "courcelink-dark", label: "CourceLink Signature", publisher: "CourceLink", desc: "Signature CourceLink code editor palette with Sage (#5a9367), Warm Gold (#f6e27f), Coral (#f25c54), and Cream (#fdfaf2).", downloads: "Signature", rating: "5.0", installed: true, bg: "#0a0c10", surface: "#11141a", raised: "#181c24", border: "#232834", text: "#fdfaf2", muted: "#8b949e", accent: "#f6e27f", comment: "#6b9475", string: "#5a9367", keyword: "#f25c54", number: "#f6e27f", type: "#fdfaf2", func: "#f6e27f" },
  { id: "courcelink-amber", label: "CourceLink Amber Dark", publisher: "CourceLink", desc: "Classic obsidian black workbench with warm amber highlights.", downloads: "Built-in", rating: "4.9", installed: true, bg: "#0a0c10", surface: "#11141a", raised: "#181c24", border: "#232834", text: "#f0f2f5", muted: "#8b949e", accent: "#F2B441", comment: "#7a869a", string: "#72D690", keyword: "#F2B441", number: "#B79CFF", type: "#4FD1B8", func: "#6FA8FF" },
  { id: "vs-dark", label: "Dark+ (Default Dark)", publisher: "Microsoft", desc: "Classic VS Code Dark+ theme with balanced semantic tokens.", downloads: "Built-in", rating: "4.9", installed: true, bg: "#1e1e1e", surface: "#252526", raised: "#2d2d30", border: "#3c3c3c", text: "#d4d4d4", muted: "#9da5b4", accent: "#007acc", comment: "#6a9955", string: "#ce9178", keyword: "#569cd6", number: "#b5cea8", type: "#4ec9b0", func: "#dcdcaa" },
  { id: "dark-modern", label: "Dark Modern", publisher: "Microsoft", desc: "Updated VS Code Dark Modern workbench theme.", downloads: "Built-in", rating: "4.9", installed: true, bg: "#1f1f1f", surface: "#181818", raised: "#2b2b2b", border: "#333333", text: "#cccccc", muted: "#8b949e", accent: "#0078d4", comment: "#6a9955", string: "#ce9178", keyword: "#569cd6", number: "#b5cea8", type: "#4ec9b0", func: "#dcdcaa" },
  { id: "vs-light", label: "Light+ (Default Light)", publisher: "Microsoft", category: "Light", desc: "Clean daylight Light+ editor color scheme.", downloads: "Built-in", rating: "4.6", installed: true, bg: "#ffffff", surface: "#f3f3f3", raised: "#e8e8e8", border: "#d4d4d4", text: "#1f2328", muted: "#57606a", accent: "#0969da", comment: "#008000", string: "#a31515", keyword: "#0000ff", number: "#098658", type: "#267f99", func: "#795e26" },
  { id: "light-modern", label: "Light Modern", publisher: "Microsoft", category: "Light", desc: "Crisp modern light workbench theme from VS Code.", downloads: "Built-in", rating: "4.7", bg: "#ffffff", surface: "#f8f8f8", raised: "#efefef", border: "#e5e5e5", text: "#3b3b3b", muted: "#616161", accent: "#005fb8", comment: "#008000", string: "#a31515", keyword: "#0000ff", number: "#098658", type: "#267f99", func: "#795e26" },
  { id: "monokai", label: "Monokai", publisher: "Microsoft", desc: "Iconic high-legibility dark palette inspired by TextMate.", downloads: "14.2M", rating: "4.9", installed: true, bg: "#272822", surface: "#1e1f1c", raised: "#2e2f29", border: "#3e3d32", text: "#f8f8f2", muted: "#90908a", accent: "#a6e22e", comment: "#75715e", string: "#e6db74", keyword: "#f92672", number: "#ae81ff", type: "#66d9ef", func: "#a6e22e" },
  { id: "monokai-pro", label: "Monokai Pro", publisher: "Monokai", desc: "Refined Monokai colors carefully tuned for long coding sessions.", downloads: "4.8M", rating: "4.9", bg: "#2d2a2e", surface: "#221f22", raised: "#363237", border: "#403e41", text: "#fcfcfa", muted: "#939293", accent: "#ffd866", comment: "#727072", string: "#ffd866", keyword: "#ff6188", number: "#ab9df2", type: "#78dce8", func: "#a9dc76" },
  { id: "monokai-pro-octagon", label: "Monokai Pro (Octagon)", publisher: "Monokai", desc: "Cool slate-tinted Monokai Pro filter.", downloads: "2.1M", rating: "4.8", bg: "#282a3a", surface: "#1e1f2b", raised: "#323548", border: "#3a3d4b", text: "#eaf2f1", muted: "#888d94", accent: "#ffd76d", comment: "#696d77", string: "#ffd76d", keyword: "#ff657a", number: "#c39ac9", type: "#9cd1bb", func: "#bad761" },
  { id: "monokai-pro-machine", label: "Monokai Pro (Machine)", publisher: "Monokai", desc: "Deep blue-teal Monokai Pro variant.", downloads: "1.5M", rating: "4.8", bg: "#273136", surface: "#1d2528", raised: "#303c42", border: "#3a4449", text: "#f2fffc", muted: "#8b9798", accent: "#ffed72", comment: "#6b7678", string: "#ffed72", keyword: "#ff6d7e", number: "#baa0f8", type: "#7cd5f1", func: "#a2e57b" },
  { id: "monokai-dimmed", label: "Monokai Dimmed", publisher: "Microsoft", desc: "Softer desaturated Monokai for low-glare environments.", downloads: "1.9M", rating: "4.6", bg: "#1e1e1e", surface: "#181818", raised: "#282828", border: "#383838", text: "#c5c8c6", muted: "#9a9b99", accent: "#9872a2", comment: "#9a9b99", string: "#9aa83a", keyword: "#676867", number: "#6089b4", type: "#9b859d", func: "#d0b344" },

  // 11-25 Popular Dark Themes
  { id: "dracula", label: "Dracula", publisher: "Dracula Theme", desc: "Official dark theme with vibrant purple, pink, and cyan.", downloads: "8.1M", rating: "4.9", installed: true, bg: "#282a36", surface: "#21222c", raised: "#343746", border: "#44475a", text: "#f8f8f2", muted: "#6272a4", accent: "#bd93f9", comment: "#6272a4", string: "#f1fa8c", keyword: "#ff79c6", number: "#bd93f9", type: "#8be9fd", func: "#50fa7b" },
  { id: "dracula-soft", label: "Dracula Soft", publisher: "Dracula Theme", desc: "Muted pastel version of the Dracula color palette.", downloads: "2.3M", rating: "4.8", bg: "#282a36", surface: "#222430", raised: "#323544", border: "#424658", text: "#f6f6f4", muted: "#7b7f98", accent: "#bf9eee", comment: "#7b7f98", string: "#e7ee98", keyword: "#f286c4", number: "#bf9eee", type: "#97e1f1", func: "#62e884" },
  { id: "github-dark", label: "GitHub Dark Default", publisher: "GitHub", desc: "Official GitHub dark syntax & UI theme.", downloads: "16.4M", rating: "4.9", installed: true, bg: "#0d1117", surface: "#161b22", raised: "#21262d", border: "#30363d", text: "#e6edf3", muted: "#8b949e", accent: "#58a6ff", comment: "#8b949e", string: "#a5d6ff", keyword: "#ff7b72", number: "#79c0ff", type: "#ffa657", func: "#d2a8ff" },
  { id: "github-dark-dimmed", label: "GitHub Dark Dimmed", publisher: "GitHub", desc: "Lower-contrast GitHub dark theme for late nights.", downloads: "5.2M", rating: "4.8", bg: "#22272e", surface: "#1c2128", raised: "#2d333b", border: "#444c56", text: "#adbac7", muted: "#768390", accent: "#539bf5", comment: "#768390", string: "#96d0ff", keyword: "#f47067", number: "#6cb6ff", type: "#f69d50", func: "#dcbdfb" },
  { id: "github-dark-hc", label: "GitHub Dark High Contrast", publisher: "GitHub", category: "High Contrast", desc: "Maximum legibility GitHub dark high-contrast palette.", downloads: "1.8M", rating: "4.8", bg: "#0a0c10", surface: "#010409", raised: "#1c2128", border: "#7a828e", text: "#f0f3f6", muted: "#9ea7b3", accent: "#71b7ff", comment: "#bdc4cc", string: "#addcff", keyword: "#ff9492", number: "#91cbff", type: "#ffb757", func: "#dbb7ff" },
  { id: "github-light", label: "GitHub Light Default", publisher: "GitHub", category: "Light", desc: "Clean official GitHub light code view.", downloads: "6.4M", rating: "4.8", bg: "#ffffff", surface: "#f6f8fa", raised: "#eaeef2", border: "#d0d7de", text: "#1f2328", muted: "#656d76", accent: "#0969da", comment: "#6e7781", string: "#0a3069", keyword: "#cf222e", number: "#0550ae", type: "#953800", func: "#8250df" },
  { id: "one-dark-pro", label: "One Dark Pro", publisher: "binaryify", desc: "Atom's iconic One Dark theme rebuilt for VS Code.", downloads: "9.8M", rating: "4.9", bg: "#282c34", surface: "#21252b", raised: "#2c313c", border: "#3b4048", text: "#abb2bf", muted: "#7f848e", accent: "#528bff", comment: "#5c6370", string: "#98c379", keyword: "#c678dd", number: "#d19a66", type: "#e5c07b", func: "#61afef" },
  { id: "one-dark-pro-darker", label: "One Dark Pro Darker", publisher: "binaryify", desc: "Deeper dark background version of One Dark Pro.", downloads: "4.1M", rating: "4.9", bg: "#1e2227", surface: "#181a1f", raised: "#262b33", border: "#353b45", text: "#abb2bf", muted: "#757c87", accent: "#528bff", comment: "#5c6370", string: "#98c379", keyword: "#c678dd", number: "#d19a66", type: "#e5c07b", func: "#61afef" },
  { id: "one-dark-flat", label: "One Dark Pro Flat", publisher: "binaryify", desc: "Minimal contrast flat panels for One Dark lovers.", downloads: "2.0M", rating: "4.8", bg: "#23272e", surface: "#23272e", raised: "#2c313a", border: "#343942", text: "#abb2bf", muted: "#7f848e", accent: "#528bff", comment: "#5c6370", string: "#98c379", keyword: "#c678dd", number: "#d19a66", type: "#e5c07b", func: "#61afef" },
  { id: "atom-one-light", label: "Atom One Light", publisher: "akamud", category: "Light", desc: "Crisp daylight companion to Atom One Dark.", downloads: "1.7M", rating: "4.7", bg: "#fafafa", surface: "#f0f0f1", raised: "#e5e5e6", border: "#dbdbdc", text: "#383a42", muted: "#a0a1a7", accent: "#526fff", comment: "#a0a1a7", string: "#50a14f", keyword: "#a626a4", number: "#986801", type: "#c18401", func: "#4078f2" },
  { id: "tokyo-night", label: "Tokyo Night", publisher: "enkia", desc: "Clean dark theme celebrating Tokyo's neon night skyline.", downloads: "5.4M", rating: "4.9", bg: "#1a1b26", surface: "#16161e", raised: "#24283b", border: "#292e42", text: "#a9b1d6", muted: "#565f89", accent: "#7aa2f7", comment: "#565f89", string: "#9ece6a", keyword: "#bb9af7", number: "#ff9e64", type: "#2ac3de", func: "#7aa2f7" },
  { id: "tokyo-night-storm", label: "Tokyo Night Storm", publisher: "enkia", desc: "Slightly brighter navy-slate Tokyo Night variant.", downloads: "3.1M", rating: "4.9", bg: "#24283b", surface: "#1f2335", raised: "#292e42", border: "#3b4261", text: "#c0caf5", muted: "#565f89", accent: "#7aa2f7", comment: "#565f89", string: "#9ece6a", keyword: "#bb9af7", number: "#ff9e64", type: "#2ac3de", func: "#7aa2f7" },
  { id: "tokyo-night-light", label: "Tokyo Night Light", publisher: "enkia", category: "Light", desc: "Soft stone-white Tokyo Night daylight theme.", downloads: "920K", rating: "4.7", bg: "#d5d6db", surface: "#cbccd1", raised: "#dfe0e5", border: "#b8bac2", text: "#343b58", muted: "#6c728d", accent: "#34548a", comment: "#9699a3", string: "#485e30", keyword: "#5a4a78", number: "#965027", type: "#166775", func: "#34548a" },
  { id: "catppuccin-mocha", label: "Catppuccin Mocha", publisher: "Catppuccin", desc: "Soothing pastel dark theme for cozy productivity.", downloads: "4.9M", rating: "5.0", bg: "#1e1e2e", surface: "#181825", raised: "#313244", border: "#45475a", text: "#cdd6f4", muted: "#a6adc8", accent: "#cba6f7", comment: "#6c7086", string: "#a6e3a1", keyword: "#cba6f7", number: "#fab387", type: "#f9e2af", func: "#89b4fa" },
  { id: "catppuccin-macchiato", label: "Catppuccin Macchiato", publisher: "Catppuccin", desc: "Medium-dark warm pastel Catppuccin flavor.", downloads: "2.4M", rating: "4.9", bg: "#24273a", surface: "#1e2030", raised: "#363a4f", border: "#494d64", text: "#cad3f5", muted: "#a5adcb", accent: "#c6a0f6", comment: "#6e738d", string: "#a6da95", keyword: "#c6a0f6", number: "#f5a97f", type: "#eed49f", func: "#8aadf4" },

  // 26-45 Iconic Aesthetic Themes
  { id: "catppuccin-frappe", label: "Catppuccin Frappe", publisher: "Catppuccin", desc: "Balanced slate-indigo Catppuccin variant.", downloads: "1.6M", rating: "4.9", bg: "#303446", surface: "#292c3c", raised: "#414559", border: "#51576d", text: "#c6d0f5", muted: "#a5adce", accent: "#ca9ee6", comment: "#737994", string: "#a6d189", keyword: "#ca9ee6", number: "#ef9f76", type: "#e5c890", func: "#8caaee" },
  { id: "catppuccin-latte", label: "Catppuccin Latte", publisher: "Catppuccin", category: "Light", desc: "Warm creamy pastel daylight Catppuccin flavor.", downloads: "1.9M", rating: "4.9", bg: "#eff1f5", surface: "#e6e9ef", raised: "#dce0e8", border: "#ccd0da", text: "#4c4f69", muted: "#6c6f85", accent: "#8839ef", comment: "#8c8fa1", string: "#40a02b", keyword: "#8839ef", number: "#fe640b", type: "#df8e1d", func: "#1e66f5" },
  { id: "nord", label: "Nord", publisher: "arcticicestudio", desc: "Arctic, north-bluish clean and elegant palette.", downloads: "5.7M", rating: "4.9", bg: "#2e3440", surface: "#272c36", raised: "#3b4252", border: "#434c5e", text: "#eceff4", muted: "#88c0d0", accent: "#88c0d0", comment: "#616e88", string: "#a3be8c", keyword: "#81a1c1", number: "#b48ead", type: "#8fbcbb", func: "#88c0d0" },
  { id: "nord-deep", label: "Nord Deep", publisher: "arcticicestudio", desc: "Darker polar night canvas with Nord frost tokens.", downloads: "880K", rating: "4.8", bg: "#1c2027", surface: "#171a20", raised: "#282e38", border: "#353d4b", text: "#e5e9f0", muted: "#81a1c1", accent: "#88c0d0", comment: "#5a667e", string: "#a3be8c", keyword: "#81a1c1", number: "#b48ead", type: "#8fbcbb", func: "#88c0d0" },
  { id: "solarized-dark", label: "Solarized Dark", publisher: "Microsoft", desc: "Ethan Schoonover's precision CIELAB dark colors.", downloads: "3.9M", rating: "4.7", bg: "#002b36", surface: "#073642", raised: "#094352", border: "#155464", text: "#93a1a1", muted: "#657b83", accent: "#268bd2", comment: "#586e75", string: "#2aa198", keyword: "#859900", number: "#d33682", type: "#b58900", func: "#268bd2" },
  { id: "solarized-light", label: "Solarized Light", publisher: "Microsoft", category: "Light", desc: "Precision warm parchment light syntax theme.", downloads: "2.8M", rating: "4.7", bg: "#fdf6e3", surface: "#eee8d5", raised: "#e4decb", border: "#d3cbb7", text: "#586e75", muted: "#93a1a1", accent: "#268bd2", comment: "#93a1a1", string: "#2aa198", keyword: "#859900", number: "#d33682", type: "#b58900", func: "#268bd2" },
  { id: "gruvbox-dark-hard", label: "Gruvbox Dark Hard", publisher: "jdinhlife", desc: "Retro groove high-contrast warm dark palette.", downloads: "2.7M", rating: "4.9", bg: "#1d2021", surface: "#282828", raised: "#32302f", border: "#3c3836", text: "#ebdbb2", muted: "#a89984", accent: "#fabd2f", comment: "#928374", string: "#b8bb26", keyword: "#fb4934", number: "#d3869b", type: "#fabd2f", func: "#8ec07c" },
  { id: "gruvbox-dark-medium", label: "Gruvbox Dark Medium", publisher: "jdinhlife", desc: "Balanced classic Gruvbox dark tones.", downloads: "3.1M", rating: "4.9", bg: "#282828", surface: "#1d2021", raised: "#3c3836", border: "#504945", text: "#ebdbb2", muted: "#a89984", accent: "#fe8019", comment: "#928374", string: "#b8bb26", keyword: "#fb4934", number: "#d3869b", type: "#fabd2f", func: "#8ec07c" },
  { id: "gruvbox-dark-soft", label: "Gruvbox Dark Soft", publisher: "jdinhlife", desc: "Soft charcoal Gruvbox with easy-on-eyes contrast.", downloads: "1.2M", rating: "4.8", bg: "#32302f", surface: "#282828", raised: "#3c3836", border: "#504945", text: "#ebdbb2", muted: "#a89984", accent: "#d79921", comment: "#928374", string: "#b8bb26", keyword: "#fb4934", number: "#d3869b", type: "#fabd2f", func: "#8ec07c" },
  { id: "gruvbox-light", label: "Gruvbox Light", publisher: "jdinhlife", category: "Light", desc: "Warm earthy cream Gruvbox daylight theme.", downloads: "960K", rating: "4.7", bg: "#fbf1c7", surface: "#f2e5bc", raised: "#ebdbb2", border: "#d5c4a1", text: "#3c3836", muted: "#7c6f64", accent: "#d65d0e", comment: "#928374", string: "#79740e", keyword: "#9d0006", number: "#8f3f71", type: "#b57614", func: "#427b58" },
  { id: "night-owl", label: "Night Owl", publisher: "sarah.drasner", desc: "Fine-tuned for accessibility and night-time coding.", downloads: "4.9M", rating: "4.9", bg: "#011627", surface: "#01111d", raised: "#0b2942", border: "#122d42", text: "#d6deeb", muted: "#637777", accent: "#7e57c2", comment: "#637777", string: "#ecc48d", keyword: "#c792ea", number: "#f78c6c", type: "#ffcb8b", func: "#82aaff" },
  { id: "light-owl", label: "Light Owl", publisher: "sarah.drasner", category: "Light", desc: "Crisp bright daylight counterpart to Night Owl.", downloads: "820K", rating: "4.7", bg: "#fbfbfb", surface: "#f0f0f0", raised: "#e4e4e4", border: "#d3d3d3", text: "#403f53", muted: "#90a7b2", accent: "#2aa298", comment: "#989fb1", string: "#c96765", keyword: "#994cc3", number: "#aa0982", type: "#c96765", func: "#4876d6" },
  { id: "ayu-dark", label: "Ayu Dark", publisher: "teabyii", desc: "Minimalist deep black Ayu theme with warm orange.", downloads: "3.3M", rating: "4.9", bg: "#0b0e14", surface: "#0f131a", raised: "#161b24", border: "#1c2330", text: "#bfbdb6", muted: "#565b66", accent: "#e6b450", comment: "#626a73", string: "#aad94c", keyword: "#ff8f40", number: "#d2a6ff", type: "#59c2ff", func: "#ffb454" },
  { id: "ayu-mirage", label: "Ayu Mirage", publisher: "teabyii", desc: "Twilight blue-slate edition of Ayu.", downloads: "2.8M", rating: "4.9", bg: "#1f2430", surface: "#171b24", raised: "#272d3c", border: "#333a4c", text: "#cccac2", muted: "#707a8c", accent: "#ffcc66", comment: "#707a8c", string: "#d5ff80", keyword: "#ffa759", number: "#dfbfff", type: "#73d0ff", func: "#ffd173" },
  { id: "ayu-light", label: "Ayu Light", publisher: "teabyii", category: "Light", desc: "Clean daylight Ayu canvas with vibrant citrus accents.", downloads: "1.1M", rating: "4.8", bg: "#fafafa", surface: "#f3f4f5", raised: "#eaeced", border: "#dcdfe4", text: "#5c6166", muted: "#8a9199", accent: "#ff9940", comment: "#abb0b6", string: "#86b300", keyword: "#fa8d3e", number: "#a37acc", type: "#399ee6", func: "#f2ae49" },
  { id: "palenight", label: "Palenight Theme", publisher: "whizkydee", desc: "Rich indigo-purple Material-inspired dark theme.", downloads: "2.2M", rating: "4.8", bg: "#292d3e", surface: "#222637", raised: "#32374d", border: "#3b405a", text: "#bfc7d5", muted: "#697098", accent: "#c792ea", comment: "#697098", string: "#c3e88d", keyword: "#c792ea", number: "#f78c6c", type: "#ffcb6b", func: "#82aaff" },
  { id: "material-ocean", label: "Material Theme Ocean", publisher: "Equinusocio", desc: "Deep ocean blue-black Material contrast palette.", downloads: "4.4M", rating: "4.8", bg: "#0f111a", surface: "#090b10", raised: "#1a1c25", border: "#252936", text: "#8f93a2", muted: "#4b526d", accent: "#84ffff", comment: "#464b5d", string: "#c3e88d", keyword: "#c792ea", number: "#f78c6c", type: "#ffcb6b", func: "#82aaff" },
  { id: "material-darker", label: "Material Theme Darker", publisher: "Equinusocio", desc: "True neutral dark Material surface palette.", downloads: "3.7M", rating: "4.8", bg: "#212121", surface: "#1a1a1a", raised: "#2c2c2c", border: "#383838", text: "#eeffff", muted: "#616161", accent: "#ff9800", comment: "#545454", string: "#c3e88d", keyword: "#c792ea", number: "#f78c6c", type: "#ffcb6b", func: "#82aaff" },
  { id: "material-lighter", label: "Material Theme Lighter", publisher: "Equinusocio", category: "Light", desc: "Bright soft grey Material daylight workspace.", downloads: "1.4M", rating: "4.7", bg: "#fafafa", surface: "#f0f0f0", raised: "#e7e7e8", border: "#d8d8d8", text: "#272727", muted: "#90a4ae", accent: "#00bcd4", comment: "#aabfc9", string: "#91b859", keyword: "#7c4dff", number: "#f76d47", type: "#e2931d", func: "#6182b8" },
  { id: "shades-of-purple", label: "Shades of Purple", publisher: "Ahmad Awais", desc: "Bold professional purple theme with bright gold highlights.", downloads: "2.1M", rating: "4.9", bg: "#2d2b55", surface: "#1e1e3f", raised: "#3b396b", border: "#4d4b82", text: "#e3dfff", muted: "#a599e9", accent: "#fad000", comment: "#b362ff", string: "#a5ff90", keyword: "#ff9d00", number: "#ff628c", type: "#9effff", func: "#fad000" },

  // 46-70 Modern Community Favorites
  { id: "synthwave-84", label: "SynthWave '84", publisher: "Robb Owen", desc: "80s neon synthwave violet & hot pink color scheme.", downloads: "2.6M", rating: "4.9", bg: "#262335", surface: "#241b2f", raised: "#34294f", border: "#493b6b", text: "#ffffff", muted: "#848bbd", accent: "#ff7edb", comment: "#848bbd", string: "#ff8b39", keyword: "#fede5d", number: "#f97e72", type: "#36f9f6", func: "#36f9f6" },
  { id: "cobalt2", label: "Cobalt2", publisher: "Wes Bos", desc: "Rich deep navy-blue canvas with golden yellow cursor.", downloads: "1.9M", rating: "4.9", bg: "#193549", surface: "#122738", raised: "#1f4662", border: "#2a5778", text: "#ffffff", muted: "#7fa4c2", accent: "#ffc600", comment: "#0088ff", string: "#3ad900", keyword: "#ff9d00", number: "#ff628c", type: "#80ffbb", func: "#ffc600" },
  { id: "rose-pine", label: "Rosé Pine", publisher: "mvllow", desc: "All natural pine, faux fur and a bit of soho vibes.", downloads: "1.5M", rating: "4.9", bg: "#191724", surface: "#1f1d2e", raised: "#26233a", border: "#393552", text: "#e0def4", muted: "#908caa", accent: "#ebbcba", comment: "#6e6a86", string: "#f6c177", keyword: "#31748f", number: "#ebbcba", type: "#9ccfd8", func: "#eb6f92" },
  { id: "rose-pine-moon", label: "Rosé Pine Moon", publisher: "mvllow", desc: "Midnight violet Rosé Pine edition.", downloads: "940K", rating: "4.9", bg: "#232136", surface: "#2a273f", raised: "#393552", border: "#44415a", text: "#e0def4", muted: "#908caa", accent: "#ea9a97", comment: "#6e6a86", string: "#f6c177", keyword: "#3e8fb0", number: "#ea9a97", type: "#9ccfd8", func: "#eb6f92" },
  { id: "rose-pine-dawn", label: "Rosé Pine Dawn", publisher: "mvllow", category: "Light", desc: "Soft sunlit rose parchment theme.", downloads: "680K", rating: "4.8", bg: "#faf4ed", surface: "#fffaf3", raised: "#f2e9e1", border: "#dfdad9", text: "#575279", muted: "#797593", accent: "#d7827e", comment: "#9893a5", string: "#ea9d34", keyword: "#286983", number: "#d7827e", type: "#56949f", func: "#b4637a" },
  { id: "kanagawa-wave", label: "Kanagawa Wave", publisher: "qufiwefefwoyn", desc: "Dark theme inspired by Katsushika Hokusai's Great Wave.", downloads: "1.1M", rating: "4.9", bg: "#1f1f28", surface: "#16161d", raised: "#2a2a37", border: "#363646", text: "#dcd7ba", muted: "#727169", accent: "#7e9cd8", comment: "#727169", string: "#98bb6c", keyword: "#957fb8", number: "#d27e99", type: "#7aa89f", func: "#7e9cd8" },
  { id: "kanagawa-dragon", label: "Kanagawa Dragon", publisher: "qufiwefefwoyn", desc: "Ink-black Kanagawa palette for ultra-dark sessions.", downloads: "720K", rating: "4.9", bg: "#181616", surface: "#0d0c0c", raised: "#222020", border: "#393836", text: "#c5c9c5", muted: "#737c73", accent: "#c4b28a", comment: "#625e5a", string: "#8a9a7b", keyword: "#8992a7", number: "#a292a3", type: "#8ea4a2", func: "#8ba4b0" },
  { id: "kanagawa-lotus", label: "Kanagawa Lotus", publisher: "qufiwefefwoyn", category: "Light", desc: "Warm cream ink-paper Kanagawa light theme.", downloads: "310K", rating: "4.7", bg: "#f2ecbc", surface: "#e7dba0", raised: "#e5ddb0", border: "#c9be87", text: "#545464", muted: "#8a8980", accent: "#4d699b", comment: "#8a8980", string: "#6f894e", keyword: "#624c83", number: "#b35b79", type: "#597b75", func: "#4d699b" },
  { id: "everforest-dark", label: "Everforest Dark", publisher: "sainnhe", desc: "Comfortable forest-green tinted dark syntax palette.", downloads: "1.3M", rating: "4.9", bg: "#2d353b", surface: "#232a2e", raised: "#343f44", border: "#475258", text: "#d3c6aa", muted: "#859289", accent: "#a7c080", comment: "#859289", string: "#a7c080", keyword: "#e67e80", number: "#d699b6", type: "#dbbc7f", func: "#7fbbb3" },
  { id: "everforest-light", label: "Everforest Light", publisher: "sainnhe", category: "Light", desc: "Warm botanical green daylight Everforest flavor.", downloads: "490K", rating: "4.8", bg: "#fdf6e3", surface: "#f4f0d9", raised: "#efebd4", border: "#e0dcc7", text: "#5c6a72", muted: "#939f91", accent: "#8da101", comment: "#939f91", string: "#8da101", keyword: "#f85552", number: "#df69ba", type: "#dfa000", func: "#3a94c5" },
  { id: "horizon-dark", label: "Horizon Dark", publisher: "jolaleye", desc: "Warm coral & rose sunset dark theme.", downloads: "1.8M", rating: "4.8", bg: "#1c1e26", surface: "#16161c", raised: "#232530", border: "#2e303e", text: "#d5d8da", muted: "#6c6f93", accent: "#e95678", comment: "#6c6f93", string: "#fab795", keyword: "#b877db", number: "#f09483", type: "#fac29a", func: "#25b0bc" },
  { id: "horizon-bright", label: "Horizon Bright", publisher: "jolaleye", category: "Light", desc: "Peach-blossom warm bright Horizon variant.", downloads: "410K", rating: "4.7", bg: "#fdf0ed", surface: "#fadad1", raised: "#f9cbbe", border: "#f1b7a7", text: "#333333", muted: "#8c706b", accent: "#da103f", comment: "#9b8c89", string: "#f6661e", keyword: "#8a31b9", number: "#dc3318", type: "#e58c00", func: "#1d8991" },
  { id: "vitesse-dark", label: "Vitesse Dark", publisher: "antfu", desc: "Anthony Fu's crisp minimalist dark theme.", downloads: "1.2M", rating: "4.9", bg: "#121212", surface: "#181818", raised: "#222222", border: "#2a2a2a", text: "#dbd7ca", muted: "#758575", accent: "#4d9375", comment: "#758575", string: "#c98a7d", keyword: "#4d9375", number: "#4c9a91", type: "#5da994", func: "#80a665" },
  { id: "vitesse-black", label: "Vitesse Black", publisher: "antfu", desc: "Pure OLED black edition of Vitesse Dark.", downloads: "670K", rating: "4.9", bg: "#000000", surface: "#0d0d0d", raised: "#161616", border: "#242424", text: "#dbd7ca", muted: "#758575", accent: "#4d9375", comment: "#758575", string: "#c98a7d", keyword: "#4d9375", number: "#4c9a91", type: "#5da994", func: "#80a665" },
  { id: "vitesse-light", label: "Vitesse Light", publisher: "antfu", category: "Light", desc: "Airy minimal daylight canvas by antfu.", downloads: "580K", rating: "4.8", bg: "#ffffff", surface: "#f7f7f7", raised: "#eeeeee", border: "#e2e2e2", text: "#393a34", muted: "#999999", accent: "#1e754f", comment: "#a0ada0", string: "#b56959", keyword: "#1e754f", number: "#2f798a", type: "#2e808f", func: "#59873a" },
  { id: "panda-syntax", label: "Panda Syntax", publisher: "tinkertrain", desc: "Super minimal dark syntax theme with neon mint.", downloads: "1.4M", rating: "4.8", bg: "#292a2b", surface: "#242526", raised: "#313234", border: "#404244", text: "#e6e6e6", muted: "#757575", accent: "#19f9d8", comment: "#676b79", string: "#19f9d8", keyword: "#ff75b5", number: "#ffb86c", type: "#ffb86c", func: "#6fc1ff" },
  { id: "cyberpunk-scarlet", label: "Cyberpunk Scarlet", publisher: "Maximus", desc: "Electric neon cyan & magenta cyberpunk palette.", downloads: "890K", rating: "4.8", bg: "#101116", surface: "#171821", raised: "#202230", border: "#ff2a6d55", text: "#d1f7ff", muted: "#7f8c98", accent: "#05d9e8", comment: "#6c7a89", string: "#ffe66d", keyword: "#ff2a6d", number: "#bd93f9", type: "#05d9e8", func: "#01ffc3" },
  { id: "moonlight-ii", label: "Moonlight II", publisher: "atomiks", desc: "Smooth midnight indigo theme with glowing highlights.", downloads: "930K", rating: "4.9", bg: "#222436", surface: "#1e2030", raised: "#2f334d", border: "#3b405c", text: "#c8d3f5", muted: "#7a88cf", accent: "#82aaff", comment: "#7a88cf", string: "#c3e88d", keyword: "#c099ff", number: "#ff966c", type: "#ffc777", func: "#82aaff" },
  { id: "noctis-obscuro", label: "Noctis Obscuro", publisher: "Liviu Schera", desc: "Ultra-dark nocturnal theme with emerald & sky accents.", downloads: "1.3M", rating: "4.8", bg: "#051419", surface: "#040f13", raised: "#0b222a", border: "#13323d", text: "#b2cacd", muted: "#5b858b", accent: "#16b673", comment: "#5b858b", string: "#49e9a6", keyword: "#df769b", number: "#7060eb", type: "#e4b781", func: "#16a3b6" },
  { id: "noctis-azureus", label: "Noctis Azureus", publisher: "Liviu Schera", desc: "Deep sapphire nocturnal theme from the Noctis suite.", downloads: "980K", rating: "4.8", bg: "#07273b", surface: "#051e2e", raised: "#0b344e", border: "#124667", text: "#becfda", muted: "#6796b3", accent: "#49ace9", comment: "#61869e", string: "#49e9a6", keyword: "#df769b", number: "#7060eb", type: "#e4b781", func: "#49ace9" },
  { id: "noctis-hibernus", label: "Noctis Hibernus", publisher: "Liviu Schera", category: "Light", desc: "Bright glacial mint-tinted Noctis light theme.", downloads: "440K", rating: "4.7", bg: "#f4f6f6", surface: "#e7ebeb", raised: "#dce2e2", border: "#c7d1d1", text: "#005661", muted: "#5c777a", accent: "#0099ad", comment: "#7f9496", string: "#009965", keyword: "#d6296d", number: "#5842ff", type: "#b36200", func: "#008299" },
  { id: "poimandres", label: "Poimandres", publisher: "pmndrs", desc: "Minimal dark semantic theme crafted by Poimandres.", downloads: "1.1M", rating: "4.9", bg: "#1b1e28", surface: "#171922", raised: "#252936", border: "#303340", text: "#a6accd", muted: "#767c9d", accent: "#5de4c7", comment: "#767c9d", string: "#5de4c7", keyword: "#add7ff", number: "#5de4c7", type: "#91b4d5", func: "#add7ff" },
  { id: "andromeda", label: "Andromeda", publisher: "Eliver Lara", desc: "Dark space palette infused with glowing neon cyan & lime.", downloads: "1.7M", rating: "4.8", bg: "#23262e", surface: "#1e2027", raised: "#2b2f39", border: "#373c49", text: "#d5ced9", muted: "#746f77", accent: "#00e8c6", comment: "#746f77", string: "#96e072", keyword: "#c74ded", number: "#f39c12", type: "#ffe66d", func: "#00e8c6" },
  { id: "aura-dark", label: "Aura Dark", publisher: "Dalton Menezes", desc: "Sleek obsidian purple-glow Aura dark palette.", downloads: "1.4M", rating: "4.9", bg: "#15141b", surface: "#110f18", raised: "#21202e", border: "#2c2b3b", text: "#edecee", muted: "#6d6d6d", accent: "#a277ff", comment: "#6d6d6d", string: "#61ffca", keyword: "#a277ff", number: "#61ffca", type: "#82e2ff", func: "#ffca85" },
  { id: "aura-soft-dark", label: "Aura Soft Dark", publisher: "Dalton Menezes", desc: "Low-contrast gentle Aura dark edition.", downloads: "690K", rating: "4.8", bg: "#1c1b22", surface: "#15141b", raised: "#272631", border: "#333140", text: "#bdbdbd", muted: "#6d6d6d", accent: "#a277ff", comment: "#6d6d6d", string: "#61ffca", keyword: "#a277ff", number: "#61ffca", type: "#82e2ff", func: "#ffca85" },

  // 71-100 Classic, Bearded, Oceanic & High Contrast Themes
  { id: "winter-is-coming-dark", label: "Winter is Coming (Dark Blue)", publisher: "John Papa", desc: "Preferred dark blue theme popularized by John Papa.", downloads: "3.1M", rating: "4.9", bg: "#011627", surface: "#01111d", raised: "#0b2942", border: "#1d3b53", text: "#d6deeb", muted: "#637777", accent: "#00bff9", comment: "#999999", string: "#bcf0c0", keyword: "#00bff9", number: "#82aaff", type: "#e5c07b", func: "#82aaff" },
  { id: "winter-is-coming-light", label: "Winter is Coming (Light)", publisher: "John Papa", category: "Light", desc: "Clear snowy light edition by John Papa.", downloads: "720K", rating: "4.7", bg: "#ffffff", surface: "#f3f6f9", raised: "#e6ecf2", border: "#cfdbe6", text: "#236ebf", muted: "#6f8091", accent: "#219fd5", comment: "#a1a1a1", string: "#a44185", keyword: "#0991b6", number: "#174781", type: "#b56900", func: "#2f5e9e" },
  { id: "bluloco-dark", label: "Bluloco Dark", publisher: "Umut Topuzoğlu", desc: "Mathematically refined spectrum dark theme.", downloads: "1.3M", rating: "4.9", bg: "#282c34", surface: "#21242b", raised: "#323842", border: "#3d4452", text: "#abb2bf", muted: "#636d83", accent: "#3691ff", comment: "#636d83", string: "#f9c859", keyword: "#10b1fe", number: "#ff78f8", type: "#ff6480", func: "#3fc56b" },
  { id: "bluloco-light", label: "Bluloco Light", publisher: "Umut Topuzoğlu", category: "Light", desc: "Vibrant readable daylight companion to Bluloco Dark.", downloads: "490K", rating: "4.8", bg: "#f9f9f9", surface: "#efefef", raised: "#e5e5e5", border: "#d4d4d4", text: "#383a42", muted: "#888a91", accent: "#0098dd", comment: "#a0a1a7", string: "#c5a332", keyword: "#0098dd", number: "#ce33c0", type: "#d52753", func: "#23974a" },
  { id: "one-monokai", label: "One Monokai", publisher: "Joshua Azemoh", desc: "Cross between Monokai and Atom One Dark.", downloads: "2.1M", rating: "4.9", bg: "#282c34", surface: "#21252b", raised: "#2c323c", border: "#3a404c", text: "#abb2bf", muted: "#676f7d", accent: "#61afef", comment: "#676f7d", string: "#e5c07b", keyword: "#e06c75", number: "#d19a66", type: "#56b6c2", func: "#98c379" },
  { id: "obsidian-amber", label: "Obsidian Amber", publisher: "CourceLink", desc: "Rich carbon dark canvas paired with warm amber accents.", downloads: "380K", rating: "4.9", bg: "#0d0f13", surface: "#14171e", raised: "#1c2029", border: "#2b303d", text: "#eceef2", muted: "#8c93a4", accent: "#f59e0b", comment: "#6e7787", string: "#86efac", keyword: "#fbbf24", number: "#c084fc", type: "#67e8f9", func: "#60a5fa" },
  { id: "tomorrow-night", label: "Tomorrow Night", publisher: "Microsoft", desc: "Chris Kempson's timeless balanced dark theme.", downloads: "1.6M", rating: "4.8", bg: "#1d1f21", surface: "#17181a", raised: "#282a2e", border: "#373b41", text: "#c5c8c6", muted: "#969896", accent: "#81a2be", comment: "#969896", string: "#b5bd68", keyword: "#b294bb", number: "#de935f", type: "#f0c674", func: "#81a2be" },
  { id: "tomorrow-night-blue", label: "Tomorrow Night Blue", publisher: "Microsoft", desc: "Rich cerulean blue Tomorrow Night classic.", downloads: "1.1M", rating: "4.7", bg: "#002451", surface: "#001c40", raised: "#00346e", border: "#004791", text: "#ffffff", muted: "#7285b7", accent: "#bbdaff", comment: "#7285b7", string: "#d1f1a9", keyword: "#ebbbff", number: "#ffc58f", type: "#ffeead", func: "#bbdaff" },
  { id: "tomorrow-night-bright", label: "Tomorrow Night Bright", publisher: "Microsoft", desc: "Deep black high-clarity Tomorrow Night edition.", downloads: "890K", rating: "4.8", bg: "#000000", surface: "#111111", raised: "#1f1f1f", border: "#2a2a2a", text: "#eaeaea", muted: "#969896", accent: "#7aa6da", comment: "#969896", string: "#b9ca4a", keyword: "#c397d8", number: "#e78c45", type: "#e7c547", func: "#7aa6da" },
  { id: "tomorrow-night-eighties", label: "Tomorrow Night Eighties", publisher: "Microsoft", desc: "Warm charcoal 80s pastel Tomorrow Night flavor.", downloads: "950K", rating: "4.8", bg: "#2d2d2d", surface: "#242424", raised: "#393939", border: "#515151", text: "#cccccc", muted: "#999999", accent: "#6699cc", comment: "#999999", string: "#99cc99", keyword: "#cc99cc", number: "#f99157", type: "#ffcc66", func: "#6699cc" },
  { id: "base16-ocean-dark", label: "Base16 Ocean Dark", publisher: "Andrs", desc: "Chris Kempson's clean teal-blue Base16 ocean theme.", downloads: "640K", rating: "4.7", bg: "#2b303b", surface: "#232830", raised: "#343d46", border: "#4f5b66", text: "#c0c5ce", muted: "#65737e", accent: "#8fa1b3", comment: "#65737e", string: "#a3be8c", keyword: "#b48ead", number: "#d08770", type: "#ebcb8b", func: "#8fa1b3" },
  { id: "spacegray", label: "Spacegray", publisher: "Sublime Community", desc: "Minimal hyper-focused slate theme inspired by Sublime.", downloads: "770K", rating: "4.7", bg: "#2b303b", surface: "#1c1f26", raised: "#343d46", border: "#424b57", text: "#c0c5ce", muted: "#65737e", accent: "#96b5b4", comment: "#65737e", string: "#a3be8c", keyword: "#b48ead", number: "#d08770", type: "#ebcb8b", func: "#8fa1b3" },
  { id: "oceanic-next", label: "Oceanic Next", publisher: "voronianski", desc: "Modern ES6 & React friendly sea-blue dark theme.", downloads: "1.3M", rating: "4.8", bg: "#1b2b34", surface: "#16232b", raised: "#243743", border: "#343d46", text: "#cdd3de", muted: "#65737e", accent: "#6699cc", comment: "#65737e", string: "#99c794", keyword: "#c594c5", number: "#f99157", type: "#fac863", func: "#6699cc" },
  { id: "zenburn", label: "Zenburn", publisher: "Jani Nurminen", desc: "Low-contrast warm sage theme designed to reduce eye strain.", downloads: "840K", rating: "4.8", bg: "#3f3f3f", surface: "#333333", raised: "#494949", border: "#5b5b5b", text: "#dcdccc", muted: "#8f8f8f", accent: "#f0dfaf", comment: "#7f9f7f", string: "#cc9393", keyword: "#f0dfaf", number: "#8cd0d3", type: "#dfdfbf", func: "#93e0e3" },
  { id: "quiet-light", label: "Quiet Light", publisher: "Microsoft", category: "Light", desc: "Gentle lavender-tinted soft white daylight theme.", downloads: "1.2M", rating: "4.7", bg: "#f5f5f5", surface: "#eaeaea", raised: "#dfdfdf", border: "#d0d0d0", text: "#333333", muted: "#777777", accent: "#7a3e9d", comment: "#aaaaaa", string: "#448c27", keyword: "#4b69c6", number: "#9c5d27", type: "#7a3e9d", func: "#aa3731" },
  { id: "kimbie-dark", label: "Kimbie Dark", publisher: "Microsoft", desc: "Warm espresso & golden-brown autumn theme.", downloads: "910K", rating: "4.6", bg: "#221a0f", surface: "#1b140b", raised: "#362712", border: "#5e452b", text: "#d3af86", muted: "#a57a4c", accent: "#dc3958", comment: "#a57a4c", string: "#889b4a", keyword: "#98676a", number: "#f79a32", type: "#f06431", func: "#8ab1b0" },
  { id: "red-builtin", label: "Red", publisher: "Microsoft", desc: "Classic bold crimson dark workspace theme.", downloads: "750K", rating: "4.5", bg: "#390000", surface: "#300000", raised: "#580000", border: "#770000", text: "#f8f8f8", muted: "#e7c0c0", accent: "#ff6262", comment: "#e7c0c0", string: "#99ff99", keyword: "#f12727", number: "#994646", type: "#ffb454", func: "#fec758" },
  { id: "abyss", label: "Abyss", publisher: "Microsoft", desc: "Deep ocean midnight indigo theme.", downloads: "1.6M", rating: "4.7", bg: "#000c18", surface: "#051336", raised: "#082050", border: "#10326e", text: "#6688cc", muted: "#384887", accent: "#22aa44", comment: "#384887", string: "#22aa44", keyword: "#225588", number: "#f280d0", type: "#ffeebb", func: "#ddbb88" },
  { id: "hc-dark", label: "Default High Contrast", publisher: "Microsoft", category: "High Contrast", desc: "Pure black high contrast theme for accessibility.", downloads: "Built-in", rating: "4.8", base: "hc-black", bg: "#000000", surface: "#0a0a0a", raised: "#1a1a1a", border: "#6fc3df", text: "#ffffff", muted: "#d4d4d4", accent: "#f38518", comment: "#7ca668", string: "#ce9178", keyword: "#569cd6", number: "#b5cea8", type: "#4ec9b0", func: "#dcdcaa" },
  { id: "hc-light", label: "Default High Contrast Light", publisher: "Microsoft", category: "High Contrast", desc: "Pure white crisp high contrast theme.", downloads: "Built-in", rating: "4.7", base: "hc-light", bg: "#ffffff", surface: "#f5f5f5", raised: "#eaeaea", border: "#0f4a85", text: "#000000", muted: "#292929", accent: "#0f4a85", comment: "#006600", string: "#a31515", keyword: "#0000ff", number: "#098658", type: "#185e73", func: "#5e4100" },
  { id: "slack-dark", label: "Slack Theme Dark", publisher: "felipe-mendes", desc: "Sleek dark workspace modeled after Slack Dark Mode.", downloads: "960K", rating: "4.8", bg: "#222222", surface: "#19171d", raised: "#2d2d2d", border: "#3d3a42", text: "#e6e6e6", muted: "#9a9a9a", accent: "#1264a3", comment: "#6a9955", string: "#ce9178", keyword: "#569cd6", number: "#b5cea8", type: "#4ec9b0", func: "#dcdcaa" },
  { id: "slack-aubergine", label: "Slack Aubergine Dark", publisher: "felipe-mendes", desc: "Rich plum & violet Slack-inspired dark theme.", downloads: "530K", rating: "4.7", bg: "#1a1d21", surface: "#3f0e40", raised: "#4d174e", border: "#5d265e", text: "#d1d2d3", muted: "#9e9ea6", accent: "#2bac76", comment: "#7a828e", string: "#ecb22e", keyword: "#e01e5a", number: "#36c5f0", type: "#2bac76", func: "#e8912d" },
  { id: "snazzy-light", label: "Snazzy Light", publisher: "loilo", category: "Light", desc: "Crisp readable colors on bright white.", downloads: "590K", rating: "4.9", bg: "#fafbfc", surface: "#f0f2f4", raised: "#e5e8eb", border: "#d6dbe0", text: "#303336", muted: "#7c8187", accent: "#139ce0", comment: "#9194a2", string: "#cf9c00", keyword: "#ff5c57", number: "#a935a7", type: "#09a1ed", func: "#2dae58" },
  { id: "bearded-arc", label: "Bearded Theme Arc", publisher: "BeardedBear", desc: "Balanced indigo-grey Bearded Theme edition.", downloads: "1.4M", rating: "4.9", bg: "#1c2433", surface: "#161d29", raised: "#252f42", border: "#303c52", text: "#c3cfd9", muted: "#6c7b8f", accent: "#69c3ff", comment: "#5a687c", string: "#3cec85", keyword: "#eacd61", number: "#ff738a", type: "#22ecdb", func: "#69c3ff" },
  { id: "bearded-black-gold", label: "Bearded Theme Black & Gold", publisher: "BeardedBear", desc: "Deep carbon black paired with luxury gold highlights.", downloads: "1.1M", rating: "4.9", bg: "#111418", surface: "#0b0d10", raised: "#1b1f26", border: "#282d38", text: "#c5cdd8", muted: "#6c7684", accent: "#c7910c", comment: "#5d6775", string: "#3ad900", keyword: "#c7910c", number: "#ff628c", type: "#9effff", func: "#ffd700" },
  { id: "bearded-coffee", label: "Bearded Theme Coffee", publisher: "BeardedBear", desc: "Warm roasted coffee brown developer palette.", downloads: "580K", rating: "4.8", bg: "#292423", surface: "#211d1c", raised: "#342e2d", border: "#423b39", text: "#d4ccc9", muted: "#8c7f7c", accent: "#f09177", comment: "#756a67", string: "#a8d288", keyword: "#f09177", number: "#d99f71", type: "#e5c48c", func: "#8bb8d9" },
  { id: "mayukai-mirage", label: "Mayukai Mirage", publisher: "Gulajava", desc: "Blended Ayu Mirage & Monokai dark aesthetic.", downloads: "710K", rating: "4.8", bg: "#1b212c", surface: "#151a23", raised: "#242b38", border: "#30394a", text: "#cbccc6", muted: "#707a8c", accent: "#ffcc66", comment: "#646d7a", string: "#bae67e", keyword: "#ffa759", number: "#d4bfff", type: "#73d0ff", func: "#ffd580" },
  { id: "halcyon", label: "Halcyon", publisher: "bchiang7", desc: "Minimal dark blue theme by Brittany Chiang.", downloads: "620K", rating: "4.9", bg: "#1d2433", surface: "#171c28", raised: "#273042", border: "#2f3b54", text: "#a2aabc", muted: "#6679a4", accent: "#ffcc66", comment: "#6679a4", string: "#bae67e", keyword: "#ffae57", number: "#c3a6ff", type: "#5ccfe6", func: "#ffd580" },
  { id: "cobalt-next", label: "Cobalt Next", publisher: "derek", desc: "Modernized Cobalt with crisp seafoam & gold accents.", downloads: "490K", rating: "4.8", bg: "#1b2b34", surface: "#152229", raised: "#233742", border: "#2e4654", text: "#d8dee9", muted: "#798c99", accent: "#6699cc", comment: "#65737e", string: "#99c794", keyword: "#c594c5", number: "#f99157", type: "#fac863", func: "#5fb3b3" },
  { id: "houston", label: "Houston", publisher: "astro-build", desc: "Official Astro dark space theme with cosmic teal.", downloads: "880K", rating: "4.9", bg: "#17191e", surface: "#121418", raised: "#21242b", border: "#2d313b", text: "#eef0f9", muted: "#858b98", accent: "#4bf3c8", comment: "#545864", string: "#ffd493", keyword: "#acafff", number: "#ffd493", type: "#00daef", func: "#4bf3c8" },

  // 76-100 Completing 100 Authentic VS Code Themes
  { id: "plastic", label: "Plastic", publisher: "will-stone", desc: "Simple syntax theme inspired by Lego colors.", downloads: "470K", rating: "4.8", bg: "#21252b", surface: "#181a1f", raised: "#2b3038", border: "#373d47", text: "#a9b2c3", muted: "#5f6672", accent: "#1085ff", comment: "#5f6672", string: "#b5bd68", keyword: "#e06c75", number: "#d19a66", type: "#e5c07b", func: "#61afef" },
  { id: "laserwave", label: "LaserWave", publisher: "jaredkent", desc: "Clean retro-futuristic 80s dark magenta palette.", downloads: "640K", rating: "4.8", bg: "#27212e", surface: "#1f1926", raised: "#332b3d", border: "#42374f", text: "#ffffff", muted: "#91889b", accent: "#eb64b9", comment: "#91889b", string: "#b4dce7", keyword: "#40b4c4", number: "#b381c5", type: "#ffe261", func: "#eb64b9" },
  { id: "ember-orange", label: "Ember Orange", publisher: "CourceLink", desc: "Deep volcanic charcoal with glowing ember orange accents.", downloads: "310K", rating: "4.8", bg: "#141110", surface: "#1b1715", raised: "#26201d", border: "#362c28", text: "#f2ebe8", muted: "#998982", accent: "#ff6b35", comment: "#7a6d68", string: "#a3d977", keyword: "#ff6b35", number: "#f7b267", type: "#f4845f", func: "#ffd166" },
  { id: "midnight-city", label: "Midnight City", publisher: "yummygum", desc: "Vibrant city neon skyline theme on deep obsidian.", downloads: "520K", rating: "4.8", bg: "#0f101a", surface: "#151624", raised: "#1e2033", border: "#2a2d47", text: "#e2e5f5", muted: "#757aa6", accent: "#00f5d4", comment: "#5f658e", string: "#fee440", keyword: "#f15bb5", number: "#9b5de5", type: "#00bbf9", func: "#00f5d4" },
  { id: "city-lights", label: "City Lights", publisher: "yummygum", desc: "Matte dark slate theme designed for modern codebases.", downloads: "1.2M", rating: "4.9", bg: "#1d252c", surface: "#171d23", raised: "#252f38", border: "#303d48", text: "#b7c5d3", muted: "#5c6f80", accent: "#5ec4ff", comment: "#41505e", string: "#539afc", keyword: "#5ec4ff", number: "#e27e8d", type: "#ebbf83", func: "#70e1e8" },
  { id: "panda-light", label: "Bamboo Light", publisher: "tinkertrain", category: "Light", desc: "Soft sunlit bamboo paper theme.", downloads: "290K", rating: "4.7", bg: "#f9faf8", surface: "#eef1ed", raised: "#e3e8e1", border: "#cfd7cc", text: "#2c362e", muted: "#718073", accent: "#22a06b", comment: "#839185", string: "#1d7f53", keyword: "#b53c6f", number: "#9e5c0a", type: "#0c7792", func: "#2f6fed" },
  { id: "iceberg-dark", label: "Iceberg Dark", publisher: "cocopon", desc: "Well-proportioned cool blue dark theme from Vim.", downloads: "580K", rating: "4.9", bg: "#161821", surface: "#1e2132", raised: "#272c42", border: "#343b57", text: "#c6c8d1", muted: "#6b7089", accent: "#84a0c6", comment: "#6b7089", string: "#89b8c2", keyword: "#84a0c6", number: "#a093c7", type: "#e2a478", func: "#b4be82" },
  { id: "moonstone-dark", label: "Moonstone Dark", publisher: "CourceLink", desc: "Cool lunar grey-blue theme with soft silver contrast.", downloads: "240K", rating: "4.8", bg: "#131720", surface: "#1a1f2b", raised: "#232938", border: "#2f374b", text: "#dfe5f0", muted: "#7f8ba3", accent: "#7dd3fc", comment: "#667187", string: "#86efac", keyword: "#c4b5fd", number: "#fda4af", type: "#fde047", func: "#7dd3fc" },
  { id: "everblush", label: "Everblush", publisher: "Everblush", desc: "Dark lush vibrant pastel theme with crisp legibility.", downloads: "410K", rating: "4.9", bg: "#141b1e", surface: "#192125", raised: "#232a2d", border: "#2d3539", text: "#dadada", muted: "#7a8488", accent: "#67b0e8", comment: "#6d777b", string: "#8ccf7e", keyword: "#e57474", number: "#e5c76b", type: "#6cbfbf", func: "#67b0e8" },
  { id: "vesper", label: "Vesper", publisher: "raunofreiberg", desc: "Peppermint & warm orange on ultra-clean dark charcoal.", downloads: "780K", rating: "4.9", bg: "#101010", surface: "#161616", raised: "#1e1e1e", border: "#282828", text: "#ffffff", muted: "#a0a0a0", accent: "#ffc799", comment: "#8b8b8b", string: "#99ffe4", keyword: "#a0a0a0", number: "#ffc799", type: "#ffc799", func: "#ffc799" },
  { id: "min-dark", label: "Min Dark", publisher: "miguelsolorio", desc: "Minimal dark theme stripped of distracting noise.", downloads: "1.5M", rating: "4.8", bg: "#1f1f1f", surface: "#1a1a1a", raised: "#292929", border: "#333333", text: "#b392f0", muted: "#6b737c", accent: "#79b8ff", comment: "#6b737c", string: "#ffab70", keyword: "#f97583", number: "#79b8ff", type: "#ffab70", func: "#b392f0" },
  { id: "min-light", label: "Min Light", publisher: "miguelsolorio", category: "Light", desc: "Minimal pure light palette by Miguel Solorio.", downloads: "620K", rating: "4.7", bg: "#ffffff", surface: "#f6f6f6", raised: "#eeeeee", border: "#e0e0e0", text: "#212121", muted: "#999999", accent: "#1976d2", comment: "#c2c3c5", string: "#22863a", keyword: "#d32f2f", number: "#1976d2", type: "#6f42c1", func: "#6f42c1" },
  { id: "deep-blue-sea", label: "Deep Blue Sea", publisher: "CourceLink", desc: "Abyssal marine dark canvas with bioluminescent cyan.", downloads: "210K", rating: "4.7", bg: "#07131e", surface: "#0c1c2c", raised: "#12273c", border: "#1c3854", text: "#dbe9f4", muted: "#6f8fa8", accent: "#38bdf8", comment: "#57758f", string: "#5eead4", keyword: "#f472b6", number: "#fbbf24", type: "#38bdf8", func: "#93c5fd" },
  { id: "subliminal", label: "Subliminal", publisher: "dan-mba", desc: "Opinionated minimalist theme inspired by Oceanic Next.", downloads: "440K", rating: "4.8", bg: "#282c35", surface: "#21252d", raised: "#303540", border: "#3c424f", text: "#d4d4d4", muted: "#7f7f7f", accent: "#6699cc", comment: "#7f7f7f", string: "#a9cfa4", keyword: "#e1a6da", number: "#ffd2a6", type: "#ffe0a6", func: "#6699cc" },
  { id: "eva-dark", label: "Eva Dark", publisher: "fisheva", desc: "Semantic color-coded dark theme built for readability.", downloads: "920K", rating: "4.8", bg: "#282c34", surface: "#21252b", raised: "#2f343f", border: "#3b404c", text: "#9da5b4", muted: "#676e7b", accent: "#56b7c3", comment: "#676e7b", string: "#98c379", keyword: "#c678dd", number: "#d19a66", type: "#f0c674", func: "#61afef" },
  { id: "eva-light", label: "Eva Light", publisher: "fisheva", category: "Light", desc: "Semantic light theme with balanced saturation.", downloads: "310K", rating: "4.7", bg: "#ebecef", surface: "#e1e3e8", raised: "#d7d9df", border: "#c8cbd2", text: "#5d5d5f", muted: "#8c8c94", accent: "#2b7de9", comment: "#a0a0a7", string: "#53a053", keyword: "#a72eb2", number: "#c87122", type: "#b5841d", func: "#326ec9" },
  { id: "dark-pastel", label: "Dark Pastel", publisher: "CourceLink", desc: "Soft pastel tokens over velvety dark charcoal.", downloads: "350K", rating: "4.8", bg: "#1a1921", surface: "#21202a", raised: "#2b2936", border: "#393647", text: "#eae7f2", muted: "#8c87a3", accent: "#a5b4fc", comment: "#726d87", string: "#a7f3d0", keyword: "#f9a8d4", number: "#fde68a", type: "#93c5fd", func: "#c4b5fd" },
  { id: "crimson-gold", label: "Crimson & Gold", publisher: "CourceLink", desc: "Regal burgundy-black backdrop with luminous gold syntax.", downloads: "260K", rating: "4.8", bg: "#140b0e", surface: "#1c1014", raised: "#27171c", border: "#3b232a", text: "#f4e9ec", muted: "#a38790", accent: "#f2b441", comment: "#82646d", string: "#a3d9a5", keyword: "#ff6b81", number: "#f2b441", type: "#ffd166", func: "#ff9f7f" },
  { id: "jade-matrix", label: "Jade Matrix", publisher: "CourceLink", desc: "Terminal-inspired emerald & jade dark coding palette.", downloads: "340K", rating: "4.8", bg: "#09120e", surface: "#0e1a14", raised: "#15251d", border: "#1f372b", text: "#dcf5e8", muted: "#6b9982", accent: "#34d399", comment: "#4f7a65", string: "#a7f3d0", keyword: "#34d399", number: "#6ee7b7", type: "#fde047", func: "#5eead4" },
  { id: "papercolor-light", label: "PaperColor Light", publisher: "NLKNguyen", category: "Light", desc: "Material-inspired bright daylight coding paper.", downloads: "420K", rating: "4.7", bg: "#eeeeee", surface: "#e4e4e4", raised: "#dadada", border: "#c6c6c6", text: "#444444", muted: "#878787", accent: "#005f87", comment: "#878787", string: "#5f8700", keyword: "#af005f", number: "#d75f00", type: "#005f87", func: "#0087af" },
  { id: "papercolor-dark", label: "PaperColor Dark", publisher: "NLKNguyen", desc: "Material PaperColor transposed for dark terminals.", downloads: "380K", rating: "4.7", bg: "#1c1c1c", surface: "#121212", raised: "#262626", border: "#363636", text: "#d0d0d0", muted: "#808080", accent: "#5fafd7", comment: "#808080", string: "#afd700", keyword: "#ff5faf", number: "#ffaf00", type: "#5fafd7", func: "#00afaf" },
  { id: "radical", label: "Radical", publisher: "dhedgecock", desc: "Deep night purple dark theme inspired by retro arcade.", downloads: "510K", rating: "4.8", bg: "#141322", surface: "#1a182d", raised: "#25223d", border: "#342f54", text: "#a9fef7", muted: "#7c78a6", accent: "#ff428e", comment: "#6d6896", string: "#a9fef7", keyword: "#ff428e", number: "#f8d846", type: "#fe428e", func: "#7dd3fc" },
  { id: "snazzy-operator", label: "Snazzy Operator", publisher: "syler", desc: "Crisp italic Operator-style color scheme on dark slate.", downloads: "540K", rating: "4.8", bg: "#282a36", surface: "#21222c", raised: "#323544", border: "#414558", text: "#eff0eb", muted: "#78787e", accent: "#5af78e", comment: "#78787e", string: "#f3f99d", keyword: "#ff5c57", number: "#ff6ac1", type: "#9aedfe", func: "#57c7ff" },
  { id: "panda-midnight", label: "Midnight Espresso", publisher: "CourceLink", desc: "Dark roast espresso palette with warm caramel accents.", downloads: "275K", rating: "4.8", bg: "#15110f", surface: "#1d1715", raised: "#27201d", border: "#382e2a", text: "#efe8e4", muted: "#96857d", accent: "#e5a967", comment: "#73645d", string: "#a6d189", keyword: "#e5a967", number: "#e78284", type: "#ef9f76", func: "#8caaee" },
  { id: "nordic-gold", label: "Nordic Gold", publisher: "CourceLink", desc: "Nordic polar charcoal fused with CourceLink amber gold.", downloads: "330K", rating: "4.9", bg: "#191d24", surface: "#14171d", raised: "#222731", border: "#2e3542", text: "#e5e9f0", muted: "#818ca0", accent: "#F2B441", comment: "#646e82", string: "#a3be8c", keyword: "#F2B441", number: "#b48ead", type: "#8fbcbb", func: "#88c0d0" },
];

export const EDITOR_THEMES: EditorThemeMeta[] = RAW_THEMES.map(buildTheme);

const registeredThemeIds = new Set<string>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerMonacoTheme(monaco: any, themeId: string) {
  if (!monaco || registeredThemeIds.has(themeId)) return;
  const t = EDITOR_THEMES.find((x) => x.id === themeId) || EDITOR_THEMES[0];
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
  registeredThemeIds.add(t.id);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerAllMonacoThemes(monaco: any) {
  for (const t of EDITOR_THEMES) {
    registerMonacoTheme(monaco, t.id);
  }
}
