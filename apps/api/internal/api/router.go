package api

import (
	"compress/gzip"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	"courcelink/api/internal/auth"
	"courcelink/api/internal/challenges"
	"courcelink/api/internal/config"
	"courcelink/api/internal/execution"
	"courcelink/api/internal/models"
	"courcelink/api/internal/registry"
	"courcelink/api/internal/sqlengine"
	"courcelink/api/internal/store"

	"github.com/google/uuid"
)

type Server struct {
	cfg     config.Config
	store   *store.Store
	auth    *auth.Service
	execMgr *execution.Manager
	sqlMgr  *sqlengine.Manager
}

func NewServer(cfg config.Config, st *store.Store, authSvc *auth.Service, execMgr *execution.Manager, sqlMgr *sqlengine.Manager) *Server {
	st.CleanupMissingStarterFiles()
	return &Server{
		cfg:     cfg,
		store:   st,
		auth:    authSvc,
		execMgr: execMgr,
		sqlMgr:  sqlMgr,
	}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()

	// Health & Observability
	mux.HandleFunc("GET /healthz", s.handleHealth)
	mux.HandleFunc("GET /v1/metrics", s.handleMetrics)

	// Public Language & SQL Engine Metadata
	mux.HandleFunc("GET /v1/languages", s.handleListLanguages)
	mux.HandleFunc("GET /v1/languages/detect", s.handleDetectLanguage)
	mux.HandleFunc("GET /v1/sql/engines", s.handleListSQLEngines)
	mux.HandleFunc("GET /v1/sql/datasets", s.handleListDatasets)

	// Auth
	mux.HandleFunc("POST /v1/auth/register", s.handleRegister)
	mux.HandleFunc("POST /v1/auth/login", s.handleLogin)
	mux.HandleFunc("POST /v1/auth/demo", s.handleDemoLogin)
	mux.HandleFunc("POST /v1/auth/logout", s.handleLogout)

	// Protected API Routes
	prot := http.NewServeMux()
	prot.HandleFunc("GET /v1/me", s.handleMe)
	prot.HandleFunc("PATCH /v1/me", s.handleUpdateMe)
	prot.HandleFunc("GET /v1/me/stats", s.handleMeStats)

	// Projects & Files
	prot.HandleFunc("GET /v1/projects", s.handleListProjects)
	prot.HandleFunc("POST /v1/projects", s.handleCreateProject)
	prot.HandleFunc("GET /v1/projects/{id}", s.handleGetProject)
	prot.HandleFunc("PATCH /v1/projects/{id}", s.handleUpdateProject)
	prot.HandleFunc("DELETE /v1/projects/{id}", s.handleDeleteProject)

	prot.HandleFunc("GET /v1/projects/{id}/files", s.handleListFiles)
	prot.HandleFunc("POST /v1/projects/{id}/files/rename", s.handleRenameFile)
	prot.HandleFunc("PUT /v1/projects/{id}/files/{path...}", s.handlePutFile)
	prot.HandleFunc("GET /v1/projects/{id}/files/{path...}", s.handleGetFile)
	prot.HandleFunc("DELETE /v1/projects/{id}/files/{path...}", s.handleDeleteFile)
	prot.HandleFunc("POST /v1/files/import", s.handleImportFiles)

	// Code Execution & Integrated Terminal
	prot.HandleFunc("POST /v1/executions", s.handleCreateExecution)
	prot.HandleFunc("GET /v1/executions", s.handleListExecutions)
	prot.HandleFunc("GET /v1/executions/{id}", s.handleGetExecution)
	prot.HandleFunc("POST /v1/executions/{id}/cancel", s.handleCancelExecution)
	prot.HandleFunc("POST /v1/executions/{id}/stdin", s.handleExecutionStdin)
	prot.HandleFunc("GET /v1/executions/{id}/stream", s.handleStreamExecution)
	prot.HandleFunc("POST /v1/terminal/exec", s.handleTerminalExec)
	prot.HandleFunc("POST /v1/terminal/start", s.handleTerminalStart)
	prot.HandleFunc("POST /v1/terminal/warm", s.handleTerminalWarm)

	// SQL Sessions & Queries
	prot.HandleFunc("POST /v1/sql/sessions", s.handleCreateSQLSession)
	prot.HandleFunc("GET /v1/sql/sessions/{id}", s.handleGetSQLSession)
	prot.HandleFunc("POST /v1/sql/sessions/{id}/reset", s.handleResetSQLSession)
	prot.HandleFunc("DELETE /v1/sql/sessions/{id}", s.handleDeleteSQLSession)
	prot.HandleFunc("POST /v1/sql/sessions/{id}/queries", s.handleRunSQLQuery)
	prot.HandleFunc("GET /v1/sql/sessions/{id}/schema", s.handleGetSQLSchema)
	prot.HandleFunc("GET /v1/sql/sessions/{id}/tables/{table}/preview", s.handlePreviewSQLTable)

	// SQL Practice & Grading
	prot.HandleFunc("GET /v1/sql/challenges", s.handleListChallenges)
	prot.HandleFunc("GET /v1/sql/challenges/{id}", s.handleGetChallenge)
	prot.HandleFunc("POST /v1/sql/challenges/{id}/attempts", s.handleSubmitChallenge)

	// Sync & Conflict Resolution
	prot.HandleFunc("GET /v1/sync/status/{projectId}", s.handleSyncStatus)
	prot.HandleFunc("POST /v1/sync/push", s.handleSyncPush)
	prot.HandleFunc("POST /v1/sync/pull", s.handleSyncPull)

	mux.Handle("/v1/", s.auth.Middleware(prot))

	return s.corsMiddleware(gzipMiddleware(mux))
}

var gzipPool = sync.Pool{
	New: func() interface{} {
		w, _ := gzip.NewWriterLevel(io.Discard, gzip.BestSpeed)
		return w
	},
}

type gzipResponseWriter struct {
	http.ResponseWriter
	gw *gzip.Writer
}

func (g *gzipResponseWriter) Write(p []byte) (int, error) {
	return g.gw.Write(p)
}

func (g *gzipResponseWriter) Flush() {
	_ = g.gw.Flush()
	if f, ok := g.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}

func gzipMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodHead ||
			r.Method == http.MethodOptions ||
			strings.HasSuffix(r.URL.Path, "/stream") ||
			!strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			next.ServeHTTP(w, r)
			return
		}

		gw := gzipPool.Get().(*gzip.Writer)
		gw.Reset(w)
		defer func() {
			_ = gw.Close()
			gzipPool.Put(gw)
		}()

		w.Header().Set("Content-Encoding", "gzip")
		w.Header().Add("Vary", "Accept-Encoding")
		w.Header().Del("Content-Length")
		next.ServeHTTP(&gzipResponseWriter{ResponseWriter: w, gw: gw}, r)
	})
}

func (s *Server) corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin == "" {
			origin = s.cfg.FrontendOrigin
		}
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"status":           "ok",
		"service":          "courcelink-control-plane",
		"registry_version": registry.RegistryVersion,
		"timestamp":        time.Now().UTC(),
	})
}

func (s *Server) handleMetrics(w http.ResponseWriter, r *http.Request) {
	summary, err := s.store.GetMetricsSummary()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, summary)
}

func (s *Server) handleListLanguages(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "public, max-age=300")
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"registry_version": registry.RegistryVersion,
		"languages":        registry.Specs,
	})
}

func (s *Server) handleDetectLanguage(w http.ResponseWriter, r *http.Request) {
	filename := r.URL.Query().Get("filename")
	if filename == "" {
		writeErr(w, http.StatusBadRequest, "filename query parameter is required")
		return
	}
	var projectFiles []string
	if filesParam := r.URL.Query().Get("project_files"); filesParam != "" {
		projectFiles = strings.Split(filesParam, ",")
	}
	res := registry.DetectByFilename(filename, projectFiles)
	writeJSON(w, http.StatusOK, res)
}

func (s *Server) handleListSQLEngines(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "public, max-age=300")
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"engines": s.sqlMgr.ListEngines(),
	})
}

func (s *Server) handleListDatasets(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "public, max-age=300")
	out := make([]challenges.DatasetDefinition, len(challenges.Datasets))
	copy(out, challenges.Datasets)
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"datasets": out,
	})
}

// --- Auth ---

func (s *Server) handleRegister(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Name     string `json:"name"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request body")
		return
	}
	body.Email = strings.TrimSpace(strings.ToLower(body.Email))
	if body.Email == "" || len(body.Password) < 6 {
		writeErr(w, http.StatusBadRequest, "valid email and password (min 6 chars) are required")
		return
	}
	if body.Name == "" {
		body.Name = strings.Split(body.Email, "@")[0]
	}
	hash, err := s.auth.HashPassword(body.Password)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "password hashing failed")
		return
	}
	u := models.User{
		ID:           uuid.NewString(),
		Email:        body.Email,
		Name:         body.Name,
		PasswordHash: hash,
		Provider:     "local",
		Status:       "active",
		Role:         "learner",
		CreatedAt:    time.Now().UTC(),
	}
	if err := s.store.CreateUser(u); err != nil {
		writeErr(w, http.StatusConflict, "account already exists with this email")
		return
	}
	_ = s.seedStarterWorkspace(u.ID)

	tok, err := s.auth.IssueToken(u)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "session issue failed")
		return
	}
	s.setSessionCookie(w, tok)
	writeJSON(w, http.StatusCreated, map[string]interface{}{"user": u, "token": tok})
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request body")
		return
	}
	u, err := s.store.GetUserByEmail(body.Email)
	if err != nil || !s.auth.CheckPassword(u.PasswordHash, body.Password) {
		writeErr(w, http.StatusUnauthorized, "invalid email or password")
		return
	}
	tok, err := s.auth.IssueToken(u)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "session issue failed")
		return
	}
	s.setSessionCookie(w, tok)
	writeJSON(w, http.StatusOK, map[string]interface{}{"user": u, "token": tok})
}

func (s *Server) handleDemoLogin(w http.ResponseWriter, r *http.Request) {
	demoEmail := "demo@courcelink.dev"
	u, err := s.store.GetUserByEmail(demoEmail)
	if errors.Is(err, store.ErrNotFound) {
		hash, _ := s.auth.HashPassword("demo12345")
		u = models.User{
			ID:           uuid.NewString(),
			Email:        demoEmail,
			Name:         "Demo Developer",
			PasswordHash: hash,
			Provider:     "demo",
			Status:       "active",
			Role:         "learner",
			CreatedAt:    time.Now().UTC(),
		}
		if createErr := s.store.CreateUser(u); createErr == nil {
			_ = s.seedStarterWorkspace(u.ID)
		} else {
			u, _ = s.store.GetUserByEmail(demoEmail)
		}
	}
	tok, err := s.auth.IssueToken(u)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "session issue failed")
		return
	}
	s.setSessionCookie(w, tok)
	writeJSON(w, http.StatusOK, map[string]interface{}{"user": u, "token": tok})
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     "courcelink_session",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
	writeJSON(w, http.StatusOK, map[string]string{"status": "logged_out"})
}

func (s *Server) setSessionCookie(w http.ResponseWriter, tok string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "courcelink_session",
		Value:    tok,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(s.cfg.SessionTTL.Seconds()),
	})
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	u, err := s.store.GetUserByID(claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "user not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"user": u})
}

func (s *Server) handleUpdateMe(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		Name string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Name) == "" {
		writeErr(w, http.StatusBadRequest, "non-empty name is required")
		return
	}
	u, err := s.store.UpdateUserName(claims.UserID, body.Name)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"user": u})
}

func (s *Server) handleMeStats(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	stats, err := s.store.GetUserProfileStats(claims.UserID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"stats": stats})
}

// --- Projects & Files ---

func (s *Server) handleListProjects(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	projects, err := s.store.ListProjectsByOwner(claims.UserID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if projects == nil {
		projects = []models.Project{}
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"projects": projects})
}

func (s *Server) handleCreateProject(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		Name          string `json:"name"`
		Description   string `json:"description"`
		WorkspaceType string `json:"workspace_type"`
		Template      string `json:"template"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if strings.TrimSpace(body.Name) == "" {
		body.Name = "Untitled Workspace"
	}
	if body.WorkspaceType == "" {
		body.WorkspaceType = "cloud"
	}
	now := time.Now().UTC()
	p := models.Project{
		ID:              uuid.NewString(),
		OwnerID:         claims.UserID,
		Name:            strings.TrimSpace(body.Name),
		Description:     body.Description,
		WorkspaceType:   body.WorkspaceType,
		DefaultLanguage: "python",
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	if err := s.store.CreateProject(p); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}

	_ = s.applyProjectTemplate(p.ID, body.Template)
	files, _ := s.store.ListProjectFiles(p.ID, true)
	writeJSON(w, http.StatusCreated, map[string]interface{}{"project": p, "files": files})
}

func (s *Server) handleGetProject(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	p, err := s.store.GetProject(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	files, _ := s.store.ListProjectFiles(p.ID, true)
	writeJSON(w, http.StatusOK, map[string]interface{}{"project": p, "files": files})
}

func (s *Server) handleUpdateProject(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	existing, err := s.store.GetProject(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	var body struct {
		Name          string `json:"name"`
		Description   string `json:"description"`
		WorkspaceType string `json:"workspace_type"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.Name == "" {
		body.Name = existing.Name
	}
	if body.WorkspaceType == "" {
		body.WorkspaceType = existing.WorkspaceType
	}
	updated, err := s.store.UpdateProject(existing.ID, claims.UserID, body.Name, body.Description, body.WorkspaceType)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"project": updated})
}

func (s *Server) handleDeleteProject(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	if err := s.store.DeleteProject(r.PathValue("id"), claims.UserID); err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (s *Server) handleListFiles(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	p, err := s.store.GetProject(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	includeContent := r.URL.Query().Get("include_content") != "false"
	files, err := s.store.ListProjectFiles(p.ID, includeContent)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if files == nil {
		files = []models.ProjectFile{}
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"files": files})
}

func (s *Server) handleGetFile(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	p, err := s.store.GetProject(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	f, err := s.store.GetProjectFile(p.ID, r.PathValue("path"))
	if err != nil {
		writeErr(w, http.StatusNotFound, "file not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"file": f})
}

func (s *Server) handlePutFile(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	p, err := s.store.GetProject(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	var body struct {
		Content         string `json:"content"`
		ExpectedVersion int    `json:"expected_version"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid request body")
		return
	}
	relPath := r.PathValue("path")
	allFiles, _ := s.store.ListProjectFiles(p.ID, false)
	names := make([]string, 0, len(allFiles))
	for _, af := range allFiles {
		names = append(names, af.Path)
	}
	det := registry.DetectByFilename(relPath, names)

	f, err := s.store.UpsertProjectFile(p.ID, relPath, det.Language.LanguageID, body.Content, body.ExpectedVersion)
	if errors.Is(err, store.ErrConflict) {
		writeJSON(w, http.StatusConflict, map[string]interface{}{
			"error":       "version conflict detected; cloud has a newer revision",
			"cloud_file":  f,
		})
		return
	}
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"file": f, "detection": det})
}

func (s *Server) handleDeleteFile(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	p, err := s.store.GetProject(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	if err := s.store.DeleteProjectFile(p.ID, r.PathValue("path")); err != nil {
		writeErr(w, http.StatusNotFound, "file not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (s *Server) handleRenameFile(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	p, err := s.store.GetProject(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	var body struct {
		OldPath string `json:"old_path"`
		NewPath string `json:"new_path"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid rename body")
		return
	}
	allFiles, _ := s.store.ListProjectFiles(p.ID, false)
	names := make([]string, 0, len(allFiles))
	for _, af := range allFiles {
		names = append(names, af.Path)
	}
	det := registry.DetectByFilename(body.NewPath, names)
	renamed, err := s.store.RenameProjectFile(p.ID, body.OldPath, body.NewPath, det.Language.LanguageID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"file": renamed, "detection": det})
}

func (s *Server) handleImportFiles(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		ProjectID string `json:"project_id"`
		Name      string `json:"name"`
		Files     []struct {
			Path    string `json:"path"`
			Content string `json:"content"`
		} `json:"files"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid import payload")
		return
	}
	projectID := body.ProjectID
	if projectID == "" {
		now := time.Now().UTC()
		if body.Name == "" {
			body.Name = "Imported Workspace"
		}
		p := models.Project{
			ID:              uuid.NewString(),
			OwnerID:         claims.UserID,
			Name:            body.Name,
			WorkspaceType:   "cloud",
			DefaultLanguage: "plaintext",
			CreatedAt:       now,
			UpdatedAt:       now,
		}
		if err := s.store.CreateProject(p); err != nil {
			writeErr(w, http.StatusInternalServerError, err.Error())
			return
		}
		projectID = p.ID
	} else {
		if _, err := s.store.GetProject(projectID, claims.UserID); err != nil {
			writeErr(w, http.StatusNotFound, "project not found")
			return
		}
	}

	names := make([]string, 0, len(body.Files))
	for _, f := range body.Files {
		names = append(names, f.Path)
	}
	imported := make([]models.ProjectFile, 0, len(body.Files))
	for _, f := range body.Files {
		det := registry.DetectByFilename(f.Path, names)
		saved, err := s.store.UpsertProjectFile(projectID, f.Path, det.Language.LanguageID, f.Content, 0)
		if err == nil {
			imported = append(imported, saved)
		}
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"project_id": projectID, "imported_count": len(imported), "files": imported})
}

// --- Code Execution ---

func (s *Server) handleCreateExecution(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		ProjectID   string `json:"project_id"`
		TargetPath  string `json:"target_path"`
		Stdin       string `json:"stdin"`
		Mode        string `json:"mode"`
		Breakpoints []int  `json:"breakpoints"`
		// Optional inline files for local-folder workspaces without cloud persistence
		InlineFiles []struct {
			Path    string `json:"path"`
			Content string `json:"content"`
		} `json:"files"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid execution request")
		return
	}
	if body.TargetPath == "" {
		writeErr(w, http.StatusBadRequest, "target_path is required")
		return
	}

	var files []models.ProjectFile
	if len(body.InlineFiles) > 0 {
		for _, inf := range body.InlineFiles {
			files = append(files, models.ProjectFile{Path: inf.Path, Content: inf.Content})
		}
	} else {
		p, err := s.store.GetProject(body.ProjectID, claims.UserID)
		if err != nil {
			writeErr(w, http.StatusNotFound, "project not found")
			return
		}
		var listErr error
		files, listErr = s.store.ListProjectFiles(p.ID, true)
		if listErr != nil {
			writeErr(w, http.StatusInternalServerError, listErr.Error())
			return
		}
	}

	job, err := s.execMgr.Submit(execution.SubmitRequest{
		UserID:      claims.UserID,
		ProjectID:   body.ProjectID,
		TargetPath:  body.TargetPath,
		Stdin:       body.Stdin,
		Mode:        body.Mode,
		Breakpoints: body.Breakpoints,
		Files:       files,
	})
	if errors.Is(err, execution.ErrConcurrencyLimit) {
		writeErr(w, http.StatusTooManyRequests, err.Error())
		return
	}
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]interface{}{"job": job})
}

func (s *Server) handleListExecutions(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	projectID := r.URL.Query().Get("project_id")
	jobs, err := s.store.ListExecutionJobs(claims.UserID, projectID, 25)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if jobs == nil {
		jobs = []models.ExecutionJob{}
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"jobs": jobs})
}

func (s *Server) handleGetExecution(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	job, err := s.execMgr.GetJob(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "execution job not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"job": job})
}

func (s *Server) handleCancelExecution(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	job, err := s.execMgr.CancelJob(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "execution job not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"job": job})
}

func (s *Server) handleExecutionStdin(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		Input string `json:"input"`
		EOF   bool   `json:"eof"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid stdin payload")
		return
	}
	if err := s.execMgr.WriteStdin(r.PathValue("id"), claims.UserID, body.Input, body.EOF); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "sent"})
}

func (s *Server) handleTerminalWarm(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		ProjectID   string `json:"project_id"`
		SessionID   string `json:"session_id"`
		Shell       string `json:"shell"`
		CwdRel      string `json:"cwd_rel"`
		InlineFiles []struct {
			Path    string `json:"path"`
			Content string `json:"content"`
		} `json:"files"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid terminal warm request")
		return
	}
	if body.ProjectID == "" {
		body.ProjectID = "default"
	}
	var files []models.ProjectFile
	for _, inf := range body.InlineFiles {
		files = append(files, models.ProjectFile{Path: inf.Path, Content: inf.Content})
	}
	req := execution.TerminalRequest{
		UserID:    claims.UserID,
		ProjectID: body.ProjectID,
		SessionID: body.SessionID,
		Shell:     body.Shell,
		CwdRel:    body.CwdRel,
		Files:     files,
	}
	go func() {
		_ = s.execMgr.WarmTerminal(req)
	}()
	writeJSON(w, http.StatusAccepted, map[string]string{"status": "warming"})
}

func (s *Server) handleTerminalStart(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		ProjectID   string `json:"project_id"`
		SessionID   string `json:"session_id"`
		Shell       string `json:"shell"`
		CwdRel      string `json:"cwd_rel"`
		Command     string `json:"command"`
		InlineFiles []struct {
			Path    string `json:"path"`
			Content string `json:"content"`
		} `json:"files"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid terminal request")
		return
	}
	if body.ProjectID == "" {
		body.ProjectID = "default"
	}
	var files []models.ProjectFile
	for _, inf := range body.InlineFiles {
		files = append(files, models.ProjectFile{Path: inf.Path, Content: inf.Content})
	}
	job, err := s.execMgr.SubmitTerminalCommand(execution.TerminalRequest{
		UserID:    claims.UserID,
		ProjectID: body.ProjectID,
		SessionID: body.SessionID,
		Shell:     body.Shell,
		CwdRel:    body.CwdRel,
		Command:   body.Command,
		Files:     files,
	})
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]interface{}{"job": job})
}

func (s *Server) handleTerminalExec(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		ProjectID   string `json:"project_id"`
		SessionID   string `json:"session_id"`
		Shell       string `json:"shell"`
		CwdRel      string `json:"cwd_rel"`
		Command     string `json:"command"`
		InlineFiles []struct {
			Path    string `json:"path"`
			Content string `json:"content"`
		} `json:"files"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid terminal request")
		return
	}
	if body.ProjectID == "" {
		body.ProjectID = "default"
	}
	var files []models.ProjectFile
	for _, inf := range body.InlineFiles {
		files = append(files, models.ProjectFile{Path: inf.Path, Content: inf.Content})
	}
	if len(files) == 0 && body.ProjectID != "default" && body.ProjectID != "local" {
		if p, err := s.store.GetProject(body.ProjectID, claims.UserID); err == nil {
			if stored, listErr := s.store.ListProjectFiles(p.ID, true); listErr == nil {
				files = stored
			}
		}
	}
	res, err := s.execMgr.RunTerminalCommand(r.Context(), execution.TerminalRequest{
		UserID:    claims.UserID,
		ProjectID: body.ProjectID,
		SessionID: body.SessionID,
		Shell:     body.Shell,
		CwdRel:    body.CwdRel,
		Command:   body.Command,
		Files:     files,
	})
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"result": res})
}

func (s *Server) handleStreamExecution(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	hist, ch, unsub, err := s.execMgr.Subscribe(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "execution job not found")
		return
	}
	defer unsub()

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	flusher, ok := w.(http.Flusher)
	if !ok {
		writeErr(w, http.StatusInternalServerError, "streaming unsupported")
		return
	}

	doneSent := false
	for _, ev := range hist {
		b, _ := json.Marshal(ev)
		fmt.Fprintf(w, "data: %s\n\n", b)
		if ev.Type == "done" {
			doneSent = true
		}
	}
	flusher.Flush()
	if doneSent {
		return
	}

	for {
		select {
		case <-r.Context().Done():
			return
		case ev, open := <-ch:
			if !open {
				return
			}
			b, _ := json.Marshal(ev)
			fmt.Fprintf(w, "data: %s\n\n", b)
			flusher.Flush()
			if ev.Type == "done" {
				return
			}
		}
	}
}

// --- SQL Sessions & Practice ---

func (s *Server) handleCreateSQLSession(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		EngineID  string `json:"engine_id"`
		DatasetID string `json:"dataset_id"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	if body.EngineID == "" {
		body.EngineID = "sqlite"
	}
	sess, err := s.sqlMgr.CreateSession(claims.UserID, body.EngineID, body.DatasetID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusCreated, map[string]interface{}{"session": sess})
}

func (s *Server) handleGetSQLSession(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	sess, err := s.store.GetSQLSession(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "SQL session not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"session": sess})
}

func (s *Server) handleResetSQLSession(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		DatasetID string `json:"dataset_id"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	sess, err := s.sqlMgr.ResetSession(r.PathValue("id"), claims.UserID, body.DatasetID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"session": sess})
}

func (s *Server) handleDeleteSQLSession(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	if err := s.sqlMgr.DeleteSession(r.PathValue("id"), claims.UserID); err != nil {
		writeErr(w, http.StatusNotFound, "SQL session not found")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "closed"})
}

func (s *Server) handleRunSQLQuery(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		SQL string `json:"sql"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid query body")
		return
	}
	res, err := s.sqlMgr.ExecuteQuery(r.PathValue("id"), claims.UserID, body.SQL)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"result": res})
}

func (s *Server) handleGetSQLSchema(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	tables, err := s.sqlMgr.GetSchema(r.PathValue("id"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"tables": tables})
}

func (s *Server) handlePreviewSQLTable(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	res, err := s.sqlMgr.PreviewTable(r.PathValue("id"), claims.UserID, r.PathValue("table"), 25)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"result": res})
}

func (s *Server) handleListChallenges(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	summary, _ := s.store.GetUserChallengeSummary(claims.UserID)

	out := make([]models.SQLChallenge, 0, len(challenges.Challenges))
	for _, c := range challenges.Challenges {
		ch := c.Challenge
		if att, ok := summary[ch.ID]; ok {
			ch.SolvedByUser = att.Status == "passed"
			ch.BestScore = att.Score
		}
		out = append(out, ch)
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"challenges": out})
}

func (s *Server) handleGetChallenge(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	def, ok := challenges.FindChallenge(r.PathValue("id"))
	if !ok {
		writeErr(w, http.StatusNotFound, "challenge not found")
		return
	}
	summary, _ := s.store.GetUserChallengeSummary(claims.UserID)
	ch := def.Challenge
	if att, ok := summary[ch.ID]; ok {
		ch.SolvedByUser = att.Status == "passed"
		ch.BestScore = att.Score
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"challenge": ch})
}

func (s *Server) handleSubmitChallenge(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		SQL string `json:"sql"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid submission payload")
		return
	}
	attempt, err := s.sqlMgr.GradeChallenge(claims.UserID, r.PathValue("id"), body.SQL)
	if err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"attempt": attempt})
}

// --- Sync ---

func (s *Server) handleSyncStatus(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	p, err := s.store.GetProject(r.PathValue("projectId"), claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	records, err := s.store.GetSyncStatus(p.ID)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"project_id": p.ID, "records": records})
}

func (s *Server) handleSyncPush(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		ProjectID string `json:"project_id"`
		Force     bool   `json:"force"`
		Files     []struct {
			Path        string `json:"path"`
			Content     string `json:"content"`
			BaseVersion int    `json:"base_version"`
			LocalHash   string `json:"local_hash"`
		} `json:"files"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid sync payload")
		return
	}
	p, err := s.store.GetProject(body.ProjectID, claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}

	names := make([]string, 0, len(body.Files))
	for _, f := range body.Files {
		names = append(names, f.Path)
	}

	type syncConflict struct {
		Path         string             `json:"path"`
		CloudFile    models.ProjectFile `json:"cloud_file"`
		LocalContent string             `json:"local_content"`
	}

	var pushed []models.ProjectFile
	var conflicts []syncConflict

	for _, f := range body.Files {
		det := registry.DetectByFilename(f.Path, names)
		expectedVer := f.BaseVersion
		if body.Force {
			expectedVer = 0
		}
		saved, upsertErr := s.store.UpsertProjectFile(p.ID, f.Path, det.Language.LanguageID, f.Content, expectedVer)
		if errors.Is(upsertErr, store.ErrConflict) {
			if saved.ContentHash == store.HashContent(f.Content) {
				pushed = append(pushed, saved)
				continue
			}
			conflicts = append(conflicts, syncConflict{
				Path:         f.Path,
				CloudFile:    saved,
				LocalContent: f.Content,
			})
			continue
		}
		if upsertErr == nil {
			pushed = append(pushed, saved)
		}
	}

	status := http.StatusOK
	if len(conflicts) > 0 {
		status = http.StatusConflict
	}
	writeJSON(w, status, map[string]interface{}{
		"pushed":    pushed,
		"conflicts": conflicts,
	})
}

func (s *Server) handleSyncPull(w http.ResponseWriter, r *http.Request) {
	claims, _ := auth.CurrentUser(r)
	var body struct {
		ProjectID string `json:"project_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid pull payload")
		return
	}
	p, err := s.store.GetProject(body.ProjectID, claims.UserID)
	if err != nil {
		writeErr(w, http.StatusNotFound, "project not found")
		return
	}
	files, err := s.store.ListProjectFiles(p.ID, true)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"project": p, "files": files})
}

func (s *Server) seedStarterWorkspace(userID string) error {
	now := time.Now().UTC()
	p := models.Project{
		ID:              uuid.NewString(),
		OwnerID:         userID,
		Name:            "Workspace",
		Description:     "Empty workspace ready for your files.",
		WorkspaceType:   "cloud",
		DefaultLanguage: "python",
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	return s.store.CreateProject(p)
}

func (s *Server) applyProjectTemplate(projectID, template string) error {
	type seedFile struct {
		path    string
		content string
	}
	var files []seedFile

	switch template {
	case "python":
		files = []seedFile{
			{"main.py", "def fibonacci(n: int) -> list[int]:\n    seq = [0, 1]\n    for _ in range(2, n):\n        seq.append(seq[-1] + seq[-2])\n    return seq[:n]\n\nif __name__ == \"__main__\":\n    print(\"Fibonacci(10):\", fibonacci(10))\n"},
			{"README.md", "# Python Workspace\nCreate `.py` files and press **Run** — no compiler selection needed.\n"},
		}
	case "cpp":
		files = []seedFile{
			{"main.cpp", "#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> nums = {2, 4, 6, 8, 10};\n    int sum = 0;\n    for (int x : nums) sum += x;\n    std::cout << \"C++20 Sum: \" << sum << std::endl;\n    return 0;\n}\n"},
		}
	case "web":
		files = []seedFile{
			{"index.html", "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <title>Universal IDE Web Preview</title>\n  <style>\n    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: grid; place-items: center; min-height: 100vh; margin: 0; }\n    .card { padding: 2rem; border-radius: 14px; background: #1e293b; border: 1px solid #334155; text-align: center; }\n    button { background: #38bdf8; color: #0f172a; border: none; padding: 0.6rem 1.2rem; border-radius: 8px; font-weight: 700; cursor: pointer; }\n  </style>\n</head>\n<body>\n  <div class=\"card\">\n    <h1>Zero-Setup Web Preview</h1>\n    <p id=\"status\">Rendered live inside sandboxed browser preview.</p>\n    <button onclick=\"document.getElementById('status').textContent = 'Interactive JS executed at ' + new Date().toLocaleTimeString()\">Test Interaction</button>\n  </div>\n</body>\n</html>\n"},
			{"app.js", "const items = ['Python', 'C++', 'Java', 'PostgreSQL', 'DuckDB'];\nconsole.log('Supported languages:', items.join(' • '));\n"},
		}
	case "sql":
		files = []seedFile{
			{"queries.sql", "-- Query against PostgreSQL (PGlite) / SQLite / DuckDB\nSELECT 1 AS ok;\n"},
		}
	case "polyglot":
		files = []seedFile{
			{"main.py", "print(\"Hello from CourceLink!\")\n"},
		}
	default: // blank workspace (no dummy files)
		files = []seedFile{}
	}

	names := make([]string, 0, len(files))
	for _, f := range files {
		names = append(names, f.path)
	}
	for _, f := range files {
		det := registry.DetectByFilename(f.path, names)
		if _, err := s.store.UpsertProjectFile(projectID, f.path, det.Language.LanguageID, f.content, 0); err != nil {
			return err
		}
	}
	return nil
}
