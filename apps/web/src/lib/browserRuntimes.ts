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

// Builds a self-contained Live Server HTML document bundling matching CSS and relative JS files.
export function buildHtmlPreviewSrcDoc(htmlContent: string, files: WorkspaceFile[], entryPath = ""): string {
  const folderPrefix = entryPath.includes("/")
    ? entryPath.slice(0, entryPath.lastIndexOf("/") + 1)
    : "";

  const scopedCss = files.filter((f) => {
    const low = f.path.toLowerCase();
    if (!low.endsWith(".css")) return false;
    return !folderPrefix || f.path.startsWith(folderPrefix) || !f.path.includes("/");
  });
  const cssToUse = scopedCss.length > 0 ? scopedCss : files.filter((f) => f.path.toLowerCase().endsWith(".css"));
  const inlineCss = cssToUse
    .map((c) => `<style data-file="${c.path}">\n${c.content}\n</style>`)
    .join("\n");

  let doc = htmlContent;
  // Inline local <script src="..."> references when matching workspace JS files exist
  doc = doc.replace(
    /<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
    (full, pre, srcRaw, post) => {
      const cleanSrc = srcRaw.replace(/^\.\//, "").replace(/^\//, "");
      if (/^https?:\/\//i.test(srcRaw)) return full;
      const match =
        files.find((f) => f.path === `${folderPrefix}${cleanSrc}`) ||
        files.find((f) => f.path === cleanSrc) ||
        files.find((f) => f.path.endsWith(`/${cleanSrc}`));
      if (!match) return full;
      return `<script${pre}${post} data-file="${match.path}">\n${match.content}\n</script>`;
    }
  );

  if (doc.includes("</head>")) {
    return doc.replace("</head>", `${inlineCss}\n</head>`);
  }
  return `${inlineCss}\n${doc}`;
}

export function buildCssPreviewHarness(cssFile: WorkspaceFile): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Live Server — ${cssFile.path}</title>
  <style>${cssFile.content}</style>
</head>
<body style="font-family: system-ui, sans-serif; padding: 24px;">
  <div class="container card">
    <h1 class="title">Live Server CSS Preview</h1>
    <p class="subtitle">Stylesheet: <code>${cssFile.path}</code></p>
    <button class="btn button primary">Sample Button</button>
    <div class="box content">
      <p>Edit <strong>${cssFile.path}</strong> to see live changes automatically.</p>
    </div>
  </div>
</body>
</html>`;
}
