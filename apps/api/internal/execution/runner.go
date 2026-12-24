package execution

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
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
	mu          sync.RWMutex
	subscribers map[chan StreamEvent]struct{}
	history     []StreamEvent
}

type Manager struct {
	cfg           config.Config
	store         *store.Store
	mu            sync.RWMutex
	jobs          map[string]*activeJob
	userActiveCnt map[string]int
}

func NewManager(cfg config.Config, st *store.Store) *Manager {
	return &Manager{
		cfg:           cfg,
		store:         st,
		jobs:          make(map[string]*activeJob),
		userActiveCnt: make(map[string]int),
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
	for _, f := range req.Files {
		fileNames = append(fileNames, f.Path)
	}
	detected := registry.DetectByFilename(req.TargetPath, fileNames)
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

func (m *Manager) CancelJob(jobID, userID string) (models.ExecutionJob, error) {
	m.mu.RLock()
	aj, ok := m.jobs[jobID]
	m.mu.RUnlock()
	if !ok {
		return models.ExecutionJob{}, store.ErrNotFound
	}
	aj.mu.RLock()
	owner := aj.job.UserID
	aj.mu.RUnlock()
	if owner != userID {
		return models.ExecutionJob{}, store.ErrNotFound
	}
	aj.cancel()
	return m.GetJob(jobID, userID)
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

func (aj *activeJob) emit(ev StreamEvent) {
	aj.mu.Lock()
	defer aj.mu.Unlock()
	aj.history = append(aj.history, ev)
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

	// Build compile/run steps strictly from server allowlisted LanguageSpec
	debugMode := strings.EqualFold(mode, "debug")
	traceFile := filepath.Join(workDir, "_courcelink_trace.json")
	compileArgs, runCmd, err := buildCommandSpec(lang.LanguageID, workDir, targetAbs, debugMode, breakpoints, traceFile)
	if err != nil {
		m.finishJob(aj, "failed", 1, start, "", err.Error())
		return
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
		aj.mu.Lock()
		aj.job.Status = "compiling"
		aj.mu.Unlock()
		aj.emit(StreamEvent{Type: "status", Status: "compiling", Payload: "Compiling " + targetClean + "..."})

		cmd := exec.CommandContext(ctx, compileArgs[0], compileArgs[1:]...)
		cmd.Dir = workDir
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
	}

	aj.mu.Lock()
	aj.job.Status = "running"
	aj.mu.Unlock()
	aj.emit(StreamEvent{Type: "status", Status: "running", Payload: "Executing in isolated worker..."})

	cmd := exec.CommandContext(ctx, runCmd[0], runCmd[1:]...)
	cmd.Dir = workDir
	cmd.Env = sandboxedEnv(workDir)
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

	if debugMode {
		if traceBytes, readErr := os.ReadFile(traceFile); readErr == nil && len(traceBytes) > 0 {
			aj.emit(StreamEvent{Type: "debug", Status: "trace", Payload: string(traceBytes)})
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
}

func buildCommandSpec(langID, workDir, targetAbs string, debugMode bool, breakpoints []int, traceFile string) (compileCmd []string, runCmd []string, err error) {
	binOut := filepath.Join(workDir, "app_out")
	if os.PathSeparator == '\\' {
		binOut += ".exe"
	}

	switch langID {
	case "python":
		bin := findFirstBinary("python3", "python")
		if bin == "" {
			return nil, nil, errors.New("managed Python runtime not available on host")
		}
		if debugMode {
			wrapper := filepath.Join(workDir, "_courcelink_dbg.py")
			if writeErr := writePythonDebugWrapper(wrapper, targetAbs, traceFile, breakpoints); writeErr == nil {
				return nil, []string{bin, "-I", wrapper}, nil
			}
		}
		return nil, []string{bin, "-I", targetAbs}, nil
	case "cpp":
		gpp := findFirstBinary("g++", "clang++")
		if gpp == "" {
			return nil, nil, errors.New("managed C++ compiler (g++/clang++) not available on host")
		}
		opt := "-O2"
		extra := []string{}
		if debugMode {
			opt = "-O0"
			extra = append(extra, "-g")
		}
		args := append([]string{gpp, "-std=c++20", opt, "-Wall"}, extra...)
		args = append(args, targetAbs, "-o", binOut)
		return args, []string{binOut}, nil
	case "c":
		gcc := findFirstBinary("gcc", "clang")
		if gcc == "" {
			return nil, nil, errors.New("managed C compiler (gcc/clang) not available on host")
		}
		opt := "-O2"
		extra := []string{}
		if debugMode {
			opt = "-O0"
			extra = append(extra, "-g")
		}
		args := append([]string{gcc, "-std=c17", opt, "-Wall"}, extra...)
		args = append(args, targetAbs, "-o", binOut)
		return args, []string{binOut}, nil
	case "java":
		javac := findFirstBinary("javac")
		java := findFirstBinary("java")
		if javac == "" || java == "" {
			return nil, nil, errors.New("managed JDK (javac/java) not available on host")
		}
		className := strings.TrimSuffix(filepath.Base(targetAbs), filepath.Ext(targetAbs))
		comp := []string{javac}
		if debugMode {
			comp = append(comp, "-g")
		}
		comp = append(comp, "-d", workDir, targetAbs)
		return comp, []string{java, "-Xmx256m", "-cp", workDir, className}, nil
	case "javascript":
		node := findFirstBinary("node")
		if node == "" {
			return nil, nil, errors.New("managed Node.js runtime not available on host")
		}
		return nil, []string{node, targetAbs}, nil
	case "typescript":
		node := findFirstBinary("node")
		if node == "" {
			return nil, nil, errors.New("managed Node.js/TypeScript runtime not available on host")
		}
		// Node 22.6+ / 24 supports --experimental-strip-types or native TS execution
		return nil, []string{node, "--experimental-strip-types", targetAbs}, nil
	case "go":
		gobin := findFirstBinary("go")
		if gobin == "" {
			return nil, nil, errors.New("managed Go toolchain not available on host")
		}
		return []string{gobin, "build", "-o", binOut, targetAbs}, []string{binOut}, nil
	case "rust":
		rustc := findFirstBinary("rustc")
		if rustc == "" {
			return nil, nil, errors.New("managed Rust compiler not available on host (install rustc or run via Docker worker)")
		}
		return []string{rustc, targetAbs, "-o", binOut}, []string{binOut}, nil
	case "php":
		php := findFirstBinary("php")
		if php == "" {
			return nil, nil, errors.New("managed PHP runtime not available on host")
		}
		return nil, []string{php, targetAbs}, nil
	case "ruby":
		ruby := findFirstBinary("ruby")
		if ruby == "" {
			return nil, nil, errors.New("managed Ruby runtime not available on host")
		}
		return nil, []string{ruby, targetAbs}, nil
	default:
		return nil, nil, fmt.Errorf("no server execution profile for %s", langID)
	}
}

func findFirstBinary(candidates ...string) string {
	for _, c := range candidates {
		if p, err := exec.LookPath(c); err == nil {
			return p
		}
	}
	return ""
}

// sandboxedEnv strips control-plane secrets (JWT_SECRET, DB DSNs, etc.) from child worker environments.
func sandboxedEnv(workDir string) []string {
	env := []string{
		"HOME=" + workDir,
		"TMPDIR=" + workDir,
		"TEMP=" + workDir,
		"TMP=" + workDir,
		"COURCELINK_SANDBOX=1",
	}
	if p := os.Getenv("PATH"); p != "" {
		env = append(env, "PATH="+p)
	}
	if sr := os.Getenv("SystemRoot"); sr != "" {
		env = append(env, "SystemRoot="+sr)
	}
	if gp := os.Getenv("GOPATH"); gp != "" {
		env = append(env, "GOPATH="+gp)
	}
	if gc := os.Getenv("GOCACHE"); gc != "" {
		env = append(env, "GOCACHE="+gc)
	} else {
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
	script := fmt.Sprintf(`import json, os, sys
_TARGET = os.path.abspath(%q)
_TRACE_OUT = %q
_BPS = set(%s)
_STEPS = []

def _safe_repr(v):
    try:
        r = repr(v)
        return r[:80] + ("..." if len(r) > 80 else "")
    except Exception:
        return "<unprintable>"

def _tracer(frame, event, arg):
    if event == "line" and os.path.abspath(frame.f_code.co_filename) == _TARGET:
        ln = frame.f_lineno
        if (not _BPS or ln in _BPS) and len(_STEPS) < 80:
            locs = {k: _safe_repr(v) for k, v in frame.f_locals.items() if not k.startswith("__")}
            _STEPS.append({"line": ln, "function": frame.f_code.co_name, "locals": locs, "hit_breakpoint": ln in _BPS})
    return _tracer

sys.settrace(_tracer)
try:
    with open(_TARGET, "r", encoding="utf-8") as _f:
        _code = compile(_f.read(), _TARGET, "exec")
    exec(_code, {"__name__": "__main__", "__file__": _TARGET})
finally:
    sys.settrace(None)
    try:
        with open(_TRACE_OUT, "w", encoding="utf-8") as _tf:
            json.dump({"steps": _STEPS}, _tf)
    except Exception:
        pass
`, targetAbs, traceFile, intsToJSON(breakpoints))
	return os.WriteFile(wrapperPath, []byte(script), 0o644)
}
