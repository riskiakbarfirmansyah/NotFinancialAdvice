package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"notfinancialadvice/backend/internal/middleware"
)

// ==================== DEBT & RECEIVABLES (FR-054..FR-061) ====================

type DebtItem struct {
	ID              int64   `json:"id"`
	Type            string  `json:"type"` // debt (utang) or receivable (piutang)
	PersonName      string  `json:"person_name"`
	Description     string  `json:"description"`
	Amount          float64 `json:"amount"`
	PaidAmount      float64 `json:"paid_amount"`
	RemainingAmount float64 `json:"remaining_amount"`
	DueDate         string  `json:"due_date"`
	Status          string  `json:"status"` // unpaid, partial, paid
	CreatedAt       string  `json:"created_at"`
}

func (h *Handler) ListDebts(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	typeFilter := r.URL.Query().Get("type")

	query := `SELECT id, type, person_name, description, amount, paid_amount, due_date, status, created_at FROM debts WHERE user_id = ?`
	args := []interface{}{uid}
	if typeFilter == "debt" || typeFilter == "receivable" {
		query += ` AND type = ?`
		args = append(args, typeFilter)
	}
	query += ` ORDER BY CASE WHEN status = 'paid' THEN 2 ELSE 1 END, due_date ASC, id DESC`

	rows, err := h.DB.Query(query, args...)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat data utang & piutang")
		return
	}
	defer rows.Close()

	items := []DebtItem{}
	var totalDebtRem, totalRecRem float64
	for rows.Next() {
		var d DebtItem
		if err := rows.Scan(&d.ID, &d.Type, &d.PersonName, &d.Description, &d.Amount, &d.PaidAmount, &d.DueDate, &d.Status, &d.CreatedAt); err == nil {
			d.RemainingAmount = d.Amount - d.PaidAmount
			if d.RemainingAmount < 0 {
				d.RemainingAmount = 0
			}
			if d.Type == "debt" {
				totalDebtRem += d.RemainingAmount
			} else {
				totalRecRem += d.RemainingAmount
			}
			items = append(items, d)
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"debts": items,
		"summary": map[string]float64{
			"total_debt_remaining":       totalDebtRem,
			"total_receivable_remaining": totalRecRem,
		},
	})
}

func (h *Handler) CreateDebt(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Type        string  `json:"type"`
		PersonName  string  `json:"person_name"`
		Description string  `json:"description"`
		Amount      float64 `json:"amount"`
		DueDate     string  `json:"due_date"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	req.PersonName = strings.TrimSpace(req.PersonName)
	if (req.Type != "debt" && req.Type != "receivable") || req.PersonName == "" || req.Amount <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Jenis, pihak terkait, dan nominal (> 0) wajib diisi")
		return
	}

	res, err := h.DB.Exec(`
		INSERT INTO debts (user_id, type, person_name, description, amount, paid_amount, due_date, status)
		VALUES (?, ?, ?, ?, ?, 0, ?, 'unpaid')
	`, uid, req.Type, req.PersonName, strings.TrimSpace(req.Description), req.Amount, req.DueDate)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mencatat kewajiban")
		return
	}
	id, _ := res.LastInsertId()
	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"id":      id,
		"message": "Data utang/piutang berhasil disimpan",
	})
}

func (h *Handler) DeleteDebt(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	res, err := h.DB.Exec(`DELETE FROM debts WHERE id = ? AND user_id = ?`, id, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menghapus data")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		middleware.WriteError(w, http.StatusNotFound, "Data tidak ditemukan")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Data berhasil dihapus"})
}

func (h *Handler) RecordDebtPayment(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	debtID, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		WalletID    int64   `json:"wallet_id"`
		Amount      float64 `json:"amount"`
		PaymentDate string  `json:"payment_date"`
		Note        string  `json:"note"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Amount <= 0 || req.WalletID <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Rekening wajib dipilih dan nominal pembayaran harus > 0")
		return
	}
	if req.PaymentDate == "" {
		req.PaymentDate = time.Now().Format("2006-01-02")
	}

	tx, err := h.DB.Begin()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memulai transaksi")
		return
	}
	defer tx.Rollback()

	var dType, personName, status string
	var totalAmt, paidAmt float64
	err = tx.QueryRow(`SELECT type, person_name, amount, paid_amount, status FROM debts WHERE id = ? AND user_id = ?`, debtID, uid).
		Scan(&dType, &personName, &totalAmt, &paidAmt, &status)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Data utang/piutang tidak ditemukan")
		return
	}
	if status == "paid" {
		middleware.WriteError(w, http.StatusBadRequest, "Utang/piutang ini sudah berstatus lunas")
		return
	}

	remaining := totalAmt - paidAmt
	if req.Amount > remaining+0.01 {
		middleware.WriteError(w, http.StatusBadRequest, fmt.Sprintf("Nominal pembayaran melebihi sisa kewajiban (%s)", formatIDR(remaining)))
		return
	}

	// Business Rules:
	// - Pembayaran utang mengurangi saldo rekening (expense)
	// - Penerimaan piutang menambah saldo rekening (income)
	txType := "expense"
	descPrefix := "Pembayaran Utang kepada "
	if dType == "receivable" {
		txType = "income"
		descPrefix = "Penerimaan Piutang dari "
	}

	var catID sql.NullInt64
	_ = tx.QueryRow(`SELECT id FROM categories WHERE user_id = ? AND type = ? LIMIT 1`, uid, txType).Scan(&catID)
	var cPtr interface{}
	if catID.Valid {
		cPtr = catID.Int64
	}

	txRes, err := tx.Exec(`
		INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, date, description, reference_type, reference_id)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, uid, req.WalletID, cPtr, txType, req.Amount, req.PaymentDate, descPrefix+personName, dType, debtID)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mencatat transaksi pembayaran")
		return
	}
	txID, _ := txRes.LastInsertId()

	if err := applyBalanceEffect(tx, uid, txType, req.WalletID, nil, req.Amount, false); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	_, err = tx.Exec(`
		INSERT INTO debt_payments (debt_id, user_id, wallet_id, transaction_id, amount, payment_date, note)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`, debtID, uid, req.WalletID, txID, req.Amount, req.PaymentDate, strings.TrimSpace(req.Note))
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan riwayat pembayaran")
		return
	}

	newPaid := paidAmt + req.Amount
	if newPaid > totalAmt {
		newPaid = totalAmt
	}
	newStatus := "partial"
	if totalAmt-newPaid <= 0.009 {
		newPaid = totalAmt
		newStatus = "paid"
	}

	_, err = tx.Exec(`UPDATE debts SET paid_amount = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, newPaid, newStatus, debtID)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui status pembayaran")
		return
	}

	if err := tx.Commit(); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mengonfirmasi pembayaran")
		return
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"paid_amount":      newPaid,
		"remaining_amount": totalAmt - newPaid,
		"status":           newStatus,
		"message":          "Pembayaran berhasil dicatat dan saldo rekening diperbarui",
	})
}

func (h *Handler) ListDebtPayments(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	debtID, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	rows, err := h.DB.Query(`
		SELECT dp.id, dp.wallet_id, COALESCE(w.name, ''), dp.amount, dp.payment_date, dp.note
		FROM debt_payments dp
		LEFT JOIN wallets w ON dp.wallet_id = w.id
		WHERE dp.debt_id = ? AND dp.user_id = ?
		ORDER BY dp.payment_date DESC, dp.id DESC
	`, debtID, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat riwayat pembayaran")
		return
	}
	defer rows.Close()

	type PaymentRow struct {
		ID          int64   `json:"id"`
		WalletID    int64   `json:"wallet_id"`
		WalletName  string  `json:"wallet_name"`
		Amount      float64 `json:"amount"`
		PaymentDate string  `json:"payment_date"`
		Note        string  `json:"note"`
	}
	payments := []PaymentRow{}
	for rows.Next() {
		var p PaymentRow
		if err := rows.Scan(&p.ID, &p.WalletID, &p.WalletName, &p.Amount, &p.PaymentDate, &p.Note); err == nil {
			payments = append(payments, p)
		}
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{"payments": payments})
}

// ==================== BILLS MANAGEMENT (FR-062..FR-070) ====================

func (h *Handler) syncBillsAndNotifications(uid int64) {
	today := time.Now().Format("2006-01-02")
	soon := time.Now().AddDate(0, 0, 3).Format("2006-01-02")

	// Auto transition pending bills past due_date -> overdue (Business Rule)
	_, _ = h.DB.Exec(`UPDATE bills SET status = 'overdue', updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND status = 'pending' AND due_date < ?`, uid, today)

	// Notify overdue bills (FR-104)
	rows, err := h.DB.Query(`SELECT id, name, amount, due_date FROM bills WHERE user_id = ? AND status = 'overdue' AND notified_overdue = 0`, uid)
	if err == nil {
		type bInfo struct {
			id      int64
			name    string
			amount  float64
			dueDate string
		}
		var list []bInfo
		for rows.Next() {
			var b bInfo
			if rows.Scan(&b.id, &b.name, &b.amount, &b.dueDate) == nil {
				list = append(list, b)
			}
		}
		rows.Close()
		for _, b := range list {
			_, _ = h.DB.Exec(`UPDATE bills SET notified_overdue = 1 WHERE id = ?`, b.id)
			h.createNotificationOnce(uid, "bill_overdue", "Tagihan Terlambat (Overdue)", fmt.Sprintf("Tagihan \"%s\" sebesar %s telah melewati jatuh tempo (%s).", b.name, formatIDR(b.amount), b.dueDate), "/bills", fmt.Sprintf("bill_overdue_%d_%s", b.id, b.dueDate))
		}
	}

	// Notify upcoming due bills within 3 days (FR-068, FR-103)
	rows2, err2 := h.DB.Query(`SELECT id, name, amount, due_date FROM bills WHERE user_id = ? AND status = 'pending' AND due_date >= ? AND due_date <= ? AND notified_due = 0`, uid, today, soon)
	if err2 == nil {
		type bInfo struct {
			id      int64
			name    string
			amount  float64
			dueDate string
		}
		var list []bInfo
		for rows2.Next() {
			var b bInfo
			if rows2.Scan(&b.id, &b.name, &b.amount, &b.dueDate) == nil {
				list = append(list, b)
			}
		}
		rows2.Close()
		for _, b := range list {
			_, _ = h.DB.Exec(`UPDATE bills SET notified_due = 1 WHERE id = ?`, b.id)
			h.createNotificationOnce(uid, "bill_due", "Tagihan Mendekati Jatuh Tempo", fmt.Sprintf("Tagihan \"%s\" (%s) akan jatuh tempo pada %s.", b.name, formatIDR(b.amount), b.dueDate), "/bills", fmt.Sprintf("bill_due_%d_%s", b.id, b.dueDate))
		}
	}
}

type BillItem struct {
	ID           int64   `json:"id"`
	Name         string  `json:"name"`
	CategoryID   *int64  `json:"category_id"`
	CategoryName string  `json:"category_name"`
	Amount       float64 `json:"amount"`
	DueDate      string  `json:"due_date"`
	Frequency    string  `json:"frequency"`
	Status       string  `json:"status"` // pending, paid, overdue, cancelled
	Notes        string  `json:"notes"`
}

func (h *Handler) ListBills(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	h.syncBillsAndNotifications(uid)

	rows, err := h.DB.Query(`
		SELECT b.id, b.name, b.category_id, COALESCE(c.name, 'Tagihan & Utilitas'), b.amount, b.due_date, b.frequency, b.status, b.notes
		FROM bills b
		LEFT JOIN categories c ON b.category_id = c.id
		WHERE b.user_id = ?
		ORDER BY CASE b.status WHEN 'overdue' THEN 1 WHEN 'pending' THEN 2 WHEN 'paid' THEN 3 ELSE 4 END, b.due_date ASC
	`, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat daftar tagihan")
		return
	}
	defer rows.Close()

	bills := []BillItem{}
	var unpaidTotal float64
	for rows.Next() {
		var b BillItem
		var cID sql.NullInt64
		if err := rows.Scan(&b.ID, &b.Name, &cID, &b.CategoryName, &b.Amount, &b.DueDate, &b.Frequency, &b.Status, &b.Notes); err == nil {
			if cID.Valid {
				v := cID.Int64
				b.CategoryID = &v
			}
			if b.Status == "pending" || b.Status == "overdue" {
				unpaidTotal += b.Amount
			}
			bills = append(bills, b)
		}
	}

	// Also fetch recent bill payment history (FR-070)
	type BillPaymentRow struct {
		ID         int64   `json:"id"`
		BillID     int64   `json:"bill_id"`
		BillName   string  `json:"bill_name"`
		WalletName string  `json:"wallet_name"`
		Amount     float64 `json:"amount"`
		PaidDate   string  `json:"paid_date"`
		Note       string  `json:"note"`
	}
	history := []BillPaymentRow{}
	pRows, err := h.DB.Query(`
		SELECT bp.id, bp.bill_id, b.name, COALESCE(w.name, ''), bp.amount, bp.paid_date, bp.note
		FROM bill_payments bp
		JOIN bills b ON bp.bill_id = b.id
		LEFT JOIN wallets w ON bp.wallet_id = w.id
		WHERE bp.user_id = ?
		ORDER BY bp.paid_date DESC, bp.id DESC
		LIMIT 50
	`, uid)
	if err == nil {
		defer pRows.Close()
		for pRows.Next() {
			var hp BillPaymentRow
			if pRows.Scan(&hp.ID, &hp.BillID, &hp.BillName, &hp.WalletName, &hp.Amount, &hp.PaidDate, &hp.Note) == nil {
				history = append(history, hp)
			}
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"bills":        bills,
		"unpaid_total": unpaidTotal,
		"history":      history,
	})
}

func (h *Handler) CreateBill(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Name       string  `json:"name"`
		CategoryID *int64  `json:"category_id"`
		Amount     float64 `json:"amount"`
		DueDate    string  `json:"due_date"`
		Frequency  string  `json:"frequency"`
		Notes      string  `json:"notes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" || req.Amount <= 0 || req.DueDate == "" {
		middleware.WriteError(w, http.StatusBadRequest, "Nama tagihan, nominal (> 0), dan tanggal jatuh tempo wajib diisi")
		return
	}
	if req.Frequency != "once" && req.Frequency != "monthly" && req.Frequency != "yearly" {
		req.Frequency = "monthly"
	}

	status := "pending"
	if req.DueDate < time.Now().Format("2006-01-02") {
		status = "overdue"
	}
	var cPtr interface{}
	if req.CategoryID != nil && *req.CategoryID > 0 {
		cPtr = *req.CategoryID
	}

	res, err := h.DB.Exec(`
		INSERT INTO bills (user_id, name, category_id, amount, due_date, frequency, status, notes)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?)
	`, uid, req.Name, cPtr, req.Amount, req.DueDate, req.Frequency, status, strings.TrimSpace(req.Notes))
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan tagihan")
		return
	}
	id, _ := res.LastInsertId()
	h.syncBillsAndNotifications(uid)

	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"id":      id,
		"message": "Tagihan berhasil ditambahkan",
	})
}

func (h *Handler) UpdateBill(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		Name       string  `json:"name"`
		CategoryID *int64  `json:"category_id"`
		Amount     float64 `json:"amount"`
		DueDate    string  `json:"due_date"`
		Frequency  string  `json:"frequency"`
		Status     string  `json:"status"`
		Notes      string  `json:"notes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	if strings.TrimSpace(req.Name) == "" || req.Amount <= 0 || req.DueDate == "" {
		middleware.WriteError(w, http.StatusBadRequest, "Nama, nominal (> 0), dan tanggal jatuh tempo wajib valid")
		return
	}
	if req.Status != "pending" && req.Status != "paid" && req.Status != "overdue" && req.Status != "cancelled" {
		req.Status = "pending"
	}

	var cPtr interface{}
	if req.CategoryID != nil && *req.CategoryID > 0 {
		cPtr = *req.CategoryID
	}

	res, err := h.DB.Exec(`
		UPDATE bills SET name = ?, category_id = ?, amount = ?, due_date = ?, frequency = ?, status = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND user_id = ?
	`, strings.TrimSpace(req.Name), cPtr, req.Amount, req.DueDate, req.Frequency, req.Status, strings.TrimSpace(req.Notes), id, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui tagihan")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		middleware.WriteError(w, http.StatusNotFound, "Tagihan tidak ditemukan")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Informasi tagihan diperbarui"})
}

// FR-069: Mengonfirmasi pembayaran tagihan -> membuat transaksi pengeluaran & memperbarui saldo
func (h *Handler) PayBill(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	billID, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		WalletID int64  `json:"wallet_id"`
		PaidDate string `json:"paid_date"`
		Note     string `json:"note"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.WalletID <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Pilih rekening pembayaran terlebih dahulu")
		return
	}
	if req.PaidDate == "" {
		req.PaidDate = time.Now().Format("2006-01-02")
	}

	tx, err := h.DB.Begin()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memulai transaksi")
		return
	}
	defer tx.Rollback()

	var bName, bStatus, bFreq, bDue string
	var bAmt float64
	var bCat sql.NullInt64
	err = tx.QueryRow(`SELECT name, category_id, amount, due_date, frequency, status FROM bills WHERE id = ? AND user_id = ?`, billID, uid).
		Scan(&bName, &bCat, &bAmt, &bDue, &bFreq, &bStatus)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Tagihan tidak ditemukan")
		return
	}
	if bStatus == "paid" || bStatus == "cancelled" {
		middleware.WriteError(w, http.StatusBadRequest, "Tagihan ini sudah dibayar atau dibatalkan")
		return
	}

	var cPtr interface{}
	if bCat.Valid {
		cPtr = bCat.Int64
	}

	txRes, err := tx.Exec(`
		INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, date, description, reference_type, reference_id)
		VALUES (?, ?, ?, 'expense', ?, ?, ?, 'bill', ?)
	`, uid, req.WalletID, cPtr, bAmt, req.PaidDate, "Pembayaran Tagihan: "+bName, billID)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membuat transaksi pengeluaran")
		return
	}
	txID, _ := txRes.LastInsertId()

	if err := applyBalanceEffect(tx, uid, "expense", req.WalletID, nil, bAmt, false); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	_, err = tx.Exec(`
		INSERT INTO bill_payments (bill_id, user_id, wallet_id, transaction_id, amount, paid_date, note)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`, billID, uid, req.WalletID, txID, bAmt, req.PaidDate, strings.TrimSpace(req.Note))
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan riwayat pembayaran tagihan")
		return
	}

	_, err = tx.Exec(`UPDATE bills SET status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, billID)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui status tagihan")
		return
	}

	if err := tx.Commit(); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mengonfirmasi pembayaran tagihan")
		return
	}

	if bCat.Valid {
		h.checkBudgetThresholds(uid, bCat.Int64, req.PaidDate)
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Pembayaran tagihan dikonfirmasi dan transaksi pengeluaran telah dicatat"})
}

// ==================== RECURRING TRANSACTIONS (FR-071..FR-079) ====================

func advanceDate(dateStr, freq string) string {
	t, err := time.Parse("2006-01-02", dateStr)
	if err != nil {
		t = time.Now()
	}
	switch freq {
	case "daily":
		return t.AddDate(0, 0, 1).Format("2006-01-02")
	case "weekly":
		return t.AddDate(0, 0, 7).Format("2006-01-02")
	case "yearly":
		return t.AddDate(1, 0, 0).Format("2006-01-02")
	default: // monthly
		return t.AddDate(0, 1, 0).Format("2006-01-02")
	}
}

// Business Rule: Sistem hanya membuat jadwal berstatus pending_approval, BUKAN transaksi aktual
func (h *Handler) syncRecurringSchedules(uid int64) {
	today := time.Now().Format("2006-01-02")

	rows, err := h.DB.Query(`
		SELECT id, title, amount, frequency, next_run_date
		FROM recurring_rules
		WHERE user_id = ? AND is_active = 1 AND next_run_date <= ?
	`, uid, today)
	if err != nil {
		return
	}

	type rRule struct {
		id      int64
		title   string
		amount  float64
		freq    string
		nextRun string
	}
	var dueRules []rRule
	for rows.Next() {
		var r rRule
		if rows.Scan(&r.id, &r.title, &r.amount, &r.freq, &r.nextRun) == nil {
			dueRules = append(dueRules, r)
		}
	}
	rows.Close()

	for _, r := range dueRules {
		cur := r.nextRun
		safety := 0
		for cur <= today && safety < 24 {
			safety++
			res, err := h.DB.Exec(`
				INSERT OR IGNORE INTO recurring_schedules (rule_id, user_id, scheduled_date, amount, status)
				VALUES (?, ?, ?, ?, 'pending_approval')
			`, r.id, uid, cur, r.amount)
			if err == nil {
				if n, _ := res.RowsAffected(); n > 0 {
					schedID, _ := res.LastInsertId()
					h.createNotificationOnce(
						uid, "recurring_pending",
						"Jadwal Transaksi Berulang Menunggu Persetujuan",
						fmt.Sprintf("Jadwal \"%s\" (%s) tanggal %s menunggu persetujuan Anda.", r.title, formatIDR(r.amount), cur),
						"/recurring",
						fmt.Sprintf("rec_sched_%d", schedID),
					)
				}
			}
			cur = advanceDate(cur, r.freq)
		}
		_, _ = h.DB.Exec(`UPDATE recurring_rules SET next_run_date = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, cur, r.id)
	}
}

func (h *Handler) ListRecurring(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	h.syncRecurringSchedules(uid)

	type RuleItem struct {
		ID           int64   `json:"id"`
		Title        string  `json:"title"`
		Type         string  `json:"type"`
		WalletID     int64   `json:"wallet_id"`
		WalletName   string  `json:"wallet_name"`
		CategoryID   *int64  `json:"category_id"`
		CategoryName string  `json:"category_name"`
		Amount       float64 `json:"amount"`
		Frequency    string  `json:"frequency"`
		StartDate    string  `json:"start_date"`
		NextRunDate  string  `json:"next_run_date"`
		Description  string  `json:"description"`
		IsActive     bool    `json:"is_active"`
	}

	rules := []RuleItem{}
	rRows, err := h.DB.Query(`
		SELECT r.id, r.title, r.type, r.wallet_id, COALESCE(w.name, ''), r.category_id, COALESCE(c.name, 'Umum'),
		       r.amount, r.frequency, r.start_date, r.next_run_date, r.description, r.is_active
		FROM recurring_rules r
		LEFT JOIN wallets w ON r.wallet_id = w.id
		LEFT JOIN categories c ON r.category_id = c.id
		WHERE r.user_id = ?
		ORDER BY r.is_active DESC, r.id DESC
	`, uid)
	if err == nil {
		defer rRows.Close()
		for rRows.Next() {
			var rl RuleItem
			var cID sql.NullInt64
			var act int
			if rRows.Scan(&rl.ID, &rl.Title, &rl.Type, &rl.WalletID, &rl.WalletName, &cID, &rl.CategoryName, &rl.Amount, &rl.Frequency, &rl.StartDate, &rl.NextRunDate, &rl.Description, &act) == nil {
				if cID.Valid {
					v := cID.Int64
					rl.CategoryID = &v
				}
				rl.IsActive = act == 1
				rules = append(rules, rl)
			}
		}
	}

	type ScheduleItem struct {
		ID            int64   `json:"id"`
		RuleID        int64   `json:"rule_id"`
		RuleTitle     string  `json:"rule_title"`
		Type          string  `json:"type"`
		WalletName    string  `json:"wallet_name"`
		CategoryName  string  `json:"category_name"`
		ScheduledDate string  `json:"scheduled_date"`
		Amount        float64 `json:"amount"`
		Status        string  `json:"status"`
		TransactionID *int64  `json:"transaction_id"`
	}

	schedules := []ScheduleItem{}
	sRows, err := h.DB.Query(`
		SELECT s.id, s.rule_id, r.title, r.type, COALESCE(w.name, ''), COALESCE(c.name, 'Umum'),
		       s.scheduled_date, s.amount, s.status, s.transaction_id
		FROM recurring_schedules s
		JOIN recurring_rules r ON s.rule_id = r.id
		LEFT JOIN wallets w ON r.wallet_id = w.id
		LEFT JOIN categories c ON r.category_id = c.id
		WHERE s.user_id = ?
		ORDER BY CASE WHEN s.status = 'pending_approval' THEN 0 ELSE 1 END, s.scheduled_date DESC, s.id DESC
		LIMIT 100
	`, uid)
	if err == nil {
		defer sRows.Close()
		for sRows.Next() {
			var sc ScheduleItem
			var txID sql.NullInt64
			if sRows.Scan(&sc.ID, &sc.RuleID, &sc.RuleTitle, &sc.Type, &sc.WalletName, &sc.CategoryName, &sc.ScheduledDate, &sc.Amount, &sc.Status, &txID) == nil {
				if txID.Valid {
					v := txID.Int64
					sc.TransactionID = &v
				}
				schedules = append(schedules, sc)
			}
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"rules":     rules,
		"schedules": schedules,
	})
}

func (h *Handler) CreateRecurringRule(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Title       string  `json:"title"`
		Type        string  `json:"type"`
		WalletID    int64   `json:"wallet_id"`
		CategoryID  *int64  `json:"category_id"`
		Amount      float64 `json:"amount"`
		Frequency   string  `json:"frequency"`
		StartDate   string  `json:"start_date"`
		Description string  `json:"description"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	req.Title = strings.TrimSpace(req.Title)
	if req.Title == "" || (req.Type != "income" && req.Type != "expense") || req.WalletID <= 0 || req.Amount <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Nama aturan, jenis (income/expense), rekening, dan nominal (> 0) wajib diisi")
		return
	}
	if req.Frequency != "daily" && req.Frequency != "weekly" && req.Frequency != "monthly" && req.Frequency != "yearly" {
		req.Frequency = "monthly"
	}
	if req.StartDate == "" {
		req.StartDate = time.Now().Format("2006-01-02")
	}

	var cPtr interface{}
	if req.CategoryID != nil && *req.CategoryID > 0 {
		cPtr = *req.CategoryID
	}

	res, err := h.DB.Exec(`
		INSERT INTO recurring_rules (user_id, title, type, wallet_id, category_id, amount, frequency, start_date, next_run_date, description, is_active)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
	`, uid, req.Title, req.Type, req.WalletID, cPtr, req.Amount, req.Frequency, req.StartDate, req.StartDate, strings.TrimSpace(req.Description))
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan aturan transaksi berulang")
		return
	}
	ruleID, _ := res.LastInsertId()

	// If start_date is in the future, also create its first upcoming pending_approval schedule so user can see/approve or inspect it
	today := time.Now().Format("2006-01-02")
	if req.StartDate <= today {
		h.syncRecurringSchedules(uid)
	} else {
		_, _ = h.DB.Exec(`INSERT OR IGNORE INTO recurring_schedules (rule_id, user_id, scheduled_date, amount, status) VALUES (?, ?, ?, ?, 'pending_approval')`, ruleID, uid, req.StartDate, req.Amount)
		nextRun := advanceDate(req.StartDate, req.Frequency)
		_, _ = h.DB.Exec(`UPDATE recurring_rules SET next_run_date = ? WHERE id = ?`, nextRun, ruleID)
	}

	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"id":      ruleID,
		"message": "Aturan transaksi berulang dibuat. Jadwal menunggu persetujuan manual sebelum memengaruhi saldo.",
	})
}

func (h *Handler) ToggleRecurringRule(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var act int
	if err := h.DB.QueryRow(`SELECT is_active FROM recurring_rules WHERE id = ? AND user_id = ?`, id, uid).Scan(&act); err != nil {
		middleware.WriteError(w, http.StatusNotFound, "Aturan tidak ditemukan")
		return
	}
	nextAct := 0
	if act == 0 {
		nextAct = 1
	}
	_, _ = h.DB.Exec(`UPDATE recurring_rules SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, nextAct, id, uid)
	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"is_active": nextAct == 1,
		"message":   "Status aturan transaksi berulang diperbarui",
	})
}

// FR-077 & FR-078: Approve / Reject / Skip recurring schedule
func (h *Handler) DecideRecurringSchedule(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	schedID, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		Action string `json:"action"` // approve, reject, skip
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format keputusan tidak valid")
		return
	}
	if req.Action != "approve" && req.Action != "reject" && req.Action != "skip" {
		middleware.WriteError(w, http.StatusBadRequest, "Keputusan harus approve, reject, atau skip")
		return
	}

	tx, err := h.DB.Begin()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memulai transaksi")
		return
	}
	defer tx.Rollback()

	var status, schedDate, rTitle, rType, rDesc string
	var amount float64
	var walletID int64
	var catID, existingTxID sql.NullInt64

	err = tx.QueryRow(`
		SELECT s.status, s.scheduled_date, s.amount, s.transaction_id,
		       r.title, r.type, r.wallet_id, r.category_id, r.description
		FROM recurring_schedules s
		JOIN recurring_rules r ON s.rule_id = r.id
		WHERE s.id = ? AND s.user_id = ?
	`, schedID, uid).Scan(&status, &schedDate, &amount, &existingTxID, &rTitle, &rType, &walletID, &catID, &rDesc)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Jadwal transaksi berulang tidak ditemukan")
		return
	}
	// Business Rule: Setiap jadwal hanya dapat menghasilkan satu transaksi
	if status != "pending_approval" || existingTxID.Valid {
		middleware.WriteError(w, http.StatusBadRequest, "Jadwal ini sudah diproses sebelumnya")
		return
	}

	if req.Action == "approve" {
		var cPtr interface{}
		if catID.Valid {
			cPtr = catID.Int64
		}
		desc := rTitle
		if rDesc != "" {
			desc = rTitle + " — " + rDesc
		}
		txRes, err := tx.Exec(`
			INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, date, description, reference_type, reference_id)
			VALUES (?, ?, ?, ?, ?, ?, ?, 'recurring', ?)
		`, uid, walletID, cPtr, rType, amount, schedDate, desc, schedID)
		if err != nil {
			middleware.WriteError(w, http.StatusInternalServerError, "Gagal membuat transaksi aktual")
			return
		}
		newTxID, _ := txRes.LastInsertId()

		if err := applyBalanceEffect(tx, uid, rType, walletID, nil, amount, false); err != nil {
			middleware.WriteError(w, http.StatusBadRequest, err.Error())
			return
		}

		_, err = tx.Exec(`UPDATE recurring_schedules SET status = 'approved', transaction_id = ?, decided_at = CURRENT_TIMESTAMP WHERE id = ?`, newTxID, schedID)
		if err != nil {
			middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui status jadwal")
			return
		}
	} else {
		newSt := "rejected"
		if req.Action == "skip" {
			newSt = "skipped"
		}
		_, err = tx.Exec(`UPDATE recurring_schedules SET status = ?, decided_at = CURRENT_TIMESTAMP WHERE id = ?`, newSt, schedID)
		if err != nil {
			middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui status jadwal")
			return
		}
	}

	if err := tx.Commit(); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan keputusan")
		return
	}

	if req.Action == "approve" && rType == "expense" && catID.Valid {
		h.checkBudgetThresholds(uid, catID.Int64, schedDate)
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]string{
		"message": "Keputusan jadwal transaksi berulang berhasil disimpan",
	})
}
