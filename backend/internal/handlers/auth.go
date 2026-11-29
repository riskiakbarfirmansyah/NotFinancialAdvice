package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
	"notfinancialadvice/backend/internal/database"
	"notfinancialadvice/backend/internal/middleware"
)

type Handler struct {
	DB        *sql.DB
	UploadDir string
}

func NewHandler(db *sql.DB, uploadDir string) *Handler {
	return &Handler{DB: db, UploadDir: uploadDir}
}

type UserResponse struct {
	ID         int64  `json:"id"`
	Name       string `json:"name"`
	Email      string `json:"email"`
	Phone      string `json:"phone"`
	Occupation string `json:"occupation"`
	Currency   string `json:"currency"`
	CreatedAt  string `json:"created_at"`
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name       string `json:"name"`
		Email      string `json:"email"`
		Password   string `json:"password"`
		Phone      string `json:"phone"`
		Occupation string `json:"occupation"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}

	req.Name = strings.TrimSpace(req.Name)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	if req.Name == "" || req.Email == "" || len(req.Password) < 6 {
		middleware.WriteError(w, http.StatusBadRequest, "Nama, email wajib diisi, dan kata sandi minimal 6 karakter")
		return
	}

	var exists int
	_ = h.DB.QueryRow(`SELECT COUNT(*) FROM users WHERE email = ?`, req.Email).Scan(&exists)
	if exists > 0 {
		middleware.WriteError(w, http.StatusConflict, "Email sudah terdaftar")
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memproses kata sandi")
		return
	}

	res, err := h.DB.Exec(
		`INSERT INTO users (name, email, password_hash, phone, occupation) VALUES (?, ?, ?, ?, ?)`,
		req.Name, req.Email, string(hash), strings.TrimSpace(req.Phone), strings.TrimSpace(req.Occupation),
	)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membuat akun")
		return
	}
	userID, _ := res.LastInsertId()

	// Seed default categories & initial cash wallet
	_ = database.SeedDefaultCategories(h.DB, userID)
	_, _ = h.DB.Exec(
		`INSERT INTO wallets (user_id, name, type, provider, initial_balance, balance, color, icon) VALUES (?, 'Dompet Tunai', 'cash', 'Tunai', 0, 0, '#10b981', 'banknote')`,
		userID,
	)

	token, err := middleware.GenerateToken(userID, req.Email)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membuat sesi")
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "nfa_token",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   7 * 24 * 3600,
	})

	middleware.WriteJSON(w, http.StatusCreated, map[string]interface{}{
		"token": token,
		"user": UserResponse{
			ID:         userID,
			Name:       req.Name,
			Email:      req.Email,
			Phone:      req.Phone,
			Occupation: req.Occupation,
			Currency:   "IDR",
			CreatedAt:  time.Now().Format(time.RFC3339),
		},
	})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))

	var u UserResponse
	var passwordHash string
	err := h.DB.QueryRow(
		`SELECT id, name, email, password_hash, phone, occupation, currency, created_at FROM users WHERE email = ?`,
		req.Email,
	).Scan(&u.ID, &u.Name, &u.Email, &passwordHash, &u.Phone, &u.Occupation, &u.Currency, &u.CreatedAt)

	if err == sql.ErrNoRows {
		middleware.WriteError(w, http.StatusUnauthorized, "Email atau kata sandi salah")
		return
	}
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memeriksa kredensial")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(req.Password)); err != nil {
		middleware.WriteError(w, http.StatusUnauthorized, "Email atau kata sandi salah")
		return
	}

	token, err := middleware.GenerateToken(u.ID, u.Email)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membuat sesi")
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     "nfa_token",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   7 * 24 * 3600,
	})

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"token": token,
		"user":  u,
	})
}

func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     "nfa_token",
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		MaxAge:   -1,
	})
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Berhasil logout"})
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var u UserResponse
	err := h.DB.QueryRow(
		`SELECT id, name, email, phone, occupation, currency, created_at FROM users WHERE id = ?`,
		uid,
	).Scan(&u.ID, &u.Name, &u.Email, &u.Phone, &u.Occupation, &u.Currency, &u.CreatedAt)
	if err != nil {
		middleware.WriteError(w, http.StatusNotFound, "Pengguna tidak ditemukan")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{"user": u})
}

func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		Name       string `json:"name"`
		Email      string `json:"email"`
		Phone      string `json:"phone"`
		Occupation string `json:"occupation"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Email = strings.ToLower(strings.TrimSpace(req.Email))
	if req.Name == "" || req.Email == "" {
		middleware.WriteError(w, http.StatusBadRequest, "Nama dan email tidak boleh kosong")
		return
	}

	var dup int
	_ = h.DB.QueryRow(`SELECT COUNT(*) FROM users WHERE email = ? AND id != ?`, req.Email, uid).Scan(&dup)
	if dup > 0 {
		middleware.WriteError(w, http.StatusConflict, "Email sudah digunakan oleh akun lain")
		return
	}

	_, err := h.DB.Exec(
		`UPDATE users SET name = ?, email = ?, phone = ?, occupation = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
		req.Name, req.Email, strings.TrimSpace(req.Phone), strings.TrimSpace(req.Occupation), uid,
	)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui profil")
		return
	}
	h.Me(w, r)
}

func (h *Handler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	var req struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Format data tidak valid")
		return
	}
	if len(req.NewPassword) < 6 {
		middleware.WriteError(w, http.StatusBadRequest, "Kata sandi baru minimal 6 karakter")
		return
	}

	var currentHash string
	if err := h.DB.QueryRow(`SELECT password_hash FROM users WHERE id = ?`, uid).Scan(&currentHash); err != nil {
		middleware.WriteError(w, http.StatusNotFound, "Pengguna tidak ditemukan")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(req.CurrentPassword)); err != nil {
		middleware.WriteError(w, http.StatusBadRequest, "Kata sandi saat ini tidak sesuai")
		return
	}

	newHash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal mengenkripsi kata sandi baru")
		return
	}

	_, err = h.DB.Exec(`UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, string(newHash), uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memperbarui kata sandi")
		return
	}
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Kata sandi berhasil diperbarui"})
}
