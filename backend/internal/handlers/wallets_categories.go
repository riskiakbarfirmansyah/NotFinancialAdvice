package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"notfinancialadvice/backend/internal/middleware"
)

type Category struct {
	ID        int64  `json:"id"`
	UserID    int64  `json:"user_id"`
	Name      string `json:"name"`
	Type      string `json:"type"`
	Color     string `json:"color"`
	Icon      string `json:"icon"`
	IsDefault bool   `json:"is_default"`
}

func (h *Handler) ListCategories(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	typeFilter := r.URL.Query().Get("type")

	query := `SELECT id, user_id, name, type, color, icon, is_default FROM categories WHERE user_id = ?`
	args := []interface{}{uid}
	if typeFilter == "income" || typeFilter == "expense" {
		query += ` AND type = ?`
		args = append(args, typeFilter)
	}
	query += ` ORDER BY type ASC, name ASC`

	rows, err := h.DB.Query(query, args...)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat kategori")
		return
	}
	defer rows.Close()

	items := []Category{}
	for rows.Next() {
		var c Category
		var isDef int
		if err := rows.Scan(&c.ID, &c.UserID, &c.Name, &c.Type, &c.Color, &c.Icon, &isDef); err == nil {
			c.IsDefault = isDef == 1
			items = append(items, c)
		}
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{"categories": items})
}

func (h *Handler) CreateCategory(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Name  string `json:"name"`
		Type  string `json:"type"`
		Color string `json:"color"`
		Icon  string `json:"icon"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Data kategori tidak valid")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" || (req.Type != "income" && req.Type != "expense") {
		middleware.WriteError(w, http.StatusBadRequest, "Nama kategori dan jenis (income/expense) wajib diisi")
		return
	}
	if req.Color == "" {
		req.Color = "#10b981"
	}
	if req.Icon == "" {
		req.Icon = "tag"
	}

	res, err := h.DB.Exec(
		`INSERT INTO categories (user_id, name, type, color, icon, is_default) VALUES (?, ?, ?, ?, ?, 0)`,
		uid, req.Name, req.Type, req.Color, req.Icon,
	)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menyimpan kategori")
		return
	}
	id, _ := res.LastInsertId()
	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"category": Category{ID: id, UserID: uid, Name: req.Name, Type: req.Type, Color: req.Color, Icon: req.Icon},
	})
}

func (h *Handler) UpdateCategory(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		Name  string `json:"name"`
		Color string `json:"color"`
		Icon  string `json:"icon"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || strings.TrimSpace(req.Name) == "" {
		middleware.WriteError(w, http.StatusBadRequest, "Nama kategori wajib diisi")
		return
	}

	res, err := h.DB.Exec(
		`UPDATE categories SET name = ?, color = ?, icon = ? WHERE id = ? AND user_id = ?`,
		strings.TrimSpace(req.Name), req.Color, req.Icon, id, uid,
	)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui kategori")
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		middleware.WriteError(w, http.StatusNotFound, "Kategori tidak ditemukan")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Kategori diperbarui"})
}

func (h *Handler) DeleteCategory(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	res, err := h.DB.Exec(`DELETE FROM categories WHERE id = ? AND user_id = ?`, id, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menghapus kategori")
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		middleware.WriteError(w, http.StatusNotFound, "Kategori tidak ditemukan")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Kategori dihapus"})
}

// WALLETS (FR-025 .. FR-031)
type Wallet struct {
	ID             int64   `json:"id"`
	UserID         int64   `json:"user_id"`
	Name           string  `json:"name"`
	Type           string  `json:"type"`
	Provider       string  `json:"provider"`
	AccountNumber  string  `json:"account_number"`
	InitialBalance float64 `json:"initial_balance"`
	Balance        float64 `json:"balance"`
	Color          string  `json:"color"`
	Icon           string  `json:"icon"`
	IsActive       bool    `json:"is_active"`
	CreatedAt      string  `json:"created_at"`
}

func (h *Handler) ListWallets(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	includeInactive := r.URL.Query().Get("include_inactive") == "true"

	query := `SELECT id, user_id, name, type, provider, account_number, initial_balance, balance, color, icon, is_active, created_at FROM wallets WHERE user_id = ?`
	if !includeInactive {
		query += ` AND is_active = 1`
	}
	query += ` ORDER BY is_active DESC, id ASC`

	rows, err := h.DB.Query(query, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat daftar rekening")
		return
	}
	defer rows.Close()

	wallets := []Wallet{}
	var totalActiveBalance float64
	for rows.Next() {
		var wl Wallet
		var active int
		if err := rows.Scan(&wl.ID, &wl.UserID, &wl.Name, &wl.Type, &wl.Provider, &wl.AccountNumber, &wl.InitialBalance, &wl.Balance, &wl.Color, &wl.Icon, &active, &wl.CreatedAt); err == nil {
			wl.IsActive = active == 1
			if wl.IsActive {
				totalActiveBalance += wl.Balance
			}
			wallets = append(wallets, wl)
		}
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"wallets":              wallets,
		"total_active_balance": totalActiveBalance,
	})
}

func (h *Handler) CreateWallet(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Name           string  `json:"name"`
		Type           string  `json:"type"`
		Provider       string  `json:"provider"`
		AccountNumber  string  `json:"account_number"`
		InitialBalance float64 `json:"initial_balance"`
		Color          string  `json:"color"`
		Icon           string  `json:"icon"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data rekening tidak valid")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	if req.Name == "" || (req.Type != "bank" && req.Type != "ewallet" && req.Type != "cash") {
		middleware.WriteError(w, http.StatusBadRequest, "Nama dan tipe rekening (bank/ewallet/cash) wajib diisi")
		return
	}
	if req.Color == "" {
		req.Color = "#10b981"
	}
	if req.Icon == "" {
		req.Icon = "wallet"
	}

	res, err := h.DB.Exec(
		`INSERT INTO wallets (user_id, name, type, provider, account_number, initial_balance, balance, color, icon, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
		uid, req.Name, req.Type, strings.TrimSpace(req.Provider), strings.TrimSpace(req.AccountNumber), req.InitialBalance, req.InitialBalance, req.Color, req.Icon,
	)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal menambahkan rekening")
		return
	}
	id, _ := res.LastInsertId()
	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"wallet": Wallet{
			ID:             id,
			UserID:         uid,
			Name:           req.Name,
			Type:           req.Type,
			Provider:       req.Provider,
			AccountNumber:  req.AccountNumber,
			InitialBalance: req.InitialBalance,
			Balance:        req.InitialBalance,
			Color:          req.Color,
			Icon:           req.Icon,
			IsActive:       true,
		},
	})
}

func (h *Handler) UpdateWallet(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var req struct {
		Name          string `json:"name"`
		Type          string `json:"type"`
		Provider      string `json:"provider"`
		AccountNumber string `json:"account_number"`
		Color         string `json:"color"`
		Icon          string `json:"icon"`
		IsActive      *bool  `json:"is_active"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}

	var cur Wallet
	var activeInt int
	err := h.DB.QueryRow(`SELECT id, name, type, provider, account_number, color, icon, is_active FROM wallets WHERE id = ? AND user_id = ?`, id, uid).
		Scan(&cur.ID, &cur.Name, &cur.Type, &cur.Provider, &cur.AccountNumber, &cur.Color, &cur.Icon, &activeInt)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Rekening tidak ditemukan")
		return
	}

	if strings.TrimSpace(req.Name) != "" {
		cur.Name = strings.TrimSpace(req.Name)
	}
	if req.Type == "bank" || req.Type == "ewallet" || req.Type == "cash" {
		cur.Type = req.Type
	}
	cur.Provider = strings.TrimSpace(req.Provider)
	cur.AccountNumber = strings.TrimSpace(req.AccountNumber)
	if req.Color != "" {
		cur.Color = req.Color
	}
	if req.Icon != "" {
		cur.Icon = req.Icon
	}
	if req.IsActive != nil {
		if *req.IsActive {
			activeInt = 1
		} else {
			activeInt = 0
		}
	}

	_, err = h.DB.Exec(
		`UPDATE wallets SET name = ?, type = ?, provider = ?, account_number = ?, color = ?, icon = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`,
		cur.Name, cur.Type, cur.Provider, cur.AccountNumber, cur.Color, cur.Icon, activeInt, id, uid,
	)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui rekening")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Informasi rekening berhasil diperbarui"})
}

func (h *Handler) ToggleWalletStatus(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var activeInt int
	err := h.DB.QueryRow(`SELECT is_active FROM wallets WHERE id = ? AND user_id = ?`, id, uid).Scan(&activeInt)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Rekening tidak ditemukan")
		return
	}

	newStatus := 0
	if activeInt == 0 {
		newStatus = 1
	}
	_, err = h.DB.Exec(`UPDATE wallets SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`, newStatus, id, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mengubah status rekening")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"is_active": newStatus == 1,
		"message":   "Status rekening diperbarui",
	})
}

func (h *Handler) GetWalletMutations(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)

	var wl Wallet
	var activeInt int
	err := h.DB.QueryRow(
		`SELECT id, user_id, name, type, provider, account_number, initial_balance, balance, color, icon, is_active, created_at FROM wallets WHERE id = ? AND user_id = ?`,
		id, uid,
	).Scan(&wl.ID, &wl.UserID, &wl.Name, &wl.Type, &wl.Provider, &wl.AccountNumber, &wl.InitialBalance, &wl.Balance, &wl.Color, &wl.Icon, &activeInt, &wl.CreatedAt)
	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusNotFound, "Rekening tidak ditemukan")
		return
	}
	wl.IsActive = activeInt == 1

	rows, err := h.DB.Query(`
		SELECT t.id, t.type, t.amount, t.date, t.description, t.wallet_id, COALESCE(t.to_wallet_id, 0),
		       COALESCE(c.name, 'Transfer Antar Rekening'), COALESCE(w2.name, ''), COALESCE(w1.name, '')
		FROM transactions t
		LEFT JOIN categories c ON t.category_id = c.id
		LEFT JOIN wallets w1 ON t.wallet_id = w1.id
		LEFT JOIN wallets w2 ON t.to_wallet_id = w2.id
		WHERE t.user_id = ? AND (t.wallet_id = ? OR t.to_wallet_id = ?)
		ORDER BY t.date DESC, t.id DESC
		LIMIT 200
	`, uid, id, id)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat riwayat mutasi rekening")
		return
	}
	defer rows.Close()

	type MutationItem struct {
		ID           int64   `json:"id"`
		Type         string  `json:"type"`
		Direction    string  `json:"direction"` // credit (+) or debit (-)
		Amount       float64 `json:"amount"`
		Date         string  `json:"date"`
		Description  string  `json:"description"`
		CategoryName string  `json:"category_name"`
		Counterparty string  `json:"counterparty"`
	}

	mutations := []MutationItem{}
	for rows.Next() {
		var m MutationItem
		var wID, toWID int64
		var toWName, fromWName string
		if err := rows.Scan(&m.ID, &m.Type, &m.Amount, &m.Date, &m.Description, &wID, &toWID, &m.CategoryName, &toWName, &fromWName); err == nil {
			if m.Type == "income" {
				m.Direction = "credit"
			} else if m.Type == "expense" {
				m.Direction = "debit"
			} else if m.Type == "transfer" {
				if toWID == id {
					m.Direction = "credit"
					m.Counterparty = "Dari " + fromWName
				} else {
					m.Direction = "debit"
					m.Counterparty = "Ke " + toWName
				}
			}
			mutations = append(mutations, m)
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"wallet":    wl,
		"mutations": mutations,
	})
}
