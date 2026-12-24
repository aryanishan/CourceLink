import type { DetectionResult, LanguageSpec } from "@/types/ide";

// Client-side mirror of the central Language & Runtime Registry for zero-latency editor detection.
// Server always re-validates and resolves the authoritative runtime ID on execution (Section 5).
export const CLIENT_LANGUAGE_REGISTRY: LanguageSpec[] = [
  {
    language_id: "python",
    display_name: "Python",
    supported_extensions: [".py", ".pyw"],
    editor_mode: "python",
    runtime_id: "python-3.10-managed",
    runtime_version: "3.10+",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "stdin", "multi_file"],
    project_manifests: ["pyproject.toml", "requirements.txt"],
    default_template: 'def main():\n    print("Hello from Universal IDE (Python)!")\n\nif __name__ == "__main__":\n    main()\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "cpp",
    display_name: "C++",
    supported_extensions: [".cpp", ".cc", ".cxx", ".hpp", ".hh"],
    editor_mode: "cpp",
    runtime_id: "gcc-cpp20-managed",
    runtime_version: "C++20 (g++)",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["compile_run", "stdin", "multi_file"],
    project_manifests: ["CMakeLists.txt", "Makefile"],
    default_template: '#include <iostream>\n\nint main() {\n    std::cout << "Hello from Universal IDE (C++20)!" << std::endl;\n    return 0;\n}\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "c",
    display_name: "C",
    supported_extensions: [".c", ".h"],
    editor_mode: "c",
    runtime_id: "gcc-c17-managed",
    runtime_version: "C17 (gcc)",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["compile_run", "stdin"],
    project_manifests: ["Makefile"],
    default_template: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello from Universal IDE (C17)!\\n");\n    return 0;\n}\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "java",
    display_name: "Java",
    supported_extensions: [".java"],
    editor_mode: "java",
    runtime_id: "jdk-managed",
    runtime_version: "JDK",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["compile_run", "stdin", "multi_file"],
    project_manifests: ["pom.xml", "build.gradle"],
    default_template: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Universal IDE (Java)!");\n    }\n}\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "javascript",
    display_name: "JavaScript",
    supported_extensions: [".js", ".mjs", ".cjs"],
    editor_mode: "javascript",
    runtime_id: "js-worker-node",
    runtime_version: "ES2024 Worker / Node",
    supported_execution_engines: ["browser_worker", "server_worker"],
    preferred_engine: "browser_worker",
    capabilities: ["run", "browser_worker"],
    project_manifests: ["package.json"],
    default_template: "console.log('Hello from Universal IDE (JavaScript)!');\n",
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "typescript",
    display_name: "TypeScript",
    supported_extensions: [".ts", ".tsx"],
    editor_mode: "typescript",
    runtime_id: "ts-managed",
    runtime_version: "TypeScript 5.x",
    supported_execution_engines: ["browser_worker", "server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["typecheck_run"],
    project_manifests: ["tsconfig.json", "package.json"],
    default_template: "const message: string = 'Hello from Universal IDE (TypeScript)!';\nconsole.log(message);\n",
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "go",
    display_name: "Go",
    supported_extensions: [".go"],
    editor_mode: "go",
    runtime_id: "go-1.27-managed",
    runtime_version: "Go 1.27",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["compile_run", "stdin"],
    project_manifests: ["go.mod"],
    default_template: 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello from Universal IDE (Go)!")\n}\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "rust",
    display_name: "Rust",
    supported_extensions: [".rs"],
    editor_mode: "rust",
    runtime_id: "rust-cargo-managed",
    runtime_version: "Rust",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["compile_run"],
    project_manifests: ["Cargo.toml"],
    default_template: 'fn main() {\n    println!("Hello from Universal IDE (Rust)!");\n}\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "php",
    display_name: "PHP",
    supported_extensions: [".php"],
    editor_mode: "php",
    runtime_id: "php-cli-managed",
    runtime_version: "PHP 8",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run"],
    default_template: '<?php\necho "Hello from Universal IDE (PHP)!\\n";\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "ruby",
    display_name: "Ruby",
    supported_extensions: [".rb"],
    editor_mode: "ruby",
    runtime_id: "ruby-managed",
    runtime_version: "Ruby 3",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run"],
    default_template: "puts 'Hello from Universal IDE (Ruby)!'\n",
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "html",
    display_name: "HTML",
    supported_extensions: [".html", ".htm"],
    editor_mode: "html",
    runtime_id: "browser-sandbox-preview",
    runtime_version: "HTML5 Sandbox",
    supported_execution_engines: ["browser_preview"],
    preferred_engine: "browser_preview",
    capabilities: ["live_preview"],
    default_template: "<!DOCTYPE html>\n<html>\n<body>\n  <h1>Hello Preview!</h1>\n</body>\n</html>\n",
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "css",
    display_name: "CSS",
    supported_extensions: [".css"],
    editor_mode: "css",
    runtime_id: "static-stylesheet",
    runtime_version: "CSS3",
    supported_execution_engines: ["browser_preview"],
    preferred_engine: "browser_preview",
    capabilities: ["format"],
    default_template: "body { margin: 0; font-family: system-ui; }\n",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "sql",
    display_name: "SQL",
    supported_extensions: [".sql"],
    editor_mode: "sql",
    runtime_id: "sql-session-router",
    runtime_version: "PG / SQLite / DuckDB",
    supported_execution_engines: ["sql_session"],
    preferred_engine: "sql_session",
    capabilities: ["sql_lab"],
    default_template: "-- Run in SQL Lab!\nSELECT 1 AS ok;\n",
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "json",
    display_name: "JSON",
    supported_extensions: [".json"],
    editor_mode: "json",
    runtime_id: "data-document",
    runtime_version: "RFC 8259",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["format"],
    default_template: "{\n  \"name\": \"courcelink-project\"\n}\n",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "markdown",
    display_name: "Markdown",
    supported_extensions: [".md", ".markdown"],
    editor_mode: "markdown",
    runtime_id: "document-preview",
    runtime_version: "CommonMark",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["preview"],
    default_template: "# Notes\n",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
];

export const PLAINTEXT_SPEC: LanguageSpec = {
  language_id: "plaintext",
  display_name: "Plain Text",
  supported_extensions: [],
  editor_mode: "plaintext",
  runtime_id: "unsupported-text",
  runtime_version: "N/A",
  supported_execution_engines: [],
  preferred_engine: "",
  capabilities: ["edit"],
  default_template: "",
  runnable: false,
  deprecation_state: "active",
  registry_version: "2026.12.1",
};

export function detectLanguageClient(filename: string, projectPaths: string[] = []): DetectionResult {
  const clean = filename.trim();
  const lastDot = clean.lastIndexOf(".");
  const ext = lastDot >= 0 ? clean.slice(lastDot).toLowerCase() : "";

  const matched = CLIENT_LANGUAGE_REGISTRY.find((s) => s.supported_extensions.includes(ext));
  const spec = matched ?? PLAINTEXT_SPEC;

  let matchedManifest: string | undefined;
  if (spec.project_manifests && projectPaths.length > 0) {
    const basenames = new Set(projectPaths.map((p) => p.split("/").pop()?.toLowerCase() ?? ""));
    matchedManifest = spec.project_manifests.find((m) => basenames.has(m.toLowerCase()));
  }

  return {
    filename,
    normalized_extension: ext,
    language: spec,
    matched_manifest: matchedManifest,
    multi_file_hint: Boolean(matchedManifest),
    source: matched ? "extension" : "fallback",
  };
}

export function detectLanguageFromContent(
  content: string,
  fallbackFilename = "",
  projectPaths: string[] = []
): DetectionResult {
  const lower = content.toLowerCase();
  const trimmed = content.trim();

  let langId = "";
  if (lower.includes("<?php")) {
    langId = "php";
  } else if (lower.includes("<!doctype html") || lower.includes("<html") || lower.includes("<body")) {
    langId = "html";
  } else if (
    lower.includes("#include <iostream>") ||
    lower.includes("#include<iostream>") ||
    lower.includes("std::cout") ||
    lower.includes("std::cin") ||
    lower.includes("using namespace std") ||
    content.includes("cout <<") ||
    lower.includes("#include <bits/stdc++.h>") ||
    lower.includes("std::vector")
  ) {
    langId = "cpp";
  } else if (
    lower.includes("#include <stdio.h>") ||
    lower.includes("#include <stdlib.h>") ||
    lower.includes("#include<stdio.h>") ||
    (content.includes("printf(") && content.includes("int main"))
  ) {
    langId = "c";
  } else if (
    content.includes("public static void main") ||
    content.includes("System.out.print") ||
    (content.includes("public class ") && content.includes("{"))
  ) {
    langId = "java";
  } else if (content.includes("package main") && content.includes("func main(")) {
    langId = "go";
  } else if (content.includes("fn main()") && (content.includes("println!") || content.includes("let "))) {
    langId = "rust";
  } else if (
    (content.includes(": string") || content.includes(": number") || content.includes("interface ")) &&
    (content.includes("console.log") || content.includes("export ") || content.includes("=>"))
  ) {
    langId = "typescript";
  } else if (
    content.includes("console.log(") ||
    content.includes("process.stdout") ||
    content.includes("require(") ||
    (content.includes("function ") && content.includes("{"))
  ) {
    langId = "javascript";
  } else if (
    (/^(select|with|create table|insert into|update|delete from|explain|drop table|alter table)\b/i.test(
      trimmed
    ) ||
      /\n(select|create table|insert into)\b/i.test(lower)) &&
    !content.includes("def ") &&
    !content.includes("print(")
  ) {
    langId = "sql";
  } else if (
    content.includes("def ") &&
    content.includes("end") &&
    content.includes("puts ") &&
    !content.includes(":")
  ) {
    langId = "ruby";
  } else if (
    content.includes("print(") ||
    content.includes("if __name__") ||
    (/^\s*def\s+\w+\s*\(.*\)\s*:/m.test(content)) ||
    /^\s*(import|from)\s+\w+/m.test(trimmed)
  ) {
    langId = "python";
  }

  if (langId) {
    const matched = CLIENT_LANGUAGE_REGISTRY.find((s) => s.language_id === langId);
    if (matched) {
      return {
        filename: fallbackFilename,
        normalized_extension: matched.supported_extensions[0] || "",
        language: matched,
        multi_file_hint: false,
        source: "extension",
      };
    }
  }

  return detectLanguageClient(fallbackFilename, projectPaths);
}

export function getRunExtensionLabel(filename: string | null): string {
  if (!filename) return "Run File";
  const det = detectLanguageClient(filename);
  const ext = det.normalized_extension;
  if (det.source === "extension" && det.language.runnable) {
    return `Run ${det.language.display_name} File${ext ? ` (${ext})` : ""}`;
  }
  return `Run ${ext || filename} File`;
}
