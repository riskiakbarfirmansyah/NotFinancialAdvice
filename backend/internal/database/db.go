package database

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"time"

	"golang.org/x/crypto/bcrypt"
	_ "modernc.org/sqlite"
)

func Connect(dbPath string) (*sql.DB, error) {
	dir := filepath.Dir(dbPath)
	if dir != "" && dir != "." {
		if err := os.MkdirAll(dir, 0755); err != nil {
			return nil, err
		}
	}

	dsn := fmt.Sprintf("file:%s?_pragma=foreign_keys(1)&_pragma=journal_mode(WAL)&_pragma=busy_timeout(5000)", dbPath)
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}
	// shortcut: single-writer SQLite in one process (~50 concurrent personal users), migrate DSN to PostgreSQL when scaling horizontally
	db.SetMaxOpenConns(1)
	if err := db.Ping(); err != nil {
		return nil, err
	}

	if err := Migrate(db); err != nil {
		return nil, err
	}
	if err := SeedDemoUser(db); err != nil {
		log.Printf("Warning seeding demo user: %v", err)
	}
	return db, nil
}

func Migrate(db *sql.DB) error {
	schema := `
	CREATE TABLE IF NOT EXISTS users (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		email TEXT NOT NULL UNIQUE,
		password_hash TEXT NOT NULL,
		phone TEXT DEFAULT '',
		occupation TEXT DEFAULT '',
		currency TEXT DEFAULT 'IDR',
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS wallets (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		name TEXT NOT NULL,
		type TEXT NOT NULL CHECK(type IN ('bank', 'ewallet', 'cash')),
		provider TEXT DEFAULT '',
		account_number TEXT DEFAULT '',
		initial_balance REAL NOT NULL DEFAULT 0,
		balance REAL NOT NULL DEFAULT 0,
		color TEXT DEFAULT '#10b981',
		icon TEXT DEFAULT 'wallet',
		is_active INTEGER NOT NULL DEFAULT 1,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS categories (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		name TEXT NOT NULL,
		type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
		color TEXT DEFAULT '#10b981',
		icon TEXT DEFAULT 'tag',
		is_default INTEGER NOT NULL DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS transactions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		wallet_id INTEGER NOT NULL,
		to_wallet_id INTEGER,
		category_id INTEGER,
		type TEXT NOT NULL CHECK(type IN ('income', 'expense', 'transfer')),
		amount REAL NOT NULL CHECK(amount > 0),
		date TEXT NOT NULL,
		description TEXT DEFAULT '',
		attachment_url TEXT DEFAULT '',
		reference_type TEXT DEFAULT '',
		reference_id INTEGER DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
		FOREIGN KEY(wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
		FOREIGN KEY(to_wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
		FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE SET NULL
	);

	CREATE TABLE IF NOT EXISTS budgets (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		category_id INTEGER NOT NULL,
		amount REAL NOT NULL CHECK(amount > 0),
		period TEXT NOT NULL, -- YYYY-MM
		notified_70 INTEGER NOT NULL DEFAULT 0,
		notified_90 INTEGER NOT NULL DEFAULT 0,
		notified_100 INTEGER NOT NULL DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(user_id, category_id, period),
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
		FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS savings_goals (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		name TEXT NOT NULL,
		target_amount REAL NOT NULL CHECK(target_amount > 0),
		current_amount REAL NOT NULL DEFAULT 0,
		deadline TEXT DEFAULT '',
		color TEXT DEFAULT '#10b981',
		icon TEXT DEFAULT 'piggy-bank',
		status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'cancelled')),
		notes TEXT DEFAULT '',
		notified_50 INTEGER NOT NULL DEFAULT 0,
		notified_100 INTEGER NOT NULL DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS savings_contributions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		goal_id INTEGER NOT NULL,
		user_id INTEGER NOT NULL,
		wallet_id INTEGER,
		transaction_id INTEGER,
		amount REAL NOT NULL CHECK(amount > 0),
		date TEXT NOT NULL,
		note TEXT DEFAULT '',
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(goal_id) REFERENCES savings_goals(id) ON DELETE CASCADE,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
		FOREIGN KEY(wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
	);

	CREATE TABLE IF NOT EXISTS emergency_funds (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL UNIQUE,
		target_amount REAL NOT NULL DEFAULT 0,
		initial_balance REAL NOT NULL DEFAULT 0,
		monthly_expense_estimate REAL NOT NULL DEFAULT 0,
		target_months INTEGER NOT NULL DEFAULT 6,
		notes TEXT DEFAULT '',
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS emergency_fund_entries (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		fund_id INTEGER NOT NULL,
		user_id INTEGER NOT NULL,
		type TEXT NOT NULL CHECK(type IN ('deposit', 'withdrawal')),
		amount REAL NOT NULL CHECK(amount > 0),
		date TEXT NOT NULL,
		note TEXT DEFAULT '',
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(fund_id) REFERENCES emergency_funds(id) ON DELETE CASCADE,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS debts (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		type TEXT NOT NULL CHECK(type IN ('debt', 'receivable')),
		person_name TEXT NOT NULL,
		description TEXT DEFAULT '',
		amount REAL NOT NULL CHECK(amount > 0),
		paid_amount REAL NOT NULL DEFAULT 0,
		due_date TEXT DEFAULT '',
		status TEXT NOT NULL DEFAULT 'unpaid' CHECK(status IN ('unpaid', 'partial', 'paid')),
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS debt_payments (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		debt_id INTEGER NOT NULL,
		user_id INTEGER NOT NULL,
		wallet_id INTEGER NOT NULL,
		transaction_id INTEGER,
		amount REAL NOT NULL CHECK(amount > 0),
		payment_date TEXT NOT NULL,
		note TEXT DEFAULT '',
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(debt_id) REFERENCES debts(id) ON DELETE CASCADE,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
		FOREIGN KEY(wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT
	);

	CREATE TABLE IF NOT EXISTS bills (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		name TEXT NOT NULL,
		category_id INTEGER,
		amount REAL NOT NULL CHECK(amount > 0),
		due_date TEXT NOT NULL,
		frequency TEXT NOT NULL DEFAULT 'monthly' CHECK(frequency IN ('once', 'monthly', 'yearly')),
		status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'paid', 'overdue', 'cancelled')),
		notes TEXT DEFAULT '',
		notified_due INTEGER NOT NULL DEFAULT 0,
		notified_overdue INTEGER NOT NULL DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
		FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE SET NULL
	);

	CREATE TABLE IF NOT EXISTS bill_payments (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		bill_id INTEGER NOT NULL,
		user_id INTEGER NOT NULL,
		wallet_id INTEGER NOT NULL,
		transaction_id INTEGER,
		amount REAL NOT NULL CHECK(amount > 0),
		paid_date TEXT NOT NULL,
		note TEXT DEFAULT '',
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(bill_id) REFERENCES bills(id) ON DELETE CASCADE,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
		FOREIGN KEY(wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT
	);

	CREATE TABLE IF NOT EXISTS recurring_rules (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		title TEXT NOT NULL,
		type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
		wallet_id INTEGER NOT NULL,
		category_id INTEGER,
		amount REAL NOT NULL CHECK(amount > 0),
		frequency TEXT NOT NULL CHECK(frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
		start_date TEXT NOT NULL,
		next_run_date TEXT NOT NULL,
		description TEXT DEFAULT '',
		is_active INTEGER NOT NULL DEFAULT 1,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
		FOREIGN KEY(wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
		FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE SET NULL
	);

	CREATE TABLE IF NOT EXISTS recurring_schedules (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		rule_id INTEGER NOT NULL,
		user_id INTEGER NOT NULL,
		scheduled_date TEXT NOT NULL,
		amount REAL NOT NULL CHECK(amount > 0),
		status TEXT NOT NULL DEFAULT 'pending_approval' CHECK(status IN ('pending_approval', 'approved', 'rejected', 'skipped')),
		transaction_id INTEGER,
		decided_at DATETIME,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(rule_id, scheduled_date),
		FOREIGN KEY(rule_id) REFERENCES recurring_rules(id) ON DELETE CASCADE,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS health_score_history (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		period TEXT NOT NULL, -- YYYY-MM
		final_score REAL NOT NULL,
		grade TEXT NOT NULL,
		details_json TEXT NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		UNIQUE(user_id, period),
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE TABLE IF NOT EXISTS notifications (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id INTEGER NOT NULL,
		type TEXT NOT NULL, -- bill_due, bill_overdue, budget_warning, recurring_pending, goal_milestone, system
		title TEXT NOT NULL,
		message TEXT NOT NULL,
		link TEXT DEFAULT '',
		ref_key TEXT DEFAULT '',
		is_read INTEGER NOT NULL DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
	);

	CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date);
	CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
	`
	_, err := db.Exec(schema)
	return err
}

func SeedDefaultCategories(db *sql.DB, userID int64) error {
	defaults := []struct {
		Name  string
		Type  string
		Color string
		Icon  string
	}{
		{"Gaji Bulanan", "income", "#10b981", "briefcase"},
		{"Bonus & THR", "income", "#059669", "gift"},
		{"Freelance & Sampingan", "income", "#14b8a6", "laptop"},
		{"Hasil Usaha / Lainnya", "income", "#0ea5e9", "trending-up"},
		{"Makanan & Minuman", "expense", "#f59e0b", "utensils"},
		{"Transportasi", "expense", "#3b82f6", "car"},
		{"Belanja Kebutuhan", "expense", "#ec4899", "shopping-bag"},
		{"Tagihan & Utilitas", "expense", "#8b5cf6", "zap"},
		{"Tempat Tinggal / Kos", "expense", "#6366f1", "home"},
		{"Hiburan & Langganan", "expense", "#f43f5e", "film"},
		{"Kesehatan", "expense", "#ef4444", "heart"},
		{"Pendidikan", "expense", "#06b6d4", "book"},
		{"Tabungan & Kewajiban", "expense", "#10b981", "shield"},
	}

	for _, c := range defaults {
		_, err := db.Exec(
			`INSERT INTO categories (user_id, name, type, color, icon, is_default) VALUES (?, ?, ?, ?, ?, 1)`,
			userID, c.Name, c.Type, c.Color, c.Icon,
		)
		if err != nil {
			return err
		}
	}
	return nil
}

func SeedDemoUser(db *sql.DB) error {
	var count int
	if err := db.QueryRow(`SELECT COUNT(*) FROM users WHERE email = 'demo@notfinancialadvice.id'`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte("Demo1234!"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	res, err := db.Exec(
		`INSERT INTO users (name, email, password_hash, phone, occupation) VALUES (?, ?, ?, ?, ?)`,
		"Budi Santoso", "demo@notfinancialadvice.id", string(hash), "0812-3456-7890", "Product Designer",
	)
	if err != nil {
		return err
	}
	uid, _ := res.LastInsertId()

	if err := SeedDefaultCategories(db, uid); err != nil {
		return err
	}

	// Fetch category IDs
	catIDs := map[string]int64{}
	rows, err := db.Query(`SELECT id, name FROM categories WHERE user_id = ?`, uid)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var id int64
			var name string
			if err := rows.Scan(&id, &name); err == nil {
				catIDs[name] = id
			}
		}
	}

	// Seed Wallets (Bank, E-Wallet, Cash)
	w1Res, _ := db.Exec(`INSERT INTO wallets (user_id, name, type, provider, account_number, initial_balance, balance, color, icon) VALUES (?, 'BCA Tahapan', 'bank', 'Bank BCA', '8290-1122-33', 12000000, 18450000, '#2563eb', 'landmark')`, uid)
	w2Res, _ := db.Exec(`INSERT INTO wallets (user_id, name, type, provider, account_number, initial_balance, balance, color, icon) VALUES (?, 'GoPay Utama', 'ewallet', 'GoPay', '081234567890', 1500000, 1125000, '#10b981', 'smartphone')`, uid)
	w3Res, _ := db.Exec(`INSERT INTO wallets (user_id, name, type, provider, account_number, initial_balance, balance, color, icon) VALUES (?, 'Dompet Tunai', 'cash', 'Tunai', '-', 750000, 580000, '#f59e0b', 'banknote')`, uid)

	w1, _ := w1Res.LastInsertId()
	w2, _ := w2Res.LastInsertId()
	w3, _ := w3Res.LastInsertId()

	now := time.Now()
	curYM := now.Format("2006-01")
	prevMonth := now.AddDate(0, -1, 0).Format("2006-01")
	prev2Month := now.AddDate(0, -2, 0).Format("2006-01")

	// Seed Historical & Current Month Transactions
	txSeeds := []struct {
		walletID int64
		toWallet *int64
		catID    int64
		txType   string
		amount   float64
		date     string
		desc     string
	}{
		{w1, nil, catIDs["Gaji Bulanan"], "income", 12500000, prev2Month + "-25", "Gaji Bulanan PT Teknologi Nusantara"},
		{w1, nil, catIDs["Tempat Tinggal / Kos"], "expense", 2500000, prev2Month + "-27", "Sewa Apartemen Studio"},
		{w2, nil, catIDs["Makanan & Minuman"], "expense", 1850000, prev2Month + "-28", "Makan harian & kopi"},
		{w1, nil, catIDs["Gaji Bulanan"], "income", 12500000, prevMonth + "-25", "Gaji Bulanan PT Teknologi Nusantara"},
		{w1, nil, catIDs["Freelance & Sampingan"], "income", 2800000, prevMonth + "-18", "Proyek UI Kit Klien Singapura"},
		{w1, nil, catIDs["Tempat Tinggal / Kos"], "expense", 2500000, prevMonth + "-03", "Sewa Apartemen Studio"},
		{w2, nil, catIDs["Makanan & Minuman"], "expense", 1950000, prevMonth + "-12", "Kuliner & belanja dapur"},
		{w2, nil, catIDs["Transportasi"], "expense", 620000, prevMonth + "-19", "MRT, KRL, dan GoRide"},
		// Current month
		{w1, nil, catIDs["Gaji Bulanan"], "income", 12500000, curYM + "-01", "Gaji Bulanan PT Teknologi Nusantara"},
		{w1, nil, catIDs["Freelance & Sampingan"], "income", 3200000, curYM + "-08", "Desain Landing Page Fintech"},
		{w1, nil, catIDs["Tempat Tinggal / Kos"], "expense", 2500000, curYM + "-02", "Sewa Apartemen Bulanan"},
		{w2, nil, catIDs["Makanan & Minuman"], "expense", 1420000, curYM + "-05", "Belanja bahan makanan mingguan & makan siang"},
		{w2, nil, catIDs["Transportasi"], "expense", 455000, curYM + "-09", "Top up KMT, MRT & ojek online"},
		{w1, nil, catIDs["Belanja Kebutuhan"], "expense", 850000, curYM + "-11", "Kebutuhan rumah tangga & skincare"},
		{w3, nil, catIDs["Makanan & Minuman"], "expense", 170000, curYM + "-14", "Sarapan pasar & jajanan sore"},
		{w1, nil, catIDs["Hiburan & Langganan"], "expense", 186000, curYM + "-15", "Langganan Spotify Duo & Netflix"},
		{w1, &w2, 0, "transfer", 1000000, curYM + "-04", "Top up saldo GoPay dari BCA"},
	}

	for _, t := range txSeeds {
		var catPtr interface{}
		if t.catID > 0 {
			catPtr = t.catID
		}
		var toPtr interface{}
		if t.toWallet != nil {
			toPtr = *t.toWallet
		}
		_, _ = db.Exec(
			`INSERT INTO transactions (user_id, wallet_id, to_wallet_id, category_id, type, amount, date, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			uid, t.walletID, toPtr, catPtr, t.txType, t.amount, t.date, t.desc,
		)
	}

	// Seed Budgets for Current Month (with realistic 70%+ usage on Makanan)
	_, _ = db.Exec(`INSERT INTO budgets (user_id, category_id, amount, period, notified_70) VALUES (?, ?, 2000000, ?, 1)`, uid, catIDs["Makanan & Minuman"], curYM)
	_, _ = db.Exec(`INSERT INTO budgets (user_id, category_id, amount, period) VALUES (?, ?, 800000, ?)`, uid, catIDs["Transportasi"], curYM)
	_, _ = db.Exec(`INSERT INTO budgets (user_id, category_id, amount, period) VALUES (?, ?, 1500000, ?)`, uid, catIDs["Belanja Kebutuhan"], curYM)
	_, _ = db.Exec(`INSERT INTO budgets (user_id, category_id, amount, period) VALUES (?, ?, 500000, ?)`, uid, catIDs["Hiburan & Langganan"], curYM)

	// Seed Savings Goals
	g1Res, err := db.Exec(`INSERT INTO savings_goals (user_id, name, target_amount, current_amount, deadline, color, icon, notes, notified_50) VALUES (?, 'MacBook Pro M4 Kerja', 24000000, 15000000, ?, '#10b981', 'laptop', 'Upgrade laptop untuk desain & coding', 1)`, uid, now.AddDate(0, 4, 0).Format("2006-01-02"))
	if err != nil {
		return err
	}
	g2Res, err := db.Exec(`INSERT INTO savings_goals (user_id, name, target_amount, current_amount, deadline, color, icon, notes, notified_50) VALUES (?, 'Liburan Jepang Musim Gugur', 30000000, 9500000, ?, '#3b82f6', 'plane', 'Tiket pesawat + JR Pass + penginapan', 0)`, uid, now.AddDate(0, 8, 0).Format("2006-01-02"))
	if err != nil {
		return err
	}
	g1, _ := g1Res.LastInsertId()
	g2, _ := g2Res.LastInsertId()
	_, _ = db.Exec(`INSERT INTO savings_contributions (goal_id, user_id, wallet_id, amount, date, note) VALUES (?, ?, ?, 10000000, ?, 'Tabungan awal dari THR')`, g1, uid, w1, prevMonth+"-10")
	_, _ = db.Exec(`INSERT INTO savings_contributions (goal_id, user_id, wallet_id, amount, date, note) VALUES (?, ?, ?, 5000000, ?, 'Alokasi gaji bulan ini')`, g1, uid, w1, curYM+"-03")
	_, _ = db.Exec(`INSERT INTO savings_contributions (goal_id, user_id, wallet_id, amount, date, note) VALUES (?, ?, ?, 9500000, ?, 'Setoran awal liburan')`, g2, uid, w1, curYM+"-06")

	// Seed Emergency Fund
	efRes, _ := db.Exec(`INSERT INTO emergency_funds (user_id, target_amount, initial_balance, monthly_expense_estimate, target_months, notes) VALUES (?, 36000000, 15000000, 6000000, 6, 'Target 6x pengeluaran rutin bulanan')`, uid)
	efID, _ := efRes.LastInsertId()
	_, _ = db.Exec(`INSERT INTO emergency_fund_entries (fund_id, user_id, type, amount, date, note) VALUES (?, ?, 'deposit', 5000000, ?, 'Tambahan dari bonus kuartal')`, efID, uid, prevMonth+"-20")
	_, _ = db.Exec(`INSERT INTO emergency_fund_entries (fund_id, user_id, type, amount, date, note) VALUES (?, ?, 'deposit', 3500000, ?, 'Setoran rutin dana darurat')`, efID, uid, curYM+"-05")
	_, _ = db.Exec(`INSERT INTO emergency_fund_entries (fund_id, user_id, type, amount, date, note) VALUES (?, ?, 'withdrawal', 1000000, ?, 'Servis mendadak AC kamar')`, efID, uid, curYM+"-10")

	// Seed Debts & Receivables
	d1Res, _ := db.Exec(`INSERT INTO debts (user_id, type, person_name, description, amount, paid_amount, due_date, status) VALUES (?, 'debt', 'Cicilan Kredivo 0% Monitor', 'Pembelian Monitor LG 4K 27 inch', 4500000, 1500000, ?, 'partial')`, uid, now.AddDate(0, 1, 5).Format("2006-01-02"))
	d2Res, _ := db.Exec(`INSERT INTO debts (user_id, type, person_name, description, amount, paid_amount, due_date, status) VALUES (?, 'receivable', 'Rizky Pratama', 'Pinjaman talangan tiket konser', 1200000, 500000, ?, 'partial')`, uid, now.AddDate(0, 0, 10).Format("2006-01-02"))
	d1, _ := d1Res.LastInsertId()
	d2, _ := d2Res.LastInsertId()
	_, _ = db.Exec(`INSERT INTO debt_payments (debt_id, user_id, wallet_id, amount, payment_date, note) VALUES (?, ?, ?, 1500000, ?, 'Angsuran ke-1 dari 3')`, d1, uid, w1, prevMonth+"-25")
	_, _ = db.Exec(`INSERT INTO debt_payments (debt_id, user_id, wallet_id, amount, payment_date, note) VALUES (?, ?, ?, 500000, ?, 'Cicilan pertama Rizky via BCA')`, d2, uid, w1, curYM+"-07")

	// Seed Bills
	dueSoon := now.AddDate(0, 0, 2).Format("2006-01-02")
	dueLater := now.AddDate(0, 0, 9).Format("2006-01-02")
	_, _ = db.Exec(`INSERT INTO bills (user_id, name, category_id, amount, due_date, frequency, status, notes) VALUES (?, 'Internet Biznet Home 100Mbps', ?, 416250, ?, 'monthly', 'pending', 'ID Pelanggan 100992831')`, uid, catIDs["Tagihan & Utilitas"], dueSoon)
	_, _ = db.Exec(`INSERT INTO bills (user_id, name, category_id, amount, due_date, frequency, status, notes) VALUES (?, 'Listrik PLN Pascabayar', ?, 520000, ?, 'monthly', 'pending', 'Meteran Apartemen')`, uid, catIDs["Tagihan & Utilitas"], dueLater)

	// Seed Recurring Rules & Pending Approval Schedule
	r1Res, _ := db.Exec(`INSERT INTO recurring_rules (user_id, title, type, wallet_id, category_id, amount, frequency, start_date, next_run_date, description, is_active) VALUES (?, 'Langganan Google One 2TB', 'expense', ?, ?, 135000, 'monthly', ?, ?, 'Cloud backup foto & dokumen kerja', 1)`,
		uid, w1, catIDs["Hiburan & Langganan"], prevMonth+"-15", now.AddDate(0, 1, 0).Format("2006-01")+"-15")
	r1, _ := r1Res.LastInsertId()
	_, _ = db.Exec(`INSERT INTO recurring_schedules (rule_id, user_id, scheduled_date, amount, status) VALUES (?, ?, ?, 135000, 'pending_approval')`,
		r1, uid, now.Format("2006-01-02"))

	// Seed Initial Notifications
	_, _ = db.Exec(`INSERT INTO notifications (user_id, type, title, message, link, ref_key) VALUES (?, 'budget_warning', 'Peringatan Anggaran 70%', 'Penggunaan anggaran Makanan & Minuman telah melewati 70% dari batas Rp 2.000.000.', '/budgets', ?)`, uid, "budget_70_seed")
	_, _ = db.Exec(`INSERT INTO notifications (user_id, type, title, message, link, ref_key) VALUES (?, 'recurring_pending', 'Transaksi Berulang Menunggu Persetujuan', 'Jadwal "Langganan Google One 2TB" sebesar Rp 135.000 menunggu persetujuan Anda.', '/recurring', ?)`, uid, "rec_seed")
	_, _ = db.Exec(`INSERT INTO notifications (user_id, type, title, message, link, ref_key) VALUES (?, 'bill_due', 'Tagihan Mendekati Jatuh Tempo', 'Tagihan Internet Biznet Home 100Mbps (Rp 416.250) jatuh tempo dalam 2 hari.', '/bills', ?)`, uid, "bill_seed")

	return nil
}
