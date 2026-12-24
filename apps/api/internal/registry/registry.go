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
		Extensions:       []string{".py", ".pyw"},
		EditorMode:       "python",
		RuntimeID:        "python-3.10-managed",
		RuntimeVersion:   "3.10+",
		ExecutionEngines: []string{"server_worker", "browser_pyodide"},
		PreferredEngine:  "server_worker",
		Capabilities:     []string{"run", "stdin", "multi_file", "packages_std"},
		ProjectManifests: []string{"pyproject.toml", "requirements.txt"},
		DefaultTemplate:  "def main():\n    print(\"Hello from Universal IDE (Python)!\")\n\nif __name__ == \"__main__\":\n    main()\n",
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
		Extensions:       []string{".json"},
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
		Extensions:       []string{".md", ".markdown"},
		EditorMode:       "markdown",
		RuntimeID:        "document-preview",
		RuntimeVersion:   "CommonMark",
		ExecutionEngines: []string{},
		Capabilities:     []string{"preview"},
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

// DetectByFilename normalizes extension case, resolves aliases, and falls back to editable plaintext
// for unknown extensions without guessing an unsupported runtime (Section 5 rules).
func DetectByFilename(filename string, projectFiles []string) DetectionResult {
	ext := strings.ToLower(filepath.Ext(strings.TrimSpace(filename)))
	spec, ok := extToSpec[ext]
	source := "extension"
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
