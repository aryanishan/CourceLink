package api

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"courcelink/api/internal/auth"
	"courcelink/api/internal/config"
	"courcelink/api/internal/execution"
	"courcelink/api/internal/sqlengine"
	"courcelink/api/internal/store"
)

func TestEndToEndWorkspaceAndSQLFlow(t *testing.T) {
	tmp := t.TempDir()
	cfg := config.Config{
		Port:                   "0",
		FrontendOrigin:         "http://localhost:3000",
		ControlDBDriver:        "sqlite",
		ControlDBDSN:           filepath.Join(tmp, "control.db"),
		ObjectStoreDir:         filepath.Join(tmp, "objects"),
		JWTSecret:              "test-secret-32-bytes-minimum-1234",
		SessionTTL:             time.Hour,
		ExecTimeout:            5 * time.Second,
		ExecMaxOutputBytes:     65536,
		ExecConcurrencyPerUser: 3,
		SQLSessionTTL:          time.Hour,
		SQLQueryTimeout:        3 * time.Second,
		SQLMaxRows:             500,
		SQLDataDir:             filepath.Join(tmp, "sql"),
	}

	st, err := store.New(cfg)
	if err != nil {
		t.Fatalf("store.New: %v", err)
	}
	defer st.Close()

	authSvc := auth.NewService(cfg.JWTSecret, cfg.SessionTTL)
	execMgr := execution.NewManager(cfg, st)
	sqlMgr, err := sqlengine.NewManager(cfg, st)
	if err != nil {
		t.Fatalf("sqlengine.NewManager: %v", err)
	}
	handler := NewServer(cfg, st, authSvc, execMgr, sqlMgr).Handler()

	// 1. Demo login
	req := httptest.NewRequest(http.MethodPost, "/v1/auth/demo", nil)
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("demo login status=%d body=%s", rec.Code, rec.Body.String())
	}
	var loginResp struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &loginResp)
	if loginResp.Token == "" {
		t.Fatalf("expected JWT token")
	}

	// 2. List seeded projects
	reqProj := httptest.NewRequest(http.MethodGet, "/v1/projects", nil)
	reqProj.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recProj := httptest.NewRecorder()
	handler.ServeHTTP(recProj, reqProj)
	if recProj.Code != http.StatusOK {
		t.Fatalf("list projects status=%d", recProj.Code)
	}
	var projResp struct {
		Projects []struct {
			ID string `json:"id"`
		} `json:"projects"`
	}
	_ = json.Unmarshal(recProj.Body.Bytes(), &projResp)
	if len(projResp.Projects) == 0 {
		t.Fatalf("expected seeded starter project")
	}
	projID := projResp.Projects[0].ID

	// 3. Reject path traversal on file PUT
	badBody, _ := json.Marshal(map[string]interface{}{"content": "hack", "expected_version": 0})
	reqBad := httptest.NewRequest(http.MethodPut, "/v1/projects/"+projID+"/files/../../etc/passwd", bytes.NewReader(badBody))
	reqBad.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recBad := httptest.NewRecorder()
	handler.ServeHTTP(recBad, reqBad)
	if recBad.Code == http.StatusOK {
		t.Fatalf("expected path traversal PUT to be rejected")
	}

	// 4. Save valid file and verify optimistic concurrency conflict
	goodBody, _ := json.Marshal(map[string]interface{}{"content": "print(42)\n", "expected_version": 0})
	reqPut := httptest.NewRequest(http.MethodPut, "/v1/projects/"+projID+"/files/calc.py", bytes.NewReader(goodBody))
	reqPut.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recPut := httptest.NewRecorder()
	handler.ServeHTTP(recPut, reqPut)
	if recPut.Code != http.StatusOK {
		t.Fatalf("PUT calc.py status=%d body=%s", recPut.Code, recPut.Body.String())
	}

	// Stale version 99 must return 409 Conflict
	staleBody, _ := json.Marshal(map[string]interface{}{"content": "print(99)\n", "expected_version": 99})
	reqConflict := httptest.NewRequest(http.MethodPut, "/v1/projects/"+projID+"/files/calc.py", bytes.NewReader(staleBody))
	reqConflict.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recConflict := httptest.NewRecorder()
	handler.ServeHTTP(recConflict, reqConflict)
	if recConflict.Code != http.StatusConflict {
		t.Fatalf("expected 409 Conflict on stale expected_version, got %d", recConflict.Code)
	}

	// 5. Rename file and verify new extension detection
	renBody, _ := json.Marshal(map[string]string{"old_path": "calc.py", "new_path": "calc_renamed.py"})
	reqRen := httptest.NewRequest(http.MethodPost, "/v1/projects/"+projID+"/files/rename", bytes.NewReader(renBody))
	reqRen.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recRen := httptest.NewRecorder()
	handler.ServeHTTP(recRen, reqRen)
	if recRen.Code != http.StatusOK {
		t.Fatalf("rename status=%d body=%s", recRen.Code, recRen.Body.String())
	}

	// 6. Update profile name & query /v1/me/stats
	patchMe, _ := json.Marshal(map[string]string{"name": "Ada Lovelace"})
	reqPatch := httptest.NewRequest(http.MethodPatch, "/v1/me", bytes.NewReader(patchMe))
	reqPatch.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recPatch := httptest.NewRecorder()
	handler.ServeHTTP(recPatch, reqPatch)
	if recPatch.Code != http.StatusOK {
		t.Fatalf("PATCH /v1/me status=%d body=%s", recPatch.Code, recPatch.Body.String())
	}

	reqStats := httptest.NewRequest(http.MethodGet, "/v1/me/stats", nil)
	reqStats.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recStats := httptest.NewRecorder()
	handler.ServeHTTP(recStats, reqStats)
	if recStats.Code != http.StatusOK {
		t.Fatalf("GET /v1/me/stats status=%d body=%s", recStats.Code, recStats.Body.String())
	}

	// 7. Submit Python debug execution
	dbgBody, _ := json.Marshal(map[string]interface{}{
		"project_id":  projID,
		"target_path": "calc_renamed.py",
		"mode":        "debug",
		"breakpoints": []int{1},
	})
	reqDbg := httptest.NewRequest(http.MethodPost, "/v1/executions", bytes.NewReader(dbgBody))
	reqDbg.Header.Set("Authorization", "Bearer "+loginResp.Token)
	recDbg := httptest.NewRecorder()
	handler.ServeHTTP(recDbg, reqDbg)
	if recDbg.Code != http.StatusAccepted {
		t.Fatalf("POST /v1/executions debug status=%d body=%s", recDbg.Code, recDbg.Body.String())
	}
}
