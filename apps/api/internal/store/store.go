package store

import (
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"courcelink/api/internal/challenges"
	"courcelink/api/internal/config"
	"courcelink/api/internal/models"

	"github.com/google/uuid"
	_ "github.com/jackc/pgx/v5/stdlib"
	_ "modernc.org/sqlite"
)

var (
	ErrNotFound = errors.New("resource not found")
	ErrConflict = errors.New("version conflict")
)

type Store struct {
	db         *sql.DB
	driver     string
	objectDir  string
}

func New(cfg config.Config) (*Store, error) {
	if err := os.MkdirAll(cfg.ObjectStoreDir, 0o755); err != nil {
		return nil, fmt.Errorf("create object dir: %w", err)
	}

	var db *sql.DB
	var err error
	driver := strings.ToLower(cfg.ControlDBDriver)
	if driver == "postgres" || driver == "pgx" {
		db, err = sql.Open("pgx", cfg.ControlDBDSN)
		driver = "postgres"
	} else {
		if dir := filepath.Dir(cfg.ControlDBDSN); dir != "" && dir != "." {
			if mkErr := os.MkdirAll(dir, 0o755); mkErr != nil {
				return nil, fmt.Errorf("create db dir: %w", mkErr)
			}
		}
		db, err = sql.Open("sqlite", cfg.ControlDBDSN+"?_pragma=journal_mode(WAL)&_pragma=foreign_keys(ON)")
		driver = "sqlite"
	}
	if err != nil {
		return nil, fmt.Errorf("open control db: %w", err)
	}
	if err := db.Ping(); err != nil {
		return nil, fmt.Errorf("ping control db: %w", err)
	}

	s := &Store{
		db:        db,
		driver:    driver,
		objectDir: cfg.ObjectStoreDir,
	}
	if err := s.migrate(); err != nil {
		return nil, fmt.Errorf("migrate control db: %w", err)
	}
	return s, nil
}

func (s *Store) Close() error {
	return s.db.Close()
}

func (s *Store) migrate() error {
	stmts := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id TEXT PRIMARY KEY,
			email TEXT UNIQUE NOT NULL,
			name TEXT NOT NULL,
			password_hash TEXT NOT NULL,
			provider TEXT NOT NULL DEFAULT 'local',
			status TEXT NOT NULL DEFAULT 'active',
			role TEXT NOT NULL DEFAULT 'learner',
			created_at TIMESTAMP NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS projects (
			id TEXT PRIMARY KEY,
			owner_id TEXT NOT NULL,
			name TEXT NOT NULL,
			description TEXT NOT NULL DEFAULT '',
			workspace_type TEXT NOT NULL DEFAULT 'cloud',
			default_language TEXT NOT NULL DEFAULT 'plaintext',
			created_at TIMESTAMP NOT NULL,
			updated_at TIMESTAMP NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS project_files (
			id TEXT PRIMARY KEY,
			project_id TEXT NOT NULL,
			path TEXT NOT NULL,
			detected_language TEXT NOT NULL,
			object_key TEXT NOT NULL,
			content_hash TEXT NOT NULL,
			size_bytes INTEGER NOT NULL DEFAULT 0,
			version INTEGER NOT NULL DEFAULT 1,
			created_at TIMESTAMP NOT NULL,
			updated_at TIMESTAMP NOT NULL,
			UNIQUE(project_id, path)
		)`,
		`CREATE TABLE IF NOT EXISTS file_versions (
			id TEXT PRIMARY KEY,
			file_id TEXT NOT NULL,
			object_key TEXT NOT NULL,
			content_hash TEXT NOT NULL,
			version INTEGER NOT NULL,
			created_at TIMESTAMP NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS execution_jobs (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL,
			project_id TEXT NOT NULL,
			target_path TEXT NOT NULL,
			runtime_id TEXT NOT NULL,
			execution_engine TEXT NOT NULL,
			status TEXT NOT NULL,
			exit_code INTEGER,
			duration_ms INTEGER NOT NULL DEFAULT 0,
			resource_profile TEXT NOT NULL DEFAULT 'standard',
			stdout_preview TEXT NOT NULL DEFAULT '',
			stderr_preview TEXT NOT NULL DEFAULT '',
			source_code TEXT NOT NULL DEFAULT '',
			created_at TIMESTAMP NOT NULL,
			started_at TIMESTAMP,
			finished_at TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS sql_sessions (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL,
			engine_id TEXT NOT NULL,
			dataset_id TEXT NOT NULL DEFAULT '',
			isolation_ref TEXT NOT NULL,
			persistence_mode TEXT NOT NULL DEFAULT 'ephemeral',
			expires_at TIMESTAMP NOT NULL,
			status TEXT NOT NULL DEFAULT 'active',
			created_at TIMESTAMP NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS sql_queries (
			id TEXT PRIMARY KEY,
			session_id TEXT NOT NULL,
			query_hash TEXT NOT NULL,
			status TEXT NOT NULL,
			duration_ms INTEGER NOT NULL DEFAULT 0,
			row_count INTEGER NOT NULL DEFAULT 0,
			error_code TEXT NOT NULL DEFAULT '',
			created_at TIMESTAMP NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS challenge_attempts (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL,
			challenge_id TEXT NOT NULL,
			status TEXT NOT NULL,
			score INTEGER NOT NULL DEFAULT 0,
			duration_ms INTEGER NOT NULL DEFAULT 0,
			feedback TEXT NOT NULL DEFAULT '',
			created_at TIMESTAMP NOT NULL
		)`,
		`CREATE TABLE IF NOT EXISTS sync_records (
			id TEXT PRIMARY KEY,
			project_id TEXT NOT NULL,
			file_path TEXT NOT NULL,
			local_version INTEGER NOT NULL DEFAULT 0,
			cloud_version INTEGER NOT NULL DEFAULT 0,
			cloud_hash TEXT NOT NULL DEFAULT '',
			state TEXT NOT NULL DEFAULT 'synced',
			updated_at TIMESTAMP NOT NULL,
			UNIQUE(project_id, file_path)
		)`,
		`CREATE TABLE IF NOT EXISTS usage_events (
			id TEXT PRIMARY KEY,
			user_id TEXT NOT NULL,
			product_area TEXT NOT NULL,
			resource_type TEXT NOT NULL,
			units REAL NOT NULL DEFAULT 1,
			created_at TIMESTAMP NOT NULL
		)`,
	}

	for _, stmt := range stmts {
		if _, err := s.db.Exec(stmt); err != nil {
			return err
		}
	}
	// Backfill source_code column safely on pre-existing databases
	_, _ = s.db.Exec(`ALTER TABLE execution_jobs ADD COLUMN source_code TEXT NOT NULL DEFAULT ''`)
	return nil
}

func (s *Store) q(query string) string {
	if s.driver != "postgres" {
		return query
	}
	// Convert ? placeholders to $1, $2, ... for pgx
	var b strings.Builder
	idx := 1
	for i := 0; i < len(query); i++ {
		if query[i] == '?' {
			fmt.Fprintf(&b, "$%d", idx)
			idx++
		} else {
			b.WriteByte(query[i])
		}
	}
	return b.String()
}

func HashContent(content string) string {
	sum := sha256.Sum256([]byte(content))
	return hex.EncodeToString(sum[:])
}

func SanitizeRelPath(p string) (string, error) {
	cleaned := filepath.ToSlash(filepath.Clean(strings.TrimSpace(p)))
	cleaned = strings.TrimPrefix(cleaned, "/")
	if cleaned == "" || cleaned == "." || strings.HasPrefix(cleaned, "..") || strings.Contains(cleaned, "/../") {
		return "", errors.New("invalid file path")
	}
	return cleaned, nil
}

// --- Users ---

func (s *Store) CreateUser(u models.User) error {
	_, err := s.db.Exec(
		s.q(`INSERT INTO users (id, email, name, password_hash, provider, status, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
		u.ID, strings.ToLower(strings.TrimSpace(u.Email)), u.Name, u.PasswordHash, u.Provider, u.Status, u.Role, u.CreatedAt.UTC(),
	)
	return err
}

func (s *Store) GetUserByEmail(email string) (models.User, error) {
	var u models.User
	row := s.db.QueryRow(
		s.q(`SELECT id, email, name, password_hash, provider, status, role, created_at FROM users WHERE email = ?`),
		strings.ToLower(strings.TrimSpace(email)),
	)
	if err := row.Scan(&u.ID, &u.Email, &u.Name, &u.PasswordHash, &u.Provider, &u.Status, &u.Role, &u.CreatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return u, ErrNotFound
		}
		return u, err
	}
	return u, nil
}

func (s *Store) GetUserByID(id string) (models.User, error) {
	var u models.User
	row := s.db.QueryRow(
		s.q(`SELECT id, email, name, password_hash, provider, status, role, created_at FROM users WHERE id = ?`),
		id,
	)
	if err := row.Scan(&u.ID, &u.Email, &u.Name, &u.PasswordHash, &u.Provider, &u.Status, &u.Role, &u.CreatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return u, ErrNotFound
		}
		return u, err
	}
	return u, nil
}

// --- Projects ---

func (s *Store) CreateProject(p models.Project) error {
	_, err := s.db.Exec(
		s.q(`INSERT INTO projects (id, owner_id, name, description, workspace_type, default_language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
		p.ID, p.OwnerID, p.Name, p.Description, p.WorkspaceType, p.DefaultLanguage, p.CreatedAt.UTC(), p.UpdatedAt.UTC(),
	)
	return err
}

func (s *Store) ListProjectsByOwner(ownerID string) ([]models.Project, error) {
	rows, err := s.db.Query(
		s.q(`SELECT id, owner_id, name, description, workspace_type, default_language, created_at, updated_at FROM projects WHERE owner_id = ? ORDER BY updated_at DESC`),
		ownerID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []models.Project
	for rows.Next() {
		var p models.Project
		if err := rows.Scan(&p.ID, &p.OwnerID, &p.Name, &p.Description, &p.WorkspaceType, &p.DefaultLanguage, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *Store) GetProject(projectID, ownerID string) (models.Project, error) {
	var p models.Project
	row := s.db.QueryRow(
		s.q(`SELECT id, owner_id, name, description, workspace_type, default_language, created_at, updated_at FROM projects WHERE id = ? AND owner_id = ?`),
		projectID, ownerID,
	)
	if err := row.Scan(&p.ID, &p.OwnerID, &p.Name, &p.Description, &p.WorkspaceType, &p.DefaultLanguage, &p.CreatedAt, &p.UpdatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return p, ErrNotFound
		}
		return p, err
	}
	return p, nil
}

func (s *Store) UpdateProject(projectID, ownerID, name, description, workspaceType string) (models.Project, error) {
	now := time.Now().UTC()
	res, err := s.db.Exec(
		s.q(`UPDATE projects SET name = ?, description = ?, workspace_type = ?, updated_at = ? WHERE id = ? AND owner_id = ?`),
		name, description, workspaceType, now, projectID, ownerID,
	)
	if err != nil {
		return models.Project{}, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return models.Project{}, ErrNotFound
	}
	return s.GetProject(projectID, ownerID)
}

func (s *Store) DeleteProject(projectID, ownerID string) error {
	res, err := s.db.Exec(s.q(`DELETE FROM projects WHERE id = ? AND owner_id = ?`), projectID, ownerID)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	_, _ = s.db.Exec(s.q(`DELETE FROM project_files WHERE project_id = ?`), projectID)
	_, _ = s.db.Exec(s.q(`DELETE FROM sync_records WHERE project_id = ?`), projectID)
	return nil
}

// --- Files & Object Storage ---

func (s *Store) writeObject(objectKey, content string) error {
	clean := filepath.FromSlash(objectKey)
	full := filepath.Join(s.objectDir, clean)
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		return err
	}
	return os.WriteFile(full, []byte(content), 0o644)
}

func (s *Store) readObject(objectKey string) (string, error) {
	clean := filepath.FromSlash(objectKey)
	full := filepath.Join(s.objectDir, clean)
	b, err := os.ReadFile(full)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

func (s *Store) ListProjectFiles(projectID string, includeContent bool) ([]models.ProjectFile, error) {
	rows, err := s.db.Query(
		s.q(`SELECT id, project_id, path, detected_language, object_key, content_hash, size_bytes, version, created_at, updated_at FROM project_files WHERE project_id = ? ORDER BY path ASC`),
		projectID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var files []models.ProjectFile
	for rows.Next() {
		var f models.ProjectFile
		if err := rows.Scan(&f.ID, &f.ProjectID, &f.Path, &f.DetectedLanguage, &f.ObjectKey, &f.ContentHash, &f.SizeBytes, &f.Version, &f.CreatedAt, &f.UpdatedAt); err != nil {
			return nil, err
		}
		if includeContent {
			content, err := s.readObject(f.ObjectKey)
			if err == nil {
				f.Content = content
			}
		}
		files = append(files, f)
	}
	return files, rows.Err()
}

func (s *Store) GetProjectFile(projectID, relPath string) (models.ProjectFile, error) {
	cleanPath, err := SanitizeRelPath(relPath)
	if err != nil {
		return models.ProjectFile{}, err
	}
	var f models.ProjectFile
	row := s.db.QueryRow(
		s.q(`SELECT id, project_id, path, detected_language, object_key, content_hash, size_bytes, version, created_at, updated_at FROM project_files WHERE project_id = ? AND path = ?`),
		projectID, cleanPath,
	)
	if err := row.Scan(&f.ID, &f.ProjectID, &f.Path, &f.DetectedLanguage, &f.ObjectKey, &f.ContentHash, &f.SizeBytes, &f.Version, &f.CreatedAt, &f.UpdatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return f, ErrNotFound
		}
		return f, err
	}
	content, err := s.readObject(f.ObjectKey)
	if err == nil {
		f.Content = content
	} else {
		f.Content = ""
	}
	return f, nil
}

// UpsertProjectFile writes the file to object storage and updates metadata with optimistic concurrency when expectedVersion > 0.
func (s *Store) UpsertProjectFile(projectID, relPath, detectedLang, content string, expectedVersion int) (models.ProjectFile, error) {
	cleanPath, err := SanitizeRelPath(relPath)
	if err != nil {
		return models.ProjectFile{}, err
	}
	now := time.Now().UTC()
	hash := HashContent(content)
	size := int64(len([]byte(content)))

	existing, err := s.GetProjectFile(projectID, cleanPath)
	if err != nil && !errors.Is(err, ErrNotFound) {
		return models.ProjectFile{}, err
	}

	if errors.Is(err, ErrNotFound) {
		fileID := uuid.NewString()
		objKey := fmt.Sprintf("projects/%s/%s/v1_%s.blob", projectID, fileID, hash[:12])
		if err := s.writeObject(objKey, content); err != nil {
			return models.ProjectFile{}, err
		}
		f := models.ProjectFile{
			ID:               fileID,
			ProjectID:        projectID,
			Path:             cleanPath,
			DetectedLanguage: detectedLang,
			ObjectKey:        objKey,
			ContentHash:      hash,
			SizeBytes:        size,
			Version:          1,
			Content:          content,
			CreatedAt:        now,
			UpdatedAt:        now,
		}
		if _, err := s.db.Exec(
			s.q(`INSERT INTO project_files (id, project_id, path, detected_language, object_key, content_hash, size_bytes, version, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
			f.ID, f.ProjectID, f.Path, f.DetectedLanguage, f.ObjectKey, f.ContentHash, f.SizeBytes, f.Version, f.CreatedAt, f.UpdatedAt,
		); err != nil {
			return models.ProjectFile{}, err
		}
		_, _ = s.db.Exec(
			s.q(`INSERT INTO file_versions (id, file_id, object_key, content_hash, version, created_at) VALUES (?, ?, ?, ?, ?, ?)`),
			uuid.NewString(), f.ID, f.ObjectKey, f.ContentHash, f.Version, now,
		)
		_, _ = s.db.Exec(s.q(`UPDATE projects SET updated_at = ? WHERE id = ?`), now, projectID)
		return f, nil
	}

	if expectedVersion > 0 && existing.Version != expectedVersion {
		return existing, ErrConflict
	}

	nextVersion := existing.Version + 1
	objKey := fmt.Sprintf("projects/%s/%s/v%d_%s.blob", projectID, existing.ID, nextVersion, hash[:12])
	if err := s.writeObject(objKey, content); err != nil {
		return models.ProjectFile{}, err
	}

	res, err := s.db.Exec(
		s.q(`UPDATE project_files SET detected_language = ?, object_key = ?, content_hash = ?, size_bytes = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?`),
		detectedLang, objKey, hash, size, nextVersion, now, existing.ID, existing.Version,
	)
	if err != nil {
		return models.ProjectFile{}, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return existing, ErrConflict
	}

	_, _ = s.db.Exec(
		s.q(`INSERT INTO file_versions (id, file_id, object_key, content_hash, version, created_at) VALUES (?, ?, ?, ?, ?, ?)`),
		uuid.NewString(), existing.ID, objKey, hash, nextVersion, now,
	)
	_, _ = s.db.Exec(s.q(`UPDATE projects SET updated_at = ? WHERE id = ?`), now, projectID)

	existing.DetectedLanguage = detectedLang
	existing.ObjectKey = objKey
	existing.ContentHash = hash
	existing.SizeBytes = size
	existing.Version = nextVersion
	existing.Content = content
	existing.UpdatedAt = now
	return existing, nil
}

func (s *Store) DeleteProjectFile(projectID, relPath string) error {
	cleanPath, err := SanitizeRelPath(relPath)
	if err != nil {
		return err
	}
	res, err := s.db.Exec(s.q(`DELETE FROM project_files WHERE project_id = ? AND path = ?`), projectID, cleanPath)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *Store) RenameProjectFile(projectID, oldPath, newPath, detectedLang string) (models.ProjectFile, error) {
	cleanOld, err := SanitizeRelPath(oldPath)
	if err != nil {
		return models.ProjectFile{}, err
	}
	cleanNew, err := SanitizeRelPath(newPath)
	if err != nil {
		return models.ProjectFile{}, err
	}
	existing, err := s.GetProjectFile(projectID, cleanOld)
	if err != nil {
		return models.ProjectFile{}, err
	}
	now := time.Now().UTC()
	_, err = s.db.Exec(
		s.q(`UPDATE project_files SET path = ?, detected_language = ?, updated_at = ? WHERE id = ?`),
		cleanNew, detectedLang, now, existing.ID,
	)
	if err != nil {
		return models.ProjectFile{}, err
	}
	existing.Path = cleanNew
	existing.DetectedLanguage = detectedLang
	existing.UpdatedAt = now
	return existing, nil
}

func (s *Store) UpdateUserName(userID, name string) (models.User, error) {
	_, err := s.db.Exec(s.q(`UPDATE users SET name = ? WHERE id = ?`), strings.TrimSpace(name), userID)
	if err != nil {
		return models.User{}, err
	}
	return s.GetUserByID(userID)
}

// --- Execution Jobs ---

func (s *Store) SaveExecutionJob(job models.ExecutionJob) error {
	_, err := s.db.Exec(
		s.q(`INSERT INTO execution_jobs (id, user_id, project_id, target_path, runtime_id, execution_engine, status, exit_code, duration_ms, resource_profile, stdout_preview, stderr_preview, source_code, created_at, started_at, finished_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
		job.ID, job.UserID, job.ProjectID, job.TargetPath, job.RuntimeID, job.ExecutionEngine, job.Status,
		job.ExitCode, job.DurationMs, job.ResourceProfile, truncate(job.Stdout, 4096), truncate(job.Stderr, 4096), truncate(job.SourceCode, 32768),
		job.CreatedAt.UTC(), job.StartedAt, job.FinishedAt,
	)
	return err
}

func (s *Store) UpdateExecutionJob(job models.ExecutionJob) error {
	_, err := s.db.Exec(
		s.q(`UPDATE execution_jobs SET status = ?, exit_code = ?, duration_ms = ?, stdout_preview = ?, stderr_preview = ?, started_at = ?, finished_at = ? WHERE id = ?`),
		job.Status, job.ExitCode, job.DurationMs, truncate(job.Stdout, 4096), truncate(job.Stderr, 4096), job.StartedAt, job.FinishedAt, job.ID,
	)
	return err
}

func (s *Store) ListExecutionJobs(userID, projectID string, limit int) ([]models.ExecutionJob, error) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	rows, err := s.db.Query(
		s.q(`SELECT id, user_id, project_id, target_path, runtime_id, execution_engine, status, exit_code, duration_ms, resource_profile, stdout_preview, stderr_preview, source_code, created_at, started_at, finished_at
		FROM execution_jobs WHERE user_id = ? AND project_id = ? ORDER BY created_at DESC LIMIT ?`),
		userID, projectID, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var jobs []models.ExecutionJob
	for rows.Next() {
		var j models.ExecutionJob
		if err := rows.Scan(&j.ID, &j.UserID, &j.ProjectID, &j.TargetPath, &j.RuntimeID, &j.ExecutionEngine, &j.Status, &j.ExitCode, &j.DurationMs, &j.ResourceProfile, &j.Stdout, &j.Stderr, &j.SourceCode, &j.CreatedAt, &j.StartedAt, &j.FinishedAt); err != nil {
			return nil, err
		}
		jobs = append(jobs, j)
	}
	return jobs, rows.Err()
}

// --- SQL Sessions & Attempts ---

func (s *Store) SaveSQLSession(sess models.SQLSession) error {
	_, err := s.db.Exec(
		s.q(`INSERT INTO sql_sessions (id, user_id, engine_id, dataset_id, isolation_ref, persistence_mode, expires_at, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
		sess.ID, sess.UserID, sess.EngineID, sess.DatasetID, sess.IsolationRef, sess.PersistenceMode, sess.ExpiresAt.UTC(), sess.Status, sess.CreatedAt.UTC(),
	)
	return err
}

func (s *Store) GetSQLSession(sessionID, userID string) (models.SQLSession, error) {
	var sess models.SQLSession
	row := s.db.QueryRow(
		s.q(`SELECT id, user_id, engine_id, dataset_id, isolation_ref, persistence_mode, expires_at, status, created_at FROM sql_sessions WHERE id = ? AND user_id = ?`),
		sessionID, userID,
	)
	if err := row.Scan(&sess.ID, &sess.UserID, &sess.EngineID, &sess.DatasetID, &sess.IsolationRef, &sess.PersistenceMode, &sess.ExpiresAt, &sess.Status, &sess.CreatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return sess, ErrNotFound
		}
		return sess, err
	}
	return sess, nil
}

func (s *Store) UpdateSQLSessionStatus(sessionID, status string, expiresAt time.Time) error {
	_, err := s.db.Exec(s.q(`UPDATE sql_sessions SET status = ?, expires_at = ? WHERE id = ?`), status, expiresAt.UTC(), sessionID)
	return err
}

func (s *Store) RecordSQLQueryMetadata(id, sessionID, querySQL, status string, durationMs int64, rowCount int, errCode string) {
	_, _ = s.db.Exec(
		s.q(`INSERT INTO sql_queries (id, session_id, query_hash, status, duration_ms, row_count, error_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
		id, sessionID, HashContent(querySQL), status, durationMs, rowCount, errCode, time.Now().UTC(),
	)
}

func (s *Store) SaveChallengeAttempt(a models.ChallengeAttempt) error {
	_, err := s.db.Exec(
		s.q(`INSERT INTO challenge_attempts (id, user_id, challenge_id, status, score, duration_ms, feedback, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
		a.ID, a.UserID, a.ChallengeID, a.Status, a.Score, a.DurationMs, a.Feedback, a.CreatedAt.UTC(),
	)
	return err
}

func (s *Store) GetUserChallengeSummary(userID string) (map[string]models.ChallengeAttempt, error) {
	rows, err := s.db.Query(
		s.q(`SELECT id, user_id, challenge_id, status, score, duration_ms, feedback, created_at FROM challenge_attempts WHERE user_id = ? ORDER BY created_at DESC`),
		userID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	best := make(map[string]models.ChallengeAttempt)
	for rows.Next() {
		var a models.ChallengeAttempt
		if err := rows.Scan(&a.ID, &a.UserID, &a.ChallengeID, &a.Status, &a.Score, &a.DurationMs, &a.Feedback, &a.CreatedAt); err != nil {
			return nil, err
		}
		prev, ok := best[a.ChallengeID]
		if !ok || a.Score > prev.Score || (a.Status == "passed" && prev.Status != "passed") {
			best[a.ChallengeID] = a
		}
	}
	return best, rows.Err()
}

func (s *Store) RecordUsage(userID, area, resource string, units float64) {
	_, _ = s.db.Exec(
		s.q(`INSERT INTO usage_events (id, user_id, product_area, resource_type, units, created_at) VALUES (?, ?, ?, ?, ?, ?)`),
		uuid.NewString(), userID, area, resource, units, time.Now().UTC(),
	)
}

func (s *Store) GetSyncStatus(projectID string) ([]models.SyncRecord, error) {
	files, err := s.ListProjectFiles(projectID, false)
	if err != nil {
		return nil, err
	}
	records := make([]models.SyncRecord, 0, len(files))
	for _, f := range files {
		records = append(records, models.SyncRecord{
			ID:           f.ID,
			ProjectID:    projectID,
			FilePath:     f.Path,
			LocalVersion: f.Version,
			CloudVersion: f.Version,
			CloudHash:    f.ContentHash,
			State:        "synced",
			UpdatedAt:    f.UpdatedAt,
		})
	}
	return records, nil
}

func (s *Store) GetMetricsSummary() (map[string]interface{}, error) {
	var usersCount, projectsCount, filesCount, jobsCount, sessionsCount, attemptsCount int
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&usersCount)
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM projects`).Scan(&projectsCount)
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM project_files`).Scan(&filesCount)
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM execution_jobs`).Scan(&jobsCount)
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM sql_sessions`).Scan(&sessionsCount)
	_ = s.db.QueryRow(`SELECT COUNT(*) FROM challenge_attempts`).Scan(&attemptsCount)
	return map[string]interface{}{
		"users":              usersCount,
		"projects":           projectsCount,
		"files":              filesCount,
		"execution_jobs":     jobsCount,
		"sql_sessions":       sessionsCount,
		"challenge_attempts": attemptsCount,
		"control_db_driver":  s.driver,
	}, nil
}

func (s *Store) GetUserProfileStats(userID string) (models.ProfileStats, error) {
	stats := models.ProfileStats{
		TotalChallenges: len(challenges.Challenges),
		Heatmap:         []models.HeatmapDay{},
		Languages:       []models.LanguageUsageStat{},
		TopicProgress:   []models.TopicProgress{},
		RecentActivity:  []models.RecentActivityItem{},
	}

	_ = s.db.QueryRow(s.q(`SELECT COUNT(*) FROM projects WHERE owner_id = ?`), userID).Scan(&stats.ProjectsCount)
	_ = s.db.QueryRow(s.q(`SELECT COUNT(*) FROM execution_jobs WHERE user_id = ?`), userID).Scan(&stats.CodeRuns)
	_ = s.db.QueryRow(
		s.q(`SELECT COUNT(*) FROM sql_queries q JOIN sql_sessions ss ON q.session_id = ss.id WHERE ss.user_id = ?`),
		userID,
	).Scan(&stats.SQLQueries)
	stats.TotalRuns = stats.CodeRuns + stats.SQLQueries

	summary, _ := s.GetUserChallengeSummary(userID)
	solvedSet := make(map[string]bool)
	for cid, att := range summary {
		if att.Status == "passed" {
			solvedSet[cid] = true
		}
	}
	stats.ChallengesSolved = len(solvedSet)

	// Topic progress from catalog
	topicOrder := []string{}
	topicTotals := map[string]int{}
	topicSolved := map[string]int{}
	for _, ch := range challenges.Challenges {
		t := ch.Challenge.Topic
		if topicTotals[t] == 0 {
			topicOrder = append(topicOrder, t)
		}
		topicTotals[t]++
		if solvedSet[ch.Challenge.ID] {
			topicSolved[t]++
		}
	}
	for _, t := range topicOrder {
		stats.TopicProgress = append(stats.TopicProgress, models.TopicProgress{
			Topic:  t,
			Solved: topicSolved[t],
			Total:  topicTotals[t],
		})
	}

	// Language breakdown from execution_jobs + sql_queries
	langMap := map[string]int{}
	jobRows, err := s.db.Query(s.q(`SELECT target_path, created_at FROM execution_jobs WHERE user_id = ?`), userID)
	dayCounts := map[string]int{}
	if err == nil {
		for jobRows.Next() {
			var tp string
			var createdAt time.Time
			if err := jobRows.Scan(&tp, &createdAt); err == nil {
				ext := strings.ToLower(filepath.Ext(tp))
				if ext == "" {
					ext = ".txt"
				}
				langMap[ext]++
				dayCounts[createdAt.UTC().Format("2006-01-02")]++
			}
		}
		jobRows.Close()
	}
	if stats.SQLQueries > 0 {
		langMap[".sql"] += stats.SQLQueries
	}

	qRows, err := s.db.Query(
		s.q(`SELECT q.created_at FROM sql_queries q JOIN sql_sessions ss ON q.session_id = ss.id WHERE ss.user_id = ?`),
		userID,
	)
	if err == nil {
		for qRows.Next() {
			var createdAt time.Time
			if err := qRows.Scan(&createdAt); err == nil {
				dayCounts[createdAt.UTC().Format("2006-01-02")]++
			}
		}
		qRows.Close()
	}

	extMeta := map[string][2]string{
		".py":   {"python", "Python"},
		".cpp":  {"cpp", "C++"},
		".cc":   {"cpp", "C++"},
		".sql":  {"sql", "SQL"},
		".java": {"java", "Java"},
		".js":   {"javascript", "JavaScript"},
		".ts":   {"typescript", "TypeScript"},
		".c":    {"c", "C"},
		".go":   {"go", "Go"},
	}
	for ext, cnt := range langMap {
		meta, ok := extMeta[ext]
		if !ok {
			meta = [2]string{strings.TrimPrefix(ext, "."), strings.ToUpper(strings.TrimPrefix(ext, "."))}
		}
		stats.Languages = append(stats.Languages, models.LanguageUsageStat{
			LanguageID: meta[0],
			Label:      meta[1],
			Ext:        ext,
			Runs:       cnt,
		})
	}

	// Build 364-day heatmap & streak
	today := time.Now().UTC().Truncate(24 * time.Hour)
	for i := 363; i >= 0; i-- {
		d := today.AddDate(0, 0, -i).Format("2006-01-02")
		cnt := dayCounts[d]
		if cnt > 0 {
			stats.ActiveDays++
		}
		stats.Heatmap = append(stats.Heatmap, models.HeatmapDay{Date: d, Count: cnt})
	}
	for i := 0; i < 364; i++ {
		d := today.AddDate(0, 0, -i).Format("2006-01-02")
		if dayCounts[d] > 0 {
			stats.DayStreak++
		} else if i > 0 {
			break
		}
	}

	// Recent activity (execution jobs + challenge attempts)
	type rawJobRow struct {
		projID string
		item   models.RecentActivityItem
	}
	var recentJobItems []rawJobRow
	actRows, err := s.db.Query(
		s.q(`SELECT id, project_id, target_path, runtime_id, status, exit_code, duration_ms, source_code, stdout_preview, stderr_preview, created_at FROM execution_jobs WHERE user_id = ? ORDER BY created_at DESC LIMIT 15`),
		userID,
	)
	if err == nil {
		for actRows.Next() {
			var id, projID, tp, rtID, stStr, srcCode, outPrev, errPrev string
			var exitCode sql.NullInt64
			var dur int64
			var createdAt time.Time
			if err := actRows.Scan(&id, &projID, &tp, &rtID, &stStr, &exitCode, &dur, &srcCode, &outPrev, &errPrev, &createdAt); err == nil {
				ext := strings.ToLower(filepath.Ext(tp))
				if ext == "" {
					ext = ".txt"
				}
				outcome := fmt.Sprintf("Finished, %.2fs", float64(dur)/1000.0)
				if stStr != "completed" {
					outcome = stStr
				}
				var ecPtr *int
				if exitCode.Valid {
					v := int(exitCode.Int64)
					ecPtr = &v
				}
				recentJobItems = append(recentJobItems, rawJobRow{
					projID: projID,
					item: models.RecentActivityItem{
						ID:         id,
						Kind:       "code",
						Ext:        ext,
						Title:      fmt.Sprintf("Ran %s", tp),
						TargetPath: tp,
						RuntimeID:  rtID,
						Outcome:    outcome,
						Ok:         stStr == "completed",
						DurationMs: dur,
						ExitCode:   ecPtr,
						SourceCode: srcCode,
						Stdout:     outPrev,
						Stderr:     errPrev,
						CreatedAt:  createdAt,
					},
				})
			}
		}
		actRows.Close()
	}
	projNames := map[string]string{}
	if projList, pErr := s.ListProjectsByOwner(userID); pErr == nil {
		for _, p := range projList {
			projNames[p.ID] = p.Name
		}
	}

	for _, jr := range recentJobItems {
		if jr.item.SourceCode == "" && jr.projID != "" && jr.projID != "local" {
			if pf, fErr := s.GetProjectFile(jr.projID, jr.item.TargetPath); fErr == nil {
				jr.item.SourceCode = pf.Content
			}
		}
		if name, ok := projNames[jr.projID]; ok && name != "" {
			jr.item.ProjectName = name
		} else if jr.projID == "local" || jr.projID == "" {
			jr.item.ProjectName = "Local Workspace"
		} else {
			jr.item.ProjectName = jr.projID
		}
		// Mark traceback/compiler errors in output accurately even if a wrapper exited cleanly
		if jr.item.Ok && (strings.TrimSpace(jr.item.Stderr) != "" || strings.Contains(jr.item.Stdout, "Traceback (most recent call last)")) {
			jr.item.Ok = false
			jr.item.Outcome = "Error"
		}
		stats.RecentActivity = append(stats.RecentActivity, jr.item)
	}

	attRows, err := s.db.Query(
		s.q(`SELECT id, challenge_id, status, created_at FROM challenge_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 6`),
		userID,
	)
	if err == nil {
		for attRows.Next() {
			var id, cid, stStr string
			var createdAt time.Time
			if err := attRows.Scan(&id, &cid, &stStr, &createdAt); err == nil {
				title := cid
				if def, ok := challenges.FindChallenge(cid); ok {
					title = def.Challenge.Title
				}
				outcome := "Accepted"
				if stStr != "passed" {
					outcome = "Wrong answer"
				}
				stats.RecentActivity = append(stats.RecentActivity, models.RecentActivityItem{
					ID:        id,
					Ext:       ".sql",
					Title:     fmt.Sprintf("Attempted \"%s\"", title),
					Outcome:   outcome,
					Ok:        stStr == "passed",
					CreatedAt: createdAt,
				})
			}
		}
		attRows.Close()
	}

	return stats, nil
}

func truncate(s string, max int) string {
	if len(s) <= max {
		return s
	}
	return s[:max]
}

// CleanupMissingStarterFiles removes broken dummy starter rows whose object blobs are missing on disk.
func (s *Store) CleanupMissingStarterFiles() {
	rows, err := s.db.Query(s.q(`SELECT id FROM projects WHERE name = ?`), "Polyglot + SQL Starter")
	if err != nil {
		return
	}
	var projIDs []string
	for rows.Next() {
		var id string
		if rows.Scan(&id) == nil {
			projIDs = append(projIDs, id)
		}
	}
	rows.Close()

	for _, pid := range projIDs {
		frows, err := s.db.Query(s.q(`SELECT id, object_key FROM project_files WHERE project_id = ?`), pid)
		if err != nil {
			continue
		}
		type pf struct{ id, key string }
		var items []pf
		for frows.Next() {
			var it pf
			if frows.Scan(&it.id, &it.key) == nil {
				items = append(items, it)
			}
		}
		frows.Close()

		for _, it := range items {
			full := filepath.Join(s.objectDir, filepath.FromSlash(it.key))
			if _, statErr := os.Stat(full); os.IsNotExist(statErr) {
				_, _ = s.db.Exec(s.q(`DELETE FROM project_files WHERE id = ?`), it.id)
			}
		}
		_, _ = s.db.Exec(s.q(`UPDATE projects SET name = ? WHERE id = ?`), "Workspace", pid)
	}
}
