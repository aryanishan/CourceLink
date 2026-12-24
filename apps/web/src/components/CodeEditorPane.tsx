"use client";

import React, { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  BookmarkPlus,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  Play,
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
    setCommandPaletteOpen,
  } = useIdeStore();

  const [showHintIdx, setShowHintIdx] = useState(0);
  const [savingQueryName, setSavingQueryName] = useState(false);
  const [queryName, setQueryName] = useState("");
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

    monaco.editor.defineTheme("vscode-dark-modern", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#1f1f1f",
        "editorGutter.background": "#1f1f1f",
        "editorLineNumber.foreground": "#6e7681",
        "editorLineNumber.activeForeground": "#cccccc",
        "editor.lineHighlightBackground": "#282828",
      },
    });
    monaco.editor.setTheme("vscode-dark-modern");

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
    <div className="flex-1 flex flex-col min-w-0 bg-[#1f1f1f]">
      {/* Tab Bar */}
      {activeMode === "code" ? (
        <div className="h-[35px] bg-[#181818] border-b border-[#2b2b2b] flex items-center justify-between select-none shrink-0">
          <div className="flex items-center h-full overflow-x-auto">
            {openTabs.map((tabPath) => {
              const f = files.find((x) => x.path === tabPath);
              const active = tabPath === activeFilePath;
              const tabName = tabPath.split("/").pop() || tabPath;
              return (
                <div
                  key={tabPath}
                  onClick={() => selectFile(tabPath)}
                  className={`group h-full px-3 flex items-center gap-2 border-r border-[#2b2b2b] text-[13px] cursor-pointer shrink-0 relative ${
                    active
                      ? "bg-[#1f1f1f] text-white border-t border-t-[#0078d4]"
                      : "bg-[#181818] text-[#969696] hover:bg-[#1f1f1f]/60"
                  }`}
                >
                  <FileTypeIcon filename={tabName} />
                  <span>{tabName}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tabPath);
                    }}
                    className="w-4 h-4 rounded flex items-center justify-center hover:bg-[#333333] text-[#969696] hover:text-white"
                    title="Close (Ctrl+W)"
                  >
                    {f?.dirty ? (
                      <>
                        <span className="w-2 h-2 rounded-full bg-white group-hover:hidden" />
                        <X className="w-3.5 h-3.5 hidden group-hover:block" />
                      </>
                    ) : (
                      <X className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {activeFile && (
            <div className="px-2 flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void runActiveFile()}
                title="Run Code (Ctrl+Enter)"
                className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="h-[35px] bg-[#181818] border-b border-[#2b2b2b] px-3 flex items-center justify-between gap-3 select-none shrink-0">
          <div className="flex items-center h-full">
            <div className="h-full px-3 bg-[#1f1f1f] border-t border-t-[#0078d4] border-r border-r-[#2b2b2b] flex items-center gap-2 text-[13px] text-white">
              <FileTypeIcon filename="query.sql" />
              <span>{activeChallenge ? `${activeChallenge.id}.sql` : "scratchpad.sql"}</span>
            </div>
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
                  className="px-2 py-0.5 bg-[#2a2a2a] border border-[#0078d4] text-[12px] text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2 py-0.5 bg-[#0078d4] text-white text-[11px] font-medium"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSavingQueryName(true)}
                className="px-2 py-0.5 rounded hover:bg-[#2a2d2e] text-[12px] text-[#cccccc] flex items-center gap-1"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Save Query
              </button>
            )}
          </div>
        </div>
      )}

      {/* VS Code Breadcrumbs Bar */}
      {(activeMode === "sql" || activeFile) && (
        <div className="h-[22px] bg-[#1f1f1f] border-b border-[#2b2b2b]/60 px-3 flex items-center gap-1 text-[12px] text-[#a9a9a9] select-none shrink-0 overflow-x-auto">
          {breadcrumbParts.map((part, idx) => {
            const isLast = idx === breadcrumbParts.length - 1;
            return (
              <React.Fragment key={`${part}-${idx}`}>
                {idx > 0 && <ChevronRight className="w-3 h-3 text-[#6e7681] shrink-0" />}
                <span
                  className={`flex items-center gap-1 shrink-0 ${
                    isLast ? "text-[#cccccc]" : "hover:text-white"
                  }`}
                >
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
        <div className="bg-[#252526] border-b border-[#2b2b2b] px-4 py-2.5 space-y-1.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-[#04395e] text-[#4fc1ff] text-[10px] font-semibold uppercase">
                  {activeChallenge.difficulty}
                </span>
                <span className="text-[11px] text-[#858585]">{activeChallenge.topic}</span>
                <h3 className="text-[13px] font-semibold text-white">{activeChallenge.title}</h3>
              </div>
              <p className="text-[12px] text-[#cccccc] leading-relaxed">
                {activeChallenge.prompt_markdown}
              </p>
              <p className="text-[11px] text-[#858585] font-mono">
                {activeChallenge.expected_description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void selectChallenge(null)}
              className="p-1 rounded hover:bg-[#333333] text-[#858585] hover:text-white"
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
                className="inline-flex items-center gap-1 text-[11px] text-[#cca700] hover:underline"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHintIdx === 0
                  ? "Show Hint"
                  : showHintIdx < activeChallenge.hints.length
                  ? "Next Hint"
                  : "Hide Hints"}
              </button>
              {showHintIdx > 0 && (
                <span className="text-[11px] text-[#e2c08d] flex items-center gap-1">
                  <HelpCircle className="w-3 h-3 shrink-0" />
                  {activeChallenge.hints[showHintIdx - 1]}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Monaco Editor or VS Code Watermark Empty State */}
      <div className="flex-1 min-h-0 relative">
        {activeMode === "code" && !activeFile ? (
          <div className="h-full flex flex-col items-center justify-center text-[#6e7681] select-none space-y-4">
            <svg viewBox="0 0 32 32" className="w-24 h-24 opacity-15" fill="none">
              <path
                d="M22.5 5.5L11.2 15.8L6.8 12.4L5 13.6L9.4 17.5L5 21.4L6.8 22.6L11.2 19.2L22.5 29.5L27 27.3V7.7L22.5 5.5ZM22.5 11.4V23.6L14.5 17.5L22.5 11.4Z"
                fill="#cccccc"
              />
            </svg>
            <div className="space-y-1.5 text-[12px] text-center">
              <div className="flex items-center justify-center gap-3">
                <span>Quick Open</span>
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  className="px-1.5 py-0.5 rounded bg-[#2a2a2a] border border-[#3c3c3c] text-[#cccccc] font-mono text-[11px]"
                >
                  Ctrl + P
                </button>
              </div>
              <div className="flex items-center justify-center gap-3">
                <span>Toggle Side Bar</span>
                <kbd className="px-1.5 py-0.5 rounded bg-[#2a2a2a] border border-[#3c3c3c] text-[#cccccc] font-mono text-[11px]">
                  Ctrl + B
                </kbd>
              </div>
              <div className="flex items-center justify-center gap-3">
                <span>Run Active File</span>
                <kbd className="px-1.5 py-0.5 rounded bg-[#2a2a2a] border border-[#3c3c3c] text-[#cccccc] font-mono text-[11px]">
                  Ctrl + Enter
                </kbd>
              </div>
            </div>
          </div>
        ) : (
          <Editor
            height="100%"
            theme="vscode-dark-modern"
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
              lineHeight: 21,
              fontFamily: "Consolas, 'JetBrains Mono', 'Courier New', monospace",
              minimap: { enabled: true },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: "off",
              renderLineHighlight: "all",
              padding: { top: 8 },
            }}
          />
        )}
      </div>
    </div>
  );
}
