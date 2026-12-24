"use client";

import React, { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  BookmarkPlus,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  Plus,
  X,
} from "lucide-react";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { useIdeStore } from "@/store/useIdeStore";

export function CodeEditorPane() {
  const {
    activeMode,
    activeProject,
    localFolderName,
    workspaceMode,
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
    monacoRef.current = monaco;

    monaco.editor.defineTheme("courcelink-obsidian", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#0b0e14",
        "editorGutter.background": "#0b0e14",
        "editorLineNumber.foreground": "#475569",
        "editorLineNumber.activeForeground": "#94a3b8",
        "editor.lineHighlightBackground": "#131924",
        "editorCursor.foreground": "#f2c94c",
      },
    });
    monaco.editor.setTheme("courcelink-obsidian");

    editor.onDidChangeCursorPosition((e) => {
      setCursorPosition({
        line: e.position.lineNumber,
        column: e.position.column,
      });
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

  const workspaceRootName =
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || "workspace";

  const breadcrumbParts =
    activeMode === "sql"
      ? ["SQL Lab", activeChallenge ? activeChallenge.title : "query.sql"]
      : activeFile
      ? [workspaceRootName, ...activeFile.path.split("/")]
      : [workspaceRootName];

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#0b0e14]">
      {/* Tab Bar */}
      {activeMode === "code" ? (
        <div className="h-[38px] bg-[#0d1117] border-b border-[#1e2532] px-2 pt-1 flex items-end gap-1 overflow-x-auto select-none shrink-0">
          {openTabs.map((tabPath) => {
            const f = files.find((x) => x.path === tabPath);
            const active = tabPath === activeFilePath;
            const tabName = tabPath.split("/").pop() || tabPath;
            return (
              <div
                key={tabPath}
                onClick={() => selectFile(tabPath)}
                className={`group h-[32px] px-3 flex items-center gap-2 rounded-t-lg text-[12.5px] cursor-pointer shrink-0 transition relative ${
                  active
                    ? "bg-[#0b0e14] text-white border border-b-0 border-[#1e2532]"
                    : "text-[#8b949e] hover:text-[#e2e8f0] hover:bg-[#131823]/60"
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-2 right-2 h-[2px] rounded-full bg-[#38bdf8]" />
                )}
                <FileTypeIcon filename={tabName} />
                <span>{tabName}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tabPath);
                  }}
                  className="w-4 h-4 rounded flex items-center justify-center hover:bg-[#1e2636] text-[#64748b] hover:text-white"
                  title="Close tab"
                >
                  {f?.dirty ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#f2c94c] group-hover:hidden" />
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
            <form onSubmit={handleCreateTabFile} className="mb-1 ml-1">
              <input
                type="text"
                autoFocus
                value={newTabFilename}
                onChange={(e) => setNewTabFilename(e.target.value)}
                onBlur={() => {
                  if (!newTabFilename.trim()) setAddingTabFile(false);
                }}
                placeholder="filename.ext"
                className="w-32 px-2 py-0.5 rounded bg-[#141923] border border-[#f2c94c] text-[12px] text-white focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingTabFile(true)}
              title="New file by extension"
              className="mb-1 ml-1 p-1 rounded-md hover:bg-[#161c28] text-[#64748b] hover:text-white transition"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ) : (
        <div className="h-[38px] bg-[#0d1117] border-b border-[#1e2532] px-3 pt-1 flex items-end justify-between select-none shrink-0">
          <div className="h-[32px] px-3 bg-[#0b0e14] border border-b-0 border-[#1e2532] rounded-t-lg flex items-center gap-2 text-[12.5px] text-white relative">
            <span className="absolute top-0 left-2 right-2 h-[2px] rounded-full bg-[#38bdf8]" />
            <FileTypeIcon filename="query.sql" />
            <span>{activeChallenge ? `${activeChallenge.id}.sql` : "query.sql"}</span>
          </div>

          <div className="pb-1 flex items-center gap-2">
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
                  className="px-2 py-0.5 rounded bg-[#141923] border border-[#f2c94c] text-[12px] text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2.5 py-0.5 rounded bg-[#f2c94c] text-[#0b0e14] text-[11px] font-semibold"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSavingQueryName(true)}
                className="px-2.5 py-0.5 rounded-md hover:bg-[#161c28] text-[12px] text-[#cbd5e1] flex items-center gap-1"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Save Query
              </button>
            )}
          </div>
        </div>
      )}

      {/* Breadcrumbs Bar */}
      {(activeMode === "sql" || activeFile) && (
        <div className="h-[24px] bg-[#0b0e14] border-b border-[#1e2532]/70 px-3 flex items-center gap-1 text-[11px] text-[#64748b] select-none shrink-0 overflow-x-auto">
          {breadcrumbParts.map((part, idx) => {
            const isLast = idx === breadcrumbParts.length - 1;
            return (
              <React.Fragment key={`${part}-${idx}`}>
                {idx > 0 && <ChevronRight className="w-3 h-3 text-[#475569] shrink-0" />}
                <span className={`flex items-center gap-1 shrink-0 ${isLast ? "text-[#cbd5e1]" : ""}`}>
                  {isLast && <FileTypeIcon filename={part} />}
                  {part}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Active SQL Challenge Banner */}
      {activeMode === "sql" && activeChallenge && (
        <div className="bg-[#111622] border-b border-[#1e2532] px-4 py-2.5 space-y-1.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#1a2744] text-[#38bdf8] text-[10px] font-semibold uppercase">
                  {activeChallenge.difficulty}
                </span>
                <span className="text-[11px] text-[#64748b]">{activeChallenge.topic}</span>
                <h3 className="text-[13px] font-semibold text-white">{activeChallenge.title}</h3>
              </div>
              <p className="text-[12px] text-[#cbd5e1] leading-relaxed">
                {activeChallenge.prompt_markdown}
              </p>
              <p className="text-[11px] text-[#64748b] font-mono">
                {activeChallenge.expected_description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void selectChallenge(null)}
              className="p-1 rounded hover:bg-[#1e2636] text-[#64748b] hover:text-white"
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
                className="inline-flex items-center gap-1 text-[11px] text-[#f2c94c] hover:underline"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHintIdx === 0
                  ? "Show Hint"
                  : showHintIdx < activeChallenge.hints.length
                  ? "Next Hint"
                  : "Hide Hints"}
              </button>
              {showHintIdx > 0 && (
                <span className="text-[11px] text-[#fde68a] flex items-center gap-1">
                  <HelpCircle className="w-3 h-3 shrink-0" />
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
          <div className="h-full flex flex-col items-center justify-center text-[#64748b] select-none space-y-2 p-6 text-center">
            <p className="text-sm font-medium text-[#cbd5e1]">No file open</p>
            <p className="text-xs max-w-sm">
              Select a file from Explorer or click <strong>+</strong> in the tab bar to create a file by extension.
            </p>
          </div>
        ) : (
          <Editor
            height="100%"
            theme="courcelink-obsidian"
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
              fontSize: 14,
              lineHeight: 22,
              fontFamily: "'JetBrains Mono', Consolas, 'Fira Code', monospace",
              minimap: { enabled: true, maxColumn: 80, renderCharacters: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: "off",
              renderLineHighlight: "line",
              padding: { top: 10 },
              overviewRulerBorder: false,
            }}
          />
        )}
      </div>
    </div>
  );
}
