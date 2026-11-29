package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"

	"notfinancialadvice/backend/internal/database"
	"notfinancialadvice/backend/internal/handlers"
	"notfinancialadvice/backend/internal/middleware"
)

func main() {
	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = filepath.Join("data", "notfinancialadvice.db")
	}
	uploadDir := os.Getenv("UPLOAD_DIR")
	if uploadDir == "" {
		// shortcut: local filesystem receipt storage for single-node run, move to S3/GCS object storage when running multiple replicas
		uploadDir = filepath.Join("data", "uploads")
	}
	_ = os.MkdirAll(uploadDir, 0755)

	db, err := database.Connect(dbPath)
	if err != nil {
		log.Fatalf("Gagal menghubungkan database SQLite: %v", err)
	}
	defer db.Close()

	h := handlers.NewHandler(db, uploadDir)
	mux := http.NewServeMux()

	// Health check
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		middleware.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok", "app": "Not Financial Advice API"})
	})

	// Static uploads (FR-023)
	fileServer := http.StripPrefix("/uploads/", http.FileServer(http.Dir(uploadDir)))
	mux.Handle("GET /uploads/", fileServer)

	// Auth & Account (FR-001..FR-005)
	mux.HandleFunc("POST /api/auth/register", h.Register)
	mux.HandleFunc("POST /api/auth/login", h.Login)
	mux.HandleFunc("POST /api/auth/logout", h.Logout)
	mux.HandleFunc("GET /api/auth/me", middleware.RequireAuth(h.Me))
	mux.HandleFunc("PUT /api/auth/profile", middleware.RequireAuth(h.UpdateProfile))
	mux.HandleFunc("PUT /api/auth/password", middleware.RequireAuth(h.ChangePassword))

	// Categories
	mux.HandleFunc("GET /api/categories", middleware.RequireAuth(h.ListCategories))
	mux.HandleFunc("POST /api/categories", middleware.RequireAuth(h.CreateCategory))
	mux.HandleFunc("PUT /api/categories/{id}", middleware.RequireAuth(h.UpdateCategory))
	mux.HandleFunc("DELETE /api/categories/{id}", middleware.RequireAuth(h.DeleteCategory))

	// Wallets (FR-025..FR-031)
	mux.HandleFunc("GET /api/wallets", middleware.RequireAuth(h.ListWallets))
	mux.HandleFunc("POST /api/wallets", middleware.RequireAuth(h.CreateWallet))
	mux.HandleFunc("PUT /api/wallets/{id}", middleware.RequireAuth(h.UpdateWallet))
	mux.HandleFunc("PATCH /api/wallets/{id}/toggle", middleware.RequireAuth(h.ToggleWalletStatus))
	mux.HandleFunc("GET /api/wallets/{id}/mutations", middleware.RequireAuth(h.GetWalletMutations))

	// Transactions & Uploads (FR-015..FR-024)
	mux.HandleFunc("GET /api/transactions", middleware.RequireAuth(h.ListTransactions))
	mux.HandleFunc("POST /api/transactions", middleware.RequireAuth(h.CreateTransaction))
	mux.HandleFunc("PUT /api/transactions/{id}", middleware.RequireAuth(h.UpdateTransaction))
	mux.HandleFunc("DELETE /api/transactions/{id}", middleware.RequireAuth(h.DeleteTransaction))
	mux.HandleFunc("POST /api/uploads", middleware.RequireAuth(h.UploadAttachment))

	// Budgets (FR-032..FR-037)
	mux.HandleFunc("GET /api/budgets", middleware.RequireAuth(h.ListBudgets))
	mux.HandleFunc("POST /api/budgets", middleware.RequireAuth(h.UpsertBudget))
	mux.HandleFunc("DELETE /api/budgets/{id}", middleware.RequireAuth(h.DeleteBudget))

	// Savings Goals (FR-038..FR-046)
	mux.HandleFunc("GET /api/savings-goals", middleware.RequireAuth(h.ListSavingsGoals))
	mux.HandleFunc("POST /api/savings-goals", middleware.RequireAuth(h.CreateSavingsGoal))
	mux.HandleFunc("PUT /api/savings-goals/{id}", middleware.RequireAuth(h.UpdateSavingsGoal))
	mux.HandleFunc("POST /api/savings-goals/{id}/contribute", middleware.RequireAuth(h.AddSavingsContribution))
	mux.HandleFunc("GET /api/savings-goals/{id}/contributions", middleware.RequireAuth(h.ListSavingsContributions))

	// Emergency Fund (FR-047..FR-053)
	mux.HandleFunc("GET /api/emergency-fund", middleware.RequireAuth(h.GetEmergencyFund))
	mux.HandleFunc("PUT /api/emergency-fund", middleware.RequireAuth(h.UpdateEmergencyFundConfig))
	mux.HandleFunc("POST /api/emergency-fund/entries", middleware.RequireAuth(h.AddEmergencyFundEntry))

	// Debts & Receivables (FR-054..FR-061)
	mux.HandleFunc("GET /api/debts", middleware.RequireAuth(h.ListDebts))
	mux.HandleFunc("POST /api/debts", middleware.RequireAuth(h.CreateDebt))
	mux.HandleFunc("DELETE /api/debts/{id}", middleware.RequireAuth(h.DeleteDebt))
	mux.HandleFunc("POST /api/debts/{id}/pay", middleware.RequireAuth(h.RecordDebtPayment))
	mux.HandleFunc("GET /api/debts/{id}/payments", middleware.RequireAuth(h.ListDebtPayments))

	// Bills (FR-062..FR-070)
	mux.HandleFunc("GET /api/bills", middleware.RequireAuth(h.ListBills))
	mux.HandleFunc("POST /api/bills", middleware.RequireAuth(h.CreateBill))
	mux.HandleFunc("PUT /api/bills/{id}", middleware.RequireAuth(h.UpdateBill))
	mux.HandleFunc("POST /api/bills/{id}/pay", middleware.RequireAuth(h.PayBill))

	// Recurring Transactions (FR-071..FR-079)
	mux.HandleFunc("GET /api/recurring", middleware.RequireAuth(h.ListRecurring))
	mux.HandleFunc("POST /api/recurring/rules", middleware.RequireAuth(h.CreateRecurringRule))
	mux.HandleFunc("PATCH /api/recurring/rules/{id}/toggle", middleware.RequireAuth(h.ToggleRecurringRule))
	mux.HandleFunc("POST /api/recurring/schedules/{id}/decide", middleware.RequireAuth(h.DecideRecurringSchedule))

	// Dashboard, Calendar, Reports, Health Score, Notifications (FR-006..014, FR-080..109)
	mux.HandleFunc("GET /api/dashboard", middleware.RequireAuth(h.GetDashboard))
	mux.HandleFunc("GET /api/calendar", middleware.RequireAuth(h.GetCalendar))
	mux.HandleFunc("GET /api/reports", middleware.RequireAuth(h.GetReports))
	mux.HandleFunc("GET /api/reports/export/pdf", middleware.RequireAuth(h.ExportReportPDF))
	mux.HandleFunc("GET /api/reports/export/excel", middleware.RequireAuth(h.ExportReportExcel))
	mux.HandleFunc("GET /api/health-score", middleware.RequireAuth(h.GetHealthScore))
	mux.HandleFunc("GET /api/notifications", middleware.RequireAuth(h.ListNotifications))
	mux.HandleFunc("POST /api/notifications/{id}/read", middleware.RequireAuth(h.MarkNotificationRead))
	mux.HandleFunc("POST /api/notifications/read-all", middleware.RequireAuth(h.MarkAllNotificationsRead))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Printf("Not Financial Advice Go API berjalan di http://localhost:%s", port)
	if err := http.ListenAndServe(":"+port, middleware.EnableCORS(mux)); err != nil {
		log.Fatalf("Server berhenti: %v", err)
	}
}
