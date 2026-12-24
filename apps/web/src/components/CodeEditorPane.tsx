"use client";

import React, { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { BookmarkPlus, HelpCircle, Lightbulb, Sparkles, X } from "lucide-react";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { useIdeStore } from "@/store/useIdeStore";

export function CodeEditorPane() {
  const {
    activeMode,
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

  // Register schema-aware SQL autocomplete when tables/columns update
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

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#0b0f17]">
      {/* Tab Bar / SQL Header */}
      {activeMode === "code" ? (
        <div className="h-9 bg-[#0f1522] border-b border-slate-800 flex items-center overflow-x-auto select-none">
          {openTabs.map((tabPath) => {
            const f = files.find((x) => x.path === tabPath);
            const active = tabPath === activeFilePath;
            return (
              <div
                key={tabPath}
                onClick={() => selectFile(tabPath)}
                className={`h-full px-3 flex items-center gap-2 border-r border-slate-800 text-xs cursor-pointer shrink-0 transition ${
                  active
                    ? "bg-[#0b0f17] text-sky-300 border-t-2 border-t-sky-400"
                    : "text-slate-400 hover:bg-slate-800/60"
                }`}
              >
                <span className="font-mono">{tabPath}</span>
                {f?.dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tabPath);
                  }}
                  className="p-0.5 rounded hover:bg-slate-700 text-slate-500 hover:text-slate-200"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          {openTabs.length === 0 && (
            <span className="px-4 text-xs text-slate-500">Select or create a file to start coding</span>
          )}
        </div>
      ) : (
        <div className="bg-[#0f1522] border-b border-slate-800 px-3 py-1.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[11px]">
              SQL Editor
            </span>
            <span className="text-slate-500 text-[11px]">
              Press <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-300">Ctrl+Enter</kbd> to execute
            </span>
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
                  className="px-2 py-0.5 rounded bg-[#0b0f17] border border-slate-700 text-xs text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-xs font-semibold"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setSavingQueryName(true)}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 flex items-center gap-1"
              >
                <BookmarkPlus className="w-3.5 h-3.5" /> Save Query
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active SQL Challenge Banner (Section 6.3) */}
      {activeMode === "sql" && activeChallenge && (
        <div className="bg-[#111927] border-b border-sky-500/30 px-4 py-3 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 text-[10px] font-semibold uppercase">
                  {activeChallenge.difficulty}
                </span>
                <span className="text-[11px] text-slate-400">{activeChallenge.topic}</span>
                <h3 className="text-sm font-semibold text-white">{activeChallenge.title}</h3>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{activeChallenge.prompt_markdown}</p>
              <p className="text-[11px] text-slate-400 font-mono">{activeChallenge.expected_description}</p>
            </div>
            <button
              type="button"
              onClick={() => void selectChallenge(null)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
              title="Exit challenge mode"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {activeChallenge.hints && activeChallenge.hints.length > 0 && (
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  setShowHintIdx((prev) => (prev < activeChallenge.hints.length ? prev + 1 : 0))
                }
                className="inline-flex items-center gap-1 text-[11px] text-amber-300 hover:underline"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                {showHintIdx === 0
                  ? "Show Hint"
                  : showHintIdx < activeChallenge.hints.length
                  ? "Next Hint"
                  : "Hide Hints"}
              </button>
              {showHintIdx > 0 && (
                <span className="text-[11px] text-amber-200/90 flex items-center gap-1">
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
          <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-2 p-6 text-center">
            <Sparkles className="w-8 h-8 text-sky-400/50" />
            <p className="text-sm font-medium text-slate-300">No file open</p>
            <p className="text-xs max-w-sm">
              Select a file from the Explorer or create a new file with any extension (e.g.{" "}
              <code>main.py</code>, <code>main.cpp</code>, <code>Main.java</code>, <code>index.html</code>).
            </p>
          </div>
        ) : (
          <Editor
            height="100%"
            theme="vs-dark"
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
              fontFamily: "JetBrains Mono, Fira Code, Consolas, monospace",
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
              wordWrap: "on",
              padding: { top: 12 },
            }}
          />
        )}
      </div>
    </div>
  );
}
