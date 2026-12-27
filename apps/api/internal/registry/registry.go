package registry

import (
	"path/filepath"
	"strings"
)

// LanguageSpec defines an entry in the central, versioned Language & Runtime Registry (Section 5).
// Client-supplied runtime IDs/commands are never trusted; the server resolves runtimes from this allowlist.
type LanguageSpec struct {
	LanguageID        string   `json:"language_id"`
	DisplayName       string   `json:"display_name"`
	Extensions        []string `json:"supported_extensions"`
	EditorMode        string   `json:"editor_mode"`
	RuntimeID         string   `json:"runtime_id"`
	RuntimeVersion    string   `json:"runtime_version"`
	ExecutionEngines  []string `json:"supported_execution_engines"` // browser_worker, server_worker, browser_preview, sql_session
	PreferredEngine   string   `json:"preferred_engine"`
	Capabilities      []string `json:"capabilities"`
	ProjectManifests  []string `json:"project_manifests,omitempty"`
	DefaultTemplate   string   `json:"default_template"`
	Runnable          bool     `json:"runnable"`
	DeprecationState  string   `json:"deprecation_state"`
	RegistryVersion   string   `json:"registry_version"`
	SecurityPatchInfo string   `json:"security_patch_info"`
}

type DetectionResult struct {
	Filename        string       `json:"filename"`
	NormalizedExt   string       `json:"normalized_extension"`
	Language        LanguageSpec `json:"language"`
	MatchedManifest string       `json:"matched_manifest,omitempty"`
	MultiFileHint   bool         `json:"multi_file_hint"`
	Source          string       `json:"source"` // extension | manifest | fallback
}

const RegistryVersion = "2026.12.1"

var Specs = []LanguageSpec{
	{
		LanguageID:       "python",
		DisplayName:      "Python",
		Extensions:       []string{".py", ".pyw", ".pyi", ".pyx", ".pxd"},
		EditorMode:       "python",
		RuntimeID:        "python-3.10-managed",
		RuntimeVersion:   "3.10+",
		ExecutionEngines: []string{"server_worker", "browser_pyodide"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "stdin", "multi_file", "packages_std"},
		ProjectManifests: []string{"pyproject.toml", "requirements.txt", "Pipfile"},
		DefaultTemplate:  "def main():\n    print(\"Hello from Universal IDE (Python)!\")\n\nif __name__ == \"__main__\":\n    main()\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "jupyter",
		DisplayName:      "Jupyter Notebook",
		Extensions:       []string{".ipynb"},
		EditorMode:       "json",
		RuntimeID:        "jupyter-python-managed",
		RuntimeVersion:   "nbformat 4 / Python 3",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "notebook_cells", "stdin"},
		ProjectManifests: []string{"requirements.txt", "pyproject.toml"},
		DefaultTemplate:  "{\n  \"cells\": [\n    {\n      \"cell_type\": \"code\",\n      \"execution_count\": null,\n      \"metadata\": {},\n      \"outputs\": [],\n      \"source\": [\n        \"print('Hello from CourceLink Jupyter Notebook!')\\n\"\n      ]\n    }\n  ],\n  \"metadata\": {\n    \"kernelspec\": {\n      \"display_name\": \"Python 3\",\n      \"language\": \"python\",\n      \"name\": \"python3\"\n    },\n    \"language_info\": {\n      \"name\": \"python\"\n    }\n  },\n  \"nbformat\": 4,\n  \"nbformat_minor\": 5\n}\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "cpp",
		DisplayName:      "C++",
		Extensions:       []string{".cpp", ".cc", ".cxx", ".hpp", ".hh"},
		EditorMode:       "cpp",
		RuntimeID:        "gcc-cpp20-managed",
		RuntimeVersion:   "C++20 (g++)",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"compile_run", "stdin", "multi_file"},
		ProjectManifests: []string{"CMakeLists.txt", "Makefile"},
		DefaultTemplate:  "#include <iostream>\n\nint main() {\n    std::cout << \"Hello from Universal IDE (C++20)!\" << std::endl;\n    return 0;\n}\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "c",
		DisplayName:      "C",
		Extensions:       []string{".c", ".h"},
		EditorMode:       "c",
		RuntimeID:        "gcc-c17-managed",
		RuntimeVersion:   "C17 (gcc)",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"compile_run", "stdin", "multi_file"},
		ProjectManifests: []string{"Makefile"},
		DefaultTemplate:  "#include <stdio.h>\n\nint main(void) {\n    printf(\"Hello from Universal IDE (C17)!\\n\");\n    return 0;\n}\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "java",
		DisplayName:      "Java",
		Extensions:       []string{".java"},
		EditorMode:       "java",
		RuntimeID:        "jdk-managed",
		RuntimeVersion:   "OpenJDK / Oracle JDK",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"compile_run", "stdin", "multi_file"},
		ProjectManifests: []string{"pom.xml", "build.gradle"},
		DefaultTemplate:  "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello from Universal IDE (Java)!\");\n    }\n}\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "javascript",
		DisplayName:      "JavaScript",
		Extensions:       []string{".js", ".mjs", ".cjs"},
		EditorMode:       "javascript",
		RuntimeID:        "js-worker-node",
		RuntimeVersion:   "ES2024 / Node 24",
		ExecutionEngines: []string{"browser_worker", "server_worker"},
		PreferredEngine:  "browser_worker",
		Capabilities:     []string{"run", "browser_worker", "stdin", "multi_file"},
		ProjectManifests: []string{"package.json"},
		DefaultTemplate:  "console.log('Hello from Universal IDE (JavaScript)!');\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "typescript",
		DisplayName:      "TypeScript",
		Extensions:       []string{".ts", ".tsx"},
		EditorMode:       "typescript",
		RuntimeID:        "ts-managed",
		RuntimeVersion:   "TypeScript 5.x",
		ExecutionEngines: []string{"browser_worker", "server_worker"},
		PreferredEngine:  "browser_worker",
		Capabilities:     []string{"typecheck_run", "browser_worker", "multi_file"},
		ProjectManifests: []string{"tsconfig.json", "package.json"},
		DefaultTemplate:  "const greet = (name: string): string => `Hello, ${name}!`;\nconsole.log(greet('Universal IDE'));\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "go",
		DisplayName:      "Go",
		Extensions:       []string{".go"},
		EditorMode:       "go",
		RuntimeID:        "go-1.27-managed",
		RuntimeVersion:   "Go 1.27",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"compile_run", "stdin", "multi_file"},
		ProjectManifests: []string{"go.mod"},
		DefaultTemplate:  "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tfmt.Println(\"Hello from Universal IDE (Go)!\")\n}\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "rust",
		DisplayName:      "Rust",
		Extensions:       []string{".rs"},
		EditorMode:       "rust",
		RuntimeID:        "rust-cargo-managed",
		RuntimeVersion:   "Rust 1.x",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"compile_run", "stdin", "multi_file"},
		ProjectManifests: []string{"Cargo.toml"},
		DefaultTemplate:  "fn main() {\n    println!(\"Hello from Universal IDE (Rust)!\");\n}\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "php",
		DisplayName:      "PHP",
		Extensions:       []string{".php"},
		EditorMode:       "php",
		RuntimeID:        "php-cli-managed",
		RuntimeVersion:   "PHP 8.x",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "stdin"},
		ProjectManifests: []string{"composer.json"},
		DefaultTemplate:  "<?php\necho \"Hello from Universal IDE (PHP)!\\n\";\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "ruby",
		DisplayName:      "Ruby",
		Extensions:       []string{".rb"},
		EditorMode:       "ruby",
		RuntimeID:        "ruby-managed",
		RuntimeVersion:   "Ruby 3.x",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "stdin"},
		ProjectManifests: []string{"Gemfile"},
		DefaultTemplate:  "puts 'Hello from Universal IDE (Ruby)!'\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "html",
		DisplayName:      "HTML / Web",
		Extensions:       []string{".html", ".htm"},
		EditorMode:       "html",
		RuntimeID:        "browser-sandbox-preview",
		RuntimeVersion:   "HTML5 Sandbox",
		ExecutionEngines: []string{"browser_preview"},
		PreferredEngine:  "browser_preview",
		Capabilities:     []string{"live_preview", "css_js_bundle"},
		DefaultTemplate:  "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <title>Preview</title>\n</head>\n<body>\n  <h1>Hello from Universal IDE!</h1>\n</body>\n</html>\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "css",
		DisplayName:      "CSS",
		Extensions:       []string{".css"},
		EditorMode:       "css",
		RuntimeID:        "static-stylesheet",
		RuntimeVersion:   "CSS3",
		ExecutionEngines: []string{"browser_preview"},
		PreferredEngine:  "browser_preview",
		Capabilities:     []string{"format", "preview_asset"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "sql",
		DisplayName:      "SQL",
		Extensions:       []string{".sql"},
		EditorMode:       "sql",
		RuntimeID:        "sql-session-router",
		RuntimeVersion:   "PostgreSQL / SQLite / DuckDB",
		ExecutionEngines: []string{"sql_session"},
		PreferredEngine:  "sql_session",
		Capabilities:     []string{"sql_lab", "schema_autocomplete", "explain"},
		DefaultTemplate:  "-- Select an engine in SQL Lab (PostgreSQL, SQLite, or DuckDB) and run!\nSELECT 'Hello from SQL Lab!' AS message;\n",
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "json",
		DisplayName:      "JSON",
		Extensions:       []string{".json", ".jsonc", ".json5", ".jsonl", ".ndjson", ".geojson", ".webmanifest"},
		EditorMode:       "json",
		RuntimeID:        "data-document",
		RuntimeVersion:   "RFC 8259",
		ExecutionEngines: []string{},
		Capabilities:     []string{"validate", "format"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "markdown",
		DisplayName:      "Markdown",
		Extensions:       []string{".md", ".markdown", ".mdx"},
		EditorMode:       "markdown",
		RuntimeID:        "document-preview",
		RuntimeVersion:   "CommonMark / MDX",
		ExecutionEngines: []string{},
		Capabilities:     []string{"preview"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "csharp",
		DisplayName:      "C#",
		Extensions:       []string{".cs", ".csx", ".razor"},
		EditorMode:       "csharp",
		RuntimeID:        "dotnet-csharp",
		RuntimeVersion:   ".NET / C# 12",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"compile_run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "kotlin",
		DisplayName:      "Kotlin",
		Extensions:       []string{".kt", ".kts"},
		EditorMode:       "kotlin",
		RuntimeID:        "kotlin-jvm",
		RuntimeVersion:   "Kotlin 2.x",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"compile_run", "edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "swift",
		DisplayName:      "Swift",
		Extensions:       []string{".swift"},
		EditorMode:       "swift",
		RuntimeID:        "swift-lang",
		RuntimeVersion:   "Swift 6",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "dart",
		DisplayName:      "Dart",
		Extensions:       []string{".dart"},
		EditorMode:       "dart",
		RuntimeID:        "dart-sdk",
		RuntimeVersion:   "Dart 3.x",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "r",
		DisplayName:      "R / RMarkdown",
		Extensions:       []string{".r", ".rmd"},
		EditorMode:       "r",
		RuntimeID:        "r-cran",
		RuntimeVersion:   "R 4.x",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "lua",
		DisplayName:      "Lua",
		Extensions:       []string{".lua"},
		EditorMode:       "lua",
		RuntimeID:        "lua-5.4",
		RuntimeVersion:   "Lua 5.4",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "perl",
		DisplayName:      "Perl",
		Extensions:       []string{".pl", ".pm"},
		EditorMode:       "perl",
		RuntimeID:        "perl-5",
		RuntimeVersion:   "Perl 5",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "shell",
		DisplayName:      "Shell / Bash",
		Extensions:       []string{".sh", ".bash", ".zsh", ".fish", ".ksh"},
		EditorMode:       "shell",
		RuntimeID:        "posix-shell",
		RuntimeVersion:   "Bash / sh",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "powershell",
		DisplayName:      "PowerShell",
		Extensions:       []string{".ps1", ".psm1", ".psd1"},
		EditorMode:       "powershell",
		RuntimeID:        "powershell-managed",
		RuntimeVersion:   "PowerShell 5/7",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "batch",
		DisplayName:      "Windows Batch",
		Extensions:       []string{".bat", ".cmd"},
		EditorMode:       "bat",
		RuntimeID:        "cmd-batch",
		RuntimeVersion:   "CMD",
		ExecutionEngines: []string{"server_worker"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "edit"},
		Runnable:         true,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "scala",
		DisplayName:      "Scala",
		Extensions:       []string{".scala", ".sc", ".sbt"},
		EditorMode:       "scala",
		RuntimeID:        "scala-jvm",
		RuntimeVersion:   "Scala 3",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "groovy",
		DisplayName:      "Groovy / Gradle",
		Extensions:       []string{".groovy", ".gradle"},
		EditorMode:       "java",
		RuntimeID:        "groovy-jvm",
		RuntimeVersion:   "Groovy",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "objc",
		DisplayName:      "Objective-C",
		Extensions:       []string{".m", ".mm"},
		EditorMode:       "objective-c",
		RuntimeID:        "clang-objc",
		RuntimeVersion:   "Obj-C",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "julia",
		DisplayName:      "Julia",
		Extensions:       []string{".jl"},
		EditorMode:       "julia",
		RuntimeID:        "julia-lang",
		RuntimeVersion:   "Julia 1.x",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "haskell",
		DisplayName:      "Haskell",
		Extensions:       []string{".hs", ".lhs"},
		EditorMode:       "plaintext",
		RuntimeID:        "ghc-haskell",
		RuntimeVersion:   "Haskell",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "elixir",
		DisplayName:      "Elixir / Erlang",
		Extensions:       []string{".ex", ".exs", ".erl", ".hrl"},
		EditorMode:       "elixir",
		RuntimeID:        "beam-vm",
		RuntimeVersion:   "Elixir / OTP",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "clojure",
		DisplayName:      "Clojure",
		Extensions:       []string{".clj", ".cljs", ".cljc", ".edn"},
		EditorMode:       "clojure",
		RuntimeID:        "clojure-jvm",
		RuntimeVersion:   "Clojure",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "fsharp",
		DisplayName:      "F# / OCaml",
		Extensions:       []string{".fs", ".fsi", ".fsx", ".ml", ".mli", ".re", ".rei"},
		EditorMode:       "fsharp",
		RuntimeID:        "ml-family",
		RuntimeVersion:   "F# / OCaml",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "zig",
		DisplayName:      "Zig / Nim / V / D",
		Extensions:       []string{".zig", ".nim", ".cr", ".odin", ".d", ".v"},
		EditorMode:       "rust",
		RuntimeID:        "systems-modern",
		RuntimeVersion:   "Native Systems",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "legacy_systems",
		DisplayName:      "Pascal / Fortran / COBOL / Assembly",
		Extensions:       []string{".pas", ".pp", ".dpr", ".f", ".for", ".f90", ".f95", ".f03", ".cob", ".cbl", ".asm", ".s", ".nasm", ".vb", ".vbs", ".tcl", ".awk"},
		EditorMode:       "pascal",
		RuntimeID:        "classic-systems",
		RuntimeVersion:   "Classic / ASM",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "blockchain",
		DisplayName:      "Solidity / Move / WebAssembly",
		Extensions:       []string{".sol", ".move", ".cairo", ".wat", ".wasm"},
		EditorMode:       "sol",
		RuntimeID:        "smart-contract-wasm",
		RuntimeVersion:   "EVM / Wasm",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "matlab",
		DisplayName:      "MATLAB / Octave",
		Extensions:       []string{".mat", ".mlx", ".sci"},
		EditorMode:       "plaintext",
		RuntimeID:        "scientific-compute",
		RuntimeVersion:   "MATLAB",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "web_frameworks",
		DisplayName:      "JSX / Vue / Svelte / Astro",
		Extensions:       []string{".jsx", ".vue", ".svelte", ".astro", ".ejs", ".hbs", ".pug", ".njk", ".liquid", ".erb", ".jsp"},
		EditorMode:       "html",
		RuntimeID:        "web-component",
		RuntimeVersion:   "Web Components",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "scss",
		DisplayName:      "SCSS / Sass / Less",
		Extensions:       []string{".scss", ".sass", ".less", ".styl"},
		EditorMode:       "scss",
		RuntimeID:        "css-preprocessor",
		RuntimeVersion:   "Stylesheet",
		ExecutionEngines: []string{},
		Capabilities:     []string{"format"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "xml",
		DisplayName:      "XML / SVG / XAML",
		Extensions:       []string{".xml", ".xsl", ".xslt", ".xsd", ".svg", ".xaml", ".plist", ".csproj", ".vbproj", ".fsproj", ".xhtml"},
		EditorMode:       "xml",
		RuntimeID:        "xml-document",
		RuntimeVersion:   "XML 1.0",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "yaml",
		DisplayName:      "YAML",
		Extensions:       []string{".yml", ".yaml"},
		EditorMode:       "yaml",
		RuntimeID:        "config-yaml",
		RuntimeVersion:   "YAML 1.2",
		ExecutionEngines: []string{},
		Capabilities:     []string{"format"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "toml_ini",
		DisplayName:      "TOML / INI / Env / Config",
		Extensions:       []string{".toml", ".ini", ".cfg", ".conf", ".properties", ".env", ".editorconfig", ".gitignore", ".gitattributes", ".gitmodules", ".npmrc", ".nvmrc", ".dockerignore", ".nginx", ".log"},
		EditorMode:       "ini",
		RuntimeID:        "config-file",
		RuntimeVersion:   "Config",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "docker",
		DisplayName:      "Dockerfile / Container",
		Extensions:       []string{".dockerfile", ".containerfile"},
		EditorMode:       "dockerfile",
		RuntimeID:        "docker-container",
		RuntimeVersion:   "OCI",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "makefile",
		DisplayName:      "Makefile / CMake",
		Extensions:       []string{".mk", ".cmake"},
		EditorMode:       "shell",
		RuntimeID:        "build-system",
		RuntimeVersion:   "Make / CMake",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "infra_hcl",
		DisplayName:      "Terraform / HCL / Nix",
		Extensions:       []string{".tf", ".tfvars", ".hcl", ".bicep", ".nix"},
		EditorMode:       "hcl",
		RuntimeID:        "iac-config",
		RuntimeVersion:   "IaC",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "graphql",
		DisplayName:      "GraphQL / Prisma / Protobuf",
		Extensions:       []string{".graphql", ".gql", ".prisma", ".proto"},
		EditorMode:       "graphql",
		RuntimeID:        "api-schema",
		RuntimeVersion:   "Schema",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "csv",
		DisplayName:      "CSV / Tabular Data",
		Extensions:       []string{".csv", ".tsv", ".parquet", ".arrow", ".avro"},
		EditorMode:       "plaintext",
		RuntimeID:        "tabular-dataset",
		RuntimeVersion:   "Tabular / Columnar",
		ExecutionEngines: []string{},
		Capabilities:     []string{"data_preview"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "latex_docs",
		DisplayName:      "LaTeX / Markup Docs",
		Extensions:       []string{".tex", ".sty", ".cls", ".bib", ".rst", ".adoc", ".asciidoc", ".org", ".rtf", ".txt", ".text"},
		EditorMode:       "markdown",
		RuntimeID:        "text-document",
		RuntimeVersion:   "Document",
		ExecutionEngines: []string{},
		Capabilities:     []string{"edit"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "pdf_ebook",
		DisplayName:      "PDF / eBook Document",
		Extensions:       []string{".pdf", ".epub", ".mobi", ".azw3", ".djvu"},
		EditorMode:       "plaintext",
		RuntimeID:        "portable-document",
		RuntimeVersion:   "PDF / eBook",
		ExecutionEngines: []string{},
		Capabilities:     []string{"document"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "office_word",
		DisplayName:      "Word / Document",
		Extensions:       []string{".doc", ".docx", ".dotx", ".odt", ".pages", ".wpd"},
		EditorMode:       "plaintext",
		RuntimeID:        "office-word",
		RuntimeVersion:   "Document",
		ExecutionEngines: []string{},
		Capabilities:     []string{"document"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "office_excel",
		DisplayName:      "Excel / Spreadsheet",
		Extensions:       []string{".xls", ".xlsx", ".xlsm", ".xlsb", ".ods", ".numbers"},
		EditorMode:       "plaintext",
		RuntimeID:        "office-spreadsheet",
		RuntimeVersion:   "Spreadsheet",
		ExecutionEngines: []string{},
		Capabilities:     []string{"document"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "office_slides",
		DisplayName:      "PowerPoint / Presentation",
		Extensions:       []string{".ppt", ".pptx", ".ppsx", ".odp", ".key"},
		EditorMode:       "plaintext",
		RuntimeID:        "office-presentation",
		RuntimeVersion:   "Presentation",
		ExecutionEngines: []string{},
		Capabilities:     []string{"document"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "image",
		DisplayName:      "Image / Vector Asset",
		Extensions:       []string{".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".ico", ".tiff", ".tif", ".heic", ".avif", ".psd", ".ai", ".fig", ".sketch"},
		EditorMode:       "plaintext",
		RuntimeID:        "media-image",
		RuntimeVersion:   "Image",
		ExecutionEngines: []string{},
		Capabilities:     []string{"asset"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "media_av",
		DisplayName:      "Audio / Video Media",
		Extensions:       []string{".mp3", ".wav", ".flac", ".aac", ".ogg", ".m4a", ".mp4", ".mkv", ".mov", ".avi", ".webm"},
		EditorMode:       "plaintext",
		RuntimeID:        "media-av",
		RuntimeVersion:   "Audio/Video",
		ExecutionEngines: []string{},
		Capabilities:     []string{"asset"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
	{
		LanguageID:       "archive_binary",
		DisplayName:      "Archive / Binary / Font",
		Extensions:       []string{".zip", ".tar", ".gz", ".tgz", ".bz2", ".xz", ".7z", ".rar", ".jar", ".war", ".exe", ".dll", ".so", ".dylib", ".bin", ".iso", ".ttf", ".otf", ".woff", ".woff2", ".db", ".sqlite"},
		EditorMode:       "plaintext",
		RuntimeID:        "binary-archive",
		RuntimeVersion:   "Binary / Archive",
		ExecutionEngines: []string{},
		Capabilities:     []string{"archive"},
		Runnable:         false,
		DeprecationState: "active",
		RegistryVersion:  RegistryVersion,
	},
}

var plaintextFallback = LanguageSpec{
	LanguageID:       "plaintext",
	DisplayName:      "Plain Text",
	Extensions:       []string{},
	EditorMode:       "plaintext",
	RuntimeID:        "unsupported-text",
	RuntimeVersion:   "N/A",
	ExecutionEngines: []string{},
	PreferredEngine:  "",
	Capabilities:     []string{"edit"},
	Runnable:         false,
	DeprecationState: "active",
	RegistryVersion:  RegistryVersion,
}

var extToSpec map[string]LanguageSpec
var idToSpec map[string]LanguageSpec
var exactNameToLang = map[string]string{
	"dockerfile":      "docker",
	"containerfile":   "docker",
	"makefile":        "makefile",
	"gnumakefile":     "makefile",
	"cmakelists.txt":  "makefile",
	"jenkinsfile":     "groovy",
	"vagrantfile":     "ruby",
	"rakefile":        "ruby",
	"gemfile":         "ruby",
	".gitignore":      "toml_ini",
	".gitattributes":  "toml_ini",
	".gitmodules":     "toml_ini",
	".dockerignore":   "toml_ini",
	".editorconfig":   "toml_ini",
	".env":            "toml_ini",
	".env.local":      "toml_ini",
	".env.example":    "toml_ini",
	".npmrc":          "toml_ini",
	".nvmrc":          "toml_ini",
	"license":         "latex_docs",
	"readme":          "markdown",
	"changelog":       "markdown",
}

func init() {
	extToSpec = make(map[string]LanguageSpec)
	idToSpec = make(map[string]LanguageSpec)
	for _, s := range Specs {
		idToSpec[s.LanguageID] = s
		for _, ext := range s.Extensions {
			extToSpec[strings.ToLower(ext)] = s
		}
	}
	idToSpec[plaintextFallback.LanguageID] = plaintextFallback
}

// DetectByFilename normalizes extension case, resolves aliases and well-known filenames,
// and falls back to editable plaintext for unknown extensions without guessing an unsupported runtime.
func DetectByFilename(filename string, projectFiles []string) DetectionResult {
	clean := strings.TrimSpace(filename)
	base := strings.ToLower(filepath.Base(clean))
	ext := strings.ToLower(filepath.Ext(clean))
	spec, ok := extToSpec[ext]
	source := "extension"
	if !ok {
		if langID, exactOK := exactNameToLang[base]; exactOK {
			if matchedSpec, idOK := idToSpec[langID]; idOK {
				spec = matchedSpec
				ok = true
				source = "manifest"
			}
		} else if strings.HasPrefix(base, ".env.") {
			if matchedSpec, idOK := idToSpec["toml_ini"]; idOK {
				spec = matchedSpec
				ok = true
				source = "manifest"
			}
		} else if strings.HasPrefix(base, "dockerfile.") {
			if matchedSpec, idOK := idToSpec["docker"]; idOK {
				spec = matchedSpec
				ok = true
				source = "manifest"
			}
		}
	}
	if !ok {
		spec = plaintextFallback
		source = "fallback"
	}

	matchedManifest := ""
	multiFileHint := false
	if len(projectFiles) > 0 && len(spec.ProjectManifests) > 0 {
		fileSet := make(map[string]bool, len(projectFiles))
		for _, f := range projectFiles {
			fileSet[strings.ToLower(filepath.Base(f))] = true
		}
		for _, m := range spec.ProjectManifests {
			if fileSet[strings.ToLower(m)] {
				matchedManifest = m
				multiFileHint = true
				break
			}
		}
	}

	return DetectionResult{
		Filename:        filename,
		NormalizedExt:   ext,
		Language:        spec,
		MatchedManifest: matchedManifest,
		MultiFileHint:   multiFileHint,
		Source:          source,
	}
}

// ResolveByLanguageID returns an allowlisted LanguageSpec for server-side execution routing.
func ResolveByLanguageID(langID string) (LanguageSpec, bool) {
	s, ok := idToSpec[strings.ToLower(strings.TrimSpace(langID))]
	return s, ok
}

// DetectByContent inspects source code content to detect the language regardless of file extension.
func DetectByContent(content, fallbackFilename string, projectFiles []string) DetectionResult {
	lower := strings.ToLower(content)
	trimmed := strings.TrimSpace(content)

	langID := ""
	switch {
	case strings.HasSuffix(strings.ToLower(strings.TrimSpace(fallbackFilename)), ".ipynb") ||
		(strings.Contains(content, `"nbformat"`) && strings.Contains(content, `"cells"`)):
		langID = "jupyter"
	case strings.HasPrefix(trimmed, "#!/bin/bash") || strings.HasPrefix(trimmed, "#!/bin/sh") || strings.HasPrefix(trimmed, "#!/usr/bin/env bash"):
		langID = "shell"
	case strings.Contains(lower, "<?php"):
		langID = "php"
	case strings.Contains(lower, "<!doctype html") || strings.Contains(lower, "<html") || strings.Contains(lower, "<body"):
		langID = "html"
	case strings.Contains(lower, "#include <iostream>") || strings.Contains(lower, "#include<iostream>") ||
		strings.Contains(lower, "std::cout") || strings.Contains(lower, "std::cin") ||
		strings.Contains(lower, "using namespace std") || strings.Contains(content, "cout <<") ||
		strings.Contains(lower, "#include <bits/stdc++.h>") || strings.Contains(lower, "std::vector"):
		langID = "cpp"
	case strings.Contains(lower, "#include <stdio.h>") || strings.Contains(lower, "#include <stdlib.h>") ||
		strings.Contains(lower, "#include<stdio.h>") || (strings.Contains(content, "printf(") && strings.Contains(content, "int main")):
		langID = "c"
	case strings.Contains(content, "public static void main") || strings.Contains(content, "System.out.print") ||
		(strings.Contains(content, "public class ") && strings.Contains(content, "{")):
		langID = "java"
	case strings.Contains(content, "package main") && strings.Contains(content, "func main("):
		langID = "go"
	case strings.Contains(content, "fn main()") && (strings.Contains(content, "println!") || strings.Contains(content, "let ")):
		langID = "rust"
	case (strings.Contains(content, ": string") || strings.Contains(content, ": number") || strings.Contains(content, "interface ")) &&
		(strings.Contains(content, "console.log") || strings.Contains(content, "export ") || strings.Contains(content, "=>")):
		langID = "typescript"
	case strings.Contains(content, "console.log(") || strings.Contains(content, "process.stdout") ||
		strings.Contains(content, "require(") || (strings.Contains(content, "function ") && strings.Contains(content, "{")):
		langID = "javascript"
	case (strings.HasPrefix(lower, "select ") || strings.HasPrefix(lower, "with ") ||
		strings.HasPrefix(lower, "create table") || strings.HasPrefix(lower, "insert into") ||
		strings.Contains(lower, "\nselect ") || strings.Contains(lower, "\ncreate table")) &&
		!strings.Contains(content, "def ") && !strings.Contains(content, "print("):
		langID = "sql"
	case strings.Contains(content, "def ") && strings.Contains(content, "end") &&
		strings.Contains(content, "puts ") && !strings.Contains(content, ":"):
		langID = "ruby"
	case strings.Contains(content, "print(") || strings.Contains(content, "if __name__") ||
		(strings.Contains(content, "def ") && strings.Contains(content, ":")) ||
		strings.Contains(trimmed, "import "):
		langID = "python"
	}

	if langID != "" {
		if spec, ok := ResolveByLanguageID(langID); ok {
			ext := ""
			if len(spec.Extensions) > 0 {
				ext = spec.Extensions[0]
			}
			return DetectionResult{
				Filename:      fallbackFilename,
				NormalizedExt: ext,
				Language:      spec,
				Source:        "content",
			}
		}
	}

	return DetectByFilename(fallbackFilename, projectFiles)
}
