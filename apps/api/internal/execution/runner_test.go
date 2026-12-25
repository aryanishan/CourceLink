package execution

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"courcelink/api/internal/models"
)

func TestExtractJavaClasses(t *testing.T) {
	src := `public class Main {
    public static void main(String[] args) {
        System.out.println("ok");
    }
}`
	if got := extractJavaPublicClass(src); got != "Main" {
		t.Fatalf("extractJavaPublicClass = %q, want Main", got)
	}
	if got := extractJavaMainClass(src); got != "Main" {
		t.Fatalf("extractJavaMainClass = %q, want Main", got)
	}

	pkgPrivate := `class Helper {}
class RunnerApp {
    public static void main(String[] args) {}
}`
	if got := extractJavaMainClass(pkgPrivate); got != "RunnerApp" {
		t.Fatalf("extractJavaMainClass(pkgPrivate) = %q, want RunnerApp", got)
	}
}

func TestSandboxedEnvStripsSecretsAndKeepsPath(t *testing.T) {
	t.Setenv("JWT_SECRET", "super-secret-value")
	t.Setenv("CONTROL_DB_DSN", "postgres://secret")

	workDir := t.TempDir()
	env := sandboxedEnv(workDir)

	var hasPath, hasSandbox bool
	for _, entry := range env {
		if strings.HasPrefix(strings.ToUpper(entry), "JWT_SECRET=") {
			t.Fatalf("expected JWT_SECRET to be stripped from worker env")
		}
		if strings.HasPrefix(strings.ToUpper(entry), "CONTROL_DB_DSN=") {
			t.Fatalf("expected CONTROL_DB_DSN to be stripped from worker env")
		}
		if strings.HasPrefix(strings.ToUpper(entry), "PATH=") {
			hasPath = true
		}
		if entry == "COURCELINK_SANDBOX=1" {
			hasSandbox = true
		}
	}
	if !hasPath {
		t.Fatalf("expected PATH in sandboxedEnv")
	}
	if !hasSandbox {
		t.Fatalf("expected COURCELINK_SANDBOX=1 in sandboxedEnv")
	}
}

func TestBuildCommandSpecNestedGoModule(t *testing.T) {
	if findFirstBinary("go") == "" {
		t.Skip("go binary not present in test environment")
	}
	workDir := t.TempDir()
	modRoot := filepath.Join(workDir, "apps", "api")
	pkgDir := filepath.Join(modRoot, "cmd", "server")
	if err := os.MkdirAll(pkgDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(modRoot, "go.mod"), []byte("module example/api\ngo 1.22\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	mainGo := filepath.Join(pkgDir, "main.go")
	if err := os.WriteFile(mainGo, []byte("package main\nfunc main(){}\n"), 0o644); err != nil {
		t.Fatal(err)
	}

	compileArgs, compileDir, runCmd, err := buildCommandSpec("go", workDir, mainGo, false, nil, "")
	if err != nil {
		t.Fatalf("buildCommandSpec(go) failed: %v", err)
	}
	if compileDir != modRoot {
		t.Fatalf("compileDir = %q, want %q", compileDir, modRoot)
	}
	if len(compileArgs) == 0 || compileArgs[len(compileArgs)-1] != "./cmd/server" {
		t.Fatalf("unexpected go build args: %v", compileArgs)
	}
	if len(runCmd) == 0 {
		t.Fatalf("expected runCmd binary path")
	}
}

func TestDirectoryMatchesWorkspaceAnchors(t *testing.T) {
	dir := t.TempDir()
	pkgContent := "{\n  \"name\": \"lecturer-app\"\n}\n"
	if err := os.WriteFile(filepath.Join(dir, "package.json"), []byte(pkgContent), 0o644); err != nil {
		t.Fatal(err)
	}

	matching := []models.ProjectFile{{Path: "package.json", Content: strings.ReplaceAll(pkgContent, "\n", "\r\n")}}
	if !directoryMatchesWorkspaceAnchors(dir, matching) {
		t.Fatalf("expected anchor match across CRLF/LF")
	}

	nonMatching := []models.ProjectFile{{Path: "package.json", Content: `{"name":"other"}`}}
	if directoryMatchesWorkspaceAnchors(dir, nonMatching) {
		t.Fatalf("expected mismatch when package.json content differs")
	}
}
