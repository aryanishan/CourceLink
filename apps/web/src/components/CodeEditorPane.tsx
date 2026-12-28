"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  AlignLeft,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  BookmarkPlus,
  Braces,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  FileCode2,
  FolderOutput,
  HelpCircle,
  Lightbulb,
  Map as MapIcon,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Scissors,
  Share2,
  Sparkles,
  Square,
  Terminal as TerminalIcon,
  Wand2,
  WrapText,
  X,
} from "lucide-react";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { NotebookEditorPane } from "@/components/NotebookEditorPane";
import { extractCodeOutline, type OutlineSymbol } from "@/lib/codeOutline";
import { editorBridge } from "@/lib/editorBridge";
import { registerMonacoTheme } from "@/lib/editorThemes";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtLabel } from "@/lib/mockData";
import { useIdeStore } from "@/store/useIdeStore";

export function CodeEditorPane() {
  const {
    activeMode,
    files,
    openTabs,
    activeFilePath,
    selectFile,
    closeTab,
    createFile,
    updateFileContent,
    saveFile,
    runActiveFile,
    runSelectedCode,
    startLiveServer,
    stopLiveServer,
    openLiveServerInBrowser,
    liveServerActive,
    debugActiveFile,
    debugPaused,
    debugActiveLine,
    debugStepIndex,
    debugSteps,
    debugContinue,
    debugStepOver,
    debugStepInto,
    debugStepOut,
    debugRestart,
    stopExecution,
    setIdeNotice,
    sqlContent,
    setSqlContent,
    runSqlQuery,
    sqlSchema,
    saveCurrentSqlQuery,
    activeChallenge,
    selectChallenge,
    cursorPosition,
    setCursorPosition,
    breakpoints,
    breakpointsDisabled,
    toggleBreakpoint,
    wordWrap,
    setWordWrap,
    minimapEnabled,
    setMinimapEnabled,
    columnSelection,
    ctrlClickMultiCursor,
    editorSplitRight,
    setEditorSplitRight,
    activeEditorGroup,
    setActiveEditorGroup,
    splitTabs,
    splitActiveFilePath,
    splitRatio,
    setSplitRatio,
    selectSplitFile,
    closeSplitTab,
    openFileInGroup,
    reorderTab,
    setActivityView,
    setCommandPaletteOpen,
    editorSettings,
  } = useIdeStore();

  const [showHintIdx, setShowHintIdx] = useState(0);
  const [savingQueryName, setSavingQueryName] = useState(false);
  const [queryName, setQueryName] = useState("");
  const [addingTabFile, setAddingTabFile] = useState(false);
  const [newTabFilename, setNewTabFilename] = useState("");
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [dragOverZone, setDragOverZone] = useState<"group1" | "group2" | "split-right-edge" | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    selectedText: string;
    wordAtCursor: string;
    lineNumber: number;
  } | null>(null);
  const [openSubmenu, setOpenSubmenu] = useState<"peek" | "refactor" | "share" | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const completionDisposableRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const monacoRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const editorRef = useRef<any>(null);
  const decorationsRef = useRef<string[]>([]);

  const activeFile = files.find((f) => f.path === activeFilePath) || null;
  const detected = activeFile
    ? detectLanguageClient(
        activeFile.path,
        files.map((f) => f.path)
      )
    : null;

  const isSqlFile =
    detected?.language.language_id === "sql" || (activeMode === "sql" && !activeFile);
  const editorLanguage = isSqlFile ? "sql" : detected?.language.editor_mode || "plaintext";
  const editorValue = activeFile ? activeFile.content : activeMode === "sql" ? sqlContent : "";
  const activeBreakpoints = activeFilePath ? breakpoints[activeFilePath] || [] : [];
  const editorModelPath = activeFile
    ? activeFile.path
    : isSqlFile
    ? "__sql_scratch__.sql"
    : "__empty__";

  // Update breakpoint & active debug line decorations
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const decs: {
      range: unknown;
      options: Record<string, unknown>;
    }[] = [];

    if (!isSqlFile) {
      activeBreakpoints.forEach((ln) => {
        decs.push({
          range: new monaco.Range(ln, 1, ln, 1),
          options: {
            isWholeLine: false,
            glyphMarginClassName: breakpointsDisabled
              ? "courcelink-bp-dot-disabled"
              : "courcelink-bp-dot",
            glyphMarginHoverMessage: {
              value: `Breakpoint on line ${ln} (click to remove)`,
            },
          },
        });
      });
    }

    if (debugActiveLine && debugActiveLine > 0) {
      decs.push({
        range: new monaco.Range(debugActiveLine, 1, debugActiveLine, 1),
        options: {
          isWholeLine: true,
          className: "courcelink-debug-line",
          glyphMarginClassName: "courcelink-debug-arrow",
          glyphMarginHoverMessage: {
            value: `Executing line ${debugActiveLine}`,
          },
        },
      });
      editor.revealLineInCenter(debugActiveLine);
    }

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, decs);
  }, [activeBreakpoints, breakpointsDisabled, debugActiveLine, isSqlFile, activeFilePath]);

  // Register SQL autocomplete
  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco) return;
    if (completionDisposableRef.current) {
      completionDisposableRef.current.dispose();
    }
    completionDisposableRef.current = monaco.languages.registerCompletionItemProvider("sql", {
      provideCompletionItems: () => {
        const suggestions = sqlSchema.flatMap((tbl) => [
          {
            label: tbl.table_name,
            kind: monaco.languages.CompletionItemKind.Struct,
            insertText: tbl.table_name,
            detail: `Table (${tbl.row_count} rows)`,
          },
          ...tbl.columns.map((col) => ({
            label: `${tbl.table_name}.${col.name}`,
            kind: monaco.languages.CompletionItemKind.Field,
            insertText: col.name,
            detail: `${tbl.table_name}.${col.name} (${col.type})`,
          })),
        ]);
        return { suggestions };
      },
    });
    return () => {
      if (completionDisposableRef.current) {
        completionDisposableRef.current.dispose();
      }
    };
  }, [sqlSchema]);

  const [debouncedSymbols, setDebouncedSymbols] = useState<OutlineSymbol[]>([]);
  const cursorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const monaco = monacoRef.current;
    if (monaco) {
      registerMonacoTheme(monaco, editorSettings.theme);
      monaco.editor.setTheme(editorSettings.theme);
    }
  }, [editorSettings.theme]);

  useEffect(() => {
    if (!activeFile) {
      setDebouncedSymbols([]);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSymbols(extractCodeOutline(activeFile.path, activeFile.content));
    }, 350);
    return () => clearTimeout(timer);
  }, [activeFile?.path, activeFile?.content]);

  // O(log S) binary search for symbol at cursor line
  const currentSymbol = useMemo(() => {
    const len = debouncedSymbols.length;
    if (!len) return null;
    let lo = 0;
    let hi = len - 1;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (debouncedSymbols[mid].line <= cursorPosition.line) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans >= 0 ? debouncedSymbols[ans] : null;
  }, [debouncedSymbols, cursorPosition.line]);

  useEffect(() => {
    return () => {
      if (cursorTimerRef.current) clearTimeout(cursorTimerRef.current);
      editorBridge.unregister();
    };
  }, []);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editorBridge.register(editor, monaco);

    const activeThemeId = useIdeStore.getState().editorSettings.theme;
    registerMonacoTheme(monaco, activeThemeId);
    monaco.editor.setTheme(activeThemeId);

    editor.onDidChangeCursorPosition((e) => {
      const pos = { line: e.position.lineNumber, column: e.position.column };
      const p = useIdeStore.getState().activeFilePath;
      if (p) editorBridge.recordLocation({ path: p, ...pos });
      if (cursorTimerRef.current) clearTimeout(cursorTimerRef.current);
      cursorTimerRef.current = setTimeout(() => {
        setCursorPosition(pos);
      }, 60);
    });

    editor.onMouseDown((e) => {
      if (
        e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
        e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS
      ) {
        const line = e.target.position?.lineNumber;
        const path = useIdeStore.getState().activeFilePath;
        if (line && path) {
          toggleBreakpoint(path, line);
        }
      }
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (useIdeStore.getState().editorSettings.formatOnSave) {
        void editor.getAction("editor.action.formatDocument")?.run().finally(() => {
          void saveFile();
        });
      } else {
        void saveFile();
      }
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      const st = useIdeStore.getState();
      if (st.activeMode === "sql") {
        void runSqlQuery();
      } else {
        void runActiveFile();
      }
    });
    editor.addCommand(monaco.KeyCode.F5, () => {
      const st = useIdeStore.getState();
      if (st.debugPaused) debugContinue();
      else void debugActiveFile();
    });
    editor.addCommand(monaco.KeyCode.F10, () => {
      if (useIdeStore.getState().debugPaused) debugStepOver();
    });
    editor.addCommand(monaco.KeyCode.F11, () => {
      if (useIdeStore.getState().debugPaused) debugStepInto();
    });
    editor.addCommand(monaco.KeyMod.Shift | monaco.KeyCode.F11, () => {
      if (useIdeStore.getState().debugPaused) debugStepOut();
    });
    editor.addCommand(monaco.KeyCode.F9, () => {
      const st = useIdeStore.getState();
      if (st.activeFilePath) toggleBreakpoint(st.activeFilePath, st.cursorPosition.line);
    });
  };

  useEffect(() => {
    if (!contextMenu) {
      setOpenSubmenu(null);
      return;
    }
    const close = () => setContextMenu(null);
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onEsc);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onEsc);
      window.removeEventListener("resize", close);
    };
  }, [contextMenu]);

  const handleGoToDefinition = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const beforePos = editor.getPosition?.();
    const model = editor.getModel?.();
    const word = beforePos && model ? model.getWordAtPosition(beforePos)?.word || "" : "";

    // First try native Monaco provider (works for JS/TS/CSS/HTML)
    const action = editor.getAction("editor.action.revealDefinition");
    if (action) {
      void Promise.resolve(action.run()).finally(() => {
        const afterPos = editor.getPosition?.();
        const moved =
          beforePos &&
          afterPos &&
          (afterPos.lineNumber !== beforePos.lineNumber || afterPos.column !== beforePos.column);
        if (!moved && word) {
          jumpToSymbolInWorkspace(word);
        }
      });
    } else if (word) {
      jumpToSymbolInWorkspace(word);
    }
  };

  const jumpToSymbolInWorkspace = (symbol: string) => {
    if (!symbol) return;
    const escaped = symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const defRe = new RegExp(
      `(?:^|\\s)(?:def|class|struct|enum|interface|type|func|fn|function|const|let|var|void|int|long|double|float|bool|string|auto|public|private|protected)\\s+(?:[A-Za-z0-9_:*&<>]+\\s+)?${escaped}\\b`,
      "m"
    );
    const searchOrder = [
      ...(activeFile ? [activeFile] : []),
      ...files.filter((f) => f.path !== activeFilePath),
    ];
    for (const f of searchOrder) {
      const m = defRe.exec(f.content);
      if (m && m.index !== undefined) {
        const line = f.content.slice(0, m.index).split("\n").length;
        if (f.path !== activeFilePath) {
          selectFile(f.path);
          setTimeout(() => editorBridge.revealLine(line, 1), 60);
        } else {
          editorBridge.revealLine(line, 1);
        }
        return;
      }
    }
    setIdeNotice(`No definition found for "${symbol}".`);
  };

  const handleRenameOrChangeAll = () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (editorLanguage === "javascript" || editorLanguage === "typescript") {
      editorBridge.runAction("editor.action.rename");
    } else {
      editorBridge.runAction("editor.action.changeAll");
    }
  };

  const isWebFile = Boolean(activeFile && /\.(html?|css)$/i.test(activeFile.path));
  const activeExtBadge = activeFile?.path.includes(".")
    ? activeFile.path.slice(activeFile.path.lastIndexOf(".")).toLowerCase()
    : "";

  const openEditorContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const editor = editorRef.current;
    const pos = editor?.getPosition?.();
    const model = editor?.getModel?.();
    const selText = editorBridge.getSelectedText();
    const word = pos && model ? model.getWordAtPosition(pos)?.word || "" : "";
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const menuWidth = 250;
    const menuHeight = isWebFile ? 470 : 420;
    setContextMenu({
      x: Math.min(e.clientX, Math.max(12, vw - menuWidth - 16)),
      y: Math.min(e.clientY, Math.max(12, vh - menuHeight - 16)),
      selectedText: selText,
      wordAtCursor: word,
      lineNumber: pos?.lineNumber || cursorPosition.line || 1,
    });
    setOpenSubmenu(null);
  };

  const handleCreateTabFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTabFilename.trim()) {
      setAddingTabFile(false);
      return;
    }
    await createFile(newTabFilename.trim());
    setNewTabFilename("");
    setAddingTabFile(false);
  };

  const resolvedSplitPath =
    (splitActiveFilePath && files.some((f) => f.path === splitActiveFilePath) ? splitActiveFilePath : null) ||
    splitTabs.find((p) => files.some((f) => f.path === p)) ||
    files.find((f) => f.path !== activeFilePath)?.path ||
    activeFile?.path ||
    null;

  const secondSplitFile =
    editorSplitRight && resolvedSplitPath
      ? files.find((f) => f.path === resolvedSplitPath) || activeFile
      : null;

  const handleStartSplitResize = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const container = splitContainerRef.current;
    if (!container) return;
    setIsDraggingSplit(true);

    const onMove = (ev: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(pct);
    };

    const onUp = () => {
      setIsDraggingSplit(false);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const extractDraggedFile = (
    e: React.DragEvent
  ): { path: string; sourceGroup?: 1 | 2 } | null => {
    const rawJson = e.dataTransfer.getData("application/x-courcelink-file");
    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson) as { path?: string; sourceGroup?: 1 | 2 };
        if (parsed.path && files.some((f) => f.path === parsed.path)) {
          return { path: parsed.path, sourceGroup: parsed.sourceGroup };
        }
      } catch {
        // ignore invalid json
      }
    }
    const plain = e.dataTransfer.getData("text/plain").trim();
    if (plain && files.some((f) => f.path === plain)) {
      return { path: plain };
    }
    return null;
  };

  const isCourceLinkFileDrag = (e: React.DragEvent) =>
    e.dataTransfer.types.includes("application/x-courcelink-file") ||
    e.dataTransfer.types.includes("text/plain");

  return (
    <div ref={splitContainerRef} className="flex-1 flex flex-row min-w-0 min-h-0 bg-[#0a0c10] relative">
      {isDraggingSplit && <div className="fixed inset-0 z-40 cursor-col-resize" />}
      <style>{`
        .courcelink-bp-dot {
          background: #FF7A8A;
          border-radius: 9999px;
          width: 9px !important;
          height: 9px !important;
          margin-left: 5px;
          margin-top: 5px;
        }
        .courcelink-bp-dot-disabled {
          border: 2px solid #8b949e;
          border-radius: 9999px;
          width: 9px !important;
          height: 9px !important;
          margin-left: 5px;
          margin-top: 5px;
        }
        .courcelink-debug-line {
          background: rgba(242, 180, 65, 0.18) !important;
          border-left: 2px solid #F2B441;
        }
        .courcelink-debug-arrow {
          background: #F2B441;
          clip-path: polygon(0 20%, 60% 20%, 60% 0, 100% 50%, 60% 100%, 60% 80%, 0 80%);
          width: 11px !important;
          height: 11px !important;
          margin-left: 4px;
          margin-top: 4px;
        }
      `}</style>

      {/* Left / Primary Editor Group */}
      <div
        onMouseDown={() => {
          if (editorSplitRight && activeEditorGroup !== 1) setActiveEditorGroup(1);
        }}
        onDragOver={(e) => {
          if (!isCourceLinkFileDrag(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          if (!editorSplitRight) {
            const rect = e.currentTarget.getBoundingClientRect();
            const isRightEdge = e.clientX > rect.left + rect.width * 0.65;
            setDragOverZone(isRightEdge ? "split-right-edge" : "group1");
          } else {
            setDragOverZone("group1");
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setDragOverZone(null);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          const zone = dragOverZone;
          setDragOverZone(null);
          const payload = extractDraggedFile(e);
          if (!payload) return;
          if (!editorSplitRight && zone === "split-right-edge") {
            openFileInGroup(payload.path, 2);
          } else {
            openFileInGroup(payload.path, 1);
          }
        }}
        style={editorSplitRight ? { width: `${splitRatio}%` } : undefined}
        className={`${editorSplitRight ? "shrink-0" : "flex-1"} flex flex-col min-w-0 min-h-0 relative`}
      >
      {dragOverZone === "group1" && (
        <div className="pointer-events-none absolute inset-0 z-30 border-2 border-dashed border-[#F2B441] bg-[#F2B441]/10 flex items-center justify-center">
          <span className="px-3 py-1.5 rounded-[6px] bg-[#11141a]/95 border border-[#F2B441] text-[12px] font-medium text-[#F2B441]">
            Drop to open in Left Editor
          </span>
        </div>
      )}
      {dragOverZone === "split-right-edge" && !editorSplitRight && (
        <div className="pointer-events-none absolute top-0 bottom-0 right-0 w-[35%] z-30 border-2 border-dashed border-[#F2B441] bg-[#F2B441]/15 flex items-center justify-center">
          <span className="px-3 py-1.5 rounded-[6px] bg-[#11141a]/95 border border-[#F2B441] text-[12px] font-medium text-[#F2B441]">
            Drop to Open Split Right
          </span>
        </div>
      )}
      {/* Unified 40px Tab Bar */}
      <div className="h-[40px] bg-[#11141a] border-b border-[#232834] flex items-center justify-between select-none shrink-0">
        <div className="flex items-center h-full overflow-x-auto">
          {openTabs.map((tabPath) => {
            const f = files.find((x) => x.path === tabPath);
            const active = tabPath === activeFilePath;
            const tabName = tabPath.split("/").pop() || tabPath;
            return (
              <div
                key={tabPath}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.setData(
                    "application/x-courcelink-file",
                    JSON.stringify({ path: tabPath, sourceGroup: 1 })
                  );
                  e.dataTransfer.setData("text/plain", tabPath);
                  e.dataTransfer.effectAllowed = "copyMove";
                }}
                onDragOver={(e) => {
                  if (!isCourceLinkFileDrag(e)) return;
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverZone(null);
                  const payload = extractDraggedFile(e);
                  if (!payload) return;
                  if (payload.sourceGroup === 1) {
                    reorderTab(1, payload.path, tabPath);
                  } else {
                    openFileInGroup(payload.path, 1);
                  }
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  selectFile(tabPath, 1);
                }}
                className={`group h-full px-3.5 flex items-center gap-2 border-r border-[#232834] text-[13px] font-mono cursor-pointer shrink-0 relative transition ${
                  active
                    ? "bg-[#0a0c10] text-[#f0f2f5]"
                    : "bg-[#11141a] text-[#8b949e] hover:text-[#f0f2f5]"
                }`}
              >
                {active && (
                  <span
                    className={`absolute top-0 left-0 right-0 h-[2px] ${
                      !editorSplitRight || activeEditorGroup === 1 ? "bg-[#F2B441]" : "bg-[#F2B441]/40"
                    }`}
                  />
                )}
                <FileTypeIcon filename={tabName} />
                <span>{tabName}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tabPath);
                  }}
                  className="w-4 h-4 rounded flex items-center justify-center hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
                  title="Close tab"
                >
                  {f?.dirty ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F2B441] group-hover:hidden" />
                      <X className="w-3 h-3 hidden group-hover:block" />
                    </>
                  ) : (
                    <X className="w-3 h-3" />
                  )}
                </button>
              </div>
            );
          })}

          {addingTabFile ? (
            <form onSubmit={handleCreateTabFile} className="px-2">
              <input
                type="text"
                autoFocus
                value={newTabFilename}
                onChange={(e) => setNewTabFilename(e.target.value)}
                onBlur={() => {
                  setAddingTabFile(false);
                  setNewTabFilename("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setAddingTabFile(false);
                    setNewTabFilename("");
                  }
                }}
                placeholder="name.ext"
                className="w-28 px-2 py-1 rounded-[6px] bg-[#0a0c10] border border-[#F2B441] font-mono text-[12px] text-[#f0f2f5] focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingTabFile(true)}
              title="New file by extension"
              className="mx-1.5 p-1 rounded-[6px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Floating VS Code Interactive Debug Toolbar when Paused Line-by-Line */}
        {debugPaused && (
          <div className="mx-2 px-2 py-1 rounded-[6px] bg-[#181c24] border border-[#F2B441]/50 flex items-center gap-1 shrink-0">
            <span className="text-[11px] font-mono text-[#F2B441] pr-1.5 border-r border-[#232834]">
              Line {debugActiveLine} ({debugStepIndex + 1}/{debugSteps.length})
            </span>
            <button
              type="button"
              onClick={debugContinue}
              title="Continue (F5)"
              className="p-1 rounded hover:bg-[#232834] text-[#72D690]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
            </button>
            <button
              type="button"
              onClick={debugStepOver}
              title="Step Over (F10)"
              className="p-1 rounded hover:bg-[#232834] text-[#6FA8FF]"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={debugStepInto}
              title="Step Into (F11)"
              className="p-1 rounded hover:bg-[#232834] text-[#6FA8FF]"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={debugStepOut}
              title="Step Out (Shift+F11)"
              className="p-1 rounded hover:bg-[#232834] text-[#6FA8FF]"
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void debugRestart()}
              title="Restart Debugging (Ctrl+Shift+F5)"
              className="p-1 rounded hover:bg-[#232834] text-[#F2B441]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void stopExecution()}
              title="Stop Debugging (Shift+F5)"
              className="p-1 rounded hover:bg-[#232834] text-[#FF7A8A]"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          </div>
        )}

        {isSqlFile && (
          <div className="px-2 flex items-center gap-2 shrink-0">
            {savingQueryName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveCurrentSqlQuery(queryName);
                  setQueryName("");
                  setSavingQueryName(false);
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  autoFocus
                  value={queryName}
                  onChange={(e) => setQueryName(e.target.value)}
                  placeholder="Query name..."
                  className="px-2 py-0.5 rounded-[6px] bg-[#0a0c10] border border-[#F2B441] text-[12px] text-[#f0f2f5] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2.5 py-0.5 rounded-[6px] bg-[#F2B441] text-[#0a0c10] text-[11px] font-semibold"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSavingQueryName(true)}
                className="px-2.5 py-1 rounded-[6px] hover:bg-[#181c24] text-[12px] text-[#8b949e] hover:text-[#f0f2f5] flex items-center gap-1"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Save Query
              </button>
            )}
          </div>
        )}

        {/* VS Code Tab Bar Right Editor Actions */}
        {(activeFile || isSqlFile) && !editorSplitRight && (
          <div className="px-2 flex items-center gap-0.5 border-l border-[#232834] shrink-0">
            <button
              type="button"
              onClick={() => editorBridge.runAction("editor.action.formatDocument")}
              title="Format Document (Shift+Alt+F)"
              className="p-1.5 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWordWrap(!wordWrap)}
              title={`Toggle Word Wrap (Alt+Z)`}
              className={`p-1.5 rounded-[5px] hover:bg-[#181c24] ${
                wordWrap ? "text-[#F2B441] bg-[#181c24]" : "text-[#8b949e] hover:text-[#f0f2f5]"
              }`}
            >
              <WrapText className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMinimapEnabled(!minimapEnabled)}
              title="Toggle Minimap"
              className={`p-1.5 rounded-[5px] hover:bg-[#181c24] ${
                minimapEnabled ? "text-[#F2B441] bg-[#181c24]" : "text-[#8b949e] hover:text-[#f0f2f5]"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditorSplitRight(!editorSplitRight)}
              title="Split Editor Right"
              className={`p-1.5 rounded-[5px] hover:bg-[#181c24] ${
                editorSplitRight ? "text-[#F2B441] bg-[#181c24]" : "text-[#8b949e] hover:text-[#f0f2f5]"
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* VS Code Breadcrumbs Bar */}
      {activeFile && (
        <div className="h-[24px] px-3 bg-[#0a0c10] border-b border-[#232834]/70 flex items-center gap-1 text-[11.5px] text-[#8b949e] overflow-x-auto select-none shrink-0">
          {activeFile.path.split("/").map((segment, idx, arr) => {
            const isLast = idx === arr.length - 1;
            return (
              <React.Fragment key={`${segment}-${idx}`}>
                {idx > 0 && <ChevronRight className="w-3 h-3 text-[#8b949e]/60 shrink-0" />}
                <button
                  type="button"
                  onClick={() => {
                    if (!isLast) setActivityView("explorer");
                    else setCommandPaletteOpen(true);
                  }}
                  className={`flex items-center gap-1 px-1 rounded hover:bg-[#181c24] hover:text-[#f0f2f5] shrink-0 ${
                    isLast ? "text-[#f0f2f5] font-medium" : ""
                  }`}
                >
                  {isLast && <FileTypeIcon filename={segment} className="w-3.5 h-3.5" />}
                  <span>{segment}</span>
                </button>
              </React.Fragment>
            );
          })}
          {currentSymbol && (
            <>
              <ChevronRight className="w-3 h-3 text-[#8b949e]/60 shrink-0" />
              <button
                type="button"
                onClick={() => editorBridge.revealLine(currentSymbol.line, 1)}
                className="flex items-center gap-1 px-1 rounded hover:bg-[#181c24] text-[#F2B441] font-mono shrink-0"
                title={`Jump to ${currentSymbol.name} (line ${currentSymbol.line})`}
              >
                <Braces className="w-3 h-3 shrink-0" />
                <span>{currentSymbol.name}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Active SQL Challenge Banner (shown only when a challenge is active) */}
      {isSqlFile && activeChallenge && (
        <div className="bg-[#11141a] border-b border-[#232834] px-4 py-2.5 space-y-1.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-[4px] bg-[#181c24] text-[#F2B441] text-[10px] font-semibold uppercase">
                  {activeChallenge.difficulty}
                </span>
                <span className="text-[11px] text-[#8b949e]">{activeChallenge.topic}</span>
                <h3 className="text-[13px] font-semibold text-[#f0f2f5]">{activeChallenge.title}</h3>
              </div>
              <p className="text-[12px] text-[#8b949e] leading-relaxed">
                {activeChallenge.prompt_markdown}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void selectChallenge(null)}
              className="p-1 rounded hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
              title="Exit challenge mode"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {activeChallenge.hints && activeChallenge.hints.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setShowHintIdx((prev) => (prev < activeChallenge.hints.length ? prev + 1 : 0))
                }
                className="inline-flex items-center gap-1 text-[11px] text-[#F2B441] hover:underline"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHintIdx === 0
                  ? "Show Hint"
                  : showHintIdx < activeChallenge.hints.length
                  ? "Next Hint"
                  : "Hide Hints"}
              </button>
              {showHintIdx > 0 && (
                <span className="text-[11px] text-[#f0f2f5] flex items-center gap-1">
                  <HelpCircle className="w-3 h-3 text-[#F2B441] shrink-0" />
                  {activeChallenge.hints[showHintIdx - 1]}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Monaco Editor (Left / Primary Group) */}
      <div className={`flex-1 min-h-0 flex relative overflow-hidden ${editorSettings.fontItalic ? "italic" : ""}`}>
        <div className="flex-1 min-w-0 min-h-0 relative">
          {!activeFile && !isSqlFile ? (
            <div className="h-full flex flex-col items-center justify-center text-[#8b949e] select-none space-y-2 p-6 text-center">
              <p className="text-[14px] font-medium text-[#f0f2f5]">No file open</p>
              <p className="text-[12px] max-w-sm">
                Select a file from Explorer or click <strong>+</strong> to create a file by extension ({getExtLabel(".py")}, .cpp, .java, .sql).
              </p>
            </div>
          ) : activeFile && detected?.language.language_id === "jupyter" ? (
            <div className="absolute inset-0">
              <NotebookEditorPane file={activeFile} />
            </div>
          ) : (
            <div
              className="absolute inset-0"
              onContextMenu={openEditorContextMenu}
            >
              <Editor
                path={editorModelPath}
                height="100%"
                theme={editorSettings.theme}
                language={editorLanguage}
                value={editorValue}
                onMount={handleMount}
                onChange={(val) => {
                  const next = val ?? "";
                  if (activeFile) {
                    const st = useIdeStore.getState();
                    if (st.activeFilePath !== activeFile.path) return;
                    const stored = st.files.find((f) => f.path === activeFile.path)?.content ?? "";
                    if (next === stored) return;
                    updateFileContent(activeFile.path, next);
                    if (isSqlFile) setSqlContent(next);
                    const pos = editorRef.current?.getPosition?.();
                    if (pos) {
                      editorBridge.recordEditLocation({
                        path: activeFile.path,
                        line: pos.lineNumber,
                        column: pos.column,
                      });
                    }
                  } else if (isSqlFile) {
                    setSqlContent(next);
                  }
                }}
                options={{
                  contextmenu: false,
                  fontSize: editorSettings.fontSize,
                  lineHeight: editorSettings.lineHeight,
                  fontFamily: editorSettings.fontFamily,
                  fontWeight: editorSettings.fontWeight,
                  fontLigatures: editorSettings.fontLigatures,
                  minimap: { enabled: minimapEnabled },
                  glyphMargin: true,
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: editorSettings.tabSize,
                  insertSpaces: editorSettings.insertSpaces,
                  lineNumbers: editorSettings.lineNumbers,
                  cursorStyle: editorSettings.cursorStyle,
                  cursorBlinking: editorSettings.cursorBlinking,
                  renderWhitespace: editorSettings.renderWhitespace,
                  bracketPairColorization: { enabled: editorSettings.bracketPairColorization },
                  autoClosingBrackets: editorSettings.autoClosingBrackets,
                  smoothScrolling: editorSettings.smoothScrolling,
                  wordWrap: wordWrap ? "on" : "off",
                  columnSelection,
                  multiCursorModifier: ctrlClickMultiCursor ? "ctrlCmd" : "alt",
                  renderLineHighlight: "line",
                  padding: { top: 12 },
                  overviewRulerBorder: false,
                }}
              />
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Draggable Vertical Splitter + Right Editor Group (VS Code Split Screen) */}
      {editorSplitRight && (
        <>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize split editor panes"
            onMouseDown={handleStartSplitResize}
            onDoubleClick={() => setSplitRatio(50)}
            title="Drag to resize split panes (double-click to reset 50/50)"
            className={`w-[5px] shrink-0 cursor-col-resize relative group flex items-center justify-center border-l border-[#232834] transition-colors ${
              isDraggingSplit ? "bg-[#F2B441]/50" : "bg-[#0a0c10] hover:bg-[#F2B441]/40"
            }`}
          >
            <div className="w-[1px] h-10 bg-[#343b55] group-hover:bg-[#F2B441] transition-colors" />
          </div>

          <div
            onMouseDown={() => {
              if (activeEditorGroup !== 2) setActiveEditorGroup(2);
            }}
            onDragOver={(e) => {
              if (!isCourceLinkFileDrag(e)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
              setDragOverZone("group2");
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDragOverZone(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverZone(null);
              const payload = extractDraggedFile(e);
              if (!payload) return;
              openFileInGroup(payload.path, 2);
            }}
            style={{ width: `calc(${100 - splitRatio}% - 5px)` }}
            className="shrink-0 flex flex-col min-w-0 min-h-0 bg-[#0a0c10] relative"
          >
            {dragOverZone === "group2" && (
              <div className="pointer-events-none absolute inset-0 z-30 border-2 border-dashed border-[#F2B441] bg-[#F2B441]/10 flex items-center justify-center">
                <span className="px-3 py-1.5 rounded-[6px] bg-[#11141a]/95 border border-[#F2B441] text-[12px] font-medium text-[#F2B441]">
                  Drop to open in Right Split (keeps existing tabs)
                </span>
              </div>
            )}
            {/* Right Group 40px Tab Bar */}
            <div className="h-[40px] bg-[#11141a] border-b border-[#232834] flex items-center justify-between select-none shrink-0">
              <div className="flex items-center h-full overflow-x-auto min-w-0">
                {(splitTabs.length > 0 ? splitTabs : secondSplitFile ? [secondSplitFile.path] : []).map((tabPath) => {
                  const f = files.find((x) => x.path === tabPath);
                  const active = tabPath === secondSplitFile?.path;
                  const tabName = tabPath.split("/").pop() || tabPath;
                  return (
                    <div
                      key={tabPath}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation();
                        e.dataTransfer.setData(
                          "application/x-courcelink-file",
                          JSON.stringify({ path: tabPath, sourceGroup: 2 })
                        );
                        e.dataTransfer.setData("text/plain", tabPath);
                        e.dataTransfer.effectAllowed = "copyMove";
                      }}
                      onDragOver={(e) => {
                        if (!isCourceLinkFileDrag(e)) return;
                        e.preventDefault();
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverZone(null);
                        const payload = extractDraggedFile(e);
                        if (!payload) return;
                        if (payload.sourceGroup === 2) {
                          reorderTab(2, payload.path, tabPath);
                        } else {
                          openFileInGroup(payload.path, 2);
                        }
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectSplitFile(tabPath);
                      }}
                      className={`group h-full px-3.5 flex items-center gap-2 border-r border-[#232834] text-[13px] font-mono cursor-pointer shrink-0 relative transition ${
                        active
                          ? "bg-[#0a0c10] text-[#f0f2f5]"
                          : "bg-[#11141a] text-[#8b949e] hover:text-[#f0f2f5]"
                      }`}
                    >
                      {active && (
                        <span
                          className={`absolute top-0 left-0 right-0 h-[2px] ${
                            activeEditorGroup === 2 ? "bg-[#F2B441]" : "bg-[#F2B441]/40"
                          }`}
                        />
                      )}
                      <FileTypeIcon filename={tabName} />
                      <span>{tabName}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeSplitTab(tabPath);
                        }}
                        className="w-4 h-4 rounded flex items-center justify-center hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
                        title="Close split tab"
                      >
                        {f?.dirty ? (
                          <>
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F2B441] group-hover:hidden" />
                            <X className="w-3 h-3 hidden group-hover:block" />
                          </>
                        ) : (
                          <X className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="px-2 flex items-center gap-0.5 border-l border-[#232834] shrink-0">
                <button
                  type="button"
                  onClick={() => setSplitRatio(50)}
                  title={`Equalize Split (${Math.round(splitRatio)}% / ${Math.round(100 - splitRatio)}%)`}
                  className="px-1.5 py-0.5 rounded-[5px] hover:bg-[#181c24] font-mono text-[10.5px] text-[#8b949e] hover:text-[#F2B441]"
                >
                  {Math.round(splitRatio)}/{Math.round(100 - splitRatio)}
                </button>
                <button
                  type="button"
                  onClick={() => setWordWrap(!wordWrap)}
                  title="Toggle Word Wrap (Alt+Z)"
                  className={`p-1.5 rounded-[5px] hover:bg-[#181c24] ${
                    wordWrap ? "text-[#F2B441] bg-[#181c24]" : "text-[#8b949e] hover:text-[#f0f2f5]"
                  }`}
                >
                  <WrapText className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMinimapEnabled(!minimapEnabled)}
                  title="Toggle Minimap"
                  className={`p-1.5 rounded-[5px] hover:bg-[#181c24] ${
                    minimapEnabled ? "text-[#F2B441] bg-[#181c24]" : "text-[#8b949e] hover:text-[#f0f2f5]"
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditorSplitRight(false)}
                  title="Close Split Group"
                  className="p-1.5 rounded-[5px] hover:bg-[#181c24] text-[#F2B441] hover:text-[#FF7A8A]"
                >
                  <Columns2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Right Group 24px Breadcrumbs */}
            {secondSplitFile && (
              <div className="h-[24px] px-3 bg-[#0a0c10] border-b border-[#232834]/70 flex items-center gap-1 text-[11.5px] text-[#8b949e] overflow-x-auto select-none shrink-0">
                {secondSplitFile.path.split("/").map((segment, idx, arr) => {
                  const isLast = idx === arr.length - 1;
                  return (
                    <React.Fragment key={`${segment}-${idx}`}>
                      {idx > 0 && <ChevronRight className="w-3 h-3 text-[#8b949e]/60 shrink-0" />}
                      <span
                        className={`flex items-center gap-1 px-1 shrink-0 ${
                          isLast ? "text-[#f0f2f5] font-medium" : ""
                        }`}
                      >
                        {isLast && <FileTypeIcon filename={segment} className="w-3.5 h-3.5" />}
                        <span>{segment}</span>
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Right Group Editor Surface */}
            <div className={`flex-1 min-h-0 relative ${editorSettings.fontItalic ? "italic" : ""}`}>
              {!secondSplitFile ? (
                <div className="h-full flex items-center justify-center text-[12px] text-[#8b949e]">
                  Select a file from Explorer to open in this group.
                </div>
              ) : detectLanguageClient(secondSplitFile.path).language.language_id === "jupyter" ? (
                <div className="absolute inset-0">
                  <NotebookEditorPane file={secondSplitFile} />
                </div>
              ) : (
                <div className="absolute inset-0" onContextMenu={openEditorContextMenu}>
                  <Editor
                    path={`split-${secondSplitFile.path}`}
                    height="100%"
                    theme={editorSettings.theme}
                    language={detectLanguageClient(secondSplitFile.path).language.editor_mode || "plaintext"}
                    value={secondSplitFile.content}
                    onMount={(ed, monaco) => {
                      registerMonacoTheme(monaco, editorSettings.theme);
                      monaco.editor.setTheme(editorSettings.theme);
                      ed.onDidFocusEditorText(() => {
                        if (useIdeStore.getState().activeEditorGroup !== 2) {
                          setActiveEditorGroup(2);
                        }
                      });
                      ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
                        void saveFile(secondSplitFile.path);
                      });
                      ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                        setActiveEditorGroup(2);
                        void runActiveFile();
                      });
                      ed.addCommand(monaco.KeyCode.F5, () => {
                        setActiveEditorGroup(2);
                        void debugActiveFile();
                      });
                    }}
                    onChange={(val) => updateFileContent(secondSplitFile.path, val ?? "")}
                    options={{
                      contextmenu: false,
                      fontSize: editorSettings.fontSize,
                      lineHeight: editorSettings.lineHeight,
                      fontFamily: editorSettings.fontFamily,
                      fontWeight: editorSettings.fontWeight,
                      fontLigatures: editorSettings.fontLigatures,
                      minimap: { enabled: false },
                      glyphMargin: true,
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      tabSize: editorSettings.tabSize,
                      insertSpaces: editorSettings.insertSpaces,
                      lineNumbers: editorSettings.lineNumbers,
                      cursorStyle: editorSettings.cursorStyle,
                      cursorBlinking: editorSettings.cursorBlinking,
                      renderWhitespace: editorSettings.renderWhitespace,
                      bracketPairColorization: { enabled: editorSettings.bracketPairColorization },
                      autoClosingBrackets: editorSettings.autoClosingBrackets,
                      smoothScrolling: editorSettings.smoothScrolling,
                      wordWrap: wordWrap ? "on" : "off",
                      renderLineHighlight: "line",
                      padding: { top: 12 },
                      overviewRulerBorder: false,
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* VS Code / CourceLink Rich Editor Right-Click Context Menu */}
      {contextMenu && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-[256px] py-1.5 bg-[#11141a] border border-[#232834] rounded-[8px] shadow-2xl text-[12.5px] text-[#f0f2f5] select-none"
        >
          <CtxItem
            label="Go to Definition"
            shortcut="F12"
            onClick={() => {
              setContextMenu(null);
              handleGoToDefinition();
            }}
          />

          <div
            className="relative"
            onMouseEnter={() => setOpenSubmenu("peek")}
            onMouseLeave={() => setOpenSubmenu(null)}
          >
            <div className="px-3 py-1.5 flex items-center justify-between hover:bg-[#1f2435] cursor-pointer">
              <span>Peek</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#8b949e]" />
            </div>
            {openSubmenu === "peek" && (
              <div className="absolute left-full top-0 ml-0.5 w-[215px] py-1 bg-[#11141a] border border-[#232834] rounded-[8px] shadow-2xl">
                <CtxItem
                  label="Peek Definition"
                  shortcut="Alt+F12"
                  onClick={() => {
                    setContextMenu(null);
                    if (!editorBridge.runAction("editor.action.peekDefinition") && contextMenu.wordAtCursor) {
                      jumpToSymbolInWorkspace(contextMenu.wordAtCursor);
                    }
                  }}
                />
                <CtxItem
                  label="Peek References"
                  shortcut="Shift+F12"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.runAction("actions.find");
                  }}
                />
                <CtxItem
                  label="Go to Symbol..."
                  shortcut="Ctrl+Shift+O"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.runAction("editor.action.quickOutline");
                  }}
                />
              </div>
            )}
          </div>

          <div className="my-1 border-t border-[#232834]" />

          <CtxItem
            label="Rename Symbol"
            shortcut="F2"
            onClick={() => {
              setContextMenu(null);
              handleRenameOrChangeAll();
            }}
          />
          <CtxItem
            label="Change All Occurrences"
            shortcut="Ctrl+F2"
            onClick={() => {
              setContextMenu(null);
              editorBridge.runAction("editor.action.changeAll");
            }}
          />
          <CtxItem
            label="Format Document"
            shortcut="Shift+Alt+F"
            icon={<Wand2 className="w-3.5 h-3.5 text-[#F2B441]" />}
            onClick={() => {
              setContextMenu(null);
              editorBridge.runAction("editor.action.formatDocument");
            }}
          />

          <div
            className="relative"
            onMouseEnter={() => setOpenSubmenu("refactor")}
            onMouseLeave={() => setOpenSubmenu(null)}
          >
            <div className="px-3 py-1.5 flex items-center justify-between hover:bg-[#1f2435] cursor-pointer">
              <span className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#8b949e]" />
                Refactor...
              </span>
              <span className="flex items-center gap-1.5 text-[#8b949e] text-[11px]">
                Ctrl+Shift+R <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </div>
            {openSubmenu === "refactor" && (
              <div className="absolute left-full top-0 ml-0.5 w-[220px] py-1 bg-[#11141a] border border-[#232834] rounded-[8px] shadow-2xl">
                <CtxItem
                  label="Toggle Line Comment"
                  shortcut="Ctrl+/"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.runAction("editor.action.commentLine");
                  }}
                />
                <CtxItem
                  label="Toggle Block Comment"
                  shortcut="Shift+Alt+A"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.runAction("editor.action.blockComment");
                  }}
                />
                <CtxItem
                  label="Duplicate Selection / Line"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.duplicateSelection();
                  }}
                />
                <CtxItem
                  label="Sort Lines Ascending"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.runAction("editor.action.sortLinesAscending");
                  }}
                />
                <CtxItem
                  label="Transform to Uppercase"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.runAction("editor.action.transformToUppercase");
                  }}
                />
                <CtxItem
                  label="Transform to Lowercase"
                  onClick={() => {
                    setContextMenu(null);
                    editorBridge.runAction("editor.action.transformToLowercase");
                  }}
                />
              </div>
            )}
          </div>

          <div
            className="relative"
            onMouseEnter={() => setOpenSubmenu("share")}
            onMouseLeave={() => setOpenSubmenu(null)}
          >
            <div className="px-3 py-1.5 flex items-center justify-between hover:bg-[#1f2435] cursor-pointer">
              <span className="flex items-center gap-2">
                <Share2 className="w-3.5 h-3.5 text-[#8b949e]" />
                Share
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[#8b949e]" />
            </div>
            {openSubmenu === "share" && (
              <div className="absolute left-full top-0 ml-0.5 w-[210px] py-1 bg-[#11141a] border border-[#232834] rounded-[8px] shadow-2xl">
                <CtxItem
                  label="Copy Relative Path"
                  icon={<FolderOutput className="w-3.5 h-3.5 text-[#8b949e]" />}
                  onClick={() => {
                    setContextMenu(null);
                    if (activeFile?.path) {
                      void navigator.clipboard?.writeText(activeFile.path);
                      setIdeNotice(`Copied path: ${activeFile.path}`);
                    }
                  }}
                />
                <CtxItem
                  label="Copy File Content"
                  icon={<Copy className="w-3.5 h-3.5 text-[#8b949e]" />}
                  onClick={() => {
                    setContextMenu(null);
                    if (activeFile) {
                      void navigator.clipboard?.writeText(activeFile.content);
                      setIdeNotice(`Copied ${activeFile.path} content.`);
                    }
                  }}
                />
                <CtxItem
                  label="Download File"
                  icon={<Download className="w-3.5 h-3.5 text-[#8b949e]" />}
                  onClick={() => {
                    setContextMenu(null);
                    if (activeFile) {
                      const blob = new Blob([activeFile.content], { type: "text/plain;charset=utf-8" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = activeFile.path.split("/").pop() || "file.txt";
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 5000);
                    }
                  }}
                />
              </div>
            )}
          </div>

          <div className="my-1 border-t border-[#232834]" />

          <CtxItem
            label="Cut"
            shortcut="Ctrl+X"
            icon={<Scissors className="w-3.5 h-3.5 text-[#8b949e]" />}
            onClick={() => {
              setContextMenu(null);
              void editorBridge.clipboardCut();
            }}
          />
          <CtxItem
            label="Copy"
            shortcut="Ctrl+C"
            icon={<Copy className="w-3.5 h-3.5 text-[#8b949e]" />}
            onClick={() => {
              setContextMenu(null);
              void editorBridge.clipboardCopy();
            }}
          />
          <CtxItem
            label="Paste"
            shortcut="Ctrl+V"
            onClick={() => {
              setContextMenu(null);
              void editorBridge.clipboardPaste();
            }}
          />

          <div className="my-1 border-t border-[#232834]" />

          {isWebFile && (
            <>
              <CtxItem
                label={liveServerActive ? "Restart Live Server" : "Open with Live Server"}
                shortcut="Alt+L Alt+O"
                accent
                icon={<Radio className="w-3.5 h-3.5 text-[#72D690]" />}
                onClick={() => {
                  setContextMenu(null);
                  startLiveServer(activeFile?.path);
                }}
              />
              <CtxItem
                label="Open Live Server in New Tab"
                icon={<FileCode2 className="w-3.5 h-3.5 text-[#6FA8FF]" />}
                onClick={() => {
                  setContextMenu(null);
                  openLiveServerInBrowser(activeFile?.path);
                }}
              />
              {liveServerActive && (
                <CtxItem
                  label="Stop Live Server"
                  icon={<Square className="w-3.5 h-3.5 text-[#FF7A8A]" />}
                  onClick={() => {
                    setContextMenu(null);
                    stopLiveServer();
                  }}
                />
              )}
              <div className="my-1 border-t border-[#232834]" />
            </>
          )}

          {!isWebFile && (
            <>
              <CtxItem
                label={activeExtBadge ? `Run ${activeExtBadge} File` : "Run File"}
                shortcut="Ctrl+Enter"
                accent
                icon={<Play className="w-3.5 h-3.5 text-[#F2B441]" />}
                onClick={() => {
                  setContextMenu(null);
                  void runActiveFile("run_extension");
                }}
              />
              <CtxItem
                label="Run Code (Detect Content)"
                onClick={() => {
                  setContextMenu(null);
                  void runActiveFile("run_code");
                }}
              />
              <CtxItem
                label="Debug Line by Line"
                shortcut="F5"
                onClick={() => {
                  setContextMenu(null);
                  void debugActiveFile();
                }}
              />
            </>
          )}

          {contextMenu.selectedText.trim() && (
            <CtxItem
              label="Run Selection in Terminal"
              icon={<TerminalIcon className="w-3.5 h-3.5 text-[#4EC9B0]" />}
              onClick={() => {
                setContextMenu(null);
                void runSelectedCode(contextMenu.selectedText);
              }}
            />
          )}

          {activeFile && (
            <CtxItem
              label="Toggle Breakpoint"
              shortcut="F9"
              onClick={() => {
                setContextMenu(null);
                toggleBreakpoint(activeFile.path, contextMenu.lineNumber);
              }}
            />
          )}

          <div className="my-1 border-t border-[#232834]" />

          <CtxItem
            label="Command Palette..."
            shortcut="Ctrl+Shift+P"
            onClick={() => {
              setContextMenu(null);
              setCommandPaletteOpen(true);
            }}
          />
        </div>
      )}
    </div>
  );
}

function CtxItem({
  label,
  shortcut,
  icon,
  accent,
  onClick,
}: {
  label: string;
  shortcut?: string;
  icon?: React.ReactNode;
  accent?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full px-3 py-1.5 flex items-center justify-between gap-4 text-left hover:bg-[#1f2435] transition-colors ${
        accent ? "font-medium text-[#F2B441]" : "text-[#e9ebf4]"
      }`}
    >
      <span className="flex items-center gap-2 truncate">
        {icon && <span className="shrink-0">{icon}</span>}
        <span className="truncate">{label}</span>
      </span>
      {shortcut && <span className="text-[11px] text-[#8b949e] shrink-0">{shortcut}</span>}
    </button>
  );
}
