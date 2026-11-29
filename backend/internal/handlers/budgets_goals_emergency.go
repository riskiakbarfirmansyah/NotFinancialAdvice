package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"

	"notfinancialadvice/backend/internal/middleware"
)

// ==================== BUDGET MANAGEMENT (FR-032..FR-037) ====================

type BudgetItem struct {
	ID            int64   `json:"id"`
	CategoryID    int64   `json:"category_id"`
	CategoryName  string  `json:"category_name"`
	CategoryColor string  `json:"category_color"`
	CategoryIcon  string  `json:"category_icon"`
	Period        string  `json:"period"`
	Amount        float64 `json:"amount"`
	Spent         float64 `json:"spent"`
	Remaining     float64 `json:"remaining"`
	Percentage    float64 `json:"percentage"`
	AlertLevel    string  `json:"alert_level"` // safe, warning_70, warning_90, exceeded_100
}

func (h *Handler) ListBudgets(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	period := r.URL.Query().Get("period")
	if period == "" {
		period = time.Now().Format("2006-01")
	}

	rows, err := h.DB.Query(`
		SELECT b.id, b.category_id, c.name, c.color, c.icon, b.period, b.amount,
		       COALESCE((
		           SELECT SUM(t.amount) FROM transactions t
		           WHERE t.user_id = b.user_id AND t.category_id = b.category_id
		             AND t.type = 'expense' AND substr(t.date, 1, 7) = b.period
		       ), 0) AS spent
		FROM budgets b
		JOIN categories c ON b.category_id = c.id
		WHERE b.user_id = ? AND b.period = ?
		ORDER BY b.id ASC
	`, uid, period)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat data anggaran")
		return
	}
	defer rows.Close()

	items := []BudgetItem{}
	var totalBudget, totalSpent float64
	for rows.Next() {
		var b BudgetItem
		if err := rows.Scan(&b.ID, &b.CategoryID, &b.CategoryName, &b.CategoryColor, &b.CategoryIcon, &b.Period, &b.Amount, &b.Spent); err == nil {
			b.Remaining = b.Amount - b.Spent
			if b.Amount > 0 {
				b.Percentage = math.Round((b.Spent/b.Amount)*1000) / 10
			}
			switch {
			case b.Percentage >= 100:
				b.AlertLevel = "exceeded_100"
			case b.Percentage >= 90:
				b.AlertLevel = "warning_90"
			case b.Percentage >= 70:
				b.AlertLevel = "warning_70"
			default:
				b.AlertLevel = "safe"
			}
			totalBudget += b.Amount
			totalSpent += b.Spent
			items = append(items, b)
		}
	}

	var overallPct float64
	if totalBudget > 0 {
		overallPct = math.Round((totalSpent/totalBudget)*1000) / 10
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"period":  period,
		"budgets": items,
		"summary": map[string]float64{
			"total_budget": totalBudget,
			"total_spent":  totalSpent,
			"remaining":    totalBudget - totalSpent,
			"percentage":   overallPct,
		},
	})
}

func (h *Handler) UpsertBudget(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		CategoryID int64   `json:"category_id"`
		Amount     float64 `json:"amount"`
		Period     string  `json:"period"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data anggaran tidak valid")
		return
	}
	if req.CategoryID <= 0 || req.Amount <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Kategori wajib dipilih dan nominal anggaran harus > 0")
		return
	}
	if req.Period == "" {
		req.Period = time.Now().Format("2006-01")
	}

	_, err := h.DB.Exec(`
		INSERT INTO budgets (user_id, category_id, amount, period, notified_70, notified_90, notified_100)
		VALUES (?, ?, ?, ?, 0, 0, 0)
		ON CONFLICT(user_id, category_id, period)
		DO UPDATE SET amount = excluded.amount, notified_70 = 0, notified_90 = 0, notified_100 = 0, updated_at = CURRENT_TIMESTAMP
	`, uid, req.CategoryID, req.Amount, req.Period)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan anggaran")
		return
	}

	h.checkBudgetThresholds(uid, req.CategoryID, req.Period+"-01")
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Anggaran berhasil disimpan"})
}

func (h *Handler) DeleteBudget(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	res, err := h.DB.Exec(`DELETE FROM budgets WHERE id = ? AND user_id = ?`, id, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menghapus anggaran")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		middleware.WriteError(w, http.StatusNotFound, "Anggaran tidak ditemukan")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Anggaran dihapus"})
}

// ==================== SAVINGS GOALS (FR-038..FR-046) ====================

type SavingsGoal struct {
	ID              int64   `json:"id"`
	Name            string  `json:"name"`
	TargetAmount    float64 `json:"target_amount"`
	CurrentAmount   float64 `json:"current_amount"`
	RemainingAmount float64 `json:"remaining_amount"`
	Percentage      float64 `json:"percentage"`
	Deadline        string  `json:"deadline"`
	Color           string  `json:"color"`
	Icon            string  `json:"icon"`
	Status          string  `json:"status"`
	Notes           string  `json:"notes"`
	CreatedAt       string  `json:"created_at"`
}

type ContributionItem struct {
	ID         int64   `json:"id"`
	GoalID     int64   `json:"goal_id"`
	WalletID   *int64  `json:"wallet_id"`
	WalletName string  `json:"wallet_name"`
	Amount     float64 `json:"amount"`
	Date       string  `json:"date"`
	Note       string  `json:"note"`
}

func (h *Handler) ListSavingsGoals(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	rows, err := h.DB.Query(`
		SELECT id, name, target_amount, current_amount, deadline, color, icon, status, notes, created_at
		FROM savings_goals WHERE user_id = ?
		ORDER BY CASE status WHEN 'active' THEN 1 WHEN 'completed' THEN 2 ELSE 3 END, id DESC
	`, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat target tabungan")
		return
	}
	defer rows.Close()

	goals := []SavingsGoal{}
	var totalSaved, totalTarget float64
	for rows.Next() {
		var g SavingsGoal
		if err := rows.Scan(&g.ID, &g.Name, &g.TargetAmount, &g.CurrentAmount, &g.Deadline, &g.Color, &g.Icon, &g.Status, &g.Notes, &g.CreatedAt); err == nil {
			rem := g.TargetAmount - g.CurrentAmount
			if rem < 0 {
				rem = 0
			}
			g.RemainingAmount = rem
			if g.TargetAmount > 0 {
				g.Percentage = math.Min(100, math.Round((g.CurrentAmount/g.TargetAmount)*1000)/10)
			}
			if g.Status != "cancelled" {
				totalSaved += g.CurrentAmount
				totalTarget += g.TargetAmount
			}
			goals = append(goals, g)
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"goals":        goals,
		"total_saved":  totalSaved,
		"total_target": totalTarget,
	})
}

func (h *Handler) CreateSavingsGoal(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Name         string  `json:"name"`
		TargetAmount float64 `json:"target_amount"`
		Deadline     string  `json:"deadline"`
		Color        string  `json:"color"`
		Icon         string  `json:"icon"`
		Notes        string  `json:"notes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" || req.TargetAmount <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Nama target wajib diisi dan nominal target harus lebih besar dari nol")
		return
	}
	if req.Color == "" {
		req.Color = "#10b981"
	}
	if req.Icon == "" {
		req.Icon = "piggy-bank"
	}

	res, err := h.DB.Exec(`
		INSERT INTO savings_goals (user_id, name, target_amount, current_amount, deadline, color, icon, status, notes)
		VALUES (?, ?, ?, 0, ?, ?, ?, 'active', ?)
	`, uid, req.Name, req.TargetAmount, req.Deadline, req.Color, req.Icon, strings.TrimSpace(req.Notes))
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan target tabungan")
		return
	}
	id, _ := res.LastInsertId()
	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"id":      id,
		"message": "Target tabungan berhasil dibuat",
	})
}

func (h *Handler) UpdateSavingsGoal(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		Name         string  `json:"name"`
		TargetAmount float64 `json:"target_amount"`
		Deadline     string  `json:"deadline"`
		Color        string  `json:"color"`
		Icon         string  `json:"icon"`
		Status       string  `json:"status"`
		Notes        string  `json:"notes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	if req.TargetAmount <= 0 || strings.TrimSpace(req.Name) == "" {
		middleware.WriteError(w, http.StatusBadRequest, "Nama dan nominal target (> 0) wajib diisi")
		return
	}
	if req.Status != "active" && req.Status != "completed" && req.Status != "cancelled" {
		req.Status = "active"
	}

	res, err := h.DB.Exec(`
		UPDATE savings_goals SET name = ?, target_amount = ?, deadline = ?, color = ?, icon = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND user_id = ?
	`, strings.TrimSpace(req.Name), req.TargetAmount, req.Deadline, req.Color, req.Icon, req.Status, strings.TrimSpace(req.Notes), id, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui target tabungan")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		middleware.WriteError(w, http.StatusNotFound, "Target tabungan tidak ditemukan")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Target tabungan diperbarui"})
}

func (h *Handler) AddSavingsContribution(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	goalID, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		WalletID     *int64  `json:"wallet_id"`
		DeductWallet bool    `json:"deduct_wallet"`
		Amount       float64 `json:"amount"`
		Date         string  `json:"date"`
		Note         string  `json:"note"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Amount <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Nominal kontribusi harus lebih besar dari nol")
		return
	}
	if req.Date == "" {
		req.Date = time.Now().Format("2006-01-02")
	}

	tx, err := h.DB.Begin()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memulai transaksi")
		return
	}
	defer tx.Rollback()

	var goalName, status string
	var targetAmt, currentAmt float64
	var n50, n100 int
	err = tx.QueryRow(`SELECT name, target_amount, current_amount, status, notified_50, notified_100 FROM savings_goals WHERE id = ? AND user_id = ?`, goalID, uid).
		Scan(&goalName, &targetAmt, &currentAmt, &status, &n50, &n100)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Target tabungan tidak ditemukan")
		return
	}
	if status == "cancelled" {
		middleware.WriteError(w, http.StatusBadRequest, "Target tabungan yang dibatalkan tidak dapat ditambah kontribusi")
		return
	}

	var txIDPtr interface{}
	var walletIDPtr interface{}
	if req.WalletID != nil && *req.WalletID > 0 {
		walletIDPtr = *req.WalletID
		if req.DeductWallet {
			// Deduct wallet & create expense record under Tabungan
			var catID sql.NullInt64
			_ = tx.QueryRow(`SELECT id FROM categories WHERE user_id = ? AND type = 'expense' ORDER BY CASE WHEN name LIKE '%Tabungan%' THEN 0 ELSE 1 END LIMIT 1`, uid).Scan(&catID)
			var cPtr interface{}
			if catID.Valid {
				cPtr = catID.Int64
			}
			txRes, err := tx.Exec(`
				INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, date, description, reference_type, reference_id)
				VALUES (?, ?, ?, 'expense', ?, ?, ?, 'savings_goal', ?)
			`, uid, *req.WalletID, cPtr, req.Amount, req.Date, fmt.Sprintf("Setoran Tabungan: %s", goalName), goalID)
			if err != nil {
				middleware.WriteError(w, http.StatusInternalServerError, "Gagal mencatat transaksi setoran tabungan")
				return
			}
			tid, _ := txRes.LastInsertId()
			txIDPtr = tid

			if err := applyBalanceEffect(tx, uid, "expense", *req.WalletID, nil, req.Amount, false); err != nil {
				middleware.WriteError(w, http.StatusBadRequest, err.Error())
				return
			}
		}
	}

	_, err = tx.Exec(`
		INSERT INTO savings_contributions (goal_id, user_id, wallet_id, transaction_id, amount, date, note)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`, goalID, uid, walletIDPtr, txIDPtr, req.Amount, req.Date, strings.TrimSpace(req.Note))
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mencatat kontribusi")
		return
	}

	newTotal := currentAmt + req.Amount
	newStatus := status
	if newTotal >= targetAmt {
		newStatus = "completed"
	}

	_, err = tx.Exec(`UPDATE savings_goals SET current_amount = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, newTotal, newStatus, goalID)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui saldo target")
		return
	}

	if err := tx.Commit(); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan kontribusi")
		return
	}

	// Milestone notifications (FR-107)
	pct := (newTotal / targetAmt) * 100.0
	if pct >= 100 && n100 == 0 {
		_, _ = h.DB.Exec(`UPDATE savings_goals SET notified_100 = 1, notified_50 = 1 WHERE id = ?`, goalID)
		h.createNotificationOnce(uid, "goal_milestone", "Target Tabungan Tercapai!", fmt.Sprintf("Selamat! Target tabungan \"%s\" sebesar %s telah tercapai 100%%.", goalName, formatIDR(targetAmt)), "/savings", fmt.Sprintf("goal_%d_100", goalID))
	} else if pct >= 50 && n50 == 0 {
		_, _ = h.DB.Exec(`UPDATE savings_goals SET notified_50 = 1 WHERE id = ?`, goalID)
		h.createNotificationOnce(uid, "goal_milestone", "Progress Tabungan Mencapai 50%", fmt.Sprintf("Target \"%s\" sudah terkumpul %.1f%% (%s dari %s).", goalName, pct, formatIDR(newTotal), formatIDR(targetAmt)), "/savings", fmt.Sprintf("goal_%d_50", goalID))
	}

	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"current_amount": newTotal,
		"status":         newStatus,
		"message":        "Kontribusi berhasil ditambahkan",
	})
}

func (h *Handler) ListSavingsContributions(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	goalID, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	rows, err := h.DB.Query(`
		SELECT sc.id, sc.goal_id, sc.wallet_id, COALESCE(w.name, 'Pencatatan Manual'), sc.amount, sc.date, sc.note
		FROM savings_contributions sc
		LEFT JOIN wallets w ON sc.wallet_id = w.id
		WHERE sc.goal_id = ? AND sc.user_id = ?
		ORDER BY sc.date DESC, sc.id DESC
	`, goalID, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat riwayat kontribusi")
		return
	}
	defer rows.Close()

	list := []ContributionItem{}
	for rows.Next() {
		var c ContributionItem
		var wID sql.NullInt64
		if err := rows.Scan(&c.ID, &c.GoalID, &wID, &c.WalletName, &c.Amount, &c.Date, &c.Note); err == nil {
			if wID.Valid {
				v := wID.Int64
				c.WalletID = &v
			}
			list = append(list, c)
		}
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{"contributions": list})
}

// ==================== EMERGENCY FUND (FR-047..FR-053) ====================

func (h *Handler) GetEmergencyFund(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)

	var fundID int64
	var targetAmt, initialBal, monthlyExp float64
	var targetMonths int
	var notes string

	err := h.DB.QueryRow(`
		SELECT id, target_amount, initial_balance, monthly_expense_estimate, target_months, notes
		FROM emergency_funds WHERE user_id = ?
	`, uid).Scan(&fundID, &targetAmt, &initialBal, &monthlyExp, &targetMonths, &notes)

	if err == sql.ErrNoRows {
		res, err2 := h.DB.Exec(`INSERT INTO emergency_funds (user_id, target_amount, initial_balance, monthly_expense_estimate, target_months) VALUES (?, 0, 0, 0, 6)`, uid)
		if err2 == nil {
			fundID, _ = res.LastInsertId()
			targetMonths = 6
		}
	}

	var totalDeposits, totalWithdrawals float64
	type EFEntry struct {
		ID        int64   `json:"id"`
		Type      string  `json:"type"`
		Amount    float64 `json:"amount"`
		Date      string  `json:"date"`
		Note      string  `json:"note"`
		CreatedAt string  `json:"created_at"`
	}
	entries := []EFEntry{}

	rows, err := h.DB.Query(`
		SELECT id, type, amount, date, note, created_at
		FROM emergency_fund_entries
		WHERE fund_id = ? AND user_id = ?
		ORDER BY date DESC, id DESC
	`, fundID, uid)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var e EFEntry
			if err := rows.Scan(&e.ID, &e.Type, &e.Amount, &e.Date, &e.Note, &e.CreatedAt); err == nil {
				if e.Type == "deposit" {
					totalDeposits += e.Amount
				} else {
					totalWithdrawals += e.Amount
				}
				entries = append(entries, e)
			}
		}
	}

	// Business Rule: Saldo = saldo awal + penambahan - penarikan
	currentBalance := initialBal + totalDeposits - totalWithdrawals
	if currentBalance < 0 {
		currentBalance = 0
	}
	var progress float64
	if targetAmt > 0 {
		progress = math.Min(100, math.Round((currentBalance/targetAmt)*1000)/10)
	}
	remaining := targetAmt - currentBalance
	if remaining < 0 {
		remaining = 0
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"fund": map[string]interface{}{
			"id":                       fundID,
			"target_amount":            targetAmt,
			"initial_balance":          initialBal,
			"total_deposits":           totalDeposits,
			"total_withdrawals":        totalWithdrawals,
			"current_balance":          currentBalance,
			"remaining_amount":         remaining,
			"percentage":               progress,
			"monthly_expense_estimate": monthlyExp,
			"target_months":            targetMonths,
			"notes":                    notes,
		},
		"entries": entries,
	})
}

func (h *Handler) UpdateEmergencyFundConfig(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		TargetAmount           float64 `json:"target_amount"`
		InitialBalance         float64 `json:"initial_balance"`
		MonthlyExpenseEstimate float64 `json:"monthly_expense_estimate"`
		TargetMonths           int     `json:"target_months"`
		Notes                  string  `json:"notes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	if req.TargetAmount < 0 || req.InitialBalance < 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Target dan saldo awal tidak boleh negatif")
		return
	}
	if req.TargetMonths <= 0 {
		req.TargetMonths = 6
	}

	// Ensure initial_balance change does not make current balance negative
	var fundID int64
	err := h.DB.QueryRow(`SELECT id FROM emergency_funds WHERE user_id = ?`, uid).Scan(&fundID)
	if err == sql.ErrNoRows {
		_, err = h.DB.Exec(`
			INSERT INTO emergency_funds (user_id, target_amount, initial_balance, monthly_expense_estimate, target_months, notes)
			VALUES (?, ?, ?, ?, ?, ?)
		`, uid, req.TargetAmount, req.InitialBalance, req.MonthlyExpenseEstimate, req.TargetMonths, strings.TrimSpace(req.Notes))
	} else {
		var dep, wd float64
		_ = h.DB.QueryRow(`SELECT COALESCE(SUM(CASE WHEN type='deposit' THEN amount ELSE 0 END),0), COALESCE(SUM(CASE WHEN type='withdrawal' THEN amount ELSE 0 END),0) FROM emergency_fund_entries WHERE fund_id = ?`, fundID).Scan(&dep, &wd)
		if req.InitialBalance+dep-wd < 0 {
			middleware.WriteError(w, http.StatusBadRequest, "Saldo awal terlalu rendah karena riwayat penarikan melebihi total dana")
			return
		}
		_, err = h.DB.Exec(`
			UPDATE emergency_funds
			SET target_amount = ?, initial_balance = ?, monthly_expense_estimate = ?, target_months = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
			WHERE user_id = ?
		`, req.TargetAmount, req.InitialBalance, req.MonthlyExpenseEstimate, req.TargetMonths, strings.TrimSpace(req.Notes), uid)
	}
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan pengaturan dana darurat")
		return
	}
	h.GetEmergencyFund(w, r)
}

func (h *Handler) AddEmergencyFundEntry(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Type   string  `json:"type"` // deposit or withdrawal
		Amount float64 `json:"amount"`
		Date   string  `json:"date"`
		Note   string  `json:"note"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	if (req.Type != "deposit" && req.Type != "withdrawal") || req.Amount <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Jenis mutasi (deposit/withdrawal) dan nominal (> 0) wajib valid")
		return
	}
	if req.Date == "" {
		req.Date = time.Now().Format("2006-01-02")
	}

	var fundID int64
	var initialBal float64
	err := h.DB.QueryRow(`SELECT id, initial_balance FROM emergency_funds WHERE user_id = ?`, uid).Scan(&fundID, &initialBal)
	if err == sql.ErrNoRows {
		res, _ := h.DB.Exec(`INSERT INTO emergency_funds (user_id, target_amount, initial_balance) VALUES (?, 0, 0)`, uid)
		fundID, _ = res.LastInsertId()
	}

	if req.Type == "withdrawal" {
		var dep, wd float64
		_ = h.DB.QueryRow(`
			SELECT COALESCE(SUM(CASE WHEN type='deposit' THEN amount ELSE 0 END), 0),
			       COALESCE(SUM(CASE WHEN type='withdrawal' THEN amount ELSE 0 END), 0)
			FROM emergency_fund_entries WHERE fund_id = ? AND user_id = ?
		`, fundID, uid).Scan(&dep, &wd)
		available := initialBal + dep - wd
		// Business Rule: Penarikan tidak boleh melebihi saldo tersedia
		if req.Amount > available {
			middleware.WriteError(w, http.StatusBadRequest, fmt.Sprintf("Penarikan ditolak: nominal melebihi saldo dana darurat tersedia (%s)", formatIDR(available)))
			return
		}
	}

	_, err = h.DB.Exec(`
		INSERT INTO emergency_fund_entries (fund_id, user_id, type, amount, date, note)
		VALUES (?, ?, ?, ?, ?, ?)
	`, fundID, uid, req.Type, req.Amount, req.Date, strings.TrimSpace(req.Note))
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mencatat aktivitas dana darurat")
		return
	}

	h.GetEmergencyFund(w, r)
}
