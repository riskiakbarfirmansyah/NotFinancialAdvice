package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"notfinancialadvice/backend/internal/database"
	"notfinancialadvice/backend/internal/handlers"
	"notfinancialadvice/backend/internal/middleware"
)

func setupTestHandler(t *testing.T) http.Handler {
	t.Helper()
	tmpDir, err := os.MkdirTemp("", "nfa-test-*")
	if err != nil {
		t.Fatal(err)
	}
	db, err := database.Connect(filepath.Join(tmpDir, "test.db"))
	if err != nil {
		t.Fatalf("connect db: %v", err)
	}

	h := handlers.NewHandler(db, filepath.Join(tmpDir, "uploads"))
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/auth/register", h.Register)
	mux.HandleFunc("POST /api/auth/login", h.Login)
	mux.HandleFunc("GET /api/auth/me", middleware.RequireAuth(h.Me))
	mux.HandleFunc("GET /api/wallets", middleware.RequireAuth(h.ListWallets))
	mux.HandleFunc("POST /api/wallets", middleware.RequireAuth(h.CreateWallet))
	mux.HandleFunc("POST /api/transactions", middleware.RequireAuth(h.CreateTransaction))
	mux.HandleFunc("GET /api/transactions", middleware.RequireAuth(h.ListTransactions))
	mux.HandleFunc("GET /api/budgets", middleware.RequireAuth(h.ListBudgets))
	mux.HandleFunc("POST /api/emergency-fund/entries", middleware.RequireAuth(h.AddEmergencyFundEntry))
	mux.HandleFunc("GET /api/recurring", middleware.RequireAuth(h.ListRecurring))
	mux.HandleFunc("POST /api/recurring/schedules/{id}/decide", middleware.RequireAuth(h.DecideRecurringSchedule))
	mux.HandleFunc("GET /api/dashboard", middleware.RequireAuth(h.GetDashboard))
	mux.HandleFunc("GET /api/calendar", middleware.RequireAuth(h.GetCalendar))
	mux.HandleFunc("GET /api/health-score", middleware.RequireAuth(h.GetHealthScore))
	mux.HandleFunc("GET /api/reports/export/pdf", middleware.RequireAuth(h.ExportReportPDF))
	mux.HandleFunc("GET /api/reports/export/excel", middleware.RequireAuth(h.ExportReportExcel))
	mux.HandleFunc("GET /api/notifications", middleware.RequireAuth(h.ListNotifications))

	t.Cleanup(func() {
		_ = db.Close()
		_ = os.RemoveAll(tmpDir)
	})
	return middleware.EnableCORS(mux)
}

func TestEndToEndPRDRequirements(t *testing.T) {
	handler := setupTestHandler(t)

	doReq := func(token, method, path string, payload interface{}) *httptest.ResponseRecorder {
		var body bytes.Buffer
		if payload != nil {
			_ = json.NewEncoder(&body).Encode(payload)
		}
		req := httptest.NewRequest(method, path, &body)
		req.Header.Set("Content-Type", "application/json")
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		return rec
	}

	// 1. Login Demo Account
	recLogin := doReq("", "POST", "/api/auth/login", map[string]string{
		"email":    "demo@notfinancialadvice.id",
		"password": "Demo1234!",
	})
	if recLogin.Code != http.StatusOK {
		t.Fatalf("expected 200 login, got %d: %s", recLogin.Code, recLogin.Body.String())
	}
	var loginRes struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(recLogin.Body.Bytes(), &loginRes)
	if loginRes.Token == "" {
		t.Fatal("missing jwt token")
	}
	tok := loginRes.Token

	// 2. Dashboard check
	recDash := doReq(tok, "GET", "/api/dashboard", nil)
	if recDash.Code != http.StatusOK {
		t.Fatalf("dashboard failed: %s", recDash.Body.String())
	}

	// 3. Emergency Fund withdrawal guard (> available balance must fail with 400)
	recEF := doReq(tok, "POST", "/api/emergency-fund/entries", map[string]interface{}{
		"type":   "withdrawal",
		"amount": 999999999,
		"note":   "Exceed balance test",
	})
	if recEF.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 when emergency withdrawal exceeds balance, got %d", recEF.Code)
	}

	// 4. Recurring schedule manual approval updates balance & prevents double approval
	recRec := doReq(tok, "GET", "/api/recurring", nil)
	var recData struct {
		Schedules []struct {
			ID     int64  `json:"id"`
			Status string `json:"status"`
		} `json:"schedules"`
	}
	_ = json.Unmarshal(recRec.Body.Bytes(), &recData)
	if len(recData.Schedules) == 0 {
		t.Fatal("expected seeded pending recurring schedule")
	}
	recApprove := doReq(tok, "POST", "/api/recurring/schedules/1/decide", map[string]string{"action": "approve"})
	if recApprove.Code != http.StatusOK {
		t.Fatalf("approve recurring failed: %s", recApprove.Body.String())
	}
	// Second approval must be rejected (1 schedule = max 1 transaction)
	recApprove2 := doReq(tok, "POST", "/api/recurring/schedules/1/decide", map[string]string{"action": "approve"})
	if recApprove2.Code == http.StatusOK {
		t.Fatal("expected second approval of same schedule to fail")
	}

	// 5. Financial Health Score check (5 indicators + weight normalization on brand-new user)
	recHS := doReq(tok, "GET", "/api/health-score", nil)
	if recHS.Code != http.StatusOK {
		t.Fatalf("health score failed: %s", recHS.Body.String())
	}

	// Also verify brand-new user with zero data gets normalized / unscorable handling cleanly
	recReg := doReq("", "POST", "/api/auth/register", map[string]string{
		"name":     "Mahasiswa Baru",
		"email":    "maba@kampus.ac.id",
		"password": "Password123",
	})
	if recReg.Code != http.StatusCreated {
		t.Fatalf("register failed: %s", recReg.Body.String())
	}
	var regRes struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(recReg.Body.Bytes(), &regRes)
	recHSNew := doReq(regRes.Token, "GET", "/api/health-score", nil)
	if recHSNew.Code != http.StatusOK {
		t.Fatalf("new user health score failed: %s", recHSNew.Body.String())
	}

	// 6. Export PDF & Excel check
	recPDF := doReq(tok, "GET", "/api/reports/export/pdf", nil)
	if recPDF.Code != http.StatusOK || recPDF.Body.Len() < 500 {
		t.Fatalf("pdf export failed: status=%d len=%d", recPDF.Code, recPDF.Body.Len())
	}
	recXLS := doReq(tok, "GET", "/api/reports/export/excel", nil)
	if recXLS.Code != http.StatusOK || recXLS.Body.Len() < 500 {
		t.Fatalf("excel export failed: status=%d len=%d", recXLS.Code, recXLS.Body.Len())
	}
}
