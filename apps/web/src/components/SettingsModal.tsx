"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Search, Settings, X } from "lucide-react";
import { EDITOR_THEMES, type EditorThemeId } from "@/lib/editorThemes";
import { CLIENT_LANGUAGE_REGISTRY } from "@/lib/languageRegistry";
import { getExtColor, getExtLabel } from "@/lib/mockData";
import { useIdeStore } from "@/store/useIdeStore";

type SettingsSection =
  | "commonly_used"
  | "text_editor"
  | "workbench"
  | "terminal"
  | "features"
  | "extensions";

export function SettingsModal() {
  const {
    settingsOpen,
    setSettingsOpen,
    editorSettings,
    updateSettings,
    resetSettings,
    wordWrap,
    setWordWrap,
    minimapEnabled,
    setMinimapEnabled,
    autoSaveEnabled,
    setAutoSaveEnabled,
    statusBarVisible,
    setStatusBarVisible,
    columnSelection,
    setColumnSelection,
    ctrlClickMultiCursor,
    setCtrlClickMultiCursor,
    syncWithCloud,
    activeProject,
    workspaceMode,
    setIdeNotice,
  } = useIdeStore();

  const [scopeTab, setScopeTab] = useState<"user" | "workspace">("user");
  const [activeSection, setActiveSection] = useState<SettingsSection>("commonly_used");
  const [searchQuery, setSearchQuery] = useState("");

  const q = searchQuery.trim().toLowerCase();

  const sections: { id: SettingsSection; label: string }[] = [
    { id: "commonly_used", label: "Commonly Used" },
    { id: "text_editor", label: "Text Editor" },
    { id: "workbench", label: "Workbench" },
    { id: "terminal", label: "Terminal" },
    { id: "features", label: "Features" },
    { id: "extensions", label: "Extensions & Runtimes" },
  ];

  const allEntries = useMemo(
    () => [
      {
        id: "theme",
        section: ["commonly_used", "workbench"] as SettingsSection[],
        title: "Workbench: Color Theme",
        desc: "Specifies the color theme used in the editor and workbench.",
        keywords: "theme color dark light monokai dracula github vs-dark",
        control: (
          <select
            value={editorSettings.theme}
            onChange={(e) => updateSettings({ theme: e.target.value as EditorThemeId })}
            className="w-72 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
          >
            {EDITOR_THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        ),
      },
      {
        id: "fontSize",
        section: ["commonly_used", "text_editor"] as SettingsSection[],
        title: "Editor: Font Size",
        desc: "Controls the font size in pixels.",
        keywords: "font size text editor px",
        control: (
          <input
            type="number"
            min={10}
            max={28}
            step={0.5}
            value={editorSettings.fontSize}
            onChange={(e) =>
              updateSettings({
                fontSize: Math.max(10, Math.min(28, Number(e.target.value) || 13.5)),
              })
            }
            className="w-32 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
          />
        ),
      },
      {
        id: "fontFamily",
        section: ["commonly_used", "text_editor"] as SettingsSection[],
        title: "Editor: Font Family",
        desc: "Controls the font family used in the code editor.",
        keywords: "font family jetbrains cascadia fira consolas courier monospace",
        control: (
          <select
            value={editorSettings.fontFamily}
            onChange={(e) => updateSettings({ fontFamily: e.target.value })}
            className="w-72 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
          >
            <option value="'JetBrains Mono', 'Cascadia Mono', Consolas, monospace">
              JetBrains Mono
            </option>
            <option value="'Cascadia Mono', 'Cascadia Code', Consolas, monospace">
              Cascadia Mono
            </option>
            <option value="'Fira Code', Consolas, monospace">Fira Code</option>
            <option value="Consolas, 'Courier New', monospace">Consolas</option>
            <option value="'Courier New', monospace">Courier New</option>
          </select>
        ),
      },
      {
        id: "fontWeight",
        section: ["text_editor", "commonly_used"] as SettingsSection[],
        title: "Editor: Font Weight & Style",
        desc: "Controls the font weight and italic style of editor text.",
        keywords: "font weight style bold italic regular",
        control: (
          <div className="flex items-center gap-3">
            <select
              value={editorSettings.fontWeight}
              onChange={(e) =>
                updateSettings({
                  fontWeight: e.target.value as "400" | "500" | "600" | "700",
                })
              }
              className="w-40 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            >
              <option value="400">Regular (400)</option>
              <option value="500">Medium (500)</option>
              <option value="600">SemiBold (600)</option>
              <option value="700">Bold (700)</option>
            </select>
            <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
              <input
                type="checkbox"
                checked={editorSettings.fontItalic}
                onChange={(e) => updateSettings({ fontItalic: e.target.checked })}
                className="accent-[#F2B441]"
              />
              Italic
            </label>
          </div>
        ),
      },
      {
        id: "fontLigatures",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Font Ligatures",
        desc: "Enables or disables programming font ligatures (e.g. =>, !==).",
        keywords: "ligatures font style",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={editorSettings.fontLigatures}
              onChange={(e) => updateSettings({ fontLigatures: e.target.checked })}
              className="accent-[#F2B441]"
            />
            Enable font ligatures in editor
          </label>
        ),
      },
      {
        id: "lineHeight",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Line Height",
        desc: "Controls the line height in pixels.",
        keywords: "line height spacing",
        control: (
          <input
            type="number"
            min={14}
            max={36}
            value={editorSettings.lineHeight}
            onChange={(e) =>
              updateSettings({
                lineHeight: Math.max(14, Math.min(36, Number(e.target.value) || 20)),
              })
            }
            className="w-32 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
          />
        ),
      },
      {
        id: "autoSave",
        section: ["commonly_used", "features"] as SettingsSection[],
        title: "Files: Auto Save",
        desc: "Controls auto save of editors that have unsaved changes.",
        keywords: "files auto save delay",
        control: (
          <div className="flex items-center gap-3">
            <select
              value={autoSaveEnabled ? "afterDelay" : "off"}
              onChange={(e) => setAutoSaveEnabled(e.target.value === "afterDelay")}
              className="w-44 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            >
              <option value="afterDelay">afterDelay</option>
              <option value="off">off</option>
            </select>
            {autoSaveEnabled && (
              <input
                type="number"
                min={400}
                max={10000}
                step={200}
                value={editorSettings.autoSaveDelay}
                onChange={(e) =>
                  updateSettings({ autoSaveDelay: Math.max(400, Number(e.target.value) || 1200) })
                }
                title="Delay in milliseconds"
                className="w-28 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
              />
            )}
          </div>
        ),
      },
      {
        id: "formatOnSave",
        section: ["commonly_used", "text_editor"] as SettingsSection[],
        title: "Editor: Format On Save",
        desc: "Format a file on manual save (Ctrl+S) when supported.",
        keywords: "format save prettier",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={editorSettings.formatOnSave}
              onChange={(e) => updateSettings({ formatOnSave: e.target.checked })}
              className="accent-[#F2B441]"
            />
            Format document on save
          </label>
        ),
      },
      {
        id: "tabSize",
        section: ["commonly_used", "text_editor"] as SettingsSection[],
        title: "Editor: Tab Size",
        desc: "The number of spaces a tab is equal to.",
        keywords: "tab size indent spaces",
        control: (
          <select
            value={editorSettings.tabSize}
            onChange={(e) => updateSettings({ tabSize: Number(e.target.value) as 2 | 4 | 8 })}
            className="w-32 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value={2}>2 Spaces</option>
            <option value={4}>4 Spaces</option>
            <option value={8}>8 Spaces</option>
          </select>
        ),
      },
      {
        id: "insertSpaces",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Insert Spaces",
        desc: "Insert spaces when pressing Tab.",
        keywords: "insert spaces tab",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={editorSettings.insertSpaces}
              onChange={(e) => updateSettings({ insertSpaces: e.target.checked })}
              className="accent-[#F2B441]"
            />
            Insert spaces instead of hard tab characters
          </label>
        ),
      },
      {
        id: "wordWrap",
        section: ["commonly_used", "text_editor"] as SettingsSection[],
        title: "Editor: Word Wrap",
        desc: "Controls how lines should wrap inside the editor.",
        keywords: "word wrap alt+z",
        control: (
          <select
            value={wordWrap ? "on" : "off"}
            onChange={(e) => setWordWrap(e.target.value === "on")}
            className="w-32 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="off">off</option>
            <option value="on">on</option>
          </select>
        ),
      },
      {
        id: "minimap",
        section: ["text_editor", "workbench"] as SettingsSection[],
        title: "Editor: Minimap Enabled",
        desc: "Controls whether the code minimap overview is shown.",
        keywords: "minimap preview sidebar",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={minimapEnabled}
              onChange={(e) => setMinimapEnabled(e.target.checked)}
              className="accent-[#F2B441]"
            />
            Show editor minimap
          </label>
        ),
      },
      {
        id: "lineNumbers",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Line Numbers",
        desc: "Controls the display of line numbers.",
        keywords: "line numbers gutter relative",
        control: (
          <select
            value={editorSettings.lineNumbers}
            onChange={(e) =>
              updateSettings({
                lineNumbers: e.target.value as "on" | "off" | "relative" | "interval",
              })
            }
            className="w-40 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="on">on</option>
            <option value="relative">relative</option>
            <option value="interval">interval</option>
            <option value="off">off</option>
          </select>
        ),
      },
      {
        id: "cursorStyle",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Cursor Style",
        desc: "Controls the cursor shape.",
        keywords: "cursor style block line underline",
        control: (
          <select
            value={editorSettings.cursorStyle}
            onChange={(e) =>
              updateSettings({
                cursorStyle: e.target.value as
                  | "line"
                  | "block"
                  | "underline"
                  | "line-thin"
                  | "block-outline",
              })
            }
            className="w-44 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="line">line</option>
            <option value="block">block</option>
            <option value="underline">underline</option>
            <option value="line-thin">line-thin</option>
            <option value="block-outline">block-outline</option>
          </select>
        ),
      },
      {
        id: "cursorBlinking",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Cursor Blinking",
        desc: "Control the cursor animation style.",
        keywords: "cursor blink smooth animation",
        control: (
          <select
            value={editorSettings.cursorBlinking}
            onChange={(e) =>
              updateSettings({
                cursorBlinking: e.target.value as
                  | "blink"
                  | "smooth"
                  | "phase"
                  | "expand"
                  | "solid",
              })
            }
            className="w-40 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="blink">blink</option>
            <option value="smooth">smooth</option>
            <option value="phase">phase</option>
            <option value="expand">expand</option>
            <option value="solid">solid</option>
          </select>
        ),
      },
      {
        id: "renderWhitespace",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Render Whitespace",
        desc: "Controls how the editor renders whitespace characters.",
        keywords: "whitespace dots spaces",
        control: (
          <select
            value={editorSettings.renderWhitespace}
            onChange={(e) =>
              updateSettings({
                renderWhitespace: e.target.value as "none" | "boundary" | "selection" | "all",
              })
            }
            className="w-40 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="none">none</option>
            <option value="selection">selection</option>
            <option value="boundary">boundary</option>
            <option value="all">all</option>
          </select>
        ),
      },
      {
        id: "bracketPairs",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Bracket Pair Colorization",
        desc: "Controls whether bracket pair colorization is enabled.",
        keywords: "bracket pairs color matching",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={editorSettings.bracketPairColorization}
              onChange={(e) => updateSettings({ bracketPairColorization: e.target.checked })}
              className="accent-[#F2B441]"
            />
            Colorize matching brackets
          </label>
        ),
      },
      {
        id: "autoClosingBrackets",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Auto Closing Brackets",
        desc: "Controls whether the editor should automatically close brackets.",
        keywords: "auto close brackets quotes",
        control: (
          <select
            value={editorSettings.autoClosingBrackets}
            onChange={(e) =>
              updateSettings({
                autoClosingBrackets: e.target.value as
                  | "always"
                  | "languageDefined"
                  | "beforeWhitespace"
                  | "never",
              })
            }
            className="w-48 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="languageDefined">languageDefined</option>
            <option value="always">always</option>
            <option value="beforeWhitespace">beforeWhitespace</option>
            <option value="never">never</option>
          </select>
        ),
      },
      {
        id: "smoothScrolling",
        section: ["text_editor"] as SettingsSection[],
        title: "Editor: Smooth Scrolling",
        desc: "Controls whether the editor animates scrolling smoothly.",
        keywords: "smooth scroll animation",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={editorSettings.smoothScrolling}
              onChange={(e) => updateSettings({ smoothScrolling: e.target.checked })}
              className="accent-[#F2B441]"
            />
            Enable smooth scrolling
          </label>
        ),
      },
      {
        id: "layoutDensity",
        section: ["workbench"] as SettingsSection[],
        title: "Workbench: Layout Density",
        desc: "Controls spacing density across explorer and toolbars.",
        keywords: "layout density compact",
        control: (
          <select
            value={editorSettings.layoutDensity}
            onChange={(e) =>
              updateSettings({ layoutDensity: e.target.value as "default" | "compact" })
            }
            className="w-40 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="default">default</option>
            <option value="compact">compact</option>
          </select>
        ),
      },
      {
        id: "statusBar",
        section: ["workbench"] as SettingsSection[],
        title: "Workbench: Status Bar Visible",
        desc: "Controls the visibility of the bottom status bar.",
        keywords: "status bar footer visibility",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={statusBarVisible}
              onChange={(e) => setStatusBarVisible(e.target.checked)}
              className="accent-[#F2B441]"
            />
            Show Status Bar
          </label>
        ),
      },
      {
        id: "termShell",
        section: ["terminal"] as SettingsSection[],
        title: "Terminal: Default Integrated Shell",
        desc: "Choose the default shell when opening new terminal sessions.",
        keywords: "terminal shell powershell cmd",
        control: (
          <select
            value={editorSettings.terminalDefaultShell}
            onChange={(e) =>
              updateSettings({ terminalDefaultShell: e.target.value as "powershell" | "cmd" })
            }
            className="w-44 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="powershell">PowerShell</option>
            <option value="cmd">Command Prompt (cmd)</option>
          </select>
        ),
      },
      {
        id: "termFontSize",
        section: ["terminal"] as SettingsSection[],
        title: "Terminal: Font Size",
        desc: "Controls the font size in pixels inside the Integrated Terminal.",
        keywords: "terminal font size",
        control: (
          <input
            type="number"
            min={10}
            max={22}
            step={0.5}
            value={editorSettings.terminalFontSize}
            onChange={(e) =>
              updateSettings({
                terminalFontSize: Math.max(10, Math.min(22, Number(e.target.value) || 12.5)),
              })
            }
            className="w-32 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          />
        ),
      },
      {
        id: "multiCursor",
        section: ["features"] as SettingsSection[],
        title: "Editor: Multi-Cursor Modifier",
        desc: "Modifier used to add multiple cursors with mouse click.",
        keywords: "multi cursor ctrl alt click",
        control: (
          <select
            value={ctrlClickMultiCursor ? "ctrlCmd" : "alt"}
            onChange={(e) => setCtrlClickMultiCursor(e.target.value === "ctrlCmd")}
            className="w-44 px-2.5 py-1.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[12.5px] text-[#f0f2f5]"
          >
            <option value="alt">Alt+Click</option>
            <option value="ctrlCmd">Ctrl+Click</option>
          </select>
        ),
      },
      {
        id: "columnSelection",
        section: ["features"] as SettingsSection[],
        title: "Editor: Column Selection Mode",
        desc: "Enables rectangular box selection with mouse & keyboard.",
        keywords: "column selection box",
        control: (
          <label className="flex items-center gap-2 text-[12.5px] text-[#f0f2f5] cursor-pointer">
            <input
              type="checkbox"
              checked={columnSelection}
              onChange={(e) => setColumnSelection(e.target.checked)}
              className="accent-[#F2B441]"
            />
            Enable Column Selection
          </label>
        ),
      },
    ],
    [
      autoSaveEnabled,
      columnSelection,
      ctrlClickMultiCursor,
      editorSettings,
      minimapEnabled,
      setAutoSaveEnabled,
      setColumnSelection,
      setCtrlClickMultiCursor,
      setMinimapEnabled,
      setStatusBarVisible,
      setWordWrap,
      statusBarVisible,
      updateSettings,
      wordWrap,
    ]
  );

  if (!settingsOpen) return null;

  const visibleEntries = allEntries.filter((item) => {
    if (q) {
      return (
        item.title.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.keywords.includes(q)
      );
    }
    return item.section.includes(activeSection);
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[960px] max-w-[96vw] h-[640px] max-h-[88vh] bg-[#11141a] border border-[#232834] rounded-[10px] flex flex-col overflow-hidden text-[#f0f2f5] shadow-2xl"
      >
        {/* Top Modal Header */}
        <div className="h-[44px] px-4 border-b border-[#232834] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#F2B441]" />
            <span className="text-[13.5px] font-semibold">Settings</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetSettings();
                setIdeNotice("Settings reset to defaults.");
              }}
              className="px-2.5 py-1 rounded-[5px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12px] text-[#8b949e] hover:text-[#f0f2f5] flex items-center gap-1.5"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="p-1.5 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search & User/Workspace Tabs matching VS Code Settings */}
        <div className="px-5 pt-3.5 pb-2 border-b border-[#232834] space-y-3 shrink-0 bg-[#0d1016]">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] focus-within:border-[#F2B441]">
            <Search className="w-4 h-4 text-[#8b949e]" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search settings (e.g. font, theme, tab size, cursor, wrap...)"
              className="flex-1 bg-transparent text-[13px] text-[#f0f2f5] placeholder-[#8b949e]/60 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-5 text-[12.5px] font-medium">
              <button
                type="button"
                onClick={() => setScopeTab("user")}
                className={`pb-1.5 border-b-2 transition ${
                  scopeTab === "user"
                    ? "border-[#F2B441] text-[#f0f2f5]"
                    : "border-transparent text-[#8b949e] hover:text-[#f0f2f5]"
                }`}
              >
                User
              </button>
              <button
                type="button"
                onClick={() => setScopeTab("workspace")}
                className={`pb-1.5 border-b-2 transition ${
                  scopeTab === "workspace"
                    ? "border-[#F2B441] text-[#f0f2f5]"
                    : "border-transparent text-[#8b949e] hover:text-[#f0f2f5]"
                }`}
              >
                Workspace
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (workspaceMode === "cloud" && activeProject) {
                  void syncWithCloud(false);
                }
                setIdeNotice("Settings backed up & synchronized.");
              }}
              className="px-3 py-1 rounded-[5px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12px] font-semibold"
            >
              Backup and Sync Settings
            </button>
          </div>
        </div>

        {/* Left Tree + Settings Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Categories Tree */}
          <nav className="w-[210px] border-r border-[#232834] p-2.5 space-y-0.5 overflow-y-auto shrink-0 bg-[#11141a]">
            {sections.map((sec) => {
              const active = !q && activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setActiveSection(sec.id);
                  }}
                  className={`w-full px-3 py-1.5 rounded-[5px] text-left text-[12.5px] transition ${
                    active
                      ? "bg-[#181c24] text-[#f0f2f5] font-semibold border-l-2 border-[#F2B441]"
                      : "text-[#8b949e] hover:bg-[#181c24]/60 hover:text-[#f0f2f5]"
                  }`}
                >
                  {sec.label}
                </button>
              );
            })}
          </nav>

          {/* Settings Items */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6 bg-[#0a0c10]">
            <h2 className="text-[20px] font-semibold text-[#f0f2f5]">
              {q
                ? `Search Results (${visibleEntries.length})`
                : sections.find((s) => s.id === activeSection)?.label}
            </h2>

            {activeSection === "extensions" && !q ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {CLIENT_LANGUAGE_REGISTRY.map((spec) => (
                  <div
                    key={spec.language_id}
                    className="p-3 rounded-[6px] bg-[#11141a] border border-[#232834]"
                  >
                    <div className="flex items-center justify-between text-[13px] font-medium text-[#f0f2f5]">
                      <span>{spec.display_name}</span>
                      <span
                        className="font-mono text-[11px]"
                        style={{ color: getExtColor(spec.supported_extensions[0] || ".txt") }}
                      >
                        {getExtLabel(spec.supported_extensions[0] || ".txt")}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-[#8b949e] mt-1">
                      {spec.runtime_id} ({spec.runtime_version})
                    </div>
                  </div>
                ))}
              </div>
            ) : visibleEntries.length === 0 ? (
              <div className="text-[13px] text-[#8b949e]">No settings matched &ldquo;{searchQuery}&rdquo;.</div>
            ) : (
              <div className="space-y-5">
                {visibleEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="pl-3 border-l-2 border-transparent hover:border-[#F2B441]/60 space-y-2 transition-colors"
                  >
                    <div className="text-[13.5px] font-semibold text-[#f0f2f5]">{entry.title}</div>
                    <div className="text-[12.5px] text-[#8b949e]">{entry.desc}</div>
                    <div className="pt-0.5">{entry.control}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
