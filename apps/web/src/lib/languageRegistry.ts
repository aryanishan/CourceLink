import type { DetectionResult, LanguageSpec } from "@/types/ide";

// Client-side mirror of the central Language & Runtime Registry for zero-latency editor detection.
// Server always re-validates and resolves the authoritative runtime ID on execution (Section 5).
export const CLIENT_LANGUAGE_REGISTRY: LanguageSpec[] = [
  {
    language_id: "python",
    display_name: "Python",
    supported_extensions: [".py", ".pyw", ".pyi", ".pyx", ".pxd"],
    editor_mode: "python",
    runtime_id: "python-3.10-managed",
    runtime_version: "3.10+",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "stdin", "multi_file"],
    project_manifests: ["pyproject.toml", "requirements.txt", "Pipfile"],
    default_template: 'def main():\n    print("Hello from Universal IDE (Python)!")\n\nif __name__ == "__main__":\n    main()\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "jupyter",
    display_name: "Jupyter Notebook",
    supported_extensions: [".ipynb"],
    editor_mode: "json",
    runtime_id: "jupyter-python-managed",
    runtime_version: "nbformat 4 / Python 3",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "notebook_cells", "stdin"],
    project_manifests: ["requirements.txt", "pyproject.toml"],
    default_template: '{\n  "cells": [\n    {\n      "cell_type": "code",\n      "execution_count": null,\n      "metadata": {},\n      "outputs": [],\n      "source": [\n        "print(\'Hello from CourceLink Jupyter Notebook!\')\\n"\n      ]\n    }\n  ],\n  "metadata": {\n    "kernelspec": {\n      "display_name": "Python 3",\n      "language": "python",\n      "name": "python3"\n    },\n    "language_info": {\n      "name": "python"\n    }\n  },\n  "nbformat": 4,\n  "nbformat_minor": 5\n}\n',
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
    supported_extensions: [".json", ".jsonc", ".json5", ".jsonl", ".ndjson", ".geojson", ".webmanifest"],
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
    supported_extensions: [".md", ".markdown", ".mdx"],
    editor_mode: "markdown",
    runtime_id: "document-preview",
    runtime_version: "CommonMark / MDX",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["preview"],
    default_template: "# Notes\n",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "csharp",
    display_name: "C#",
    supported_extensions: [".cs", ".csx", ".razor"],
    editor_mode: "csharp",
    runtime_id: "dotnet-csharp",
    runtime_version: ".NET / C# 12",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["compile_run", "edit"],
    default_template: 'using System;\n\nConsole.WriteLine("Hello from C#!");\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "kotlin",
    display_name: "Kotlin",
    supported_extensions: [".kt", ".kts"],
    editor_mode: "kotlin",
    runtime_id: "kotlin-jvm",
    runtime_version: "Kotlin 2.x",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: 'fun main() {\n    println("Hello from Kotlin!")\n}\n',
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "swift",
    display_name: "Swift",
    supported_extensions: [".swift"],
    editor_mode: "swift",
    runtime_id: "swift-lang",
    runtime_version: "Swift 6",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: 'print("Hello from Swift!")\n',
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "dart",
    display_name: "Dart",
    supported_extensions: [".dart"],
    editor_mode: "dart",
    runtime_id: "dart-sdk",
    runtime_version: "Dart 3.x",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "edit"],
    default_template: "void main() {\n  print('Hello from Dart!');\n}\n",
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "r",
    display_name: "R / RMarkdown",
    supported_extensions: [".r", ".rmd"],
    editor_mode: "r",
    runtime_id: "r-cran",
    runtime_version: "R 4.x",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "edit"],
    default_template: 'cat("Hello from R!\\n")\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "lua",
    display_name: "Lua",
    supported_extensions: [".lua"],
    editor_mode: "lua",
    runtime_id: "lua-5.4",
    runtime_version: "Lua 5.4",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "edit"],
    default_template: 'print("Hello from Lua!")\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "perl",
    display_name: "Perl",
    supported_extensions: [".pl", ".pm"],
    editor_mode: "perl",
    runtime_id: "perl-5",
    runtime_version: "Perl 5",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "edit"],
    default_template: 'print "Hello from Perl!\\n";\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "shell",
    display_name: "Shell / Bash",
    supported_extensions: [".sh", ".bash", ".zsh", ".fish", ".ksh"],
    editor_mode: "shell",
    runtime_id: "posix-shell",
    runtime_version: "Bash / sh",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "edit"],
    default_template: '#!/usr/bin/env bash\necho "Hello from Shell!"\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "powershell",
    display_name: "PowerShell",
    supported_extensions: [".ps1", ".psm1", ".psd1"],
    editor_mode: "powershell",
    runtime_id: "powershell-managed",
    runtime_version: "PowerShell 5/7",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "edit"],
    default_template: 'Write-Output "Hello from PowerShell!"\n',
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "batch",
    display_name: "Windows Batch",
    supported_extensions: [".bat", ".cmd"],
    editor_mode: "bat",
    runtime_id: "cmd-batch",
    runtime_version: "CMD",
    supported_execution_engines: ["server_worker"],
    preferred_engine: "server_worker",
    capabilities: ["run", "edit"],
    default_template: "@echo off\necho Hello from Batch!\n",
    runnable: true,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "scala",
    display_name: "Scala",
    supported_extensions: [".scala", ".sc", ".sbt"],
    editor_mode: "scala",
    runtime_id: "scala-jvm",
    runtime_version: "Scala 3",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "groovy",
    display_name: "Groovy / Gradle",
    supported_extensions: [".groovy", ".gradle"],
    editor_mode: "java",
    runtime_id: "groovy-jvm",
    runtime_version: "Groovy",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "objc",
    display_name: "Objective-C",
    supported_extensions: [".m", ".mm"],
    editor_mode: "objective-c",
    runtime_id: "clang-objc",
    runtime_version: "Obj-C",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "julia",
    display_name: "Julia",
    supported_extensions: [".jl"],
    editor_mode: "julia",
    runtime_id: "julia-lang",
    runtime_version: "Julia 1.x",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "haskell",
    display_name: "Haskell",
    supported_extensions: [".hs", ".lhs"],
    editor_mode: "plaintext",
    runtime_id: "ghc-haskell",
    runtime_version: "Haskell",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "elixir",
    display_name: "Elixir / Erlang",
    supported_extensions: [".ex", ".exs", ".erl", ".hrl"],
    editor_mode: "elixir",
    runtime_id: "beam-vm",
    runtime_version: "Elixir / OTP",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "clojure",
    display_name: "Clojure",
    supported_extensions: [".clj", ".cljs", ".cljc", ".edn"],
    editor_mode: "clojure",
    runtime_id: "clojure-jvm",
    runtime_version: "Clojure",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "fsharp",
    display_name: "F# / OCaml",
    supported_extensions: [".fs", ".fsi", ".fsx", ".ml", ".mli", ".re", ".rei"],
    editor_mode: "fsharp",
    runtime_id: "ml-family",
    runtime_version: "F# / OCaml",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "zig",
    display_name: "Zig / Nim / V / D",
    supported_extensions: [".zig", ".nim", ".cr", ".odin", ".d", ".v"],
    editor_mode: "rust",
    runtime_id: "systems-modern",
    runtime_version: "Native Systems",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "legacy_systems",
    display_name: "Pascal / Fortran / COBOL / Assembly",
    supported_extensions: [".pas", ".pp", ".dpr", ".f", ".for", ".f90", ".f95", ".f03", ".cob", ".cbl", ".asm", ".s", ".nasm", ".vb", ".vbs", ".tcl", ".awk"],
    editor_mode: "pascal",
    runtime_id: "classic-systems",
    runtime_version: "Classic / ASM",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "blockchain",
    display_name: "Solidity / Move / WebAssembly",
    supported_extensions: [".sol", ".move", ".cairo", ".wat", ".wasm"],
    editor_mode: "sol",
    runtime_id: "smart-contract-wasm",
    runtime_version: "EVM / Wasm",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "matlab",
    display_name: "MATLAB / Octave",
    supported_extensions: [".mat", ".mlx", ".sci"],
    editor_mode: "plaintext",
    runtime_id: "scientific-compute",
    runtime_version: "MATLAB",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "web_frameworks",
    display_name: "JSX / Vue / Svelte / Astro",
    supported_extensions: [".jsx", ".vue", ".svelte", ".astro", ".ejs", ".hbs", ".pug", ".njk", ".liquid", ".erb", ".jsp"],
    editor_mode: "html",
    runtime_id: "web-component",
    runtime_version: "Web Components",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "scss",
    display_name: "SCSS / Sass / Less",
    supported_extensions: [".scss", ".sass", ".less", ".styl"],
    editor_mode: "scss",
    runtime_id: "css-preprocessor",
    runtime_version: "Stylesheet",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["format"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "xml",
    display_name: "XML / SVG / XAML",
    supported_extensions: [".xml", ".xsl", ".xslt", ".xsd", ".svg", ".xaml", ".plist", ".csproj", ".vbproj", ".fsproj", ".xhtml"],
    editor_mode: "xml",
    runtime_id: "xml-document",
    runtime_version: "XML 1.0",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "yaml",
    display_name: "YAML",
    supported_extensions: [".yml", ".yaml"],
    editor_mode: "yaml",
    runtime_id: "config-yaml",
    runtime_version: "YAML 1.2",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["format"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "toml_ini",
    display_name: "TOML / INI / Env / Config",
    supported_extensions: [".toml", ".ini", ".cfg", ".conf", ".properties", ".env", ".editorconfig", ".gitignore", ".gitattributes", ".gitmodules", ".npmrc", ".nvmrc", ".dockerignore", ".nginx", ".log"],
    editor_mode: "ini",
    runtime_id: "config-file",
    runtime_version: "Config",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "docker",
    display_name: "Dockerfile / Container",
    supported_extensions: [".dockerfile", ".containerfile"],
    editor_mode: "dockerfile",
    runtime_id: "docker-container",
    runtime_version: "OCI",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "makefile",
    display_name: "Makefile / CMake",
    supported_extensions: [".mk", ".cmake"],
    editor_mode: "shell",
    runtime_id: "build-system",
    runtime_version: "Make / CMake",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "infra_hcl",
    display_name: "Terraform / HCL / Nix",
    supported_extensions: [".tf", ".tfvars", ".hcl", ".bicep", ".nix"],
    editor_mode: "hcl",
    runtime_id: "iac-config",
    runtime_version: "IaC",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "graphql",
    display_name: "GraphQL / Prisma / Protobuf",
    supported_extensions: [".graphql", ".gql", ".prisma", ".proto"],
    editor_mode: "graphql",
    runtime_id: "api-schema",
    runtime_version: "Schema",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "csv",
    display_name: "CSV / Tabular Data",
    supported_extensions: [".csv", ".tsv", ".parquet", ".arrow", ".avro"],
    editor_mode: "plaintext",
    runtime_id: "tabular-dataset",
    runtime_version: "Tabular / Columnar",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["data_preview"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "latex_docs",
    display_name: "LaTeX / Markup Docs",
    supported_extensions: [".tex", ".sty", ".cls", ".bib", ".rst", ".adoc", ".asciidoc", ".org", ".rtf", ".txt", ".text"],
    editor_mode: "markdown",
    runtime_id: "text-document",
    runtime_version: "Document",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["edit"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "pdf_ebook",
    display_name: "PDF / eBook Document",
    supported_extensions: [".pdf", ".epub", ".mobi", ".azw3", ".djvu"],
    editor_mode: "plaintext",
    runtime_id: "portable-document",
    runtime_version: "PDF / eBook",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["document"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "office_word",
    display_name: "Word / Document",
    supported_extensions: [".doc", ".docx", ".dotx", ".odt", ".pages", ".wpd"],
    editor_mode: "plaintext",
    runtime_id: "office-word",
    runtime_version: "Document",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["document"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "office_excel",
    display_name: "Excel / Spreadsheet",
    supported_extensions: [".xls", ".xlsx", ".xlsm", ".xlsb", ".ods", ".numbers"],
    editor_mode: "plaintext",
    runtime_id: "office-spreadsheet",
    runtime_version: "Spreadsheet",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["document"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "office_slides",
    display_name: "PowerPoint / Presentation",
    supported_extensions: [".ppt", ".pptx", ".ppsx", ".odp", ".key"],
    editor_mode: "plaintext",
    runtime_id: "office-presentation",
    runtime_version: "Presentation",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["document"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "image",
    display_name: "Image / Vector Asset",
    supported_extensions: [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico", ".tiff", ".tif", ".heic", ".avif", ".psd", ".ai", ".fig", ".sketch"],
    editor_mode: "plaintext",
    runtime_id: "media-image",
    runtime_version: "Image",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["asset"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "media_av",
    display_name: "Audio / Video Media",
    supported_extensions: [".mp3", ".wav", ".flac", ".aac", ".ogg", ".m4a", ".mp4", ".mkv", ".mov", ".avi", ".webm"],
    editor_mode: "plaintext",
    runtime_id: "media-av",
    runtime_version: "Audio/Video",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["asset"],
    default_template: "",
    runnable: false,
    deprecation_state: "active",
    registry_version: "2026.12.1",
  },
  {
    language_id: "archive_binary",
    display_name: "Archive / Binary / Font",
    supported_extensions: [".zip", ".tar", ".gz", ".tgz", ".bz2", ".xz", ".7z", ".rar", ".jar", ".war", ".exe", ".dll", ".so", ".dylib", ".bin", ".iso", ".ttf", ".otf", ".woff", ".woff2", ".db", ".sqlite"],
    editor_mode: "plaintext",
    runtime_id: "binary-archive",
    runtime_version: "Binary / Archive",
    supported_execution_engines: [],
    preferred_engine: "",
    capabilities: ["archive"],
    default_template: "",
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

const EXT_TO_SPEC = new Map<string, LanguageSpec>();
const ID_TO_SPEC = new Map<string, LanguageSpec>();
for (const spec of CLIENT_LANGUAGE_REGISTRY) {
  ID_TO_SPEC.set(spec.language_id, spec);
  for (const ext of spec.supported_extensions) {
    EXT_TO_SPEC.set(ext.toLowerCase(), spec);
  }
}

const EXACT_BASENAME_TO_LANG: Record<string, string> = {
  dockerfile: "docker",
  containerfile: "docker",
  makefile: "makefile",
  gnumakefile: "makefile",
  "cmakelists.txt": "makefile",
  jenkinsfile: "groovy",
  vagrantfile: "ruby",
  rakefile: "ruby",
  gemfile: "ruby",
  ".gitignore": "toml_ini",
  ".gitattributes": "toml_ini",
  ".gitmodules": "toml_ini",
  ".dockerignore": "toml_ini",
  ".editorconfig": "toml_ini",
  ".env": "toml_ini",
  ".env.local": "toml_ini",
  ".env.example": "toml_ini",
  ".npmrc": "toml_ini",
  ".nvmrc": "toml_ini",
  license: "latex_docs",
  readme: "markdown",
  changelog: "markdown",
};

export function detectLanguageClient(filename: string, projectPaths: string[] = []): DetectionResult {
  const clean = filename.trim();
  const base = (clean.split("/").pop() || clean).toLowerCase();
  const lastDot = clean.lastIndexOf(".");
  const ext = lastDot >= 0 ? clean.slice(lastDot).toLowerCase() : "";

  let matched = EXT_TO_SPEC.get(ext);
  let matchedByManifestName = false;
  if (!matched) {
    const byName =
      EXACT_BASENAME_TO_LANG[base] ||
      (base.startsWith(".env.") ? "toml_ini" : base.startsWith("dockerfile.") ? "docker" : "");
    if (byName) {
      matched = ID_TO_SPEC.get(byName);
      matchedByManifestName = Boolean(matched);
    }
  }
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
    source: matched ? (matchedByManifestName ? "manifest" : "extension") : "fallback",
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
  if (
    fallbackFilename.trim().toLowerCase().endsWith(".ipynb") ||
    (content.includes('"nbformat"') && content.includes('"cells"'))
  ) {
    langId = "jupyter";
  } else if (/^#!\/(?:usr\/bin\/env\s+)?(?:bash|sh|zsh)\b/.test(trimmed)) {
    langId = "shell";
  } else if (lower.includes("<?php")) {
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
