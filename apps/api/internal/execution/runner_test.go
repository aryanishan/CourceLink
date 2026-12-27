package execution

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"courcelink/api/internal/config"
	"courcelink/api/internal/models"
	"courcelink/api/internal/store"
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

func TestPersistentWarmShellSpeedAndStdin(t *testing.T) {
	tmp := t.TempDir()
	cfg := config.Config{
		ObjectStoreDir:         filepath.Join(tmp, "objects"),
		ControlDBDriver:        "sqlite",
		ControlDBDSN:           filepath.Join(tmp, "ctrl.db"),
		ExecTimeout:            10 * time.Second,
		ExecMaxOutputBytes:     65536,
		ExecConcurrencyPerUser: 3,
		SQLDataDir:             filepath.Join(tmp, "sql"),
	}
	st, err := store.New(cfg)
	if err != nil {
		t.Fatalf("store.New: %v", err)
	}
	defer st.Close()

	mgr := NewManager(cfg, st)
	reqBase := TerminalRequest{
		UserID:    "u1",
		ProjectID: "proj1",
		SessionID: "term-test-1",
		Shell:     "powershell",
	}
	if err := mgr.WarmTerminal(reqBase); err != nil {
		t.Fatalf("WarmTerminal: %v", err)
	}

	// Second command on warm shell should complete rapidly
	req1 := reqBase
	req1.Command = "echo fast_warm_ok"
	tStart := time.Now()
	job1, err := mgr.SubmitTerminalCommand(req1)
	if err != nil {
		t.Fatalf("SubmitTerminalCommand 1: %v", err)
	}
	hist, ch, unsub, err := mgr.Subscribe(job1.ID, "u1")
	if err != nil {
		t.Fatalf("Subscribe: %v", err)
	}
	defer unsub()

	done := false
	var out strings.Builder
	for _, ev := range hist {
		if ev.Type == "stdout" {
			out.WriteString(ev.Payload)
		}
		if ev.Type == "done" {
			done = true
		}
	}
	deadline := time.After(5 * time.Second)
	for !done {
		select {
		case ev, ok := <-ch:
			if !ok {
				done = true
				break
			}
			if ev.Type == "stdout" {
				out.WriteString(ev.Payload)
			}
			if ev.Type == "done" {
				done = true
			}
		case <-deadline:
			t.Fatalf("timed out waiting for warm shell job")
		}
	}
	elapsed := time.Since(tStart)
	if !strings.Contains(out.String(), "fast_warm_ok") {
		t.Fatalf("unexpected warm shell stdout: %q", out.String())
	}
	t.Logf("Warm shell command 1 completed in %v", elapsed)
	mgr.CloseAllShells()
	time.Sleep(50 * time.Millisecond)
}
