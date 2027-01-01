"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import {
  ArrowDown,
  ArrowUp,
  Braces,
  Check,
  Code2,
  Cpu,
  Eraser,
  FileCode,
  Loader2,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { registerMonacoTheme } from "@/lib/editorThemes";
import { useIdeStore } from "@/store/useIdeStore";
import type { WorkspaceFile } from "@/types/ide";

export interface NotebookOutput {
  output_type: "stream" | "error";
  name?: "stdout" | "stderr";
  text: string[];
}

export interface NotebookCell {
  id: string;
  cell_type: "code" | "markdown";
  source: string;
  execution_count: number | null;
  outputs: NotebookOutput[];
}

interface ParsedNotebook {
  cells: NotebookCell[];
  metadata: Record<string, unknown>;
  nbformat: number;
  nbformat_minor: number;
}

function makeCellId(): string {
  return `cell-${Math.random().toString(36).slice(2, 10)}`;
}

function sourceToString(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw.map((x) => String(x)).join("");
  return "";
}

function stringToLines(s: string): string[] {
  if (!s) return [];
  const parts = s.split("\n");
  return parts.map((line, idx) => (idx < parts.length - 1 ? `${line}\n` : line)).filter((x, i, a) => !(i === a.length - 1 && x === ""));
}

function parseNotebook(raw: string): ParsedNotebook {
  const trimmed = raw.trim();
  const fallbackMeta = {
    kernelspec: { display_name: "Python 3", language: "python", name: "python3" },
    language_info: { name: "python" },
  };
  if (!trimmed) {
    return {
      cells: [{ id: makeCellId(), cell_type: "code", source: "", execution_count: null, outputs: [] }],
      metadata: fallbackMeta,
      nbformat: 4,
      nbformat_minor: 5,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.cells)) {
      const cells: NotebookCell[] = parsed.cells.map((c: unknown) => {
        const obj = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
        const ctype = obj.cell_type === "markdown" ? "markdown" : "code";
        const outs: NotebookOutput[] = Array.isArray(obj.outputs)
          ? obj.outputs.map((o: unknown) => {
              const oo = (o && typeof o === "object" ? o : {}) as Record<string, unknown>;
              if (oo.output_type === "error") {
                const tb = Array.isArray(oo.traceback) ? oo.traceback.map(String) : [String(oo.evalue || "Error")];
                return { output_type: "error", name: "stderr", text: tb };
              }
              const txt = Array.isArray(oo.text) ? oo.text.map(String) : [String(oo.text || "")];
              return {
                output_type: "stream",
                name: oo.name === "stderr" ? "stderr" : "stdout",
                text: txt,
              };
            })
          : [];
        return {
          id: typeof obj.id === "string" && obj.id ? obj.id : makeCellId(),
          cell_type: ctype,
          source: sourceToString(obj.source),
          execution_count: typeof obj.execution_count === "number" ? obj.execution_count : null,
          outputs: outs,
        };
      });
      return {
        cells: cells.length > 0 ? cells : [{ id: makeCellId(), cell_type: "code", source: "", execution_count: null, outputs: [] }],
        metadata: (parsed.metadata && typeof parsed.metadata === "object" ? parsed.metadata : fallbackMeta) as Record<string, unknown>,
        nbformat: typeof parsed.nbformat === "number" ? parsed.nbformat : 4,
        nbformat_minor: typeof parsed.nbformat_minor === "number" ? parsed.nbformat_minor : 5,
      };
    }
  } catch {
    // Fallback if user previously appended raw python after JSON or wrote raw python inside .ipynb
  }

  return {
    cells: [{ id: makeCellId(), cell_type: "code", source: raw, execution_count: null, outputs: [] }],
    metadata: fallbackMeta,
    nbformat: 4,
    nbformat_minor: 5,
  };
}

function serializeNotebook(nb: ParsedNotebook): string {
  const out = {
    cells: nb.cells.map((c) => ({
      id: c.id,
      cell_type: c.cell_type,
      ...(c.cell_type === "code" ? { execution_count: c.execution_count } : {}),
      metadata: {},
      ...(c.cell_type === "code"
        ? {
            outputs: c.outputs.map((o) =>
              o.output_type === "error"
                ? { output_type: "error", ename: "Error", evalue: o.text.join(""), traceback: o.text }
                : { output_type: "stream", name: o.name || "stdout", text: o.text }
            ),
          }
        : {}),
      source: stringToLines(c.source),
    })),
    metadata: nb.metadata,
    nbformat: nb.nbformat,
    nbformat_minor: nb.nbformat_minor,
  };
  return JSON.stringify(out, null, 2) + "\n";
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function buildSingleCellRunnerScript(priorCells: string[], targetCode: string): string {
  const priorB64 = priorCells.filter((c) => c.trim().length > 0).map(toBase64Utf8);
  const targetB64 = toBase64Utf8(targetCode);

  return `import base64, contextlib, io, json, sys, traceback
_ns = {"__name__": "__main__"}
_priors = json.loads(${JSON.stringify(JSON.stringify(priorB64))})
for _b in _priors:
    _code = base64.b64decode(_b).decode("utf-8")
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        try:
            exec(compile(_code, "<notebook-prev>", "exec"), _ns)
        except Exception:
            pass
_target = base64.b64decode(${JSON.stringify(targetB64)}).decode("utf-8")
try:
    exec(compile(_target, "<notebook-cell>", "exec"), _ns)
except Exception:
    traceback.print_exc()
    sys.exit(1)
`;
}

function buildAllCellsRunnerScript(codeCells: { id: string; source: string }[]): string {
  const payload = codeCells.map((c) => ({ id: c.id, b64: toBase64Utf8(c.source) }));

  return `import base64, json, sys, traceback
_ns = {"__name__": "__main__"}
_had_err = False
_cells = json.loads(${JSON.stringify(JSON.stringify(payload))})
for _c in _cells:
    _cid = _c["id"]
    print(f"__CL_NB_CELL_START__:{_cid}", flush=True)
    _src = base64.b64decode(_c["b64"]).decode("utf-8")
    try:
        exec(compile(_src, f"<cell-{_cid}>", "exec"), _ns)
    except Exception:
        _had_err = True
        traceback.print_exc()
    print(f"__CL_NB_CELL_END__:{_cid}", flush=True)
if _had_err:
    sys.exit(1)
`;
}

function renderMarkdownPreview(md: string): React.ReactNode {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  if (!md.trim()) {
    return <span className="text-[#8b949e] italic text-[12.5px]">Empty markdown cell (double-click to edit)</span>;
  }
  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed text-[#e9ebf4]">
      {lines.map((line, i) => {
        if (line.startsWith("### ")) return <h3 key={i} className="text-[15px] font-semibold text-[#F2B441]">{line.slice(4)}</h3>;
        if (line.startsWith("## ")) return <h2 key={i} className="text-[17px] font-semibold text-[#f0f2f5] border-b border-[#232834] pb-1">{line.slice(3)}</h2>;
        if (line.startsWith("# ")) return <h1 key={i} className="text-[20px] font-bold text-[#f0f2f5] border-b border-[#232834] pb-1">{line.slice(2)}</h1>;
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return <div key={i} className="pl-3 flex gap-2"><span className="text-[#F2B441]">•</span><span>{line.slice(2)}</span></div>;
        }
        if (line.startsWith("> ")) {
          return <blockquote key={i} className="border-l-2 border-[#F2B441] pl-3 text-[#8b949e] italic">{line.slice(2)}</blockquote>;
        }
        if (!line.trim()) return <div key={i} className="h-2" />;
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export function NotebookEditorPane({ file }: { file: WorkspaceFile }) {
  const { activeProject, updateFileContent, editorSettings, setIdeNotice } = useIdeStore();

  const [nb, setNb] = useState<ParsedNotebook>(() => parseNotebook(file.content));
  const [selectedCellId, setSelectedCellId] = useState<string>(() => nb.cells[0]?.id || "");
  const [editingMarkdownIds, setEditingMarkdownIds] = useState<Record<string, boolean>>({});
  const [runningCellIds, setRunningCellIds] = useState<Record<string, boolean>>({});
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);
  const [execCounter, setExecCounter] = useState(1);

  const lastSerializedRef = useRef<string>(file.content);
  const activeEsRef = useRef<EventSource | null>(null);

  // Sync if user switches to a different .ipynb file or edits raw JSON externally
  useEffect(() => {
    if (file.content !== lastSerializedRef.current) {
      const parsed = parseNotebook(file.content);
      setNb(parsed);
      setSelectedCellId((prev) =>
        parsed.cells.some((c) => c.id === prev) ? prev : parsed.cells[0]?.id || ""
      );
      lastSerializedRef.current = file.content;
    }
  }, [file.path, file.content]);

  useEffect(() => {
    return () => {
      if (activeEsRef.current) {
        activeEsRef.current.close();
        activeEsRef.current = null;
      }
    };
  }, []);

  const commitNotebook = (updater: (prev: ParsedNotebook) => ParsedNotebook) => {
    setNb((prev) => {
      const next = updater(prev);
      const serialized = serializeNotebook(next);
      lastSerializedRef.current = serialized;
      updateFileContent(file.path, serialized);
      return next;
    });
  };

  const addCell = (type: "code" | "markdown", afterIndex?: number) => {
    const newId = makeCellId();
    const newCell: NotebookCell = {
      id: newId,
      cell_type: type,
      source: "",
      execution_count: null,
      outputs: [],
    };
    commitNotebook((prev) => {
      const cells = prev.cells.slice();
      const idx = afterIndex !== undefined ? afterIndex + 1 : cells.length;
      cells.splice(idx, 0, newCell);
      return { ...prev, cells };
    });
    setSelectedCellId(newId);
    if (type === "markdown") {
      setEditingMarkdownIds((m) => ({ ...m, [newId]: true }));
    }
  };

  const deleteCell = (cellId: string) => {
    commitNotebook((prev) => {
      if (prev.cells.length <= 1) {
        return {
          ...prev,
          cells: [{ id: prev.cells[0].id, cell_type: "code", source: "", execution_count: null, outputs: [] }],
        };
      }
      const nextCells = prev.cells.filter((c) => c.id !== cellId);
      if (selectedCellId === cellId && nextCells.length > 0) {
        setSelectedCellId(nextCells[0].id);
      }
      return { ...prev, cells: nextCells };
    });
  };

  const moveCell = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= nb.cells.length) return;
    commitNotebook((prev) => {
      const cells = prev.cells.slice();
      const [item] = cells.splice(idx, 1);
      cells.splice(target, 0, item);
      return { ...prev, cells };
    });
  };

  const toggleCellType = (cellId: string) => {
    commitNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) =>
        c.id === cellId
          ? {
              ...c,
              cell_type: c.cell_type === "code" ? "markdown" : "code",
              outputs: [],
              execution_count: null,
            }
          : c
      ),
    }));
    setEditingMarkdownIds((m) => ({ ...m, [cellId]: true }));
  };

  const clearCellOutput = (cellId: string) => {
    commitNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) =>
        c.id === cellId ? { ...c, outputs: [], execution_count: null } : c
      ),
    }));
  };

  const clearAllOutputs = () => {
    commitNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) => ({ ...c, outputs: [], execution_count: null })),
    }));
  };

  const runSingleCell = async (cellId: string, advanceAfter = false) => {
    const cellIdx = nb.cells.findIndex((c) => c.id === cellId);
    if (cellIdx === -1) return;
    const cell = nb.cells[cellIdx];
    if (cell.cell_type === "markdown") {
      setEditingMarkdownIds((m) => ({ ...m, [cellId]: false }));
      if (advanceAfter && cellIdx + 1 < nb.cells.length) {
        setSelectedCellId(nb.cells[cellIdx + 1].id);
      }
      return;
    }

    const priorCodes = nb.cells
      .slice(0, cellIdx)
      .filter((c) => c.cell_type === "code")
      .map((c) => c.source);

    const script = buildSingleCellRunnerScript(priorCodes, cell.source);
    const countNum = execCounter;
    setExecCounter((n) => n + 1);

    setRunningCellIds((m) => ({ ...m, [cellId]: true }));
    commitNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) => (c.id === cellId ? { ...c, outputs: [] } : c)),
    }));

    if (advanceAfter) {
      if (cellIdx + 1 < nb.cells.length) {
        setSelectedCellId(nb.cells[cellIdx + 1].id);
      } else {
        addCell("code", cellIdx);
      }
    }

    try {
      const { job } = await api.submitExecution(
        activeProject?.id || "local",
        "_courcelink_nb_cell.py",
        "",
        [{ path: "_courcelink_nb_cell.py", content: script }],
        "run_extension"
      );

      let outBuf = "";
      let errBuf = "";
      const es = new EventSource(api.streamExecutionUrl(job.id));
      activeEsRef.current = es;

      es.onmessage = (msg) => {
        try {
          const ev = JSON.parse(msg.data) as { type: string; payload: string };
          if (ev.type === "stdout") {
            outBuf += ev.payload;
          } else if (ev.type === "stderr") {
            errBuf += ev.payload;
          } else if (ev.type === "done") {
            const outputs: NotebookOutput[] = [];
            if (outBuf) outputs.push({ output_type: "stream", name: "stdout", text: stringToLines(outBuf) });
            if (errBuf) outputs.push({ output_type: "error", name: "stderr", text: stringToLines(errBuf) });
            commitNotebook((prev) => ({
              ...prev,
              cells: prev.cells.map((c) =>
                c.id === cellId ? { ...c, execution_count: countNum, outputs } : c
              ),
            }));
            setRunningCellIds((m) => ({ ...m, [cellId]: false }));
            es.close();
            if (activeEsRef.current === es) activeEsRef.current = null;
          }
        } catch {
          // ignore
        }
      };

      es.onerror = () => {
        setRunningCellIds((m) => ({ ...m, [cellId]: false }));
        es.close();
        if (activeEsRef.current === es) activeEsRef.current = null;
      };
    } catch (e) {
      setRunningCellIds((m) => ({ ...m, [cellId]: false }));
      setIdeNotice(e instanceof Error ? e.message : "Failed to run notebook cell");
    }
  };

  const runAllCells = async () => {
    const codeCells = nb.cells.filter((c) => c.cell_type === "code");
    if (codeCells.length === 0) return;

    setIsRunningAll(true);
    const busyMap: Record<string, boolean> = {};
    codeCells.forEach((c) => {
      busyMap[c.id] = true;
    });
    setRunningCellIds(busyMap);
    clearAllOutputs();

    const script = buildAllCellsRunnerScript(codeCells.map((c) => ({ id: c.id, source: c.source })));
    try {
      const { job } = await api.submitExecution(
        activeProject?.id || "local",
        "_courcelink_nb_all.py",
        "",
        [{ path: "_courcelink_nb_all.py", content: script }],
        "run_extension"
      );

      let outBuf = "";
      let errBuf = "";
      const es = new EventSource(api.streamExecutionUrl(job.id));
      activeEsRef.current = es;

      es.onmessage = (msg) => {
        try {
          const ev = JSON.parse(msg.data) as { type: string; payload: string };
          if (ev.type === "stdout") outBuf += ev.payload;
          else if (ev.type === "stderr") errBuf += ev.payload;
          else if (ev.type === "done") {
            let nextCount = execCounter;
            const outputsByCell: Record<string, NotebookOutput[]> = {};
            const countsByCell: Record<string, number> = {};

            for (const cell of codeCells) {
              const startTag = `__CL_NB_CELL_START__:${cell.id}\n`;
              const endTag = `__CL_NB_CELL_END__:${cell.id}\n`;
              const sIdx = outBuf.indexOf(startTag);
              const eIdx = outBuf.indexOf(endTag);
              const cellOut =
                sIdx >= 0 && eIdx > sIdx
                  ? outBuf.slice(sIdx + startTag.length, eIdx)
                  : "";
              const cellOuts: NotebookOutput[] = [];
              if (cellOut) {
                cellOuts.push({ output_type: "stream", name: "stdout", text: stringToLines(cellOut) });
              }
              outputsByCell[cell.id] = cellOuts;
              countsByCell[cell.id] = nextCount++;
            }

            if (errBuf && codeCells.length > 0) {
              const lastId = codeCells[codeCells.length - 1].id;
              outputsByCell[lastId] = [
                ...(outputsByCell[lastId] || []),
                { output_type: "error", name: "stderr", text: stringToLines(errBuf) },
              ];
            }

            setExecCounter(nextCount);
            commitNotebook((prev) => ({
              ...prev,
              cells: prev.cells.map((c) =>
                c.cell_type === "code"
                  ? {
                      ...c,
                      execution_count: countsByCell[c.id] ?? c.execution_count,
                      outputs: outputsByCell[c.id] ?? c.outputs,
                    }
                  : c
              ),
            }));
            setRunningCellIds({});
            setIsRunningAll(false);
            es.close();
            if (activeEsRef.current === es) activeEsRef.current = null;
          }
        } catch {
          // ignore
        }
      };

      es.onerror = () => {
        setRunningCellIds({});
        setIsRunningAll(false);
        es.close();
        if (activeEsRef.current === es) activeEsRef.current = null;
      };
    } catch (e) {
      setRunningCellIds({});
      setIsRunningAll(false);
      setIdeNotice(e instanceof Error ? e.message : "Failed to run notebook");
    }
  };

  const cellSummary = useMemo(
    () => `${nb.cells.length} cell${nb.cells.length === 1 ? "" : "s"}`,
    [nb.cells.length]
  );

  if (showRawJson) {
    return (
      <div className="h-full w-full flex flex-col bg-[#0a0c10]">
        <div className="h-[36px] px-3 bg-[#11141a] border-b border-[#232834] flex items-center justify-between text-[12px] shrink-0">
          <span className="font-mono text-[#8b949e]">Raw Notebook Source ({file.path})</span>
          <button
            type="button"
            onClick={() => setShowRawJson(false)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#181c24] hover:bg-[#232834] text-[#F2B441] font-medium text-[11.5px]"
          >
            <FileCode className="w-3.5 h-3.5" />
            Back to Notebook View
          </button>
        </div>
        <div className="flex-1 min-h-0 relative">
          <Editor
            path={`raw-${file.path}`}
            height="100%"
            theme={editorSettings.theme}
            language="json"
            value={file.content}
            onMount={(_ed, monaco) => {
              registerMonacoTheme(monaco, editorSettings.theme);
              monaco.editor.setTheme(editorSettings.theme);
            }}
            onChange={(val) => updateFileContent(file.path, val ?? "")}
            options={{
              fontSize: editorSettings.fontSize,
              lineHeight: editorSettings.lineHeight,
              fontFamily: editorSettings.fontFamily,
              minimap: { enabled: false },
              automaticLayout: true,
              scrollBeyondLastLine: false,
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col bg-[#0a0c10] select-none">
      {/* VS Code-style Jupyter Notebook Toolbar */}
      <div className="h-[38px] px-3 bg-[#11141a] border-b border-[#232834] flex items-center justify-between gap-2 text-[12px] shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              const idx = nb.cells.findIndex((c) => c.id === selectedCellId);
              addCell("code", idx >= 0 ? idx : undefined);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] hover:bg-[#181c24] text-[#f0f2f5] shrink-0"
            title="Add Code Cell"
          >
            <Plus className="w-3.5 h-3.5 text-[#F2B441]" />
            <span>Code</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const idx = nb.cells.findIndex((c) => c.id === selectedCellId);
              addCell("markdown", idx >= 0 ? idx : undefined);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] hover:bg-[#181c24] text-[#f0f2f5] shrink-0"
            title="Add Markdown Cell"
          >
            <Plus className="w-3.5 h-3.5 text-[#6FA8FF]" />
            <span>Markdown</span>
          </button>

          <div className="h-4 w-[1px] bg-[#232834] mx-1 shrink-0" />

          <button
            type="button"
            onClick={() => void runAllCells()}
            disabled={isRunningAll}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#F2B441]/15 hover:bg-[#F2B441]/25 text-[#F2B441] font-medium disabled:opacity-60 shrink-0"
            title="Run All Cells"
          >
            {isRunningAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>Run All</span>
          </button>

          <button
            type="button"
            onClick={clearAllOutputs}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5] shrink-0"
            title="Clear All Outputs"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear Outputs</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline font-mono text-[11px] text-[#8b949e]">{cellSummary}</span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[5px] bg-[#181c24] border border-[#232834] text-[11px] text-[#72D690] font-mono">
            <Cpu className="w-3 h-3" />
            Python 3
          </span>
          <button
            type="button"
            onClick={() => setShowRawJson(true)}
            title="Inspect / Edit Raw .ipynb JSON"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5] text-[11px]"
          >
            <Braces className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">JSON</span>
          </button>
        </div>
      </div>

      {/* Notebook Cells Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-3">
        {nb.cells.map((cell, idx) => {
          const isSelected = cell.id === selectedCellId;
          const isBusy = Boolean(runningCellIds[cell.id]);
          const isMdEdit = Boolean(editingMarkdownIds[cell.id]) || !cell.source.trim();
          const lineCount = Math.max(2, cell.source.split("\n").length);
          const editorHeight = Math.min(420, Math.max(46, lineCount * (editorSettings.lineHeight || 20) + 14));

          return (
            <div key={cell.id} className="group relative">
              <div
                onClick={() => setSelectedCellId(cell.id)}
                className={`flex items-stretch gap-2 rounded-[8px] transition-colors ${
                  isSelected ? "bg-[#11141a]/40" : ""
                }`}
              >
                {/* Left Gutter: Run Cell Button + Execution Count */}
                <div className="w-[46px] pt-2 flex flex-col items-center gap-1 shrink-0">
                  {cell.cell_type === "code" ? (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void runSingleCell(cell.id);
                        }}
                        title="Execute Cell (Ctrl+Enter)"
                        className="w-7 h-7 rounded-full flex items-center justify-center bg-[#181c24] hover:bg-[#F2B441] text-[#F2B441] hover:text-[#0a0c10] border border-[#232834] transition-colors"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>
                      <span className="font-mono text-[10.5px] text-[#8b949e]">
                        [{isBusy ? "*" : cell.execution_count ?? " "}]
                      </span>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingMarkdownIds((m) => ({ ...m, [cell.id]: !isMdEdit }));
                      }}
                      title={isMdEdit ? "Render Markdown" : "Edit Markdown"}
                      className="w-7 h-7 rounded-full flex items-center justify-center bg-[#181c24] hover:bg-[#232834] text-[#6FA8FF] border border-[#232834]"
                    >
                      {isMdEdit ? <Check className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {/* Cell Editor & Output Box */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div
                    className={`relative rounded-[6px] border transition-colors ${
                      isSelected
                        ? "border-[#F2B441]/70 bg-[#11141a]"
                        : "border-[#232834] bg-[#0d1016] hover:border-[#343b55]"
                    }`}
                  >
                    {/* Active left accent bar */}
                    {isSelected && (
                      <div className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r bg-[#F2B441]" />
                    )}

                    {/* Floating top-right cell toolbar (like VS Code Image 2) */}
                    <div
                      className={`absolute -top-3.5 right-2 z-10 flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] bg-[#181c24] border border-[#232834] shadow transition-opacity ${
                        isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveCell(idx, -1);
                        }}
                        disabled={idx === 0}
                        title="Move Cell Up"
                        className="p-1 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5] disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveCell(idx, 1);
                        }}
                        disabled={idx === nb.cells.length - 1}
                        title="Move Cell Down"
                        className="p-1 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5] disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      {cell.cell_type === "code" && cell.outputs.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            clearCellOutput(cell.id);
                          }}
                          title="Clear Cell Output"
                          className="p-1 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
                        >
                          <Eraser className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteCell(cell.id);
                        }}
                        title="Delete Cell"
                        className="p-1 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#FF7A8A]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    {cell.cell_type === "markdown" && !isMdEdit ? (
                      <div
                        onDoubleClick={() =>
                          setEditingMarkdownIds((m) => ({ ...m, [cell.id]: true }))
                        }
                        className="px-4 py-3 cursor-text select-text"
                      >
                        {renderMarkdownPreview(cell.source)}
                      </div>
                    ) : (
                      <div style={{ height: `${editorHeight}px` }} className="w-full py-1.5">
                        <Editor
                          path={`${file.path}#${cell.id}`}
                          height="100%"
                          theme={editorSettings.theme}
                          language={cell.cell_type === "markdown" ? "markdown" : "python"}
                          value={cell.source}
                          onMount={(editor, monaco) => {
                            registerMonacoTheme(monaco, editorSettings.theme);
                            monaco.editor.setTheme(editorSettings.theme);
                            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                              void runSingleCell(cell.id, false);
                            });
                            editor.addCommand(monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => {
                              void runSingleCell(cell.id, true);
                            });
                          }}
                          onChange={(val) => {
                            const nextVal = val ?? "";
                            commitNotebook((prev) => ({
                              ...prev,
                              cells: prev.cells.map((c) =>
                                c.id === cell.id ? { ...c, source: nextVal } : c
                              ),
                            }));
                          }}
                          options={{
                            fontSize: editorSettings.fontSize,
                            lineHeight: editorSettings.lineHeight,
                            fontFamily: editorSettings.fontFamily,
                            minimap: { enabled: false },
                            lineNumbers: "off",
                            glyphMargin: false,
                            folding: false,
                            overviewRulerLanes: 0,
                            scrollBeyondLastLine: false,
                            automaticLayout: true,
                            scrollbar: { vertical: "hidden", handleMouseWheel: false },
                            padding: { top: 4, bottom: 4 },
                          }}
                        />
                      </div>
                    )}

                    {/* Cell type badge at bottom right (matches Image 2: python / markdown) */}
                    <div className="px-2.5 pb-1 flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCellType(cell.id);
                        }}
                        title="Click to switch Code / Markdown"
                        className="font-mono text-[10.5px] text-[#8b949e] hover:text-[#F2B441]"
                      >
                        {cell.cell_type === "code" ? "Python" : "markdown"}
                      </button>
                    </div>
                  </div>

                  {/* Cell Execution Output */}
                  {cell.cell_type === "code" && cell.outputs.length > 0 && (
                    <div className="rounded-[6px] border border-[#232834] bg-[#0a0c10] px-3 py-2 font-mono text-[12.5px] leading-[19px] select-text">
                      {cell.outputs.map((out, oi) => (
                        <pre
                          key={oi}
                          className={`m-0 whitespace-pre-wrap break-words ${
                            out.output_type === "error" || out.name === "stderr"
                              ? "text-[#FF7A8A]"
                              : "text-[#e9ebf4]"
                          }`}
                        >
                          {out.text.join("")}
                        </pre>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Hover insert bar between cells (like VS Code "+ Code   + Markdown") */}
              <div className="pl-[54px] pt-1.5 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <div className="flex-1 h-[1px] bg-[#232834]" />
                <button
                  type="button"
                  onClick={() => addCell("code", idx)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[11px] text-[#8b949e] hover:text-[#F2B441]"
                >
                  <Plus className="w-3 h-3" /> Code
                </button>
                <button
                  type="button"
                  onClick={() => addCell("markdown", idx)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[11px] text-[#8b949e] hover:text-[#6FA8FF]"
                >
                  <Plus className="w-3 h-3" /> Markdown
                </button>
                <div className="flex-1 h-[1px] bg-[#232834]" />
              </div>
            </div>
          );
        })}

        {/* Always-visible add cell row at bottom */}
        <div className="pl-[54px] pt-2 pb-8 flex items-center gap-2">
          <button
            type="button"
            onClick={() => addCell("code")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[12px] text-[#f0f2f5]"
          >
            <Plus className="w-3.5 h-3.5 text-[#F2B441]" /> Code
          </button>
          <button
            type="button"
            onClick={() => addCell("markdown")}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[12px] text-[#f0f2f5]"
          >
            <Plus className="w-3.5 h-3.5 text-[#6FA8FF]" /> Markdown
          </button>
        </div>
      </div>
    </div>
  );
}
