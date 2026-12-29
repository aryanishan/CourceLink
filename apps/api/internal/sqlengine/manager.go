package sqlengine

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strings"
	"time"

	"courcelink/api/internal/challenges"
	"courcelink/api/internal/config"
	"courcelink/api/internal/models"
	"courcelink/api/internal/store"

	"github.com/google/uuid"
	_ "modernc.org/sqlite"
)

var Engines = []models.SQLEngineInfo{
	{
		EngineID:        "pglite",
		DisplayName:     "PostgreSQL (PGlite WASM)",
		Version:         "17.x (WASM)",
		Dialect:         "postgresql",
		ExecutionMode:   "browser_wasm",
		Capabilities:    []string{"ddl", "dml", "cte", "window_functions", "jsonb", "explain", "reset"},
		LifecycleStatus: "active",
		RecommendedRole: "Primary relational SQL practice engine in-browser",
	},
	{
		EngineID:        "mysql",
		DisplayName:     "MySQL (Browser WASM Engine)",
		Version:         "8.0 Compat (WASM)",
		Dialect:         "mysql",
		ExecutionMode:   "browser_wasm",
		Capabilities:    []string{"ddl", "dml", "cte", "window_functions", "auto_increment", "show_describe", "reset"},
		LifecycleStatus: "active",
		RecommendedRole: "MySQL 8.0 compatible browser practice engine",
	},
	{
		EngineID:        "sqlite",
		DisplayName:     "SQLite (Isolated Session & Grader)",
		Version:         "3.48",
		Dialect:         "sqlite",
		ExecutionMode:   "server_isolated",
		Capabilities:    []string{"ddl", "dml", "cte", "window_functions", "explain", "reset", "challenge_grading"},
		LifecycleStatus: "active",
		RecommendedRole: "Isolated server practice sessions & semantic challenge grading",
	},
	{
		EngineID:        "duckdb",
		DisplayName:     "DuckDB (WASM Analytics)",
		Version:         "1.x (WASM)",
		Dialect:         "duckdb",
		ExecutionMode:   "browser_wasm",
		Capabilities:    []string{"analytical_sql", "csv_import", "parquet", "window_functions", "reset"},
		LifecycleStatus: "active",
		RecommendedRole: "Analytical SQL over CSV/Parquet and data exploration",
	},
}

type Manager struct {
	cfg   config.Config
	store *store.Store
}

func NewManager(cfg config.Config, st *store.Store) (*Manager, error) {
	if err := os.MkdirAll(cfg.SQLDataDir, 0o755); err != nil {
		return nil, err
	}
	return &Manager{cfg: cfg, store: st}, nil
}

func (m *Manager) ListEngines() []models.SQLEngineInfo {
	return Engines
}

func (m *Manager) GetEngine(id string) (models.SQLEngineInfo, bool) {
	for _, e := range Engines {
		if e.EngineID == id {
			return e, true
		}
	}
	return models.SQLEngineInfo{}, false
}

func (m *Manager) CreateSession(userID, engineID, datasetID string) (models.SQLSession, error) {
	if engineID == "" {
		engineID = "sqlite"
	}
	if _, ok := m.GetEngine(engineID); !ok {
		return models.SQLSession{}, fmt.Errorf("unsupported SQL engine: %s", engineID)
	}
	id := uuid.NewString()
	dbPath := filepath.Join(m.cfg.SQLDataDir, "sess_"+id+".db")
	sess := models.SQLSession{
		ID:              id,
		UserID:          userID,
		EngineID:        engineID,
		DatasetID:       datasetID,
		IsolationRef:    dbPath,
		PersistenceMode: "ephemeral",
		ExpiresAt:       time.Now().UTC().Add(m.cfg.SQLSessionTTL),
		Status:          "active",
		CreatedAt:       time.Now().UTC(),
	}
	if err := m.initSessionDB(dbPath, datasetID); err != nil {
		return models.SQLSession{}, err
	}
	if err := m.store.SaveSQLSession(sess); err != nil {
		_ = os.Remove(dbPath)
		return models.SQLSession{}, err
	}
	m.store.RecordUsage(userID, "sql_lab", engineID+"_session", 1)
	return sess, nil
}

func (m *Manager) ResetSession(sessionID, userID, datasetID string) (models.SQLSession, error) {
	sess, err := m.store.GetSQLSession(sessionID, userID)
	if err != nil {
		return sess, err
	}
	if datasetID == "" {
		datasetID = sess.DatasetID
	}
	_ = os.Remove(sess.IsolationRef)
	if err := m.initSessionDB(sess.IsolationRef, datasetID); err != nil {
		return sess, err
	}
	sess.ExpiresAt = time.Now().UTC().Add(m.cfg.SQLSessionTTL)
	sess.Status = "active"
	_ = m.store.UpdateSQLSessionStatus(sess.ID, "active", sess.ExpiresAt)
	return sess, nil
}

func (m *Manager) DeleteSession(sessionID, userID string) error {
	sess, err := m.store.GetSQLSession(sessionID, userID)
	if err != nil {
		return err
	}
	_ = os.Remove(sess.IsolationRef)
	return m.store.UpdateSQLSessionStatus(sess.ID, "closed", time.Now().UTC())
}

func (m *Manager) initSessionDB(dbPath, datasetID string) error {
	db, err := openHardenedSQLite(dbPath)
	if err != nil {
		return err
	}
	defer db.Close()

	if datasetID != "" && datasetID != "__empty__" {
		ds, ok := challenges.FindDataset(datasetID)
		if !ok {
			return fmt.Errorf("unknown dataset: %s", datasetID)
		}
		if _, err := db.Exec(ds.SeedSQL); err != nil {
			return fmt.Errorf("seed dataset %s: %w", datasetID, err)
		}
	}
	return nil
}

func openHardenedSQLite(dbPath string) (*sql.DB, error) {
	// Enable foreign keys and busy timeout; disable risky extensions/attach in query validator.
	db, err := sql.Open("sqlite", dbPath+"?_pragma=foreign_keys(ON)&_pragma=busy_timeout(2000)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	return db, nil
}

// validateLearnerSQL blocks dangerous host-access or multi-DB escape statements (Section 6.4).
func validateLearnerSQL(sqlText string) error {
	upper := strings.ToUpper(sqlText)
	blocked := []string{
		"ATTACH ", "DETACH ", "LOAD_EXTENSION", "PRAGMA ", "VACUUM INTO",
		"COPY ", "PG_READ_FILE", "PG_EXECUTE", "DBLINK",
	}
	for _, kw := range blocked {
		if strings.Contains(upper, kw) {
			return fmt.Errorf("restricted SQL statement or function blocked by sandbox policy: %s", strings.TrimSpace(kw))
		}
	}
	return nil
}

func (m *Manager) ExecuteQuery(sessionID, userID, rawSQL string) (models.SQLQueryResult, error) {
	sess, err := m.store.GetSQLSession(sessionID, userID)
	if err != nil {
		return models.SQLQueryResult{}, err
	}
	if sess.Status != "active" || time.Now().UTC().After(sess.ExpiresAt) {
		return models.SQLQueryResult{}, errors.New("SQL session has expired or been closed")
	}
	if err := validateLearnerSQL(rawSQL); err != nil {
		return models.SQLQueryResult{
			QueryID:   uuid.NewString(),
			SessionID: sessionID,
			Status:    "error",
			Error:     err.Error(),
			Messages:  []string{err.Error()},
		}, nil
	}

	db, err := openHardenedSQLite(sess.IsolationRef)
	if err != nil {
		return models.SQLQueryResult{}, err
	}
	defer db.Close()

	ctx, cancel := context.WithTimeout(context.Background(), m.cfg.SQLQueryTimeout)
	defer cancel()

	res := runSQL(ctx, db, sessionID, rawSQL, m.cfg.SQLMaxRows)
	errCode := ""
	if res.Error != "" {
		errCode = "SQL_ERROR"
	}
	m.store.RecordSQLQueryMetadata(res.QueryID, sessionID, rawSQL, res.Status, res.DurationMs, res.RowCount, errCode)
	m.store.RecordUsage(userID, "sql_lab", "query", 1)
	return res, nil
}

func runSQL(ctx context.Context, db *sql.DB, sessionID, rawSQL string, maxRows int) models.SQLQueryResult {
	qID := uuid.NewString()
	start := time.Now()
	trimmed := strings.TrimSpace(rawSQL)
	if trimmed == "" {
		return models.SQLQueryResult{
			QueryID:   qID,
			SessionID: sessionID,
			Status:    "error",
			Error:     "empty SQL query",
			Messages:  []string{"Provide a SQL statement to execute."},
		}
	}

	stmts := splitSQLStatements(trimmed)
	if len(stmts) == 0 {
		return models.SQLQueryResult{QueryID: qID, SessionID: sessionID, Status: "error", Error: "no executable SQL statement found"}
	}

	var totalAffected int64
	var msgs []string
	var resultSets []models.SQLResultSet
	var lastCols, lastColTypes []string
	var lastGrid [][]interface{}
	var anyTruncated bool

	for i, stmt := range stmts {
		if returnsRows(stmt) {
			rows, err := db.QueryContext(ctx, stmt)
			if err != nil {
				return models.SQLQueryResult{
					QueryID:    qID,
					SessionID:  sessionID,
					Status:     "error",
					DurationMs: time.Since(start).Milliseconds(),
					Error:      err.Error(),
					Messages:   append(msgs, err.Error()),
					ResultSets: resultSets,
				}
			}
			cols, colTypes, grid, truncated, scanErr := scanRows(rows, maxRows)
			rows.Close()
			if scanErr != nil {
				return models.SQLQueryResult{
					QueryID:    qID,
					SessionID:  sessionID,
					Status:     "error",
					DurationMs: time.Since(start).Milliseconds(),
					Error:      scanErr.Error(),
					Messages:   append(msgs, scanErr.Error()),
					ResultSets: resultSets,
				}
			}
			if truncated {
				anyTruncated = true
			}
			resultSets = append(resultSets, models.SQLResultSet{
				Columns:     cols,
				ColumnTypes: colTypes,
				Rows:        grid,
				RowCount:    len(grid),
			})
			lastCols = cols
			lastColTypes = colTypes
			lastGrid = grid
			msgs = append(msgs, fmt.Sprintf("Query %d returned %d row(s).", len(resultSets), len(grid)))
			continue
		}

		res, err := db.ExecContext(ctx, stmt)
		if err != nil {
			return models.SQLQueryResult{
				QueryID:    qID,
				SessionID:  sessionID,
				Status:     "error",
				DurationMs: time.Since(start).Milliseconds(),
				Error:      err.Error(),
				Messages:   append(msgs, err.Error()),
				ResultSets: resultSets,
			}
		}
		aff, _ := res.RowsAffected()
		totalAffected += aff
		msgs = append(msgs, fmt.Sprintf("Statement %d executed (%d row(s) affected).", i+1, aff))
	}

	dur := time.Since(start).Milliseconds()
	if lastCols == nil {
		lastCols = []string{}
		lastColTypes = []string{}
		lastGrid = [][]interface{}{}
	}
	return models.SQLQueryResult{
		QueryID:      qID,
		SessionID:    sessionID,
		Status:       "success",
		Columns:      lastCols,
		ColumnTypes:  lastColTypes,
		Rows:         lastGrid,
		RowCount:     len(lastGrid),
		AffectedRows: totalAffected,
		DurationMs:   dur,
		Messages:     msgs,
		ResultSets:   resultSets,
		Truncated:    anyTruncated,
	}
}

func scanRows(rows *sql.Rows, maxRows int) ([]string, []string, [][]interface{}, bool, error) {
	cols, err := rows.Columns()
	if err != nil {
		return nil, nil, nil, false, err
	}
	colTypesRaw, _ := rows.ColumnTypes()
	colTypes := make([]string, len(cols))
	for i := range cols {
		if i < len(colTypesRaw) && colTypesRaw[i].DatabaseTypeName() != "" {
			colTypes[i] = colTypesRaw[i].DatabaseTypeName()
		} else {
			colTypes[i] = "TEXT"
		}
	}

	grid := make([][]interface{}, 0)
	truncated := false
	for rows.Next() {
		if maxRows > 0 && len(grid) >= maxRows {
			truncated = true
			break
		}
		vals := make([]interface{}, len(cols))
		ptrs := make([]interface{}, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			return nil, nil, nil, false, err
		}
		rowOut := make([]interface{}, len(cols))
		for i, v := range vals {
			switch t := v.(type) {
			case []byte:
				rowOut[i] = string(t)
			default:
				rowOut[i] = t
			}
		}
		grid = append(grid, rowOut)
	}
	return cols, colTypes, grid, truncated, rows.Err()
}

func (m *Manager) GetSchema(sessionID, userID string) ([]models.SQLTableSchema, error) {
	sess, err := m.store.GetSQLSession(sessionID, userID)
	if err != nil {
		return nil, err
	}
	db, err := openHardenedSQLite(sess.IsolationRef)
	if err != nil {
		return nil, err
	}
	defer db.Close()

	tblRows, err := db.Query(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC`)
	if err != nil {
		return nil, err
	}
	var names []string
	for tblRows.Next() {
		var name string
		if err := tblRows.Scan(&name); err == nil {
			names = append(names, name)
		}
	}
	tblRows.Close()

	schemas := make([]models.SQLTableSchema, 0, len(names))
	for _, tbl := range names {
		ts := models.SQLTableSchema{
			SchemaName: "main",
			TableName:  tbl,
			Columns:    []models.SQLTableColumn{},
			Indexes:    []string{},
		}
		var cnt int64
		_ = db.QueryRow(fmt.Sprintf(`SELECT COUNT(*) FROM "%s"`, strings.ReplaceAll(tbl, `"`, `""`))).Scan(&cnt)
		ts.RowCount = cnt

		cRows, err := db.Query(fmt.Sprintf(`PRAGMA table_info("%s")`, strings.ReplaceAll(tbl, `"`, `""`)))
		if err == nil {
			for cRows.Next() {
				var cid, notnull, pk int
				var name, ctype string
				var dflt sql.NullString
				if err := cRows.Scan(&cid, &name, &ctype, &notnull, &dflt, &pk); err == nil {
					ts.Columns = append(ts.Columns, models.SQLTableColumn{
						Name:       name,
						Type:       ctype,
						Nullable:   notnull == 0,
						PrimaryKey: pk > 0,
						DefaultVal: dflt.String,
					})
				}
			}
			cRows.Close()
		}

		iRows, err := db.Query(fmt.Sprintf(`PRAGMA index_list("%s")`, strings.ReplaceAll(tbl, `"`, `""`)))
		if err == nil {
			for iRows.Next() {
				var seq, unique int
				var idxName, origin string
				var partial int
				if err := iRows.Scan(&seq, &idxName, &unique, &origin, &partial); err == nil {
					ts.Indexes = append(ts.Indexes, idxName)
				}
			}
			iRows.Close()
		}
		schemas = append(schemas, ts)
	}
	return schemas, nil
}

func (m *Manager) PreviewTable(sessionID, userID, tableName string, limit int) (models.SQLQueryResult, error) {
	if limit <= 0 || limit > 100 {
		limit = 25
	}
	safeTable := strings.ReplaceAll(strings.TrimSpace(tableName), `"`, `""`)
	return m.ExecuteQuery(sessionID, userID, fmt.Sprintf(`SELECT * FROM "%s" LIMIT %d;`, safeTable, limit))
}

// GradeChallenge runs the user's SQL against a disposable clone of the challenge dataset
// and validates result semantics (columns, NULLs, duplicates, and row ordering when required) (Section 6.5).
func (m *Manager) GradeChallenge(userID, challengeID, submittedSQL string) (models.ChallengeAttempt, error) {
	def, ok := challenges.FindChallenge(challengeID)
	if !ok {
		return models.ChallengeAttempt{}, store.ErrNotFound
	}
	attempt := models.ChallengeAttempt{
		ID:          uuid.NewString(),
		UserID:      userID,
		ChallengeID: challengeID,
		CreatedAt:   time.Now().UTC(),
	}

	if err := validateLearnerSQL(submittedSQL); err != nil {
		attempt.Status = "error"
		attempt.Score = 0
		attempt.Feedback = err.Error()
		_ = m.store.SaveChallengeAttempt(attempt)
		return attempt, nil
	}

	ds, ok := challenges.FindDataset(def.Challenge.DatasetID)
	if !ok {
		return attempt, fmt.Errorf("missing dataset %s", def.Challenge.DatasetID)
	}

	tmpDir, err := os.MkdirTemp("", "courcelink-grade-*")
	if err != nil {
		return attempt, err
	}
	defer os.RemoveAll(tmpDir)

	userDBPath := filepath.Join(tmpDir, "user.db")
	refDBPath := filepath.Join(tmpDir, "ref.db")

	userDB, err := openHardenedSQLite(userDBPath)
	if err != nil {
		return attempt, err
	}
	defer userDB.Close()

	refDB, err := openHardenedSQLite(refDBPath)
	if err != nil {
		return attempt, err
	}
	defer refDB.Close()

	if _, err := userDB.Exec(ds.SeedSQL); err != nil {
		return attempt, err
	}
	if _, err := refDB.Exec(ds.SeedSQL); err != nil {
		return attempt, err
	}

	ctx, cancel := context.WithTimeout(context.Background(), m.cfg.SQLQueryTimeout)
	defer cancel()

	start := time.Now()
	userRes := runSQL(ctx, userDB, "grader", submittedSQL, m.cfg.SQLMaxRows)
	attempt.DurationMs = time.Since(start).Milliseconds()
	attempt.QueryResult = &userRes

	if userRes.Status == "error" {
		attempt.Status = "error"
		attempt.Score = 0
		attempt.Feedback = "SQL Error: " + userRes.Error
		_ = m.store.SaveChallengeAttempt(attempt)
		return attempt, nil
	}

	var actualRes, expectedRes models.SQLQueryResult
	if def.Challenge.ChallengeType == "dml_ddl" {
		_ = runSQL(ctx, refDB, "grader-ref", def.ReferenceSQL, m.cfg.SQLMaxRows)
		actualRes = runSQL(ctx, userDB, "grader-verify", def.VerificationQuery, m.cfg.SQLMaxRows)
		expectedRes = runSQL(ctx, refDB, "grader-verify-ref", def.VerificationQuery, m.cfg.SQLMaxRows)
	} else {
		actualRes = userRes
		expectedRes = runSQL(ctx, refDB, "grader-ref", def.ReferenceSQL, m.cfg.SQLMaxRows)
	}

	passed, feedback, details := compareSemanticResults(actualRes, expectedRes, def.Challenge.OrderSensitive)
	attempt.Details = details
	attempt.Feedback = feedback
	if passed {
		attempt.Status = "passed"
		attempt.Score = 100
	} else {
		attempt.Status = "failed"
		attempt.Score = 0
	}

	_ = m.store.SaveChallengeAttempt(attempt)
	m.store.RecordUsage(userID, "sql_practice", challengeID, 1)
	return attempt, nil
}

func compareSemanticResults(actual, expected models.SQLQueryResult, orderSensitive bool) (bool, string, []string) {
	var details []string

	if len(actual.Columns) != len(expected.Columns) {
		return false, fmt.Sprintf("Column count mismatch: expected %d column(s) %v, got %d %v.", len(expected.Columns), expected.Columns, len(actual.Columns), actual.Columns), details
	}

	for i := range expected.Columns {
		if !strings.EqualFold(actual.Columns[i], expected.Columns[i]) {
			details = append(details, fmt.Sprintf("Column %d name differs: expected %q, got %q.", i+1, expected.Columns[i], actual.Columns[i]))
		}
	}
	if len(details) > 0 {
		return false, "Column names do not match the expected contract. Check your SELECT aliases.", details
	}

	if len(actual.Rows) != len(expected.Rows) {
		return false, fmt.Sprintf("Row count mismatch: expected %d row(s), got %d row(s).", len(expected.Rows), len(actual.Rows)), details
	}

	actRows := normalizeRows(actual.Rows)
	expRows := normalizeRows(expected.Rows)

	if orderSensitive {
		for i := range expRows {
			if !reflect.DeepEqual(actRows[i], expRows[i]) {
				return false, fmt.Sprintf("Row %d differs (ordering matters for this challenge). Expected %v, got %v.", i+1, expRows[i], actRows[i]), details
			}
		}
		return true, "All rows, column names, NULLs, and ordering match the expected result!", details
	}

	actKeys := rowMultisetKeys(actRows)
	expKeys := rowMultisetKeys(expRows)
	sort.Strings(actKeys)
	sort.Strings(expKeys)
	for i := range expKeys {
		if actKeys[i] != expKeys[i] {
			return false, "Result values or duplicate counts do not match the expected output.", []string{
				fmt.Sprintf("First mismatch at sorted row %d: expected %s, got %s", i+1, expKeys[i], actKeys[i]),
			}
		}
	}
	return true, "All rows, column names, and NULL semantics match the expected result!", details
}

func normalizeRows(rows [][]interface{}) [][]string {
	out := make([][]string, len(rows))
	for i, r := range rows {
		rowStr := make([]string, len(r))
		for j, v := range r {
			if v == nil {
				rowStr[j] = "<NULL>"
			} else {
				switch n := v.(type) {
				case float64:
					if n == float64(int64(n)) {
						rowStr[j] = fmt.Sprintf("%d", int64(n))
					} else {
						rowStr[j] = fmt.Sprintf("%.6g", n)
					}
				default:
					rowStr[j] = fmt.Sprintf("%v", v)
				}
			}
		}
		out[i] = rowStr
	}
	return out
}

func rowMultisetKeys(rows [][]string) []string {
	keys := make([]string, len(rows))
	for i, r := range rows {
		keys[i] = strings.Join(r, "\x1f")
	}
	return keys
}

func splitSQLStatements(sqlText string) []string {
	var stmts []string
	var cur strings.Builder
	inSingle := false
	inDouble := false
	for i := 0; i < len(sqlText); i++ {
		ch := sqlText[i]
		if ch == '\'' && !inDouble {
			inSingle = !inSingle
		} else if ch == '"' && !inSingle {
			inDouble = !inDouble
		}
		if ch == ';' && !inSingle && !inDouble {
			s := strings.TrimSpace(cur.String())
			if s != "" {
				stmts = append(stmts, s)
			}
			cur.Reset()
			continue
		}
		cur.WriteByte(ch)
	}
	if s := strings.TrimSpace(cur.String()); s != "" {
		stmts = append(stmts, s)
	}
	return stmts
}

func returnsRows(stmt string) bool {
	u := strings.ToUpper(strings.TrimSpace(stmt))
	// Strip leading SQL comments
	for strings.HasPrefix(u, "--") {
		if nl := strings.IndexByte(u, '\n'); nl >= 0 {
			u = strings.TrimSpace(u[nl+1:])
		} else {
			return false
		}
	}
	return strings.HasPrefix(u, "SELECT") ||
		strings.HasPrefix(u, "WITH") ||
		strings.HasPrefix(u, "EXPLAIN") ||
		strings.HasPrefix(u, "VALUES") ||
		strings.Contains(u, " RETURNING ")
}
