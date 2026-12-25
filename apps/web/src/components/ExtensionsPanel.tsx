"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Cloud,
  Download,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { CLIENT_LANGUAGE_REGISTRY } from "@/lib/languageRegistry";
import { EDITOR_THEMES, type EditorThemeMeta } from "@/lib/editorThemes";
import { getExtColor, getExtLabel } from "@/lib/mockData";
import { exportWorkspaceAsZip } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

type FilterTab = "all" | "installed" | "dark" | "light" | "tools";

export function ExtensionsPanel() {
  const {
    editorSettings,
    installedThemeIds,
    installTheme,
    uninstallTheme,
    updateSettings,
    workspaceMode,
    activeProject,
    localFolderName,
    files,
    syncWithCloud,
    setIdeNotice,
  } = useIdeStore();

  const [query, setQuery] = useState("");
  const [filterTab, setFilterTab] = useState<FilterTab>("all");

  const activeTheme =
    EDITOR_THEMES.find((t) => t.id === editorSettings.theme) || EDITOR_THEMES[0];

  const filteredThemes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EDITOR_THEMES.filter((t) => {
      if (filterTab === "installed" && !installedThemeIds.includes(t.id)) return false;
      if (filterTab === "dark" && t.category !== "Dark" && t.category !== "High Contrast") {
        return false;
      }
      if (filterTab === "light" && t.category !== "Light") return false;
      if (filterTab === "tools") return false;
      if (!q) return true;
      return (
        t.label.toLowerCase().includes(q) ||
        t.publisher.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      );
    });
  }, [filterTab, installedThemeIds, query]);

  const filteredRuntimes = useMemo(() => {
    if (filterTab !== "all" && filterTab !== "tools" && filterTab !== "installed") return [];
    const q = query.trim().toLowerCase();
    return CLIENT_LANGUAGE_REGISTRY.filter((spec) => {
      if (!q) return true;
      return (
        spec.display_name.toLowerCase().includes(q) ||
        spec.runtime_id.toLowerCase().includes(q) ||
        spec.supported_extensions.some((ext) => ext.toLowerCase().includes(q))
      );
    });
  }, [filterTab, query]);

  const handleApplyTheme = (theme: EditorThemeMeta) => {
    installTheme(theme.id, true);
    setIdeNotice(`Color Theme applied: ${theme.label}`);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none bg-[#11141a]">
      {/* Header */}
      <div className="h-[38px] px-3.5 flex items-center justify-between border-b border-[#232834] shrink-0">
        <span className="text-[12px] font-semibold tracking-wide text-[#f0f2f5]">
          Extensions ({EDITOR_THEMES.length} Themes)
        </span>
        {editorSettings.theme !== "courcelink-dark" && (
          <button
            type="button"
            onClick={() => updateSettings({ theme: "courcelink-dark" })}
            title="Restore CourceLink Signature UI (Black & Yellow)"
            className="px-1.5 py-0.5 rounded bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[10px] text-[#F2B441] flex items-center gap-1"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Default
          </button>
        )}
      </div>

      {/* Search & Filter Tabs */}
      <div className="p-2.5 border-b border-[#232834] space-y-2 shrink-0">
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-[5px] bg-[#0a0c10] border border-[#232834] focus-within:border-[#F2B441]">
          <Search className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 125 VS Code themes..."
            className="w-full bg-transparent text-[12px] text-[#f0f2f5] placeholder-[#8b949e]/65 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {(
            [
              { id: "all", label: `All (${EDITOR_THEMES.length})` },
              { id: "installed", label: `Installed (${installedThemeIds.length})` },
              { id: "dark", label: "Dark" },
              { id: "light", label: "Light" },
              { id: "tools", label: "Runtimes" },
            ] as { id: FilterTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`px-2 py-0.5 rounded-[4px] text-[10.5px] font-medium transition ${
                filterTab === tab.id
                  ? "bg-[#F2B441] text-[#0a0c10] font-semibold"
                  : "bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Active Color Theme Preview Card */}
        <div className="px-2 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-[#8b949e]">Active Theme</div>
            <div className="text-[11.5px] font-medium text-[#f0f2f5] truncate flex items-center gap-1.5">
              <Palette className="w-3 h-3 text-[#F2B441] shrink-0" />
              <span className="truncate">{activeTheme.label}</span>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full border border-[#232834]" style={{ background: activeTheme.bg }} />
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: activeTheme.accent }} />
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: activeTheme.tokens.keyword }} />
          </div>
        </div>
      </div>

      {/* Marketplace Content */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {filteredThemes.length > 0 && (
          <div className="space-y-1.5">
            <div className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#8b949e]">
              Color Theme Extensions ({filteredThemes.length})
            </div>

            {filteredThemes.map((t) => {
              const isInstalled = installedThemeIds.includes(t.id);
              const isActive = editorSettings.theme === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => handleApplyTheme(t)}
                  className={`p-2 rounded-[6px] border cursor-pointer transition space-y-1.5 ${
                    isActive
                      ? "bg-[#181c24] border-[#F2B441]"
                      : "bg-[#0a0c10] border-[#232834] hover:border-[#363d4f] hover:bg-[#181c24]/60"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {/* Mini Theme Swatch Thumbnail */}
                    <div
                      className="w-8 h-8 rounded-[5px] border border-[#232834] p-1 flex flex-col justify-between shrink-0 mt-0.5"
                      style={{ backgroundColor: t.bg }}
                    >
                      <div className="flex gap-0.5">
                        <span className="h-1 flex-1 rounded-full" style={{ backgroundColor: t.tokens.keyword }} />
                        <span className="h-1 flex-1 rounded-full" style={{ backgroundColor: t.tokens.func }} />
                      </div>
                      <div className="flex gap-0.5">
                        <span className="h-1 flex-1 rounded-full" style={{ backgroundColor: t.tokens.string }} />
                        <span className="h-1 flex-1 rounded-full" style={{ backgroundColor: t.accent }} />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[12px] font-semibold text-[#f0f2f5] truncate">
                          {t.label}
                        </span>
                        {isActive && (
                          <span className="px-1.5 py-0.2 rounded bg-[#F2B441]/15 text-[#F2B441] text-[9.5px] font-semibold shrink-0">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8b949e] line-clamp-1">{t.description}</p>
                      <div className="flex items-center gap-2 text-[10px] text-[#8b949e] mt-0.5">
                        <span className="truncate">{t.publisher}</span>
                        <span>•</span>
                        <span>{t.downloads}</span>
                        <span className="inline-flex items-center gap-0.5 text-[#F2B441]">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          {t.rating}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-1.5 pt-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="px-1.5 py-0.5 rounded bg-[#181c24] text-[10px] text-[#8b949e]">
                      {t.category}
                    </span>

                    <div className="flex items-center gap-1">
                      {!isInstalled ? (
                        <>
                          <button
                            type="button"
                            onClick={() => installTheme(t.id, false)}
                            className="px-2 py-0.5 rounded bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[10.5px] text-[#f0f2f5]"
                          >
                            Install
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplyTheme(t)}
                            className="px-2 py-0.5 rounded bg-[#F2B441] hover:bg-[#f5bf5b] text-[10.5px] font-semibold text-[#0a0c10]"
                          >
                            Install &amp; Use
                          </button>
                        </>
                      ) : isActive ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#72D690]/15 text-[#72D690] text-[10.5px] font-medium">
                          <Check className="w-3 h-3" /> In Use
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApplyTheme(t)}
                            className="px-2 py-0.5 rounded bg-[#F2B441] hover:bg-[#f5bf5b] text-[10.5px] font-semibold text-[#0a0c10]"
                          >
                            Set Color Theme
                          </button>
                          {t.id !== "courcelink-dark" && (
                            <button
                              type="button"
                              onClick={() => uninstallTheme(t.id)}
                              title="Uninstall theme extension"
                              className="p-1 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#FF7A8A]"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Language Extensions & Workspace Tools */}
        {filteredRuntimes.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[#232834]">
            <div className="px-1 text-[10px] font-semibold uppercase tracking-wider text-[#8b949e] flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#F2B441]" />
              Language Packs &amp; Runtimes ({filteredRuntimes.length})
            </div>

            {filteredRuntimes.map((spec) => (
              <div key={spec.language_id} className="p-2 rounded-[6px] bg-[#0a0c10] border border-[#232834]">
                <div className="flex items-center justify-between text-[12px] font-medium text-[#f0f2f5]">
                  <span>{spec.display_name}</span>
                  <span
                    className="font-mono text-[10px]"
                    style={{ color: getExtColor(spec.supported_extensions[0] || ".txt") }}
                  >
                    {getExtLabel(spec.supported_extensions[0] || ".txt")}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono text-[10px] text-[#8b949e] mt-0.5">
                  <span>{spec.runtime_id}</span>
                  <span className="text-[#72D690]">Installed</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {filteredThemes.length === 0 && filteredRuntimes.length === 0 && (
          <div className="px-3 py-6 text-center text-[12px] text-[#8b949e]">
            No matching themes or extensions found.
          </div>
        )}
      </div>

      {/* Bottom Workspace Sync / Export Footer */}
      <div className="p-2.5 border-t border-[#232834] space-y-1.5 shrink-0">
        {workspaceMode === "cloud" && activeProject && (
          <button
            type="button"
            onClick={() => void syncWithCloud(false)}
            className="w-full py-1.5 px-2.5 rounded-[5px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[11.5px] text-[#f0f2f5] flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3 h-3" /> Sync with Cloud
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            void exportWorkspaceAsZip(activeProject?.name || localFolderName || "workspace", files)
          }
          className="w-full py-1.5 px-2.5 rounded-[5px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[11.5px] text-[#f0f2f5] flex items-center justify-center gap-1.5"
        >
          <Download className="w-3 h-3" /> Export Workspace ZIP
        </button>
        <div className="text-[10.5px] text-[#8b949e] flex items-center gap-1.5 pt-0.5">
          <Cloud className="w-3 h-3 text-[#6FA8FF]" />
          Storage: {workspaceMode === "local" ? "Local Folder" : "Cloud"}
        </div>
      </div>
    </div>
  );
}
