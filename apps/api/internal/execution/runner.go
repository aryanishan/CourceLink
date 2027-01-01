package execution

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"courcelink/api/internal/config"
	"courcelink/api/internal/models"
	"courcelink/api/internal/registry"
	"courcelink/api/internal/store"

	"github.com/google/uuid"
)

type StreamEvent struct {
	Type    string `json:"type"` // status | stdout | stderr | done | error
	Payload string `json:"payload"`
	Status  string `json:"status,omitempty"`
}

type activeJob struct {
	job         models.ExecutionJob
	cancel      context.CancelFunc
	stdinPipe   io.WriteCloser
	pid         int
	shellKey    string
	mu          sync.RWMutex
	subscribers map[chan StreamEvent]struct{}
	history     []StreamEvent
}

type cachedRoot struct {
	rootDir       string
	verifiedLocal bool
}

type Manager struct {
	cfg           config.Config
	store         *store.Store
	mu            sync.RWMutex
	jobs          map[string]*activeJob
	userActiveCnt map[string]int
	termRootCache sync.Map // key: "userID|projectID" -> cachedRoot
	shellsMu      sync.Mutex
	shells        map[string]*warmShell
	pchMu         sync.Mutex
	binCacheMu    sync.Mutex
}

func NewManager(cfg config.Config, st *store.Store) *Manager {
	return &Manager{
		cfg:           cfg,
		store:         st,
		jobs:          make(map[string]*activeJob),
		userActiveCnt: make(map[string]int),
		shells:        make(map[string]*warmShell),
	}
}

type SubmitRequest struct {
	UserID      string
	ProjectID   string
	TargetPath  string
	Stdin       string
	Mode        string // run | debug
	Breakpoints []int
	Files       []models.ProjectFile
}

var ErrConcurrencyLimit = errors.New("concurrent execution limit reached for user")

func (m *Manager) Submit(req SubmitRequest) (models.ExecutionJob, error) {
	fileNames := make([]string, 0, len(req.Files))
	targetContent := ""
	for _, f := range req.Files {
		fileNames = append(fileNames, f.Path)
		if filepath.ToSlash(f.Path) == filepath.ToSlash(req.TargetPath) || f.Path == req.TargetPath {
			targetContent = f.Content
		}
	}
	var detected registry.DetectionResult
	if strings.EqualFold(req.Mode, "run_code") {
		detected = registry.DetectByContent(targetContent, req.TargetPath, fileNames)
	} else {
		detected = registry.DetectByFilename(req.TargetPath, fileNames)
	}
	if !detected.Language.Runnable {
		return models.ExecutionJob{}, fmt.Errorf("file type %q (%s) is not runnable on server workers", detected.NormalizedExt, detected.Language.DisplayName)
	}
	if detected.Language.LanguageID == "sql" {
		return models.ExecutionJob{}, errors.New("SQL files must be executed through SQL Lab sessions")
	}

	m.mu.Lock()
	if m.userActiveCnt[req.UserID] >= m.cfg.ExecConcurrencyPerUser {
		m.mu.Unlock()
		return models.ExecutionJob{}, ErrConcurrencyLimit
	}
	m.userActiveCnt[req.UserID]++
	m.mu.Unlock()

	now := time.Now().UTC()
	job := models.ExecutionJob{
		ID:              uuid.NewString(),
		UserID:          req.UserID,
		ProjectID:       req.ProjectID,
		TargetPath:      req.TargetPath,
		RuntimeID:       detected.Language.RuntimeID,
		ExecutionEngine: "server_worker",
		Status:          "queued",
		ResourceProfile: "standard-1vcpu-512mb",
		SourceCode:      targetContent,
		CreatedAt:       now,
	}

	_ = m.store.SaveExecutionJob(job)
	m.store.RecordUsage(req.UserID, "code_execution", detected.Language.LanguageID, 1)

	ctx, cancel := context.WithTimeout(context.Background(), m.cfg.ExecTimeout)
	aj := &activeJob{
		job:         job,
		cancel:      cancel,
		subscribers: make(map[chan StreamEvent]struct{}),
	}

	m.mu.Lock()
	m.jobs[job.ID] = aj
	m.mu.Unlock()

	aj.emit(StreamEvent{Type: "status", Status: "queued", Payload: fmt.Sprintf("Resolved runtime: %s (%s)", detected.Language.RuntimeID, detected.Language.RuntimeVersion)})

	go m.runIsolated(ctx, aj, detected.Language, req.Files, req.Stdin, req.Mode, req.Breakpoints)
	return job, nil
}

func (m *Manager) GetJob(jobID, userID string) (models.ExecutionJob, error) {
	m.mu.RLock()
	aj, ok := m.jobs[jobID]
	m.mu.RUnlock()
	if ok {
		aj.mu.RLock()
		defer aj.mu.RUnlock()
		if aj.job.UserID != userID {
			return models.ExecutionJob{}, store.ErrNotFound
		}
		return aj.job, nil
	}
	return models.ExecutionJob{}, store.ErrNotFound
}

func killProcessTree(pid int) {
	if pid <= 0 {
		return
	}
	if os.PathSeparator == '\\' {
		_ = exec.Command("taskkill", "/PID", strconv.Itoa(pid), "/T", "/F").Run()
	} else {
		_ = exec.Command("pkill", "-KILL", "-P", strconv.Itoa(pid)).Run()
		if proc, err := os.FindProcess(pid); err == nil {
			_ = proc.Kill()
		}
	}
}

func (m *Manager) CancelJob(jobID, userID string) (models.ExecutionJob, error) {
	m.mu.RLock()
	aj, ok := m.jobs[jobID]
	m.mu.RUnlock()
	if !ok {
		return models.ExecutionJob{}, store.ErrNotFound
	}
	aj.mu.RLock()
	owner := aj.job.UserID
	sp := aj.stdinPipe
	pid := aj.pid
	sKey := aj.shellKey
	aj.mu.RUnlock()
	if owner != userID {
		return models.ExecutionJob{}, store.ErrNotFound
	}
	if sKey != "" {
		m.interruptWarmShell(sKey, aj)
		aj.cancel()
		return m.GetJob(jobID, userID)
	}
	if sp != nil {
		_ = sp.Close()
	}
	if pid > 0 {
		killProcessTree(pid)
	}
	aj.cancel()
	return m.GetJob(jobID, userID)
}

func (m *Manager) WriteStdin(jobID, userID, input string, closeEOF bool) error {
	m.mu.RLock()
	aj, ok := m.jobs[jobID]
	m.mu.RUnlock()
	if !ok {
		return store.ErrNotFound
	}
	aj.mu.RLock()
	owner := aj.job.UserID
	sp := aj.stdinPipe
	aj.mu.RUnlock()
	if owner != userID {
		return store.ErrNotFound
	}
	if sp == nil {
		return errors.New("process stdin pipe is not open")
	}
	if input != "" {
		if _, err := io.WriteString(sp, input); err != nil {
			return err
		}
	}
	if closeEOF {
		_ = sp.Close()
	}
	return nil
}

func (m *Manager) Subscribe(jobID, userID string) ([]StreamEvent, <-chan StreamEvent, func(), error) {
	m.mu.RLock()
	aj, ok := m.jobs[jobID]
	m.mu.RUnlock()
	if !ok {
		return nil, nil, nil, store.ErrNotFound
	}
	aj.mu.Lock()
	if aj.job.UserID != userID {
		aj.mu.Unlock()
		return nil, nil, nil, store.ErrNotFound
	}
	hist := make([]StreamEvent, len(aj.history))
	copy(hist, aj.history)
	ch := make(chan StreamEvent, 32)
	aj.subscribers[ch] = struct{}{}
	aj.mu.Unlock()

	unsub := func() {
		aj.mu.Lock()
		delete(aj.subscribers, ch)
		close(ch)
		aj.mu.Unlock()
	}
	return hist, ch, unsub, nil
}

const (
	maxJobHistoryEvents    = 512
	completedJobTTL        = 10 * time.Minute
	terminalSessionTimeout = 30 * time.Minute
)

func (aj *activeJob) emit(ev StreamEvent) {
	aj.mu.Lock()
	defer aj.mu.Unlock()
	if len(aj.history) < maxJobHistoryEvents {
		aj.history = append(aj.history, ev)
	} else if ev.Type == "done" || ev.Type == "debug" || ev.Type == "error" {
		// Always retain terminal/debug markers while keeping memory O(1) bounded
		aj.history[len(aj.history)-1] = ev
	}
	for ch := range aj.subscribers {
		select {
		case ch <- ev:
		default:
		}
	}
}

func (m *Manager) runIsolated(ctx context.Context, aj *activeJob, lang registry.LanguageSpec, files []models.ProjectFile, stdinData, mode string, breakpoints []int) {
	defer func() {
		aj.cancel()
		m.mu.Lock()
		if m.userActiveCnt[aj.job.UserID] > 0 {
			m.userActiveCnt[aj.job.UserID]--
		}
		m.mu.Unlock()
	}()

	start := time.Now()
	startedAt := start.UTC()
	aj.mu.Lock()
	aj.job.StartedAt = &startedAt
	aj.job.Status = "running"
	aj.mu.Unlock()

	// Create ephemeral per-job isolated workspace directory, destroyed on exit
	workDir, err := os.MkdirTemp("", "courcelink-job-"+aj.job.ID+"-*")
	if err != nil {
		m.finishJob(aj, "failed", 1, start, "", "failed to provision isolated workspace: "+err.Error())
		return
	}
	defer os.RemoveAll(workDir)

	// Stage project files safely inside workDir
	for _, f := range files {
		clean, err := store.SanitizeRelPath(f.Path)
		if err != nil {
			continue
		}
		dest := filepath.Join(workDir, filepath.FromSlash(clean))
		if !strings.HasPrefix(filepath.Clean(dest), filepath.Clean(workDir)) {
			continue
		}
		if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
			m.finishJob(aj, "failed", 1, start, "", "workspace staging error: "+err.Error())
			return
		}
		if err := os.WriteFile(dest, []byte(f.Content), 0o644); err != nil {
			m.finishJob(aj, "failed", 1, start, "", "workspace staging error: "+err.Error())
			return
		}
	}

	targetClean, err := store.SanitizeRelPath(aj.job.TargetPath)
	if err != nil {
		m.finishJob(aj, "failed", 1, start, "", "invalid target path")
		return
	}
	targetAbs := filepath.Join(workDir, filepath.FromSlash(targetClean))

	// When mode is "run_code" (ignore extension), stage a temp execution file with the detected extension
	// if the original extension does not belong to the detected language.
	targetBytes, _ := os.ReadFile(targetAbs)
	targetContent := string(targetBytes)
	if strings.EqualFold(mode, "run_code") && len(lang.Extensions) > 0 {
		origExt := strings.ToLower(filepath.Ext(targetAbs))
		matchesExt := false
		for _, ex := range lang.Extensions {
			if strings.ToLower(ex) == origExt {
				matchesExt = true
				break
			}
		}
		if !matchesExt {
			altName := "_courcelink_run" + lang.Extensions[0]
			if lang.LanguageID == "java" {
				clsName := extractJavaPublicClass(targetContent)
				if clsName == "" {
					clsName = "Main"
				}
				altName = clsName + ".java"
			}
			altAbs := filepath.Join(workDir, altName)
			if err := os.WriteFile(altAbs, targetBytes, 0o644); err == nil {
				targetAbs = altAbs
				targetClean = altName
			}
		}
	}

	// Java requires a public class to be declared in a file named <ClassName>.java.
	// Align the staged filename inside the isolated temp workDir cleanly if they differ.
	if lang.LanguageID == "java" {
		if pubCls := extractJavaPublicClass(targetContent); pubCls != "" {
			desiredName := pubCls + ".java"
			if filepath.Base(targetAbs) != desiredName {
				desiredAbs := filepath.Join(filepath.Dir(targetAbs), desiredName)
				if err := os.WriteFile(desiredAbs, targetBytes, 0o644); err == nil {
					_ = os.Remove(targetAbs)
					targetAbs = desiredAbs
					targetClean = desiredName
				}
			}
		}
	}

	// Build compile/run steps strictly from server allowlisted LanguageSpec
	debugMode := strings.EqualFold(mode, "debug")
	traceFile := filepath.Join(workDir, "_courcelink_trace.json")
	compileArgs, compileDir, runCmd, err := buildCommandSpec(lang.LanguageID, workDir, targetAbs, debugMode, breakpoints, traceFile)
	if err != nil {
		m.finishJob(aj, "failed", 1, start, "", err.Error())
		return
	}
	if lang.LanguageID == "cpp" && !debugMode && len(compileArgs) > 0 && strings.Contains(targetContent, "bits/stdc++.h") {
		if pchInc := m.ensureCppBitsPCH(compileArgs[0]); pchInc != "" {
			// Inject -I <pchInc> right after compiler executable so #include <bits/stdc++.h> hits .gch
			compileArgs = append([]string{compileArgs[0], "-I", pchInc}, compileArgs[1:]...)
		}
	}
	if debugMode {
		aj.emit(StreamEvent{
			Type:   "debug",
			Status: "attached",
			Payload: fmt.Sprintf(`{"event":"session_start","language":%q,"breakpoints":%s}`,
				lang.DisplayName, intsToJSON(breakpoints)),
		})
	}

	var combinedStdout, combinedStderr bytes.Buffer

	if len(compileArgs) > 0 {
		cacheHit := false
		var cacheKeyPath string
		if !debugMode && len(runCmd) > 0 && (lang.LanguageID == "cpp" || lang.LanguageID == "c" || lang.LanguageID == "rust") {
			if cPath, ok := m.lookupOrComputeBinCachePath(lang.LanguageID, compileArgs, files, targetAbs, runCmd[0]); ok {
				cacheKeyPath = cPath
				if info, sErr := os.Stat(cacheKeyPath); sErr == nil && !info.IsDir() && info.Size() > 0 {
					if cpErr := copyFile(cacheKeyPath, runCmd[0]); cpErr == nil {
						cacheHit = true
					}
				}
			}
		}

		if !cacheHit {
			aj.mu.Lock()
			aj.job.Status = "compiling"
			aj.mu.Unlock()
			aj.emit(StreamEvent{Type: "status", Status: "compiling", Payload: "Compiling " + targetClean + "..."})

			cmd := exec.CommandContext(ctx, compileArgs[0], compileArgs[1:]...)
			if compileDir != "" {
				cmd.Dir = compileDir
			} else {
				cmd.Dir = workDir
			}
			cmd.Env = sandboxedEnv(workDir)
			var compOut, compErr bytes.Buffer
			cmd.Stdout = &limitedWriter{buf: &compOut, max: m.cfg.ExecMaxOutputBytes}
			cmd.Stderr = &limitedWriter{buf: &compErr, max: m.cfg.ExecMaxOutputBytes}
			if err := cmd.Run(); err != nil {
				status, code := classifyExecErr(ctx, err)
				errMsg := strings.TrimSpace(compErr.String() + "\n" + compOut.String())
				if errMsg == "" {
					errMsg = err.Error()
				}
				aj.emit(StreamEvent{Type: "stderr", Payload: errMsg})
				m.finishJob(aj, status, code, start, "", errMsg)
				return
			}
			if cacheKeyPath != "" && len(runCmd) > 0 {
				_ = m.storeBinCache(cacheKeyPath, runCmd[0])
			}
		}
	}

	aj.mu.Lock()
	aj.job.Status = "running"
	aj.mu.Unlock()
	aj.emit(StreamEvent{Type: "status", Status: "running", Payload: "Executing in isolated worker..."})

	cmd := exec.CommandContext(ctx, runCmd[0], runCmd[1:]...)
	cmd.Dir = workDir
	cmd.Env = sandboxedEnv(workDir)

	stdinPipe, pipeErr := cmd.StdinPipe()
	stdoutPipe, outErr := cmd.StdoutPipe()
	stderrPipe, errErr := cmd.StderrPipe()
	if pipeErr != nil || outErr != nil || errErr != nil {
		if stdinData != "" {
			cmd.Stdin = strings.NewReader(stdinData)
		}
		cmd.Stdout = &limitedWriter{buf: &combinedStdout, max: m.cfg.ExecMaxOutputBytes}
		cmd.Stderr = &limitedWriter{buf: &combinedStderr, max: m.cfg.ExecMaxOutputBytes}
		runErr := cmd.Run()
		stdoutStr := combinedStdout.String()
		stderrStr := combinedStderr.String()
		if stdoutStr != "" {
			aj.emit(StreamEvent{Type: "stdout", Payload: stdoutStr})
		}
		if stderrStr != "" {
			aj.emit(StreamEvent{Type: "stderr", Payload: stderrStr})
		}
		if runErr != nil {
			status, code := classifyExecErr(ctx, runErr)
			m.finishJob(aj, status, code, start, stdoutStr, stderrStr)
			return
		}
		m.finishJob(aj, "completed", 0, start, stdoutStr, stderrStr)
		return
	}

	aj.mu.Lock()
	aj.stdinPipe = stdinPipe
	aj.mu.Unlock()

	if err := cmd.Start(); err != nil {
		_ = stdinPipe.Close()
		aj.emit(StreamEvent{Type: "stderr", Payload: err.Error()})
		m.finishJob(aj, "failed", 1, start, "", err.Error())
		return
	}
	if cmd.Process != nil {
		aj.mu.Lock()
		aj.pid = cmd.Process.Pid
		aj.mu.Unlock()
	}

	if stdinData != "" {
		if !strings.HasSuffix(stdinData, "\n") {
			stdinData += "\n"
		}
		_, _ = io.WriteString(stdinPipe, stdinData)
	}

	var pipeWg sync.WaitGroup
	pipeWg.Add(2)
	streamPipe := func(r io.Reader, evType string, buf *bytes.Buffer) {
		defer pipeWg.Done()
		chunk := make([]byte, 4096)
		for {
			n, rerr := r.Read(chunk)
			if n > 0 {
				s := string(chunk[:n])
				if buf.Len() < m.cfg.ExecMaxOutputBytes {
					buf.Write(chunk[:n])
				}
				aj.emit(StreamEvent{Type: evType, Payload: s})
			}
			if rerr != nil {
				break
			}
		}
	}
	go streamPipe(stdoutPipe, "stdout", &combinedStdout)
	go streamPipe(stderrPipe, "stderr", &combinedStderr)

	pipeWg.Wait()
	runErr := cmd.Wait()

	aj.mu.Lock()
	aj.stdinPipe = nil
	aj.pid = 0
	aj.mu.Unlock()
	_ = stdinPipe.Close()

	stdoutStr := combinedStdout.String()
	stderrStr := combinedStderr.String()

	if debugMode {
		emittedTrace := false
		if traceBytes, readErr := os.ReadFile(traceFile); readErr == nil && len(traceBytes) > 0 {
			aj.emit(StreamEvent{Type: "debug", Status: "trace", Payload: string(traceBytes)})
			emittedTrace = true
		}
		if !emittedTrace && (lang.LanguageID == "cpp" || lang.LanguageID == "c") && runErr == nil && len(runCmd) > 0 {
			if gdbTrace := runGDBLineTrace(ctx, workDir, runCmd[0], targetAbs, stdinData, breakpoints); gdbTrace != "" {
				aj.emit(StreamEvent{Type: "debug", Status: "trace", Payload: gdbTrace})
				emittedTrace = true
			}
		}
		if !emittedTrace && runErr == nil {
			if fallbackTrace := buildSourceLineTrace(targetContent, lang.LanguageID, stdoutStr, breakpoints); fallbackTrace != "" {
				aj.emit(StreamEvent{Type: "debug", Status: "trace", Payload: fallbackTrace})
			}
		}
	}

	if runErr != nil {
		status, code := classifyExecErr(ctx, runErr)
		if stderrStr == "" {
			stderrStr = runErr.Error()
			aj.emit(StreamEvent{Type: "stderr", Payload: stderrStr})
		}
		m.finishJob(aj, status, code, start, stdoutStr, stderrStr)
		return
	}

	m.finishJob(aj, "completed", 0, start, stdoutStr, stderrStr)
}

func (m *Manager) finishJob(aj *activeJob, status string, exitCode int, start time.Time, stdout, stderr string) {
	fin := time.Now().UTC()
	dur := time.Since(start).Milliseconds()

	aj.mu.Lock()
	aj.job.Status = status
	aj.job.ExitCode = &exitCode
	aj.job.DurationMs = dur
	aj.job.Stdout = stdout
	aj.job.Stderr = stderr
	aj.job.FinishedAt = &fin
	jobCopy := aj.job
	aj.mu.Unlock()

	_ = m.store.UpdateExecutionJob(jobCopy)
	aj.emit(StreamEvent{Type: "done", Status: status, Payload: fmt.Sprintf("Finished (%s, exit=%d, %dms)", status, exitCode, dur)})

	// Evict finished job from RAM after TTL so long-running sessions stay low-footprint
	jobID := jobCopy.ID
	time.AfterFunc(completedJobTTL, func() {
		m.mu.Lock()
		delete(m.jobs, jobID)
		m.mu.Unlock()
	})
}

func findNearestFileUpward(startDir, stopDir, filename string) string {
	cur := filepath.Clean(startDir)
	stop := filepath.Clean(stopDir)
	for {
		cand := filepath.Join(cur, filename)
		if info, err := os.Stat(cand); err == nil && !info.IsDir() {
			return cur
		}
		if cur == stop {
			break
		}
		parent := filepath.Dir(cur)
		if parent == cur || !strings.HasPrefix(parent, stop) {
			break
		}
		cur = parent
	}
	return ""
}

func buildCommandSpec(langID, workDir, targetAbs string, debugMode bool, breakpoints []int, traceFile string) (compileCmd []string, compileDir string, runCmd []string, err error) {
	binOut := filepath.Join(workDir, "app_out")
	if os.PathSeparator == '\\' {
		binOut += ".exe"
	}

	switch langID {
	case "python":
		bin := findFirstBinary("python3", "python")
		if bin == "" {
			return nil, "", nil, errors.New("managed Python runtime not available on host")
		}
		if debugMode {
			wrapper := filepath.Join(workDir, "_courcelink_dbg.py")
			if writeErr := writePythonDebugWrapper(wrapper, targetAbs, traceFile, breakpoints); writeErr == nil {
				return nil, "", []string{bin, "-u", "-I", wrapper}, nil
			}
		}
		return nil, "", []string{bin, "-u", "-I", targetAbs}, nil
	case "jupyter":
		bin := findFirstBinary("python3", "python")
		if bin == "" {
			return nil, "", nil, errors.New("managed Python runtime not available to run Jupyter notebook")
		}
		nbRunner := filepath.Join(workDir, "_courcelink_ipynb.py")
		pyHelper := `import json, sys
p = sys.argv[1]
raw = open(p, "r", encoding="utf-8").read()
if not raw.strip():
    sys.exit(0)
try:
    nb = json.loads(raw)
except Exception:
    nb = None
if isinstance(nb, dict) and isinstance(nb.get("cells"), list):
    ns = {"__name__": "__main__"}
    code_cells = [c for c in nb["cells"] if isinstance(c, dict) and c.get("cell_type") == "code"]
    for idx, cell in enumerate(code_cells, 1):
        src = cell.get("source", "")
        if isinstance(src, list):
            src = "".join(src)
        lines = [ln for ln in src.splitlines(True) if not ln.lstrip().startswith(("!", "%"))]
        src_clean = "".join(lines)
        if not src_clean.strip():
            continue
        exec(compile(src_clean, f"{p}#cell-{idx}", "exec"), ns)
else:
    exec(compile(raw, p, "exec"), {"__name__": "__main__"})
`
		if writeErr := os.WriteFile(nbRunner, []byte(pyHelper), 0o644); writeErr != nil {
			return nil, "", nil, writeErr
		}
		return nil, "", []string{bin, "-u", "-I", nbRunner, targetAbs}, nil
	case "cpp":
		gpp := findFirstBinary("g++", "clang++")
		if gpp == "" {
			return nil, "", nil, errors.New("managed C++ compiler (g++/clang++) not available on host")
		}
		opt := "-O0"
		extra := []string{}
		if debugMode {
			extra = append(extra, "-g")
		}
		args := append([]string{gpp, "-std=c++20", opt, "-Wall"}, extra...)
		args = append(args, targetAbs, "-o", binOut)
		return args, workDir, []string{binOut}, nil
	case "c":
		gcc := findFirstBinary("gcc", "clang")
		if gcc == "" {
			return nil, "", nil, errors.New("managed C compiler (gcc/clang) not available on host")
		}
		opt := "-O0"
		extra := []string{}
		if debugMode {
			extra = append(extra, "-g")
		}
		args := append([]string{gcc, "-std=c17", opt, "-Wall"}, extra...)
		args = append(args, targetAbs, "-o", binOut)
		return args, workDir, []string{binOut}, nil
	case "java":
		javac := findFirstBinary("javac")
		java := findFirstBinary("java")
		if javac == "" || java == "" {
			return nil, "", nil, errors.New("managed JDK (javac/java) not available on host")
		}
		className := strings.TrimSuffix(filepath.Base(targetAbs), filepath.Ext(targetAbs))
		if srcBytes, rErr := os.ReadFile(targetAbs); rErr == nil {
			if mainCls := extractJavaMainClass(string(srcBytes)); mainCls != "" {
				className = mainCls
			}
		}
		comp := []string{javac}
		if debugMode {
			comp = append(comp, "-g")
		}
		comp = append(comp, "-d", workDir, targetAbs)
		return comp, workDir, []string{java, "-Xmx256m", "-cp", workDir, className}, nil
	case "javascript":
		node := findFirstBinary("node")
		if node == "" {
			return nil, "", nil, errors.New("managed Node.js runtime not available on host")
		}
		return nil, "", []string{node, targetAbs}, nil
	case "typescript":
		node := findFirstBinary("node")
		if node == "" {
			return nil, "", nil, errors.New("managed Node.js/TypeScript runtime not available on host")
		}
		// Node 22.6+ / 24 supports --experimental-strip-types or native TS execution
		return nil, "", []string{node, "--experimental-strip-types", targetAbs}, nil
	case "go":
		gobin := findFirstBinary("go")
		if gobin == "" {
			return nil, "", nil, errors.New("managed Go toolchain not available on host")
		}
		targetDir := filepath.Dir(targetAbs)
		if modRoot := findNearestFileUpward(targetDir, workDir, "go.mod"); modRoot != "" {
			relPkg, relErr := filepath.Rel(modRoot, targetDir)
			if relErr != nil || relPkg == "." {
				relPkg = "."
			} else {
				relPkg = "./" + filepath.ToSlash(relPkg)
			}
			return []string{gobin, "build", "-o", binOut, relPkg}, modRoot, []string{binOut}, nil
		}
		return []string{gobin, "build", "-o", binOut, targetAbs}, targetDir, []string{binOut}, nil
	case "rust":
		rustc := findFirstBinary("rustc")
		if rustc == "" {
			return nil, "", nil, errors.New("managed Rust compiler not available on host (install rustc or run via Docker worker)")
		}
		return []string{rustc, targetAbs, "-o", binOut}, workDir, []string{binOut}, nil
	case "php":
		php := findFirstBinary("php")
		if php == "" {
			return nil, "", nil, errors.New("managed PHP runtime not available on host")
		}
		return nil, "", []string{php, targetAbs}, nil
	case "ruby":
		ruby := findFirstBinary("ruby")
		if ruby == "" {
			return nil, "", nil, errors.New("managed Ruby runtime not available on host")
		}
		return nil, "", []string{ruby, targetAbs}, nil
	case "shell":
		sh := findFirstBinary("bash", "sh")
		if sh == "" {
			return nil, "", nil, errors.New("shell runtime (bash/sh) not available on host")
		}
		return nil, "", []string{sh, targetAbs}, nil
	case "powershell":
		ps := findFirstBinary("powershell", "pwsh")
		if ps == "" {
			return nil, "", nil, errors.New("PowerShell runtime not available on host")
		}
		return nil, "", []string{ps, "-NoLogo", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", targetAbs}, nil
	case "batch":
		if os.PathSeparator != '\\' {
			return nil, "", nil, errors.New("Windows Batch (.bat/.cmd) requires a Windows host")
		}
		return nil, "", []string{"cmd", "/C", targetAbs}, nil
	case "perl":
		perl := findFirstBinary("perl")
		if perl == "" {
			return nil, "", nil, errors.New("Perl runtime not available on host")
		}
		return nil, "", []string{perl, targetAbs}, nil
	case "lua":
		lua := findFirstBinary("lua", "luajit")
		if lua == "" {
			return nil, "", nil, errors.New("Lua runtime not available on host")
		}
		return nil, "", []string{lua, targetAbs}, nil
	case "r":
		rscript := findFirstBinary("Rscript")
		if rscript == "" {
			return nil, "", nil, errors.New("Rscript runtime not available on host")
		}
		return nil, "", []string{rscript, targetAbs}, nil
	case "dart":
		dart := findFirstBinary("dart")
		if dart == "" {
			return nil, "", nil, errors.New("Dart SDK not available on host")
		}
		return nil, "", []string{dart, "run", targetAbs}, nil
	case "csharp":
		dotnet := findFirstBinary("dotnet")
		if dotnet == "" {
			return nil, "", nil, errors.New(".NET SDK (dotnet) not available on host")
		}
		return nil, "", []string{dotnet, "run", targetAbs}, nil
	default:
		return nil, "", nil, fmt.Errorf("no server execution profile for %s", langID)
	}
}

var (
	binaryCache      sync.Map
	extraDirsOnce    sync.Once
	cachedExtraDirs  []string
	cachedHostBases  []string
	hostBasesOnce    sync.Once
)

func extraToolchainDirs() []string {
	extraDirsOnce.Do(func() {
		var dirs []string
		if os.PathSeparator == '\\' {
			dirs = append(dirs,
				`C:\Program Files\Go\bin`,
				`C:\Program Files\nodejs`,
				`C:\msys64\ucrt64\bin`,
				`C:\Program Files\Common Files\Oracle\Java\javapath`,
			)
			if up := os.Getenv("USERPROFILE"); up != "" {
				dirs = append(dirs, filepath.Join(up, "go", "bin"))
			}
		} else {
			dirs = append(dirs, "/usr/local/go/bin", "/opt/homebrew/bin", "/usr/local/bin")
		}
		cachedExtraDirs = dirs
	})
	return cachedExtraDirs
}

func findFirstBinary(candidates ...string) string {
	for _, c := range candidates {
		if cached, ok := binaryCache.Load(c); ok {
			if p, _ := cached.(string); p != "" {
				return p
			}
		}
		if p, err := exec.LookPath(c); err == nil {
			binaryCache.Store(c, p)
			return p
		}
		for _, d := range extraToolchainDirs() {
			name := c
			if os.PathSeparator == '\\' && filepath.Ext(name) == "" {
				for _, ext := range []string{".exe", ".cmd", ".bat"} {
					full := filepath.Join(d, name+ext)
					if info, err := os.Stat(full); err == nil && !info.IsDir() {
						binaryCache.Store(c, full)
						return full
					}
				}
			} else {
				full := filepath.Join(d, name)
				if info, err := os.Stat(full); err == nil && !info.IsDir() {
					binaryCache.Store(c, full)
					return full
				}
			}
		}
	}
	return ""
}

// sandboxedEnv strips control-plane secrets while preserving OS & compiler toolchain environment vars.
func sandboxedEnv(workDir string) []string {
	return sandboxedEnvWithBins(workDir, workDir)
}

func sandboxedEnvWithBins(workDir, cwdDir string) []string {
	blocked := map[string]bool{
		"JWT_SECRET":        true,
		"CONTROL_DB_DSN":    true,
		"DATABASE_URL":      true,
		"POSTGRES_PASSWORD": true,
		"COURCELINK_SECRET": true,
		"SECRET_KEY":        true,
		"PWD":               true,
	}

	rawEnv := os.Environ()
	env := make([]string, 0, len(rawEnv)+8)
	var currentPath string
	hasPathKey := false
	hasPathExt := false
	hasComSpec := false

	for _, entry := range rawEnv {
		eq := strings.IndexByte(entry, '=')
		if eq <= 0 {
			continue
		}
		key := entry[:eq]
		upper := strings.ToUpper(key)
		if blocked[upper] {
			continue
		}
		if upper == "PATH" {
			currentPath = entry[eq+1:]
			hasPathKey = true
			continue
		}
		if upper == "PATHEXT" {
			hasPathExt = true
		} else if upper == "COMSPEC" {
			hasComSpec = true
		}
		env = append(env, entry)
	}

	// Prepend workspace node_modules/.bin and .venv/Scripts if present, then toolchain dirs
	sep := string(os.PathListSeparator)
	var prepend []string
	for _, baseDir := range []string{cwdDir, workDir} {
		if baseDir == "" {
			continue
		}
		for _, sub := range []string{
			filepath.Join(baseDir, "node_modules", ".bin"),
			filepath.Join(baseDir, ".venv", "Scripts"),
			filepath.Join(baseDir, ".venv", "bin"),
		} {
			if info, err := os.Stat(sub); err == nil && info.IsDir() {
				prepend = append(prepend, sub)
			}
		}
	}

	pathParts := strings.Split(currentPath, sep)
	pathSeen := make(map[string]bool, len(pathParts)+len(prepend)+8)
	var finalParts []string
	for _, p := range prepend {
		norm := strings.ToLower(filepath.Clean(p))
		if !pathSeen[norm] {
			pathSeen[norm] = true
			finalParts = append(finalParts, p)
		}
	}
	for _, p := range pathParts {
		if p == "" {
			continue
		}
		norm := strings.ToLower(filepath.Clean(p))
		if !pathSeen[norm] {
			pathSeen[norm] = true
			finalParts = append(finalParts, p)
		}
	}
	for _, extra := range extraToolchainDirs() {
		if info, err := os.Stat(extra); err == nil && info.IsDir() {
			norm := strings.ToLower(filepath.Clean(extra))
			if !pathSeen[norm] {
				pathSeen[norm] = true
				finalParts = append(finalParts, extra)
			}
		}
	}
	if hasPathKey || len(finalParts) > 0 {
		env = append(env, "PATH="+strings.Join(finalParts, sep))
	}

	if os.PathSeparator == '\\' {
		if !hasPathExt {
			env = append(env, "PATHEXT=.COM;.EXE;.BAT;.CMD;.VBS;.VBE;.JS;.JSE;.WSF;.WSH;.MSC")
		}
		if !hasComSpec {
			sr := os.Getenv("SystemRoot")
			if sr == "" {
				sr = `C:\WINDOWS`
			}
			env = append(env, "ComSpec="+filepath.Join(sr, "System32", "cmd.exe"))
		}
	}

	env = append(env,
		"COURCELINK_SANDBOX=1",
		"PYTHONUNBUFFERED=1",
		"FORCE_COLOR=1",
		"TERM=xterm-256color",
		"COLORTERM=truecolor",
	)
	if os.Getenv("GOCACHE") == "" {
		env = append(env, "GOCACHE="+filepath.Join(workDir, ".gocache"))
	}
	return env
}

func classifyExecErr(ctx context.Context, err error) (string, int) {
	if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		return "timed_out", 124
	}
	if errors.Is(ctx.Err(), context.Canceled) {
		return "cancelled", 130
	}
	var exitErr *exec.ExitError
	if errors.As(err, &exitErr) {
		return "failed", exitErr.ExitCode()
	}
	return "failed", 1
}

type limitedWriter struct {
	buf *bytes.Buffer
	max int
	hit bool
}

func (w *limitedWriter) Write(p []byte) (int, error) {
	remain := w.max - w.buf.Len()
	if remain <= 0 {
		if !w.hit {
			w.buf.WriteString("\n...[output truncated at limit]...\n")
			w.hit = true
		}
		return len(p), nil
	}
	if len(p) > remain {
		w.buf.Write(p[:remain])
		w.buf.WriteString("\n...[output truncated at limit]...\n")
		w.hit = true
		return len(p), nil
	}
	return w.buf.Write(p)
}

type TerminalRequest struct {
	UserID    string
	ProjectID string
	SessionID string
	Shell     string // powershell | cmd
	CwdRel    string
	Command   string
	Files     []models.ProjectFile
}

type TerminalResult struct {
	Stdout     string `json:"stdout"`
	Stderr     string `json:"stderr"`
	ExitCode   int    `json:"exit_code"`
	CwdRel     string `json:"cwd_rel"`
	DurationMs int64  `json:"duration_ms"`
}

func safeDirSegment(raw string) string {
	var b strings.Builder
	for _, r := range raw {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '-' || r == '_' {
			b.WriteRune(r)
		}
	}
	res := b.String()
	if res == "" {
		return "default"
	}
	return res
}

func hostCandidateBases() []string {
	seen := map[string]bool{}
	var bases []string
	add := func(p string) {
		if p == "" {
			return
		}
		clean := filepath.Clean(p)
		key := strings.ToLower(clean)
		if seen[key] {
			return
		}
		if info, err := os.Stat(clean); err == nil && info.IsDir() {
			seen[key] = true
			bases = append(bases, clean)
		}
	}

	if cwd, err := os.Getwd(); err == nil {
		cur := cwd
		for i := 0; i < 4; i++ {
			add(cur)
			parent := filepath.Dir(cur)
			if parent == cur {
				break
			}
			cur = parent
		}
	}
	if up := os.Getenv("USERPROFILE"); up != "" {
		add(up)
		add(filepath.Join(up, "Desktop"))
		add(filepath.Join(up, "Documents"))
		add(filepath.Join(up, "Downloads"))
		add(filepath.Join(up, "Projects"))
	}
	if home, err := os.UserHomeDir(); err == nil {
		add(home)
		add(filepath.Join(home, "Desktop"))
		add(filepath.Join(home, "Documents"))
		add(filepath.Join(home, "Projects"))
	}
	return bases
}

func directoryMatchesWorkspaceAnchors(dir string, files []models.ProjectFile) bool {
	if len(files) == 0 {
		return false
	}
	var anchors []models.ProjectFile
	// Prefer well-known manifest/root files first for quick exact content verification
	for _, f := range files {
		if len(f.Content) == 0 || len(f.Content) > 128*1024 {
			continue
		}
		base := strings.ToLower(filepath.Base(f.Path))
		if base == "package.json" || base == "go.mod" || base == "readme.md" || base == "pyproject.toml" {
			anchors = append(anchors, f)
			if len(anchors) >= 2 {
				break
			}
		}
	}
	if len(anchors) == 0 {
		for _, f := range files {
			if len(f.Content) > 0 && len(f.Content) <= 128*1024 {
				anchors = append(anchors, f)
				if len(anchors) >= 2 {
					break
				}
			}
		}
	}
	if len(anchors) == 0 {
		return false
	}

	matched := 0
	for _, a := range anchors {
		clean, err := store.SanitizeRelPath(a.Path)
		if err != nil {
			continue
		}
		diskBytes, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(clean)))
		if err != nil {
			return false
		}
		normDisk := bytes.ReplaceAll(diskBytes, []byte("\r\n"), []byte("\n"))
		normClient := bytes.ReplaceAll([]byte(a.Content), []byte("\r\n"), []byte("\n"))
		if bytes.Equal(normDisk, normClient) {
			matched++
		} else {
			return false
		}
	}
	return matched > 0
}

func (m *Manager) resolveTerminalWorkspaceRoot(req TerminalRequest) (string, bool, error) {
	cacheKey := req.UserID + "|" + strings.TrimSpace(req.ProjectID)
	if v, ok := m.termRootCache.Load(cacheKey); ok {
		if cr, ok2 := v.(cachedRoot); ok2 {
			if info, err := os.Stat(cr.rootDir); err == nil && info.IsDir() {
				if !cr.verifiedLocal || len(req.Files) == 0 || directoryMatchesWorkspaceAnchors(cr.rootDir, req.Files) {
					return cr.rootDir, cr.verifiedLocal, nil
				}
			}
			m.termRootCache.Delete(cacheKey)
		}
	}

	projRaw := strings.TrimSpace(req.ProjectID)
	if projRaw != "" && !strings.ContainsAny(projRaw, `/\:`) && projRaw != "." && projRaw != ".." && len(req.Files) > 0 {
		for _, base := range hostCandidateBases() {
			cand := filepath.Join(base, projRaw)
			if filepath.Base(base) == projRaw && directoryMatchesWorkspaceAnchors(base, req.Files) {
				m.termRootCache.Store(cacheKey, cachedRoot{rootDir: base, verifiedLocal: true})
				return base, true, nil
			}
			if info, err := os.Stat(cand); err == nil && info.IsDir() && directoryMatchesWorkspaceAnchors(cand, req.Files) {
				m.termRootCache.Store(cacheKey, cachedRoot{rootDir: cand, verifiedLocal: true})
				return cand, true, nil
			}
		}
	}

	rootDir := filepath.Join(filepath.Dir(m.cfg.ObjectStoreDir), "terminal_workspaces", safeDirSegment(req.UserID), safeDirSegment(req.ProjectID))
	if err := os.MkdirAll(rootDir, 0o755); err != nil {
		return "", false, err
	}
	m.termRootCache.Store(cacheKey, cachedRoot{rootDir: rootDir, verifiedLocal: false})
	return rootDir, false, nil
}

func syncWorkspaceFiles(rootDir string, files []models.ProjectFile, verifiedLocal bool) {
	rootClean := filepath.Clean(rootDir)
	for _, f := range files {
		clean, err := store.SanitizeRelPath(f.Path)
		if err != nil {
			continue
		}
		dest := filepath.Join(rootDir, filepath.FromSlash(clean))
		if !strings.HasPrefix(filepath.Clean(dest), rootClean) {
			continue
		}
		if verifiedLocal {
			// On verified real local folders, preserve disk files unless modified in the editor
			if existing, rErr := os.ReadFile(dest); rErr == nil {
				if bytes.Equal(bytes.ReplaceAll(existing, []byte("\r\n"), []byte("\n")), bytes.ReplaceAll([]byte(f.Content), []byte("\r\n"), []byte("\n"))) {
					continue
				}
			}
		}
		_ = os.MkdirAll(filepath.Dir(dest), 0o755)
		_ = os.WriteFile(dest, []byte(f.Content), 0o644)
	}
}

// SubmitTerminalCommand starts an interactive streaming shell job in the user's workspace directory
// supporting real-time SSE output and interactive stdin via WriteStdin.
// When SessionID is provided, it reuses a persistent warm shell process for zero-delay command execution.
func (m *Manager) SubmitTerminalCommand(req TerminalRequest) (models.ExecutionJob, error) {
	cmdText := strings.TrimSpace(req.Command)
	if cmdText == "" {
		return models.ExecutionJob{}, errors.New("empty command")
	}

	rootDir, verifiedLocal, err := m.resolveTerminalWorkspaceRoot(req)
	if err != nil {
		return models.ExecutionJob{}, err
	}
	if len(req.Files) > 0 {
		syncWorkspaceFiles(rootDir, req.Files, verifiedLocal)
	}

	cleanCwd := ""
	if strings.TrimSpace(req.CwdRel) != "" {
		if c, err := store.SanitizeRelPath(req.CwdRel); err == nil {
			cleanCwd = c
		}
	}
	workCwd := rootDir
	if cleanCwd != "" {
		cand := filepath.Join(rootDir, filepath.FromSlash(cleanCwd))
		if info, err := os.Stat(cand); err == nil && info.IsDir() {
			workCwd = cand
		} else {
			cleanCwd = ""
		}
	}

	m.mu.Lock()
	if m.userActiveCnt[req.UserID] >= m.cfg.ExecConcurrencyPerUser {
		m.mu.Unlock()
		return models.ExecutionJob{}, ErrConcurrencyLimit
	}
	m.userActiveCnt[req.UserID]++
	m.mu.Unlock()

	now := time.Now().UTC()
	job := models.ExecutionJob{
		ID:              uuid.NewString(),
		UserID:          req.UserID,
		ProjectID:       req.ProjectID,
		TargetPath:      "__terminal__",
		RuntimeID:       req.Shell,
		ExecutionEngine: "terminal_shell",
		Status:          "running",
		ResourceProfile: "interactive-shell",
		CreatedAt:       now,
	}

	ctx, cancel := context.WithTimeout(context.Background(), terminalSessionTimeout)
	aj := &activeJob{
		job:         job,
		cancel:      cancel,
		subscribers: make(map[chan StreamEvent]struct{}),
	}

	m.mu.Lock()
	m.jobs[job.ID] = aj
	m.mu.Unlock()

	if strings.TrimSpace(req.SessionID) != "" {
		go m.runInWarmShell(ctx, aj, req, rootDir, workCwd)
		return job, nil
	}

	go func() {
		defer func() {
			aj.cancel()
			m.mu.Lock()
			if m.userActiveCnt[aj.job.UserID] > 0 {
				m.userActiveCnt[aj.job.UserID]--
			}
			m.mu.Unlock()
		}()

		start := time.Now()
		var cmd *exec.Cmd
		if strings.EqualFold(req.Shell, "cmd") && os.PathSeparator == '\\' {
			cmd = exec.CommandContext(ctx, "cmd", "/C", cmdText)
		} else if os.PathSeparator == '\\' {
			psBin := findFirstBinary("powershell", "pwsh")
			if psBin == "" {
				cmd = exec.CommandContext(ctx, "cmd", "/C", cmdText)
			} else {
				cmd = exec.CommandContext(ctx, psBin, "-NoProfile", "-Command", "$global:LASTEXITCODE = 0; "+cmdText)
			}
		} else {
			cmd = exec.CommandContext(ctx, "sh", "-c", cmdText)
		}
		cmd.Dir = workCwd
		cmd.Env = sandboxedEnvWithBins(rootDir, workCwd)

		stdinPipe, pErr := cmd.StdinPipe()
		stdoutPipe, oErr := cmd.StdoutPipe()
		stderrPipe, eErr := cmd.StderrPipe()
		if pErr != nil || oErr != nil || eErr != nil {
			aj.emit(StreamEvent{Type: "stderr", Payload: "failed to attach terminal stdio"})
			m.finishJob(aj, "failed", 1, start, "", "failed to attach terminal stdio")
			return
		}

		aj.mu.Lock()
		aj.stdinPipe = stdinPipe
		aj.mu.Unlock()

		if err := cmd.Start(); err != nil {
			_ = stdinPipe.Close()
			aj.emit(StreamEvent{Type: "stderr", Payload: err.Error()})
			m.finishJob(aj, "failed", 1, start, "", err.Error())
			return
		}
		if cmd.Process != nil {
			aj.mu.Lock()
			aj.pid = cmd.Process.Pid
			aj.mu.Unlock()
		}

		// Ensure child tree (e.g. powershell -> npm -> vite/node) is cleanly terminated on cancel/timeout
		watchDone := make(chan struct{})
		go func() {
			select {
			case <-ctx.Done():
				aj.mu.RLock()
				p := aj.pid
				aj.mu.RUnlock()
				if p > 0 {
					killProcessTree(p)
				}
			case <-watchDone:
			}
		}()

		var combinedOut, combinedErr bytes.Buffer
		var wg sync.WaitGroup
		wg.Add(2)
		streamFn := func(r io.Reader, evType string, buf *bytes.Buffer) {
			defer wg.Done()
			chunk := make([]byte, 4096)
			for {
				n, rerr := r.Read(chunk)
				if n > 0 {
					s := string(chunk[:n])
					if buf.Len() < m.cfg.ExecMaxOutputBytes {
						buf.Write(chunk[:n])
					}
					aj.emit(StreamEvent{Type: evType, Payload: s})
				}
				if rerr != nil {
					break
				}
			}
		}
		go streamFn(stdoutPipe, "stdout", &combinedOut)
		go streamFn(stderrPipe, "stderr", &combinedErr)

		wg.Wait()
		runErr := cmd.Wait()
		close(watchDone)
		aj.mu.Lock()
		aj.stdinPipe = nil
		aj.pid = 0
		aj.mu.Unlock()
		_ = stdinPipe.Close()

		status := "completed"
		code := 0
		if runErr != nil {
			status, code = classifyExecErr(ctx, runErr)
		}
		m.finishJob(aj, status, code, start, combinedOut.String(), combinedErr.String())
	}()

	return job, nil
}

// RunTerminalCommand executes a VS Code-style interactive terminal command scoped inside the user's project workspace directory.
func (m *Manager) RunTerminalCommand(ctx context.Context, req TerminalRequest) (TerminalResult, error) {
	start := time.Now()
	cmdText := strings.TrimSpace(req.Command)
	if cmdText == "" {
		return TerminalResult{CwdRel: req.CwdRel}, nil
	}

	rootDir, verifiedLocal, err := m.resolveTerminalWorkspaceRoot(req)
	if err != nil {
		return TerminalResult{}, err
	}
	syncWorkspaceFiles(rootDir, req.Files, verifiedLocal)

	cleanCwd := ""
	if strings.TrimSpace(req.CwdRel) != "" {
		if c, err := store.SanitizeRelPath(req.CwdRel); err == nil {
			cleanCwd = c
		}
	}
	workCwd := rootDir
	if cleanCwd != "" {
		cand := filepath.Join(rootDir, filepath.FromSlash(cleanCwd))
		if info, err := os.Stat(cand); err == nil && info.IsDir() {
			workCwd = cand
		} else {
			cleanCwd = ""
		}
	}

	// Handle pure directory navigation (cd / Set-Location / sl) while staying inside rootDir
	lowerCmd := strings.ToLower(cmdText)
	if strings.HasPrefix(lowerCmd, "cd ") || lowerCmd == "cd" || lowerCmd == "cd.." {
		targetArg := strings.TrimSpace(cmdText[2:])
		targetArg = strings.Trim(targetArg, `"'`)
		if targetArg == "" || targetArg == "~" || targetArg == "/" || targetArg == `\` {
			cleanCwd = ""
		} else {
			joined := filepath.Clean(filepath.Join(workCwd, filepath.FromSlash(targetArg)))
			rootClean := filepath.Clean(rootDir)
			if joined == rootClean || strings.HasPrefix(joined, rootClean+string(os.PathSeparator)) {
				if info, err := os.Stat(joined); err == nil && info.IsDir() {
					rel, _ := filepath.Rel(rootClean, joined)
					if rel == "." {
						cleanCwd = ""
					} else {
						cleanCwd = filepath.ToSlash(rel)
					}
				} else {
					return TerminalResult{
						Stderr:     fmt.Sprintf("cd: no such directory: %s\n", targetArg),
						ExitCode:   1,
						CwdRel:     cleanCwd,
						DurationMs: time.Since(start).Milliseconds(),
					}, nil
				}
			} else {
				cleanCwd = ""
			}
		}
		return TerminalResult{
			CwdRel:     cleanCwd,
			DurationMs: time.Since(start).Milliseconds(),
		}, nil
	}

	execCtx, cancel := context.WithTimeout(ctx, m.cfg.ExecTimeout)
	defer cancel()

	var cmd *exec.Cmd
	if strings.EqualFold(req.Shell, "cmd") && os.PathSeparator == '\\' {
		cmd = exec.CommandContext(execCtx, "cmd", "/C", cmdText)
	} else if os.PathSeparator == '\\' {
		psBin := findFirstBinary("powershell", "pwsh")
		if psBin == "" {
			cmd = exec.CommandContext(execCtx, "cmd", "/C", cmdText)
		} else {
			cmd = exec.CommandContext(execCtx, psBin, "-NoProfile", "-NonInteractive", "-Command", "$global:LASTEXITCODE = 0; "+cmdText)
		}
	} else {
		cmd = exec.CommandContext(execCtx, "sh", "-c", cmdText)
	}

	cmd.Dir = workCwd
	cmd.Env = sandboxedEnvWithBins(rootDir, workCwd)
	var outBuf, errBuf bytes.Buffer
	cmd.Stdout = &limitedWriter{buf: &outBuf, max: m.cfg.ExecMaxOutputBytes}
	cmd.Stderr = &limitedWriter{buf: &errBuf, max: m.cfg.ExecMaxOutputBytes}

	runErr := cmd.Run()
	exitCode := 0
	if runErr != nil {
		_, exitCode = classifyExecErr(execCtx, runErr)
	}
	return TerminalResult{
		Stdout:     outBuf.String(),
		Stderr:     errBuf.String(),
		ExitCode:   exitCode,
		CwdRel:     cleanCwd,
		DurationMs: time.Since(start).Milliseconds(),
	}, nil
}

func jsonMarshalTrace(steps interface{}) (string, error) {
	b, err := json.Marshal(map[string]interface{}{"steps": steps})
	if err != nil {
		return "", err
	}
	return string(b), nil
}

func intsToJSON(nums []int) string {
	if len(nums) == 0 {
		return "[]"
	}
	parts := make([]string, len(nums))
	for i, n := range nums {
		parts[i] = fmt.Sprintf("%d", n)
	}
	return "[" + strings.Join(parts, ",") + "]"
}

func writePythonDebugWrapper(wrapperPath, targetAbs, traceFile string, breakpoints []int) error {
	script := fmt.Sprintf(`import io, json, os, sys
_TARGET = os.path.abspath(%q)
_TRACE_OUT = %q
_BPS = set(%s)
_STEPS = []
_REAL_STDOUT = sys.stdout
_SOURCE_LINES = []
try:
    with open(_TARGET, "r", encoding="utf-8") as _sf:
        _SOURCE_LINES = _sf.read().splitlines()
except Exception:
    pass

class _TeeStdout(io.TextIOBase):
    def __init__(self):
        self.pending = ""
    def write(self, s):
        self.pending += s
        return _REAL_STDOUT.write(s)
    def flush(self):
        _REAL_STDOUT.flush()

_TEE = _TeeStdout()
sys.stdout = _TEE

def _safe_repr(v):
    try:
        r = repr(v)
        return r[:80] + ("..." if len(r) > 80 else "")
    except Exception:
        return "<unprintable>"

def _tracer(frame, event, arg):
    if event == "line" and os.path.abspath(frame.f_code.co_filename) == _TARGET:
        ln = frame.f_lineno
        if _STEPS and _TEE.pending:
            _STEPS[-1]["stdout"] = _STEPS[-1].get("stdout", "") + _TEE.pending
            _TEE.pending = ""
        if len(_STEPS) < 250:
            locs = {k: _safe_repr(v) for k, v in frame.f_locals.items() if not k.startswith("__") and not callable(v)}
            code_txt = _SOURCE_LINES[ln - 1].strip() if 0 < ln <= len(_SOURCE_LINES) else ""
            _STEPS.append({
                "line": ln,
                "function": frame.f_code.co_name,
                "locals": locs,
                "hit_breakpoint": ln in _BPS,
                "code": code_txt,
                "stdout": ""
            })
    return _tracer

sys.settrace(_tracer)
try:
    with open(_TARGET, "r", encoding="utf-8") as _f:
        _code = compile(_f.read(), _TARGET, "exec")
    exec(_code, {"__name__": "__main__", "__file__": _TARGET})
finally:
    sys.settrace(None)
    if _STEPS and _TEE.pending:
        _STEPS[-1]["stdout"] = _STEPS[-1].get("stdout", "") + _TEE.pending
        _TEE.pending = ""
    sys.stdout = _REAL_STDOUT
    try:
        with open(_TRACE_OUT, "w", encoding="utf-8") as _tf:
            json.dump({"steps": _STEPS}, _tf)
    except Exception:
        pass
`, targetAbs, traceFile, intsToJSON(breakpoints))
	return os.WriteFile(wrapperPath, []byte(script), 0o644)
}

func extractJavaPublicClass(content string) string {
	idx := strings.Index(content, "public class ")
	if idx < 0 {
		return ""
	}
	rest := strings.TrimSpace(content[idx+len("public class "):])
	end := strings.IndexAny(rest, " \t\r\n{<")
	if end <= 0 {
		return ""
	}
	return rest[:end]
}

func extractJavaMainClass(content string) string {
	if pub := extractJavaPublicClass(content); pub != "" {
		return pub
	}
	mainIdx := strings.Index(content, "static void main")
	searchRegion := content
	if mainIdx > 0 {
		searchRegion = content[:mainIdx]
	}
	lastClass := ""
	offset := 0
	for {
		idx := strings.Index(searchRegion[offset:], "class ")
		if idx < 0 {
			break
		}
		rest := strings.TrimSpace(searchRegion[offset+idx+len("class "):])
		end := strings.IndexAny(rest, " \t\r\n{<")
		if end > 0 {
			lastClass = rest[:end]
		}
		offset += idx + len("class ")
	}
	return lastClass
}

func runGDBLineTrace(ctx context.Context, workDir, binOut, targetAbs, stdinData string, breakpoints []int) string {
	gdbBin := findFirstBinary("gdb")
	if gdbBin == "" {
		return ""
	}
	baseTarget := filepath.Base(targetAbs)
	var script strings.Builder
	script.WriteString("set pagination off\n")
	script.WriteString("set confirm off\n")
	script.WriteString("set print pretty off\n")
	script.WriteString("break main\n")
	if stdinData != "" {
		stdinFile := filepath.Join(workDir, "_courcelink_stdin.txt")
		_ = os.WriteFile(stdinFile, []byte(stdinData), 0o644)
		script.WriteString("run < \"" + filepath.ToSlash(stdinFile) + "\"\n")
	} else {
		script.WriteString("run\n")
	}
	for i := 0; i < 60; i++ {
		script.WriteString("echo __STEP__\\n\n")
		script.WriteString("frame\n")
		script.WriteString("info locals\n")
		script.WriteString("next\n")
	}
	script.WriteString("quit\n")

	gdbFile := filepath.Join(workDir, "_courcelink_gdb.txt")
	if err := os.WriteFile(gdbFile, []byte(script.String()), 0o644); err != nil {
		return ""
	}

	gctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	cmd := exec.CommandContext(gctx, gdbBin, "-q", "-batch", "-x", gdbFile, binOut)
	cmd.Dir = workDir
	cmd.Env = sandboxedEnv(workDir)
	var out bytes.Buffer
	cmd.Stdout = &out
	cmd.Stderr = &out
	_ = cmd.Run()

	bpMap := make(map[int]bool, len(breakpoints))
	for _, b := range breakpoints {
		bpMap[b] = true
	}

	srcBytes, _ := os.ReadFile(targetAbs)
	srcLines := strings.Split(strings.ReplaceAll(string(srcBytes), "\r\n", "\n"), "\n")

	rawSteps := strings.Split(out.String(), "__STEP__")
	type stepObj struct {
		Line          int               `json:"line"`
		Function      string            `json:"function"`
		Locals        map[string]string `json:"locals"`
		HitBreakpoint bool              `json:"hit_breakpoint"`
		Code          string            `json:"code"`
	}
	var parsed []stepObj
	for _, blk := range rawSteps[1:] {
		lines := strings.Split(blk, "\n")
		fn := "main"
		ln := 0
		locals := map[string]string{}
		for _, l := range lines {
			tl := strings.TrimSpace(l)
			if strings.Contains(tl, baseTarget+":") {
				idx := strings.LastIndex(tl, ":")
				numStr := strings.TrimSpace(tl[idx+1:])
				var n int
				if _, scanErr := fmt.Sscanf(numStr, "%d", &n); scanErr == nil && n > 0 {
					ln = n
				}
				if fields := strings.Fields(tl); len(fields) >= 2 && strings.HasPrefix(fields[0], "#") {
					fn = fields[1]
				}
			} else if strings.Contains(tl, " = ") && !strings.HasPrefix(tl, "Single stepping") && !strings.HasPrefix(tl, "Breakpoint") {
				eqIdx := strings.Index(tl, " = ")
				if eqIdx > 0 {
					k := strings.TrimSpace(tl[:eqIdx])
					v := strings.TrimSpace(tl[eqIdx+3:])
					if k != "" && !strings.Contains(k, " ") {
						locals[k] = v
					}
				}
			}
		}
		if ln > 0 {
			codeTxt := ""
			if ln <= len(srcLines) {
				codeTxt = strings.TrimSpace(srcLines[ln-1])
			}
			parsed = append(parsed, stepObj{
				Line:          ln,
				Function:      fn,
				Locals:        locals,
				HitBreakpoint: bpMap[ln],
				Code:          codeTxt,
			})
		}
	}
	if len(parsed) == 0 {
		return ""
	}
	b, err := jsonMarshalTrace(parsed)
	if err != nil {
		return ""
	}
	return b
}

func buildSourceLineTrace(content, langID, stdoutStr string, breakpoints []int) string {
	lines := strings.Split(strings.ReplaceAll(content, "\r\n", "\n"), "\n")
	bpMap := make(map[int]bool, len(breakpoints))
	for _, b := range breakpoints {
		bpMap[b] = true
	}
	type stepObj struct {
		Line          int               `json:"line"`
		Function      string            `json:"function"`
		Locals        map[string]string `json:"locals"`
		HitBreakpoint bool              `json:"hit_breakpoint"`
		Code          string            `json:"code"`
		Stdout        string            `json:"stdout,omitempty"`
	}
	var steps []stepObj
	fn := "<module>"
	if langID == "cpp" || langID == "c" || langID == "java" || langID == "go" || langID == "rust" {
		fn = "main"
	}
	for i, raw := range lines {
		ln := i + 1
		tr := strings.TrimSpace(raw)
		if tr == "" || tr == "{" || tr == "}" || strings.HasPrefix(tr, "//") || strings.HasPrefix(tr, "#include") || strings.HasPrefix(tr, "using namespace") || strings.HasPrefix(tr, "import ") || strings.HasPrefix(tr, "package ") || strings.HasPrefix(tr, "/*") || strings.HasPrefix(tr, "*") {
			continue
		}
		steps = append(steps, stepObj{
			Line:          ln,
			Function:      fn,
			Locals:        map[string]string{},
			HitBreakpoint: bpMap[ln],
			Code:          tr,
		})
	}
	if len(steps) > 0 && stdoutStr != "" {
		steps[len(steps)-1].Stdout = stdoutStr
	}
	b, _ := jsonMarshalTrace(steps)
	return b
}

// --- Fast Persistent Warm Shell + C++ PCH + Compiled Binary Cache Helpers ---

type warmShell struct {
	key        string
	shellKind  string // powershell | cmd | sh
	rootDir    string
	cmd        *exec.Cmd
	pid        int
	stdin      io.WriteCloser
	mu         sync.Mutex
	activeTok  string
	activeJob  *activeJob
	activeOut  bytes.Buffer
	activeErr  bytes.Buffer
	doneCh     chan int
	closed     bool
	lastCwdSet string
}

type warmStdinWriter struct {
	ws *warmShell
}

func (w *warmStdinWriter) Write(p []byte) (int, error) {
	w.ws.mu.Lock()
	closed := w.ws.closed
	sp := w.ws.stdin
	w.ws.mu.Unlock()
	if closed || sp == nil {
		return 0, errors.New("terminal shell closed")
	}
	return sp.Write(p)
}

func (w *warmStdinWriter) Close() error {
	return nil
}

func normalizeShellKind(raw string) string {
	if strings.EqualFold(raw, "cmd") && os.PathSeparator == '\\' {
		return "cmd"
	}
	if os.PathSeparator == '\\' {
		if findFirstBinary("powershell", "pwsh") == "" {
			return "cmd"
		}
		return "powershell"
	}
	return "sh"
}

func (m *Manager) WarmTerminal(req TerminalRequest) error {
	rootDir, verifiedLocal, err := m.resolveTerminalWorkspaceRoot(req)
	if err != nil {
		return err
	}
	if len(req.Files) > 0 {
		syncWorkspaceFiles(rootDir, req.Files, verifiedLocal)
	}
	if strings.TrimSpace(req.SessionID) == "" {
		return nil
	}
	workCwd := rootDir
	if strings.TrimSpace(req.CwdRel) != "" {
		if c, sErr := store.SanitizeRelPath(req.CwdRel); sErr == nil {
			cand := filepath.Join(rootDir, filepath.FromSlash(c))
			if info, stErr := os.Stat(cand); stErr == nil && info.IsDir() {
				workCwd = cand
			}
		}
	}
	_, err = m.getOrStartWarmShell(req.UserID, req.SessionID, req.Shell, rootDir, workCwd)
	return err
}

func (m *Manager) getOrStartWarmShell(userID, sessionID, shellReq, rootDir, workCwd string) (*warmShell, error) {
	kind := normalizeShellKind(shellReq)
	key := userID + "|" + safeDirSegment(sessionID) + "|" + kind + "|" + rootDir

	m.shellsMu.Lock()
	existing := m.shells[key]
	if existing != nil {
		existing.mu.Lock()
		alive := !existing.closed
		existing.mu.Unlock()
		if alive {
			m.shellsMu.Unlock()
			return existing, nil
		}
		delete(m.shells, key)
	}
	m.shellsMu.Unlock()

	var cmd *exec.Cmd
	switch kind {
	case "cmd":
		cmd = exec.Command("cmd", "/V:ON", "/Q")
	case "powershell":
		psBin := findFirstBinary("powershell", "pwsh")
		if psBin == "" {
			cmd = exec.Command("cmd", "/V:ON", "/Q")
			kind = "cmd"
		} else {
			cmd = exec.Command(psBin, "-NoLogo", "-NoProfile", "-NonInteractive", "-Command", "-")
		}
	default:
		cmd = exec.Command("sh")
	}
	cmd.Dir = workCwd
	cmd.Env = sandboxedEnvWithBins(rootDir, workCwd)

	stdinPipe, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	stdoutPipe, err := cmd.StdoutPipe()
	if err != nil {
		_ = stdinPipe.Close()
		return nil, err
	}
	stderrPipe, err := cmd.StderrPipe()
	if err != nil {
		_ = stdinPipe.Close()
		return nil, err
	}

	if err := cmd.Start(); err != nil {
		_ = stdinPipe.Close()
		return nil, err
	}

	ws := &warmShell{
		key:        key,
		shellKind:  kind,
		rootDir:    rootDir,
		cmd:        cmd,
		stdin:      stdinPipe,
		lastCwdSet: workCwd,
	}
	if cmd.Process != nil {
		ws.pid = cmd.Process.Pid
	}

	// Send one-time shell helper bootstrap + ready marker
	readyTok := "READY" + strings.ReplaceAll(uuid.NewString(), "-", "")[:8]
	readyCh := make(chan int, 1)
	ws.activeTok = readyTok
	ws.doneCh = readyCh

	switch kind {
	case "powershell":
		initFn := "function __cl_run([string]$b64,[string]$tok){ $global:LASTEXITCODE=0; $c=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64)); try{ Invoke-Expression $c } catch { [Console]::Error.WriteLine($_) } finally { $ec = if($null -eq $LASTEXITCODE){ if($?){0}else{1} } else { [int]$LASTEXITCODE }; [Console]::Out.WriteLine(\"__CL_DONE_${tok}__:${ec}\"); [Console]::Out.Flush() } }\n[Console]::Out.WriteLine(\"__CL_DONE_" + readyTok + "__:0\")\n"
		_, _ = io.WriteString(stdinPipe, initFn)
	case "cmd":
		_, _ = io.WriteString(stdinPipe, "@echo off & echo __CL_DONE_"+readyTok+"__:0\r\n")
	default:
		_, _ = io.WriteString(stdinPipe, "printf '__CL_DONE_"+readyTok+"__:0\\n'\n")
	}

	go m.pumpWarmShellPipe(ws, stdoutPipe, false)
	go m.pumpWarmShellPipe(ws, stderrPipe, true)
	go func() {
		_ = cmd.Wait()
		ws.mu.Lock()
		ws.closed = true
		dch := ws.doneCh
		ws.doneCh = nil
		ws.mu.Unlock()
		if dch != nil {
			select {
			case dch <- 1:
			default:
			}
		}
		m.shellsMu.Lock()
		if m.shells[key] == ws {
			delete(m.shells, key)
		}
		m.shellsMu.Unlock()
	}()

	// Wait briefly for initial ready handshake so first command has no banner leakage
	select {
	case <-readyCh:
	case <-time.After(3 * time.Second):
	}

	ws.mu.Lock()
	if ws.activeTok == readyTok {
		ws.activeTok = ""
		ws.doneCh = nil
		ws.activeOut.Reset()
		ws.activeErr.Reset()
	}
	ws.mu.Unlock()

	m.shellsMu.Lock()
	m.shells[key] = ws
	m.shellsMu.Unlock()
	return ws, nil
}

func (m *Manager) pumpWarmShellPipe(ws *warmShell, r io.Reader, isErr bool) {
	buf := make([]byte, 4096)
	var lineTail string
	for {
		n, err := r.Read(buf)
		if n > 0 {
			chunk := string(buf[:n])
			ws.mu.Lock()
			tok := ws.activeTok
			aj := ws.activeJob
			dch := ws.doneCh
			if isErr {
				if aj != nil {
					if ws.activeErr.Len() < m.cfg.ExecMaxOutputBytes {
						ws.activeErr.Write(buf[:n])
					}
					aj.emit(StreamEvent{Type: "stderr", Payload: chunk})
				}
				ws.mu.Unlock()
			} else {
				markerPrefix := ""
				if tok != "" {
					markerPrefix = "__CL_DONE_" + tok + "__:"
				}
				if markerPrefix == "" {
					ws.mu.Unlock()
				} else {
					combined := lineTail + chunk
					lineTail = ""
					idx := strings.Index(combined, markerPrefix)
					if idx >= 0 {
						before := combined[:idx]
						rest := combined[idx+len(markerPrefix):]
						ec := 0
						if nl := strings.IndexByte(rest, '\n'); nl >= 0 {
							codeStr := strings.TrimSpace(strings.TrimSuffix(rest[:nl], "\r"))
							if parsed, pErr := strconv.Atoi(codeStr); pErr == nil {
								ec = parsed
							}
						} else {
							codeStr := strings.TrimSpace(strings.TrimSuffix(rest, "\r"))
							if parsed, pErr := strconv.Atoi(codeStr); pErr == nil {
								ec = parsed
							}
						}
						if before != "" && aj != nil {
							if ws.activeOut.Len() < m.cfg.ExecMaxOutputBytes {
								ws.activeOut.WriteString(before)
							}
							aj.emit(StreamEvent{Type: "stdout", Payload: before})
						}
						ws.activeTok = ""
						ws.activeJob = nil
						ws.doneCh = nil
						ws.mu.Unlock()
						if dch != nil {
							select {
							case dch <- ec:
							default:
							}
						}
					} else {
						// Keep at most len(markerPrefix) bytes in lineTail in case sentinel splits across Read chunks
						safeCut := len(combined) - len(markerPrefix)
						if safeCut > 0 {
							emitStr := combined[:safeCut]
							lineTail = combined[safeCut:]
							if emitStr != "" && aj != nil {
								if ws.activeOut.Len() < m.cfg.ExecMaxOutputBytes {
									ws.activeOut.WriteString(emitStr)
								}
								aj.emit(StreamEvent{Type: "stdout", Payload: emitStr})
							}
						} else {
							lineTail = combined
						}
						ws.mu.Unlock()
					}
				}
			}
		}
		if err != nil {
			break
		}
	}
}

func (m *Manager) interruptWarmShell(shellKey string, targetJob *activeJob) {
	m.shellsMu.Lock()
	ws := m.shells[shellKey]
	if ws != nil {
		delete(m.shells, shellKey)
	}
	m.shellsMu.Unlock()
	if ws == nil {
		return
	}
	ws.mu.Lock()
	dch := ws.doneCh
	pid := ws.pid
	ws.closed = true
	if ws.activeJob == targetJob {
		ws.activeJob = nil
		ws.activeTok = ""
		ws.doneCh = nil
	}
	ws.mu.Unlock()
	if pid > 0 {
		killProcessTree(pid)
	}
	if dch != nil {
		select {
		case dch <- 130:
		default:
		}
	}
}

func (m *Manager) CloseAllShells() {
	m.shellsMu.Lock()
	all := make([]*warmShell, 0, len(m.shells))
	for k, ws := range m.shells {
		all = append(all, ws)
		delete(m.shells, k)
	}
	m.shellsMu.Unlock()
	for _, ws := range all {
		ws.mu.Lock()
		ws.closed = true
		sp := ws.stdin
		pid := ws.pid
		ws.mu.Unlock()
		if sp != nil {
			_ = sp.Close()
		}
		if pid > 0 {
			killProcessTree(pid)
		}
		if ws.cmd != nil && ws.cmd.Process != nil {
			_, _ = ws.cmd.Process.Wait()
		}
	}
}

func (m *Manager) runInWarmShell(ctx context.Context, aj *activeJob, req TerminalRequest, rootDir, workCwd string) {
	defer func() {
		aj.cancel()
		m.mu.Lock()
		if m.userActiveCnt[aj.job.UserID] > 0 {
			m.userActiveCnt[aj.job.UserID]--
		}
		m.mu.Unlock()
	}()

	start := time.Now()
	ws, err := m.getOrStartWarmShell(req.UserID, req.SessionID, req.Shell, rootDir, workCwd)
	if err != nil {
		aj.emit(StreamEvent{Type: "stderr", Payload: err.Error()})
		m.finishJob(aj, "failed", 1, start, "", err.Error())
		return
	}

	tok := strings.ReplaceAll(uuid.NewString(), "-", "")[:10]
	doneCh := make(chan int, 1)

	ws.mu.Lock()
	if ws.closed || ws.activeJob != nil {
		ws.mu.Unlock()
		// Fallback to isolated command if shell is currently busy with another job
		aj.emit(StreamEvent{Type: "stderr", Payload: "terminal busy; run in another tab or stop current command"})
		m.finishJob(aj, "failed", 1, start, "", "terminal busy")
		return
	}
	needCd := ws.lastCwdSet != workCwd
	ws.lastCwdSet = workCwd
	ws.activeTok = tok
	ws.activeJob = aj
	ws.activeOut.Reset()
	ws.activeErr.Reset()
	ws.doneCh = doneCh
	stdinPipe := ws.stdin
	kind := ws.shellKind
	sKey := ws.key
	ws.mu.Unlock()

	aj.mu.Lock()
	aj.stdinPipe = &warmStdinWriter{ws: ws}
	aj.shellKey = sKey
	aj.mu.Unlock()

	cmdLine := req.Command
	var wire string
	switch kind {
	case "powershell":
		fullCmd := cmdLine
		if needCd {
			escapedDir := strings.ReplaceAll(workCwd, "'", "''")
			fullCmd = "Set-Location -LiteralPath '" + escapedDir + "'; " + cmdLine
		}
		b64 := base64.StdEncoding.EncodeToString([]byte(fullCmd))
		wire = "__cl_run " + b64 + " " + tok + "\n"
	case "cmd":
		fullCmd := cmdLine
		if needCd {
			fullCmd = `cd /d "` + workCwd + `" & ` + cmdLine
		}
		wire = "(" + fullCmd + ") & call echo __CL_DONE_" + tok + "__:!ERRORLEVEL!\r\n"
	default:
		fullCmd := strings.ReplaceAll(cmdLine, "\r\n", "\n")
		if needCd {
			escapedDir := strings.ReplaceAll(workCwd, "'", "'\\''")
			fullCmd = "cd '" + escapedDir + "' && " + fullCmd
		}
		wire = "{ " + fullCmd + "; }; printf '__CL_DONE_" + tok + "__:%d\\n' \"$?\"\n"
	}

	if _, wErr := io.WriteString(stdinPipe, wire); wErr != nil {
		m.interruptWarmShell(sKey, aj)
		aj.emit(StreamEvent{Type: "stderr", Payload: wErr.Error()})
		m.finishJob(aj, "failed", 1, start, "", wErr.Error())
		return
	}

	var exitCode int
	status := "completed"
	select {
	case exitCode = <-doneCh:
		if ctx.Err() != nil {
			status, exitCode = classifyExecErr(ctx, ctx.Err())
		} else if exitCode != 0 {
			status = "failed"
		}
	case <-ctx.Done():
		m.interruptWarmShell(sKey, aj)
		status, exitCode = classifyExecErr(ctx, ctx.Err())
	}

	ws.mu.Lock()
	outStr := ws.activeOut.String()
	errStr := ws.activeErr.String()
	ws.mu.Unlock()

	aj.mu.Lock()
	aj.stdinPipe = nil
	aj.shellKey = ""
	aj.mu.Unlock()

	m.finishJob(aj, status, exitCode, start, outStr, errStr)
}

func (m *Manager) ensureCppBitsPCH(compilerBin string) string {
	baseRoot := filepath.Join(filepath.Dir(m.cfg.ObjectStoreDir), "cpp_pch")
	pchHeader := filepath.Join(baseRoot, "bits", "stdc++.h")
	pchOut := pchHeader + ".gch"
	if info, err := os.Stat(pchOut); err == nil && info.Size() > 0 {
		return baseRoot
	}

	m.pchMu.Lock()
	defer m.pchMu.Unlock()
	if info, err := os.Stat(pchOut); err == nil && info.Size() > 0 {
		return baseRoot
	}

	// Locate compiler's bits/stdc++.h
	var srcHeader string
	out, err := exec.Command(compilerBin, "-print-file-name=include").Output()
	if err == nil {
		incHint := strings.TrimSpace(string(out))
		_ = incHint
	}
	compilerDir := filepath.Dir(filepath.Dir(compilerBin))
	_ = filepath.WalkDir(filepath.Join(compilerDir, "include"), func(p string, d os.DirEntry, walkErr error) error {
		if walkErr != nil || d == nil {
			return nil
		}
		if !d.IsDir() && strings.EqualFold(d.Name(), "stdc++.h") && strings.Contains(filepath.ToSlash(p), "/bits/") {
			srcHeader = p
			return filepath.SkipAll
		}
		return nil
	})
	if srcHeader == "" {
		// Linux fallback
		_ = filepath.WalkDir("/usr/include", func(p string, d os.DirEntry, walkErr error) error {
			if walkErr != nil || d == nil {
				return nil
			}
			if !d.IsDir() && d.Name() == "stdc++.h" && strings.Contains(filepath.ToSlash(p), "/bits/") {
				srcHeader = p
				return filepath.SkipAll
			}
			return nil
		})
	}
	if srcHeader == "" {
		return ""
	}

	if err := os.MkdirAll(filepath.Dir(pchHeader), 0o755); err != nil {
		return ""
	}
	if err := copyFile(srcHeader, pchHeader); err != nil {
		return ""
	}
	buildCmd := exec.Command(compilerBin, "-std=c++20", "-O0", "-x", "c++-header", pchHeader, "-o", pchOut)
	if err := buildCmd.Run(); err != nil {
		_ = os.Remove(pchOut)
		return ""
	}
	return baseRoot
}

func (m *Manager) lookupOrComputeBinCachePath(langID string, compileArgs []string, files []models.ProjectFile, targetAbs, binOut string) (string, bool) {
	h := sha256.New()
	_, _ = h.Write([]byte(langID + "\n"))
	for _, a := range compileArgs {
		if a == targetAbs || a == binOut {
			continue
		}
		_, _ = h.Write([]byte(a + "\x00"))
	}
	for _, f := range files {
		_, _ = h.Write([]byte(filepath.ToSlash(f.Path) + "\x00" + f.Content + "\x00"))
	}
	sum := hex.EncodeToString(h.Sum(nil))
	cacheDir := filepath.Join(filepath.Dir(m.cfg.ObjectStoreDir), "bin_cache")
	if err := os.MkdirAll(cacheDir, 0o755); err != nil {
		return "", false
	}
	ext := filepath.Ext(binOut)
	return filepath.Join(cacheDir, sum+ext), true
}

func (m *Manager) storeBinCache(cachePath, builtBin string) error {
	m.binCacheMu.Lock()
	defer m.binCacheMu.Unlock()
	tmp := cachePath + ".tmp"
	if err := copyFile(builtBin, tmp); err != nil {
		return err
	}
	_ = os.Chmod(tmp, 0o755)
	return os.Rename(tmp, cachePath)
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	out, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o755)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		_ = out.Close()
		return err
	}
	return out.Close()
}
