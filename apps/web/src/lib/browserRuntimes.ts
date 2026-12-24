import type { WorkspaceFile } from "@/types/ide";

export interface BrowserRunOutput {
  stdout: string;
  stderr: string;
  durationMs: number;
  status: "completed" | "failed" | "timed_out";
}

// Isolated Web Worker sandbox for client-side JavaScript execution (Section 8 & 9).
export function runJavaScriptInWorker(code: string, timeoutMs = 4000): Promise<BrowserRunOutput> {
  return new Promise((resolve) => {
    const started = performance.now();
    const workerSource = `
      const logs = [];
      const errs = [];
      const fmt = (args) => args.map(a => {
        if (typeof a === 'object' && a !== null) {
          try { return JSON.stringify(a); } catch { return String(a); }
        }
        return String(a);
      }).join(' ');

      self.console = {
        log: (...args) => logs.push(fmt(args)),
        info: (...args) => logs.push(fmt(args)),
        warn: (...args) => logs.push('[warn] ' + fmt(args)),
        error: (...args) => errs.push(fmt(args)),
      };

      self.onmessage = async (e) => {
        try {
          const fn = new Function(e.data);
          const res = await fn();
          if (res !== undefined) logs.push(String(res));
          self.postMessage({ ok: true, stdout: logs.join('\\n'), stderr: errs.join('\\n') });
        } catch (err) {
          self.postMessage({
            ok: false,
            stdout: logs.join('\\n'),
            stderr: [...errs, err && err.stack ? err.stack : String(err)].join('\\n')
          });
        }
      };
    `;

    const blob = new Blob([workerSource], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        stdout: "",
        stderr: `Execution timed out after ${timeoutMs}ms in browser Web Worker.`,
        durationMs: Math.round(performance.now() - started),
        status: "timed_out",
      });
    }, timeoutMs);

    worker.onmessage = (ev) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      const { ok, stdout, stderr } = ev.data as { ok: boolean; stdout: string; stderr: string };
      resolve({
        stdout: stdout || "",
        stderr: stderr || "",
        durationMs: Math.round(performance.now() - started),
        status: ok ? "completed" : "failed",
      });
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({
        stdout: "",
        stderr: err.message || "Worker execution error",
        durationMs: Math.round(performance.now() - started),
        status: "failed",
      });
    };

    worker.postMessage(code);
  });
}

// Builds a self-contained HTML preview document bundling sibling CSS/JS references when present.
export function buildHtmlPreviewSrcDoc(htmlContent: string, files: WorkspaceFile[]): string {
  const cssFiles = files.filter((f) => f.path.endsWith(".css"));
  const inlineCss = cssFiles.map((c) => `<style data-file="${c.path}">\n${c.content}\n</style>`).join("\n");
  if (htmlContent.includes("</head>")) {
    return htmlContent.replace("</head>", `${inlineCss}\n</head>`);
  }
  return `${inlineCss}\n${htmlContent}`;
}
