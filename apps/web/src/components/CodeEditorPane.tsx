"use client";

import React, { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { BookmarkPlus, HelpCircle, Lightbulb, Plus, X } from "lucide-react";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtColor, getExtLabel } from "@/lib/mockData";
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
    sqlContent,
    setSqlContent,
    runSqlQuery,
    sqlSchema,
    saveCurrentSqlQuery,
    activeChallenge,
    selectChallenge,
    setCursorPosition,
    breakpoints,
    toggleBreakpoint,
  } = useIdeStore();

  const [showHintIdx, setShowHintIdx] = useState(0);
  const [savingQueryName, setSavingQueryName] = useState(false);
  const [queryName, setQueryName] = useState("");
  const [addingTabFile, setAddingTabFile] = useState(false);
  const [newTabFilename, setNewTabFilename] = useState("");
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

  const editorLanguage =
    activeMode === "sql" ? "sql" : detected?.language.editor_mode || "plaintext";
  const editorValue = activeMode === "sql" ? sqlContent : activeFile?.content ?? "";
  const activeBreakpoints = activeFilePath ? breakpoints[activeFilePath] || [] : [];

  // Render Monaco breakpoint gutter markers
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    if (activeMode !== "code") {
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, []);
      return;
    }
    const decs = activeBreakpoints.map((ln) => ({
      range: new monaco.Range(ln, 1, ln, 1),
      options: {
        isWholeLine: false,
        glyphMarginClassName: "courcelink-bp-dot",
        glyphMarginHoverMessage: { value: `Breakpoint on line ${ln} (click to remove)` },
      },
    }));
    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, decs);
  }, [activeBreakpoints, activeMode, activeFilePath]);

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

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    monaco.editor.defineTheme("universal-ide-theme", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#171B28",
        "editorGutter.background": "#171B28",
        "editorLineNumber.foreground": "#596385",
        "editorLineNumber.activeForeground": "#E9EBF4",
        "editor.lineHighlightBackground": "#1F2435",
        "editorCursor.foreground": "#F2B441",
      },
    });
    monaco.editor.setTheme("universal-ide-theme");

    editor.onDidChangeCursorPosition((e) => {
      setCursorPosition({
        line: e.position.lineNumber,
        column: e.position.column,
      });
    });

    editor.onMouseDown((e) => {
      if (
        e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
        e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS
      ) {
        const line = e.target.position?.lineNumber;
        const path = useIdeStore.getState().activeFilePath;
        if (line && path && useIdeStore.getState().activeMode === "code") {
          toggleBreakpoint(path, line);
        }
      }
    });

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      if (useIdeStore.getState().activeMode === "code") {
        void saveFile();
      }
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      if (useIdeStore.getState().activeMode === "sql") {
        void runSqlQuery();
      } else {
        void runActiveFile();
      }
    });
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

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#171B28]">
      <style>{`
        .courcelink-bp-dot {
          background: #FF7A8A;
          border-radius: 9999px;
          width: 9px !important;
          height: 9px !important;
          margin-left: 5px;
          margin-top: 5px;
        }
      `}</style>

      {/* 40px Tab Bar */}
      {activeMode === "code" ? (
        <div className="h-[40px] bg-[#1F2435] border-b border-[#343B55] flex items-center overflow-x-auto select-none shrink-0">
          {openTabs.map((tabPath) => {
            const f = files.find((x) => x.path === tabPath);
            const active = tabPath === activeFilePath;
            const tabName = tabPath.split("/").pop() || tabPath;
            return (
              <div
                key={tabPath}
                onClick={() => selectFile(tabPath)}
                className={`group h-full px-3.5 flex items-center gap-2 border-r border-[#343B55] text-[13px] font-mono cursor-pointer shrink-0 relative transition ${
                  active
                    ? "bg-[#171B28] text-[#E9EBF4]"
                    : "bg-[#1F2435] text-[#9BA3C0] hover:text-[#E9EBF4]"
                }`}
              >
                {active && <span className="absolute top-0 left-0 right-0 h-[2px] bg-[#F2B441]" />}
                <span
                  className="w-[7px] h-[7px] rounded-[2px] shrink-0"
                  style={{ backgroundColor: getExtColor(tabName) }}
                />
                <span>{tabName}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tabPath);
                  }}
                  className="w-4 h-4 rounded flex items-center justify-center hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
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
                  if (!newTabFilename.trim()) setAddingTabFile(false);
                }}
                placeholder="name.ext"
                className="w-28 px-2 py-1 rounded-[6px] bg-[#171B28] border border-[#F2B441] font-mono text-[12px] text-[#E9EBF4] focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingTabFile(true)}
              title="New file by extension"
              className="mx-1.5 p-1 rounded-[6px] hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="h-[40px] bg-[#1F2435] border-b border-[#343B55] px-3 flex items-center justify-between select-none shrink-0">
          <div className="h-full px-3.5 bg-[#171B28] border-r border-[#343B55] flex items-center gap-2 font-mono text-[13px] text-[#E9EBF4] relative">
            <span className="absolute top-0 left-0 right-0 h-[2px] bg-[#F2B441]" />
            <span className="w-[7px] h-[7px] rounded-[2px] bg-[#4FD1B8]" />
            <span>{activeChallenge ? `${activeChallenge.id}.sql` : "query.sql"}</span>
          </div>

          <div className="flex items-center gap-2">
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
                  className="px-2 py-0.5 rounded-[6px] bg-[#171B28] border border-[#F2B441] text-[12px] text-[#E9EBF4] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2.5 py-0.5 rounded-[6px] bg-[#F2B441] text-[#171B28] text-[11px] font-semibold"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSavingQueryName(true)}
                className="px-2.5 py-1 rounded-[6px] hover:bg-[#272D42] text-[12px] text-[#9BA3C0] hover:text-[#E9EBF4] flex items-center gap-1"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Save Query
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active SQL Challenge Banner */}
      {activeMode === "sql" && activeChallenge && (
        <div className="bg-[#1F2435] border-b border-[#343B55] px-4 py-2.5 space-y-1.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-[4px] bg-[#272D42] text-[#F2B441] text-[10px] font-semibold uppercase">
                  {activeChallenge.difficulty}
                </span>
                <span className="text-[11px] text-[#9BA3C0]">{activeChallenge.topic}</span>
                <h3 className="text-[13px] font-semibold text-[#E9EBF4]">{activeChallenge.title}</h3>
              </div>
              <p className="text-[12px] text-[#9BA3C0] leading-relaxed">
                {activeChallenge.prompt_markdown}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void selectChallenge(null)}
              className="p-1 rounded hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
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
                <span className="text-[11px] text-[#E9EBF4] flex items-center gap-1">
                  <HelpCircle className="w-3 h-3 text-[#F2B441] shrink-0" />
                  {activeChallenge.hints[showHintIdx - 1]}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Monaco Editor */}
      <div className="flex-1 min-h-0 relative">
        {activeMode === "code" && !activeFile ? (
          <div className="h-full flex flex-col items-center justify-center text-[#9BA3C0] select-none space-y-2 p-6 text-center">
            <p className="text-[14px] font-medium text-[#E9EBF4]">No file open</p>
            <p className="text-[12px] max-w-sm">
              Select a file from Explorer or click <strong>+</strong> to create a file by extension ({getExtLabel(".py")}, .cpp, .java, .sql).
            </p>
          </div>
        ) : (
          <Editor
            height="100%"
            theme="universal-ide-theme"
            language={editorLanguage}
            value={editorValue}
            onMount={handleMount}
            onChange={(val) => {
              const next = val ?? "";
              if (activeMode === "sql") {
                setSqlContent(next);
              } else if (activeFile) {
                updateFileContent(activeFile.path, next);
              }
            }}
            options={{
              fontSize: 13.5,
              lineHeight: 20,
              fontFamily: "var(--font-mono), 'JetBrains Mono', monospace",
              fontLigatures: false,
              minimap: { enabled: false },
              glyphMargin: activeMode === "code",
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
              wordWrap: "off",
              renderLineHighlight: "line",
              padding: { top: 12 },
              overviewRulerBorder: false,
            }}
          />
        )}
      </div>
    </div>
  );
}
