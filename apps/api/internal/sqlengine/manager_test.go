package sqlengine

import (
	"path/filepath"
	"testing"
	"time"

	"courcelink/api/internal/config"
	"courcelink/api/internal/models"
	"courcelink/api/internal/store"
)

func setupTestSQLManager(t *testing.T) (*Manager, *store.Store) {
	t.Helper()
	tmp := t.TempDir()
	cfg := config.Config{
		ControlDBDriver: "sqlite",
		ControlDBDSN:    filepath.Join(tmp, "control.db"),
		ObjectStoreDir:  filepath.Join(tmp, "objects"),
		SQLDataDir:      filepath.Join(tmp, "sql"),
		SQLSessionTTL:   time.Hour,
		SQLQueryTimeout: 3 * time.Second,
		SQLMaxRows:      500,
	}
	st, err := store.New(cfg)
	if err != nil {
		t.Fatalf("store.New: %v", err)
	}
	t.Cleanup(func() { _ = st.Close() })

	_ = st.CreateUser(models.User{
		ID:           "user-1",
		Email:        "test@example.com",
		Name:         "Tester",
		PasswordHash: "x",
		Provider:     "local",
		Status:       "active",
		Role:         "learner",
		CreatedAt:    time.Now().UTC(),
	})

	mgr, err := NewManager(cfg, st)
	if err != nil {
		t.Fatalf("NewManager: %v", err)
	}
	return mgr, st
}

func TestSQLSessionIsolationAndSandbox(t *testing.T) {
	mgr, _ := setupTestSQLManager(t)

	sessA, err := mgr.CreateSession("user-1", "sqlite", "employees_hr")
	if err != nil {
		t.Fatalf("CreateSession: %v", err)
	}

	// Blocked dangerous statements
	resBlocked, err := mgr.ExecuteQuery(sessA.ID, "user-1", "ATTACH DATABASE 'other.db' AS x;")
	if err != nil {
		t.Fatalf("ExecuteQuery blocked error: %v", err)
	}
	if resBlocked.Status != "error" {
		t.Fatalf("expected ATTACH to be blocked, got status=%s", resBlocked.Status)
	}

	// Valid query + reset
	_, err = mgr.ExecuteQuery(sessA.ID, "user-1", "DELETE FROM employees WHERE emp_id = 1;")
	if err != nil {
		t.Fatalf("delete failed: %v", err)
	}
	resAfterDel, _ := mgr.ExecuteQuery(sessA.ID, "user-1", "SELECT COUNT(*) AS cnt FROM employees;")
	if resAfterDel.Rows[0][0].(int64) != 9 {
		t.Fatalf("expected 9 employees after delete, got %v", resAfterDel.Rows[0][0])
	}

	if _, err := mgr.ResetSession(sessA.ID, "user-1", ""); err != nil {
		t.Fatalf("ResetSession: %v", err)
	}
	resAfterReset, _ := mgr.ExecuteQuery(sessA.ID, "user-1", "SELECT COUNT(*) AS cnt FROM employees;")
	if resAfterReset.Rows[0][0].(int64) != 10 {
		t.Fatalf("expected 10 employees after reset, got %v", resAfterReset.Rows[0][0])
	}
}

func TestSemanticChallengeGrader(t *testing.T) {
	mgr, _ := setupTestSQLManager(t)

	// 1. Order-insensitive challenge with different ORDER BY should still pass
	att1, err := mgr.GradeChallenge("user-1", "sql-02-dept-headcount-avg",
		`SELECT d.dept_name, COUNT(*) AS headcount, ROUND(AVG(e.salary), 2) AS avg_salary
		 FROM employees e JOIN departments d ON e.dept_id = d.dept_id
		 GROUP BY d.dept_id, d.dept_name HAVING COUNT(*) >= 2
		 ORDER BY d.dept_name DESC;`)
	if err != nil {
		t.Fatalf("GradeChallenge: %v", err)
	}
	if att1.Status != "passed" || att1.Score != 100 {
		t.Fatalf("expected pass for order-insensitive challenge, got %s (%s)", att1.Status, att1.Feedback)
	}

	// 2. Order-sensitive challenge with wrong order must fail
	att2, err := mgr.GradeChallenge("user-1", "sql-01-high-earners",
		`SELECT full_name, role, salary FROM employees WHERE dept_id = 10 AND salary > 120000 ORDER BY salary ASC;`)
	if err != nil {
		t.Fatalf("GradeChallenge: %v", err)
	}
	if att2.Status != "failed" {
		t.Fatalf("expected failure when ORDER BY DESC is violated, got %s", att2.Status)
	}

	// 3. NULL handling challenge
	att3, err := mgr.GradeChallenge("user-1", "sql-03-unassigned-and-managers",
		`SELECT e.full_name, m.full_name AS manager_name
		 FROM employees e LEFT JOIN employees m ON e.manager_id = m.emp_id
		 ORDER BY e.emp_id ASC;`)
	if err != nil {
		t.Fatalf("GradeChallenge NULL test: %v", err)
	}
	if att3.Status != "passed" {
		t.Fatalf("expected pass on NULL self-join challenge, got %s: %s", att3.Status, att3.Feedback)
	}

	// 4. DML hidden state verification challenge
	att4, err := mgr.GradeChallenge("user-1", "sql-06-dml-raise",
		`UPDATE employees SET salary = CAST(salary * 1.10 AS INTEGER) WHERE dept_id = 10 AND salary < 150000;`)
	if err != nil {
		t.Fatalf("GradeChallenge DML test: %v", err)
	}
	if att4.Status != "passed" {
		t.Fatalf("expected pass on DML challenge, got %s: %s", att4.Status, att4.Feedback)
	}
}
