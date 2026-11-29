package handlers

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"notfinancialadvice/backend/internal/middleware"
)

func formatIDR(val float64) string {
	neg := val < 0
	abs := int64(math.Round(math.Abs(val)))
	s := strconv.FormatInt(abs, 10)
	var out strings.Builder
	for i, r := range s {
		if i > 0 && (len(s)-i)%3 == 0 {
			out.WriteByte('.')
		}
		out.WriteRune(r)
	}
	if neg {
		return "-Rp " + out.String()
	}
	return "Rp " + out.String()
}

func (h *Handler) createNotificationOnce(uid int64, notifType, title, message, link, refKey string) {
	if refKey != "" {
		var count int
		_ = h.DB.QueryRow(`SELECT COUNT(*) FROM notifications WHERE user_id = ? AND ref_key = ?`, uid, refKey).Scan(&count)
		if count > 0 {
			return
		}
	}
	_, _ = h.DB.Exec(
		`INSERT INTO notifications (user_id, type, title, message, link, ref_key) VALUES (?, ?, ?, ?, ?, ?)`,
		uid, notifType, title, message, link, refKey,
	)
}

// Check budget usage thresholds: 70%, 90%, 100% (FR-037, FR-105)
func (h *Handler) checkBudgetThresholds(uid int64, categoryID int64, dateStr string) {
	if categoryID <= 0 || len(dateStr) < 7 {
		return
	}
	period := dateStr[:7] // YYYY-MM

	var budgetID int64
	var budgetAmt float64
	var catName string
	var n70, n90, n100 int
	err := h.DB.QueryRow(`
		SELECT b.id, b.amount, c.name, b.notified_70, b.notified_90, b.notified_100
		FROM budgets b
		JOIN categories c ON b.category_id = c.id
		WHERE b.user_id = ? AND b.category_id = ? AND b.period = ?
	`, uid, categoryID, period).Scan(&budgetID, &budgetAmt, &catName, &n70, &n90, &n100)
	if err != nil || budgetAmt <= 0 {
		return
	}

	var spent float64
	_ = h.DB.QueryRow(`
		SELECT COALESCE(SUM(amount), 0)
		FROM transactions
		WHERE user_id = ? AND category_id = ? AND type = 'expense' AND substr(date, 1, 7) = ?
	`, uid, categoryID, period).Scan(&spent)

	pct := (spent / budgetAmt) * 100.0

	if pct >= 100 && n100 == 0 {
		_, _ = h.DB.Exec(`UPDATE budgets SET notified_100 = 1, notified_90 = 1, notified_70 = 1 WHERE id = ?`, budgetID)
		h.createNotificationOnce(
			uid, "budget_warning",
			fmt.Sprintf("Anggaran %s Mencapai 100%%!", catName),
			fmt.Sprintf("Pengeluaran %s pada %s telah mencapai %s (%.1f%% dari batas %s).", catName, period, formatIDR(spent), pct, formatIDR(budgetAmt)),
			"/budgets",
			fmt.Sprintf("budget_%d_%s_100", budgetID, period),
		)
	} else if pct >= 90 && n90 == 0 {
		_, _ = h.DB.Exec(`UPDATE budgets SET notified_90 = 1, notified_70 = 1 WHERE id = ?`, budgetID)
		h.createNotificationOnce(
			uid, "budget_warning",
			fmt.Sprintf("Peringatan Anggaran %s (90%%)", catName),
			fmt.Sprintf("Penggunaan anggaran %s telah mencapai %.1f%% (%s dari %s).", catName, pct, formatIDR(spent), formatIDR(budgetAmt)),
			"/budgets",
			fmt.Sprintf("budget_%d_%s_90", budgetID, period),
		)
	} else if pct >= 70 && n70 == 0 {
		_, _ = h.DB.Exec(`UPDATE budgets SET notified_70 = 1 WHERE id = ?`, budgetID)
		h.createNotificationOnce(
			uid, "budget_warning",
			fmt.Sprintf("Peringatan Anggaran %s (70%%)", catName),
			fmt.Sprintf("Penggunaan anggaran %s telah melewati 70%% (%s dari %s).", catName, formatIDR(spent), formatIDR(budgetAmt)),
			"/budgets",
			fmt.Sprintf("budget_%d_%s_70", budgetID, period),
		)
	}
}

type TransactionItem struct {
	ID            int64   `json:"id"`
	UserID        int64   `json:"user_id"`
	WalletID      int64   `json:"wallet_id"`
	WalletName    string  `json:"wallet_name"`
	ToWalletID    *int64  `json:"to_wallet_id"`
	ToWalletName  string  `json:"to_wallet_name"`
	CategoryID    *int64  `json:"category_id"`
	CategoryName  string  `json:"category_name"`
	CategoryColor string  `json:"category_color"`
	CategoryIcon  string  `json:"category_icon"`
	Type          string  `json:"type"`
	Amount        float64 `json:"amount"`
	Date          string  `json:"date"`
	Description   string  `json:"description"`
	AttachmentURL string  `json:"attachment_url"`
	ReferenceType string  `json:"reference_type"`
	CreatedAt     string  `json:"created_at"`
}

func applyBalanceEffect(tx *sql.Tx, uid int64, txType string, walletID int64, toWalletID *int64, amount float64, reverse bool) error {
	mult := 1.0
	if reverse {
		mult = -1.0
	}

	switch txType {
	case "income":
		res, err := tx.Exec(`UPDATE wallets SET balance = balance + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, amount*mult, walletID, uid)
		if err != nil {
			return err
		}
		if n, _ := res.RowsAffected(); n == 0 {
			return fmt.Errorf("rekening tidak ditemukan")
		}
	case "expense":
		res, err := tx.Exec(`UPDATE wallets SET balance = balance - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, amount*mult, walletID, uid)
		if err != nil {
			return err
		}
		if n, _ := res.RowsAffected(); n == 0 {
			return fmt.Errorf("rekening tidak ditemukan")
		}
	case "transfer":
		if toWalletID == nil || *toWalletID <= 0 || *toWalletID == walletID {
			return fmt.Errorf("rekening tujuan transfer tidak valid")
		}
		res1, err := tx.Exec(`UPDATE wallets SET balance = balance - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, amount*mult, walletID, uid)
		if err != nil {
			return err
		}
		if n, _ := res1.RowsAffected(); n == 0 {
			return fmt.Errorf("rekening sumber tidak ditemukan")
		}
		res2, err := tx.Exec(`UPDATE wallets SET balance = balance + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, amount*mult, *toWalletID, uid)
		if err != nil {
			return err
		}
		if n, _ := res2.RowsAffected(); n == 0 {
			return fmt.Errorf("rekening tujuan tidak ditemukan")
		}
	default:
		return fmt.Errorf("jenis transaksi tidak valid")
	}
	return nil
}

func (h *Handler) ListTransactions(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	q := r.URL.Query()
	search := strings.TrimSpace(q.Get("search"))
	txType := q.Get("type")
	walletID := q.Get("wallet_id")
	catID := q.Get("category_id")
	startDate := q.Get("start_date")
	endDate := q.Get("end_date")
	limitStr := q.Get("limit")
	limit := 300
	if l, err := strconv.Atoi(limitStr); err == nil && l > 0 && l <= 1000 {
		limit = l
	}

	query := `
		SELECT t.id, t.user_id, t.wallet_id, COALESCE(w1.name, ''), t.to_wallet_id, COALESCE(w2.name, ''),
		       t.category_id, COALESCE(c.name, CASE WHEN t.type='transfer' THEN 'Transfer' ELSE 'Tanpa Kategori' END),
		       COALESCE(c.color, '#64748b'), COALESCE(c.icon, 'arrow-left-right'),
		       t.type, t.amount, t.date, t.description, t.attachment_url, t.reference_type, t.created_at
		FROM transactions t
		LEFT JOIN wallets w1 ON t.wallet_id = w1.id
		LEFT JOIN wallets w2 ON t.to_wallet_id = w2.id
		LEFT JOIN categories c ON t.category_id = c.id
		WHERE t.user_id = ?
	`
	args := []interface{}{uid}

	if search != "" {
		query += ` AND (LOWER(t.description) LIKE ? OR LOWER(COALESCE(c.name, '')) LIKE ? OR LOWER(COALESCE(w1.name, '')) LIKE ?)`
		like := "%" + strings.ToLower(search) + "%"
		args = append(args, like, like, like)
	}
	if txType == "income" || txType == "expense" || txType == "transfer" {
		query += ` AND t.type = ?`
		args = append(args, txType)
	}
	if walletID != "" {
		if wID, err := strconv.ParseInt(walletID, 10, 64); err == nil {
			query += ` AND (t.wallet_id = ? OR t.to_wallet_id = ?)`
			args = append(args, wID, wID)
		}
	}
	if catID != "" {
		if cID, err := strconv.ParseInt(catID, 10, 64); err == nil {
			query += ` AND t.category_id = ?`
			args = append(args, cID)
		}
	}
	if startDate != "" {
		query += ` AND t.date >= ?`
		args = append(args, startDate)
	}
	if endDate != "" {
		query += ` AND t.date <= ?`
		args = append(args, endDate)
	}

	query += fmt.Sprintf(` ORDER BY t.date DESC, t.id DESC LIMIT %d`, limit)

	rows, err := h.DB.Query(query, args...)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat transaksi")
		return
	}
	defer rows.Close()

	list := []TransactionItem{}
	var totalIncome, totalExpense, totalTransfer float64
	for rows.Next() {
		var item TransactionItem
		var toWID, cID sql.NullInt64
		if err := rows.Scan(
			&item.ID, &item.UserID, &item.WalletID, &item.WalletName, &toWID, &item.ToWalletName,
			&cID, &item.CategoryName, &item.CategoryColor, &item.CategoryIcon,
			&item.Type, &item.Amount, &item.Date, &item.Description, &item.AttachmentURL, &item.ReferenceType, &item.CreatedAt,
		); err == nil {
			if toWID.Valid {
				v := toWID.Int64
				item.ToWalletID = &v
			}
			if cID.Valid {
				v := cID.Int64
				item.CategoryID = &v
			}
			// Business Rule: Transfer tidak dihitung sebagai pemasukan maupun pengeluaran
			if item.Type == "income" {
				totalIncome += item.Amount
			} else if item.Type == "expense" {
				totalExpense += item.Amount
			} else if item.Type == "transfer" {
				totalTransfer += item.Amount
			}
			list = append(list, item)
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"transactions": list,
		"summary": map[string]float64{
			"total_income":   totalIncome,
			"total_expense":  totalExpense,
			"total_transfer": totalTransfer,
			"net_cashflow":   totalIncome - totalExpense,
		},
	})
}

func (h *Handler) CreateTransaction(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		WalletID      int64   `json:"wallet_id"`
		ToWalletID    *int64  `json:"to_wallet_id"`
		CategoryID    *int64  `json:"category_id"`
		Type          string  `json:"type"`
		Amount        float64 `json:"amount"`
		Date          string  `json:"date"`
		Description   string  `json:"description"`
		AttachmentURL string  `json:"attachment_url"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data transaksi tidak valid")
		return
	}

	if req.Amount <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Nominal transaksi harus lebih besar dari nol")
		return
	}
	if req.WalletID <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Rekening transaksi wajib dipilih")
		return
	}
	if req.Type != "income" && req.Type != "expense" && req.Type != "transfer" {
		middleware.WriteError(w, http.StatusBadRequest, "Jenis transaksi harus income, expense, atau transfer")
		return
	}
	if req.Type == "transfer" && (req.ToWalletID == nil || *req.ToWalletID <= 0 || *req.ToWalletID == req.WalletID) {
		middleware.WriteError(w, http.StatusBadRequest, "Pilih rekening tujuan yang berbeda untuk transfer")
		return
	}
	if req.Date == "" {
		req.Date = time.Now().Format("2006-01-02")
	}

	tx, err := h.DB.Begin()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memulai transaksi database")
		return
	}
	defer tx.Rollback()

	var toW interface{}
	if req.Type == "transfer" && req.ToWalletID != nil {
		toW = *req.ToWalletID
	}
	var cat interface{}
	if req.Type != "transfer" && req.CategoryID != nil && *req.CategoryID > 0 {
		cat = *req.CategoryID
	}

	res, err := tx.Exec(
		`INSERT INTO transactions (user_id, wallet_id, to_wallet_id, category_id, type, amount, date, description, attachment_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		uid, req.WalletID, toW, cat, req.Type, req.Amount, req.Date, strings.TrimSpace(req.Description), strings.TrimSpace(req.AttachmentURL),
	)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan transaksi")
		return
	}
	txID, _ := res.LastInsertId()

	if err := applyBalanceEffect(tx, uid, req.Type, req.WalletID, req.ToWalletID, req.Amount, false); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := tx.Commit(); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mengonfirmasi transaksi")
		return
	}

	if req.Type == "expense" && req.CategoryID != nil && *req.CategoryID > 0 {
		h.checkBudgetThresholds(uid, *req.CategoryID, req.Date)
	}

	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"id":      txID,
		"message": "Transaksi berhasil disimpan dan saldo diperbarui",
	})
}

func (h *Handler) UpdateTransaction(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		WalletID      int64   `json:"wallet_id"`
		ToWalletID    *int64  `json:"to_wallet_id"`
		CategoryID    *int64  `json:"category_id"`
		Type          string  `json:"type"`
		Amount        float64 `json:"amount"`
		Date          string  `json:"date"`
		Description   string  `json:"description"`
		AttachmentURL string  `json:"attachment_url"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	if req.Amount <= 0 || req.WalletID <= 0 {
		middleware.WriteError(w, http.StatusBadRequest, "Nominal harus > 0 dan rekening wajib dipilih")
		return
	}

	tx, err := h.DB.Begin()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memulai transaksi database")
		return
	}
	defer tx.Rollback()

	// Fetch old transaction to reverse balance
	var oldWalletID int64
	var oldToWallet sql.NullInt64
	var oldType string
	var oldAmount float64
	err = tx.QueryRow(`SELECT wallet_id, to_wallet_id, type, amount FROM transactions WHERE id = ? AND user_id = ?`, id, uid).
		Scan(&oldWalletID, &oldToWallet, &oldType, &oldAmount)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Transaksi tidak ditemukan")
		return
	}
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membaca data transaksi lama")
		return
	}

	var oldToPtr *int64
	if oldToWallet.Valid {
		v := oldToWallet.Int64
		oldToPtr = &v
	}

	if err := applyBalanceEffect(tx, uid, oldType, oldWalletID, oldToPtr, oldAmount, true); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	var toW interface{}
	if req.Type == "transfer" && req.ToWalletID != nil {
		toW = *req.ToWalletID
	}
	var cat interface{}
	if req.Type != "transfer" && req.CategoryID != nil && *req.CategoryID > 0 {
		cat = *req.CategoryID
	}

	_, err = tx.Exec(`
		UPDATE transactions
		SET wallet_id = ?, to_wallet_id = ?, category_id = ?, type = ?, amount = ?, date = ?, description = ?, attachment_url = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND user_id = ?
	`, req.WalletID, toW, cat, req.Type, req.Amount, req.Date, strings.TrimSpace(req.Description), strings.TrimSpace(req.AttachmentURL), id, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui transaksi")
		return
	}

	if err := applyBalanceEffect(tx, uid, req.Type, req.WalletID, req.ToWalletID, req.Amount, false); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := tx.Commit(); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan perubahan")
		return
	}

	if req.Type == "expense" && req.CategoryID != nil && *req.CategoryID > 0 {
		h.checkBudgetThresholds(uid, *req.CategoryID, req.Date)
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Transaksi dan saldo rekening berhasil diperbarui"})
}

func (h *Handler) DeleteTransaction(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	tx, err := h.DB.Begin()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memulai transaksi database")
		return
	}
	defer tx.Rollback()

	var oldWalletID int64
	var oldToWallet sql.NullInt64
	var oldType string
	var oldAmount float64
	err = tx.QueryRow(`SELECT wallet_id, to_wallet_id, type, amount FROM transactions WHERE id = ? AND user_id = ?`, id, uid).
		Scan(&oldWalletID, &oldToWallet, &oldType, &oldAmount)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Transaksi tidak ditemukan")
		return
	}
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membaca transaksi")
		return
	}

	var oldToPtr *int64
	if oldToWallet.Valid {
		v := oldToWallet.Int64
		oldToPtr = &v
	}

	if err := applyBalanceEffect(tx, uid, oldType, oldWalletID, oldToPtr, oldAmount, true); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	if _, err := tx.Exec(`DELETE FROM transactions WHERE id = ? AND user_id = ?`, id, uid); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menghapus transaksi")
		return
	}

	if err := tx.Commit(); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan penghapusan")
		return
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Transaksi dihapus dan saldo dikembalikan"})
}

// FR-023: Upload bukti transaksi
func (h *Handler) UploadAttachment(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Ukuran file maksimal 10MB")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "File lampiran tidak ditemukan")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))
	allowed := map[string]bool{".jpg": true, ".jpeg": true, ".png": true, ".webp": true, ".pdf": true}
	if !allowed[ext] {
		middleware.WriteError(w, http.StatusBadRequest, "Format file harus JPG, PNG, WEBP, atau PDF")
		return
	}

	if err := os.MkdirAll(h.UploadDir, 0755); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyiapkan folder lampiran")
		return
	}

	filename := fmt.Sprintf("receipt_u%d_%d%s", uid, time.Now().UnixNano(), ext)
	dstPath := filepath.Join(h.UploadDir, filename)
	dst, err := os.Create(dstPath)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan file")
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menulis file lampiran")
		return
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]string{
		"url":      "/uploads/" + filename,
		"filename": header.Filename,
	})
}
