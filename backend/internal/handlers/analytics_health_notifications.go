package handlers

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"fmt"
	"math"
	"net/http"
	"strconv"
	"time"

	"github.com/go-pdf/fpdf"
	"github.com/xuri/excelize/v2"
	"notfinancialadvice/backend/internal/middleware"
)

func resolvePeriodRange(period, startQ, endQ string) (string, string, string) {
	now := time.Now()
	switch period {
	case "last_month":
		lm := now.AddDate(0, -1, 0)
		first := time.Date(lm.Year(), lm.Month(), 1, 0, 0, 0, 0, now.Location())
		last := first.AddDate(0, 1, -1)
		return first.Format("2006-01-02"), last.Format("2006-01-02"), first.Format("2006-01")
	case "this_year":
		return fmt.Sprintf("%d-01-01", now.Year()), fmt.Sprintf("%d-12-31", now.Year()), now.Format("2006-01")
	case "custom":
		if startQ != "" && endQ != "" {
			ym := now.Format("2006-01")
			if len(startQ) >= 7 {
				ym = startQ[:7]
			}
			return startQ, endQ, ym
		}
	}
	// default: this_month
	first := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, now.Location())
	last := first.AddDate(0, 1, -1)
	return first.Format("2006-01-02"), last.Format("2006-01-02"), first.Format("2006-01")
}

// ==================== DASHBOARD (FR-006..FR-014) ====================

func (h *Handler) GetDashboard(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	h.syncBillsAndNotifications(uid)
	h.syncRecurringSchedules(uid)

	q := r.URL.Query()
	period := q.Get("period")
	if period == "" {
		period = "this_month"
	}
	startDate, endDate, budgetYM := resolvePeriodRange(period, q.Get("start_date"), q.Get("end_date"))

	// FR-006: Total saldo seluruh rekening aktif
	var totalBalance float64
	_ = h.DB.QueryRow(`SELECT COALESCE(SUM(balance), 0) FROM wallets WHERE user_id = ? AND is_active = 1`, uid).Scan(&totalBalance)

	// FR-007 & FR-008: Total pemasukan & pengeluaran pada periode (transfer dikecualikan)
	var totalIncome, totalExpense float64
	_ = h.DB.QueryRow(`
		SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0),
		       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0)
		FROM transactions
		WHERE user_id = ? AND date >= ? AND date <= ?
	`, uid, startDate, endDate).Scan(&totalIncome, &totalExpense)

	// FR-009: Ringkasan tabungan & dana darurat
	var totalSavingsGoals, totalSavingsTarget float64
	_ = h.DB.QueryRow(`SELECT COALESCE(SUM(current_amount), 0), COALESCE(SUM(target_amount), 0) FROM savings_goals WHERE user_id = ? AND status != 'cancelled'`, uid).
		Scan(&totalSavingsGoals, &totalSavingsTarget)

	var efInitial, efTarget, efDep, efWd float64
	_ = h.DB.QueryRow(`SELECT COALESCE(initial_balance, 0), COALESCE(target_amount, 0) FROM emergency_funds WHERE user_id = ?`, uid).Scan(&efInitial, &efTarget)
	_ = h.DB.QueryRow(`
		SELECT COALESCE(SUM(CASE WHEN type='deposit' THEN amount ELSE 0 END), 0),
		       COALESCE(SUM(CASE WHEN type='withdrawal' THEN amount ELSE 0 END), 0)
		FROM emergency_fund_entries WHERE user_id = ?
	`, uid).Scan(&efDep, &efWd)
	efBalance := math.Max(0, efInitial+efDep-efWd)

	// FR-010: Grafik pemasukan & pengeluaran 6 bulan terakhir
	type TrendPoint struct {
		Period  string  `json:"period"`
		Label   string  `json:"label"`
		Income  float64 `json:"income"`
		Expense float64 `json:"expense"`
	}
	monthNames := []string{"", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"}
	trend := []TrendPoint{}
	now := time.Now()
	for i := 5; i >= 0; i-- {
		m := now.AddDate(0, -i, 0)
		ym := m.Format("2006-01")
		var inc, exp float64
		_ = h.DB.QueryRow(`
			SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0),
			       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0)
			FROM transactions WHERE user_id = ? AND substr(date, 1, 7) = ?
		`, uid, ym).Scan(&inc, &exp)
		trend = append(trend, TrendPoint{
			Period:  ym,
			Label:   fmt.Sprintf("%s %d", monthNames[int(m.Month())], m.Year()%100),
			Income:  inc,
			Expense: exp,
		})
	}

	// FR-011: Transaksi terbaru
	recentTx := []TransactionItem{}
	txRows, err := h.DB.Query(`
		SELECT t.id, t.user_id, t.wallet_id, COALESCE(w1.name, ''), t.to_wallet_id, COALESCE(w2.name, ''),
		       t.category_id, COALESCE(c.name, CASE WHEN t.type='transfer' THEN 'Transfer' ELSE 'Lainnya' END),
		       COALESCE(c.color, '#64748b'), COALESCE(c.icon, 'arrow-left-right'),
		       t.type, t.amount, t.date, t.description, t.attachment_url, t.reference_type, t.created_at
		FROM transactions t
		LEFT JOIN wallets w1 ON t.wallet_id = w1.id
		LEFT JOIN wallets w2 ON t.to_wallet_id = w2.id
		LEFT JOIN categories c ON t.category_id = c.id
		WHERE t.user_id = ?
		ORDER BY t.date DESC, t.id DESC LIMIT 7
	`, uid)
	if err == nil {
		defer txRows.Close()
		for txRows.Next() {
			var it TransactionItem
			var toW, cID sql.NullInt64
			if txRows.Scan(&it.ID, &it.UserID, &it.WalletID, &it.WalletName, &toW, &it.ToWalletName, &cID, &it.CategoryName, &it.CategoryColor, &it.CategoryIcon, &it.Type, &it.Amount, &it.Date, &it.Description, &it.AttachmentURL, &it.ReferenceType, &it.CreatedAt) == nil {
				recentTx = append(recentTx, it)
			}
		}
	}

	// FR-012: Progress target tabungan
	goals := []SavingsGoal{}
	gRows, err := h.DB.Query(`SELECT id, name, target_amount, current_amount, deadline, color, icon, status, notes, created_at FROM savings_goals WHERE user_id = ? AND status != 'cancelled' ORDER BY id DESC LIMIT 4`, uid)
	if err == nil {
		defer gRows.Close()
		for gRows.Next() {
			var g SavingsGoal
			if gRows.Scan(&g.ID, &g.Name, &g.TargetAmount, &g.CurrentAmount, &g.Deadline, &g.Color, &g.Icon, &g.Status, &g.Notes, &g.CreatedAt) == nil {
				g.RemainingAmount = math.Max(0, g.TargetAmount-g.CurrentAmount)
				if g.TargetAmount > 0 {
					g.Percentage = math.Min(100, math.Round((g.CurrentAmount/g.TargetAmount)*1000)/10)
				}
				goals = append(goals, g)
			}
		}
	}

	// FR-013: Ringkasan anggaran & tagihan mendatang
	budgets := []BudgetItem{}
	bRows, err := h.DB.Query(`
		SELECT b.id, b.category_id, c.name, c.color, c.icon, b.period, b.amount,
		       COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = b.user_id AND t.category_id = b.category_id AND t.type='expense' AND substr(t.date,1,7)=b.period), 0)
		FROM budgets b JOIN categories c ON b.category_id = c.id
		WHERE b.user_id = ? AND b.period = ? LIMIT 5
	`, uid, budgetYM)
	if err == nil {
		defer bRows.Close()
		for bRows.Next() {
			var bi BudgetItem
			if bRows.Scan(&bi.ID, &bi.CategoryID, &bi.CategoryName, &bi.CategoryColor, &bi.CategoryIcon, &bi.Period, &bi.Amount, &bi.Spent) == nil {
				bi.Remaining = bi.Amount - bi.Spent
				if bi.Amount > 0 {
					bi.Percentage = math.Round((bi.Spent/bi.Amount)*1000) / 10
				}
				budgets = append(budgets, bi)
			}
		}
	}

	upcomingBills := []BillItem{}
	blRows, err := h.DB.Query(`
		SELECT b.id, b.name, b.category_id, COALESCE(c.name, 'Tagihan'), b.amount, b.due_date, b.frequency, b.status, b.notes
		FROM bills b LEFT JOIN categories c ON b.category_id = c.id
		WHERE b.user_id = ? AND b.status IN ('pending', 'overdue')
		ORDER BY b.due_date ASC LIMIT 5
	`, uid)
	if err == nil {
		defer blRows.Close()
		for blRows.Next() {
			var bl BillItem
			var cID sql.NullInt64
			if blRows.Scan(&bl.ID, &bl.Name, &cID, &bl.CategoryName, &bl.Amount, &bl.DueDate, &bl.Frequency, &bl.Status, &bl.Notes) == nil {
				upcomingBills = append(upcomingBills, bl)
			}
		}
	}

	var pendingRecurring int
	_ = h.DB.QueryRow(`SELECT COUNT(*) FROM recurring_schedules WHERE user_id = ? AND status = 'pending_approval'`, uid).Scan(&pendingRecurring)

	var unreadNotifs int
	_ = h.DB.QueryRow(`SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0`, uid).Scan(&unreadNotifs)

	scoreResult := h.computeHealthScore(uid, budgetYM)

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"period": map[string]string{
			"selected":   period,
			"start_date": startDate,
			"end_date":   endDate,
			"month_ref":  budgetYM,
		},
		"cards": map[string]float64{
			"total_balance":          totalBalance,
			"total_income":           totalIncome,
			"total_expense":          totalExpense,
			"net_cashflow":           totalIncome - totalExpense,
			"total_savings":          totalSavingsGoals,
			"total_savings_target":   totalSavingsTarget,
			"emergency_fund_balance": efBalance,
			"emergency_fund_target":  efTarget,
		},
		"cashflow_trend":          trend,
		"recent_transactions":     recentTx,
		"savings_goals":           goals,
		"budgets":                 budgets,
		"upcoming_bills":          upcomingBills,
		"pending_recurring_count": pendingRecurring,
		"unread_notifications":    unreadNotifs,
		"health_score": map[string]interface{}{
			"score": scoreResult.FinalScore,
			"grade": scoreResult.Grade,
		},
	})
}

// ==================== FINANCIAL CALENDAR (FR-080..FR-086) ====================

type CalendarEvent struct {
	ID       string  `json:"id"`
	Date     string  `json:"date"`
	Kind     string  `json:"kind"` // transaction, bill, debt, recurring, savings_deadline
	SubType  string  `json:"sub_type"`
	Title    string  `json:"title"`
	Amount   float64 `json:"amount"`
	Status   string  `json:"status"`
	Meta     string  `json:"meta"`
}

func (h *Handler) GetCalendar(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	month := r.URL.Query().Get("month")
	if len(month) != 7 {
		month = time.Now().Format("2006-01")
	}

	events := []CalendarEvent{}

	// FR-080: Transactions
	tRows, err := h.DB.Query(`
		SELECT t.id, t.date, t.type, t.amount, t.description, COALESCE(c.name, 'Transfer'), COALESCE(w.name, '')
		FROM transactions t
		LEFT JOIN categories c ON t.category_id = c.id
		LEFT JOIN wallets w ON t.wallet_id = w.id
		WHERE t.user_id = ? AND substr(t.date, 1, 7) = ?
		ORDER BY t.date ASC
	`, uid, month)
	if err == nil {
		defer tRows.Close()
		for tRows.Next() {
			var id int64
			var dt, tp, desc, catName, wName string
			var amt float64
			if tRows.Scan(&id, &dt, &tp, &amt, &desc, &catName, &wName) == nil {
				title := desc
				if title == "" {
					title = catName
				}
				events = append(events, CalendarEvent{
					ID: fmt.Sprintf("tx_%d", id), Date: dt, Kind: "transaction", SubType: tp,
					Title: title, Amount: amt, Status: "recorded", Meta: wName + " • " + catName,
				})
			}
		}
	}

	// FR-081: Bills due dates
	bRows, err := h.DB.Query(`SELECT id, due_date, name, amount, status FROM bills WHERE user_id = ? AND substr(due_date, 1, 7) = ?`, uid, month)
	if err == nil {
		defer bRows.Close()
		for bRows.Next() {
			var id int64
			var dt, name, st string
			var amt float64
			if bRows.Scan(&id, &dt, &name, &amt, &st) == nil {
				events = append(events, CalendarEvent{
					ID: fmt.Sprintf("bill_%d", id), Date: dt, Kind: "bill", SubType: st,
					Title: "Jatuh Tempo: " + name, Amount: amt, Status: st, Meta: "Tagihan",
				})
			}
		}
	}

	// FR-082: Debt / Receivable due dates
	dRows, err := h.DB.Query(`SELECT id, due_date, type, person_name, (amount - paid_amount), status FROM debts WHERE user_id = ? AND substr(due_date, 1, 7) = ?`, uid, month)
	if err == nil {
		defer dRows.Close()
		for dRows.Next() {
			var id int64
			var dt, tp, person, st string
			var rem float64
			if dRows.Scan(&id, &dt, &tp, &person, &rem, &st) == nil {
				label := "Jatuh Tempo Utang: " + person
				if tp == "receivable" {
					label = "Jatuh Tempo Piutang: " + person
				}
				events = append(events, CalendarEvent{
					ID: fmt.Sprintf("debt_%d", id), Date: dt, Kind: "debt", SubType: tp,
					Title: label, Amount: math.Max(0, rem), Status: st, Meta: "Utang & Piutang",
				})
			}
		}
	}

	// FR-083: Recurring schedules
	rRows, err := h.DB.Query(`
		SELECT s.id, s.scheduled_date, r.type, r.title, s.amount, s.status
		FROM recurring_schedules s JOIN recurring_rules r ON s.rule_id = r.id
		WHERE s.user_id = ? AND substr(s.scheduled_date, 1, 7) = ?
	`, uid, month)
	if err == nil {
		defer rRows.Close()
		for rRows.Next() {
			var id int64
			var dt, tp, title, st string
			var amt float64
			if rRows.Scan(&id, &dt, &tp, &title, &amt, &st) == nil {
				events = append(events, CalendarEvent{
					ID: fmt.Sprintf("rec_%d", id), Date: dt, Kind: "recurring", SubType: tp,
					Title: "Berulang: " + title, Amount: amt, Status: st, Meta: "Transaksi Berulang",
				})
			}
		}
	}

	// FR-084: Savings goal deadlines
	gRows, err := h.DB.Query(`SELECT id, deadline, name, target_amount, status FROM savings_goals WHERE user_id = ? AND substr(deadline, 1, 7) = ?`, uid, month)
	if err == nil {
		defer gRows.Close()
		for gRows.Next() {
			var id int64
			var dt, name, st string
			var amt float64
			if gRows.Scan(&id, &dt, &name, &amt, &st) == nil {
				events = append(events, CalendarEvent{
					ID: fmt.Sprintf("goal_%d", id), Date: dt, Kind: "savings_deadline", SubType: st,
					Title: "Target Tabungan: " + name, Amount: amt, Status: st, Meta: "Deadline Tabungan",
				})
			}
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"month":  month,
		"events": events,
	})
}

// ==================== REPORTS & EXPORT PDF/EXCEL (FR-087..FR-094) ====================

type CategoryBreakdown struct {
	CategoryID int64   `json:"category_id"`
	Name       string  `json:"name"`
	Color      string  `json:"color"`
	Type       string  `json:"type"`
	Amount     float64 `json:"amount"`
	Percentage float64 `json:"percentage"`
	Count      int     `json:"count"`
}

func (h *Handler) collectReportData(uid int64, startDate, endDate string) (float64, float64, []CategoryBreakdown, []CategoryBreakdown, []TransactionItem) {
	var totalIncome, totalExpense float64
	_ = h.DB.QueryRow(`
		SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0),
		       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0)
		FROM transactions WHERE user_id = ? AND date >= ? AND date <= ?
	`, uid, startDate, endDate).Scan(&totalIncome, &totalExpense)

	queryBreakdown := func(txType string, total float64) []CategoryBreakdown {
		list := []CategoryBreakdown{}
		rows, err := h.DB.Query(`
			SELECT COALESCE(c.id, 0), COALESCE(c.name, 'Tanpa Kategori'), COALESCE(c.color, '#10b981'),
			       SUM(t.amount), COUNT(t.id)
			FROM transactions t
			LEFT JOIN categories c ON t.category_id = c.id
			WHERE t.user_id = ? AND t.type = ? AND t.date >= ? AND t.date <= ?
			GROUP BY COALESCE(c.id, 0), COALESCE(c.name, 'Tanpa Kategori'), COALESCE(c.color, '#10b981')
			ORDER BY SUM(t.amount) DESC
		`, uid, txType, startDate, endDate)
		if err == nil {
			defer rows.Close()
			for rows.Next() {
				var cb CategoryBreakdown
				cb.Type = txType
				if rows.Scan(&cb.CategoryID, &cb.Name, &cb.Color, &cb.Amount, &cb.Count) == nil {
					if total > 0 {
						cb.Percentage = math.Round((cb.Amount/total)*1000) / 10
					}
					list = append(list, cb)
				}
			}
		}
		return list
	}

	incCats := queryBreakdown("income", totalIncome)
	expCats := queryBreakdown("expense", totalExpense)

	txList := []TransactionItem{}
	tRows, err := h.DB.Query(`
		SELECT t.id, t.user_id, t.wallet_id, COALESCE(w1.name, ''), t.to_wallet_id, COALESCE(w2.name, ''),
		       t.category_id, COALESCE(c.name, CASE WHEN t.type='transfer' THEN 'Transfer' ELSE 'Lainnya' END),
		       COALESCE(c.color, '#64748b'), COALESCE(c.icon, 'tag'),
		       t.type, t.amount, t.date, t.description, t.attachment_url, t.reference_type, t.created_at
		FROM transactions t
		LEFT JOIN wallets w1 ON t.wallet_id = w1.id
		LEFT JOIN wallets w2 ON t.to_wallet_id = w2.id
		LEFT JOIN categories c ON t.category_id = c.id
		WHERE t.user_id = ? AND t.date >= ? AND t.date <= ?
		ORDER BY t.date DESC, t.id DESC
	`, uid, startDate, endDate)
	if err == nil {
		defer tRows.Close()
		for tRows.Next() {
			var it TransactionItem
			var toW, cID sql.NullInt64
			if tRows.Scan(&it.ID, &it.UserID, &it.WalletID, &it.WalletName, &toW, &it.ToWalletName, &cID, &it.CategoryName, &it.CategoryColor, &it.CategoryIcon, &it.Type, &it.Amount, &it.Date, &it.Description, &it.AttachmentURL, &it.ReferenceType, &it.CreatedAt) == nil {
				txList = append(txList, it)
			}
		}
	}

	return totalIncome, totalExpense, incCats, expCats, txList
}

func (h *Handler) GetReports(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	q := r.URL.Query()
	period := q.Get("period")
	if period == "" {
		period = "this_month"
	}
	startDate, endDate, _ := resolvePeriodRange(period, q.Get("start_date"), q.Get("end_date"))

	totalIncome, totalExpense, incCats, expCats, txList := h.collectReportData(uid, startDate, endDate)

	// 12-month trend (FR-091)
	type MonthlyRow struct {
		Period  string  `json:"period"`
		Label   string  `json:"label"`
		Income  float64 `json:"income"`
		Expense float64 `json:"expense"`
		Net     float64 `json:"net"`
	}
	monthNames := []string{"", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"}
	monthlyTrend := []MonthlyRow{}
	now := time.Now()
	for i := 11; i >= 0; i-- {
		m := now.AddDate(0, -i, 0)
		ym := m.Format("2006-01")
		var inc, exp float64
		_ = h.DB.QueryRow(`
			SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0),
			       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0)
			FROM transactions WHERE user_id = ? AND substr(date, 1, 7) = ?
		`, uid, ym).Scan(&inc, &exp)
		monthlyTrend = append(monthlyTrend, MonthlyRow{
			Period:  ym,
			Label:   fmt.Sprintf("%s %d", monthNames[int(m.Month())], m.Year()%100),
			Income:  inc,
			Expense: exp,
			Net:     inc - exp,
		})
	}

	var savingsRate float64
	if totalIncome > 0 {
		savingsRate = math.Round(((totalIncome-totalExpense)/totalIncome)*1000) / 10
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"period": map[string]string{
			"selected":   period,
			"start_date": startDate,
			"end_date":   endDate,
		},
		"summary": map[string]float64{
			"total_income":  totalIncome,
			"total_expense": totalExpense,
			"net_cashflow":  totalIncome - totalExpense,
			"savings_rate":  savingsRate,
		},
		"income_by_category":  incCats,
		"expense_by_category": expCats,
		"monthly_trend":       monthlyTrend,
		"transactions":        txList,
	})
}

// FR-093: Download Laporan PDF
func (h *Handler) ExportReportPDF(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	q := r.URL.Query()
	startDate, endDate, _ := resolvePeriodRange(q.Get("period"), q.Get("start_date"), q.Get("end_date"))
	totalIncome, totalExpense, incCats, expCats, txList := h.collectReportData(uid, startDate, endDate)

	var userName string
	_ = h.DB.QueryRow(`SELECT name FROM users WHERE id = ?`, uid).Scan(&userName)

	pdf := fpdf.New("P", "mm", "A4", "")
	pdf.SetMargins(14, 15, 14)
	pdf.AddPage()

	// Header Banner
	pdf.SetFillColor(5, 150, 105) // Emerald-600
	pdf.Rect(14, 12, 182, 24, "F")
	pdf.SetTextColor(255, 255, 255)
	pdf.SetFont("Arial", "B", 16)
	pdf.SetXY(19, 16)
	pdf.Cell(120, 8, "NOT FINANCIAL ADVICE")
	pdf.SetFont("Arial", "", 10)
	pdf.SetXY(19, 25)
	pdf.Cell(170, 6, fmt.Sprintf("Laporan Keuangan Pribadi | Pengguna: %s | Periode: %s s/d %s", userName, startDate, endDate))

	pdf.SetTextColor(30, 41, 59)
	pdf.SetY(42)

	// Summary Table
	pdf.SetFont("Arial", "B", 11)
	pdf.Cell(182, 8, "1. Ringkasan Arus Kas")
	pdf.Ln(8)

	pdf.SetFillColor(241, 245, 249)
	pdf.SetFont("Arial", "B", 10)
	pdf.CellFormat(60, 8, "Total Pemasukan", "1", 0, "L", true, 0, "")
	pdf.CellFormat(61, 8, "Total Pengeluaran", "1", 0, "L", true, 0, "")
	pdf.CellFormat(61, 8, "Arus Kas Bersih (Selisih)", "1", 1, "L", true, 0, "")

	pdf.SetFont("Arial", "B", 11)
	pdf.CellFormat(60, 9, formatIDR(totalIncome), "1", 0, "L", false, 0, "")
	pdf.CellFormat(61, 9, formatIDR(totalExpense), "1", 0, "L", false, 0, "")
	pdf.CellFormat(61, 9, formatIDR(totalIncome-totalExpense), "1", 1, "L", false, 0, "")
	pdf.Ln(6)

	// Expense by Category
	pdf.SetFont("Arial", "B", 11)
	pdf.Cell(182, 8, "2. Rincian Pengeluaran per Kategori")
	pdf.Ln(8)
	pdf.SetFont("Arial", "B", 9)
	pdf.SetFillColor(236, 253, 245)
	pdf.CellFormat(90, 7, "Kategori", "1", 0, "L", true, 0, "")
	pdf.CellFormat(30, 7, "Transaksi", "1", 0, "C", true, 0, "")
	pdf.CellFormat(32, 7, "Porsi (%)", "1", 0, "R", true, 0, "")
	pdf.CellFormat(30, 7, "Nominal", "1", 1, "R", true, 0, "")

	pdf.SetFont("Arial", "", 9)
	if len(expCats) == 0 {
		pdf.CellFormat(182, 7, "Belum ada pengeluaran pada periode ini.", "1", 1, "C", false, 0, "")
	}
	for _, c := range expCats {
		pdf.CellFormat(90, 7, c.Name, "1", 0, "L", false, 0, "")
		pdf.CellFormat(30, 7, strconv.Itoa(c.Count), "1", 0, "C", false, 0, "")
		pdf.CellFormat(32, 7, fmt.Sprintf("%.1f%%", c.Percentage), "1", 0, "R", false, 0, "")
		pdf.CellFormat(30, 7, formatIDR(c.Amount), "1", 1, "R", false, 0, "")
	}
	pdf.Ln(5)

	// Income by Category
	if len(incCats) > 0 {
		pdf.SetFont("Arial", "B", 11)
		pdf.Cell(182, 8, "3. Rincian Pemasukan per Kategori")
		pdf.Ln(8)
		pdf.SetFont("Arial", "B", 9)
		pdf.SetFillColor(236, 253, 245)
		pdf.CellFormat(90, 7, "Kategori", "1", 0, "L", true, 0, "")
		pdf.CellFormat(30, 7, "Transaksi", "1", 0, "C", true, 0, "")
		pdf.CellFormat(32, 7, "Porsi (%)", "1", 0, "R", true, 0, "")
		pdf.CellFormat(30, 7, "Nominal", "1", 1, "R", true, 0, "")
		pdf.SetFont("Arial", "", 9)
		for _, c := range incCats {
			pdf.CellFormat(90, 7, c.Name, "1", 0, "L", false, 0, "")
			pdf.CellFormat(30, 7, strconv.Itoa(c.Count), "1", 0, "C", false, 0, "")
			pdf.CellFormat(32, 7, fmt.Sprintf("%.1f%%", c.Percentage), "1", 0, "R", false, 0, "")
			pdf.CellFormat(30, 7, formatIDR(c.Amount), "1", 1, "R", false, 0, "")
		}
		pdf.Ln(5)
	}

	// Transactions Table
	pdf.SetFont("Arial", "B", 11)
	pdf.Cell(182, 8, "4. Daftar Transaksi")
	pdf.Ln(8)
	pdf.SetFont("Arial", "B", 8)
	pdf.SetFillColor(241, 245, 249)
	pdf.CellFormat(22, 7, "Tanggal", "1", 0, "L", true, 0, "")
	pdf.CellFormat(20, 7, "Jenis", "1", 0, "C", true, 0, "")
	pdf.CellFormat(36, 7, "Kategori", "1", 0, "L", true, 0, "")
	pdf.CellFormat(34, 7, "Rekening", "1", 0, "L", true, 0, "")
	pdf.CellFormat(40, 7, "Deskripsi", "1", 0, "L", true, 0, "")
	pdf.CellFormat(30, 7, "Nominal", "1", 1, "R", true, 0, "")

	pdf.SetFont("Arial", "", 8)
	for i, t := range txList {
		if i >= 100 {
			break
		}
		desc := t.Description
		if len(desc) > 24 {
			desc = desc[:21] + "..."
		}
		cat := t.CategoryName
		if len(cat) > 20 {
			cat = cat[:17] + "..."
		}
		lbl := "Pengeluaran"
		if t.Type == "income" {
			lbl = "Pemasukan"
		} else if t.Type == "transfer" {
			lbl = "Transfer"
		}
		pdf.CellFormat(22, 6.5, t.Date, "1", 0, "L", false, 0, "")
		pdf.CellFormat(20, 6.5, lbl, "1", 0, "C", false, 0, "")
		pdf.CellFormat(36, 6.5, cat, "1", 0, "L", false, 0, "")
		pdf.CellFormat(34, 6.5, t.WalletName, "1", 0, "L", false, 0, "")
		pdf.CellFormat(40, 6.5, desc, "1", 0, "L", false, 0, "")
		pdf.CellFormat(30, 6.5, formatIDR(t.Amount), "1", 1, "R", false, 0, "")
	}

	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membuat dokumen PDF")
		return
	}

	filename := fmt.Sprintf("Laporan_NotFinancialAdvice_%s_%s.pdf", startDate, endDate)
	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s\"", filename))
	_, _ = w.Write(buf.Bytes())
}

// FR-094: Download Laporan Excel (.xlsx)
func (h *Handler) ExportReportExcel(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	q := r.URL.Query()
	startDate, endDate, _ := resolvePeriodRange(q.Get("period"), q.Get("start_date"), q.Get("end_date"))
	totalIncome, totalExpense, incCats, expCats, txList := h.collectReportData(uid, startDate, endDate)

	f := excelize.NewFile()
	defer f.Close()

	// Sheet 1: Ringkasan
	sheet1 := "Ringkasan"
	f.SetSheetName("Sheet1", sheet1)
	_ = f.SetCellValue(sheet1, "A1", "NOT FINANCIAL ADVICE — LAPORAN KEUANGAN PRIBADI")
	_ = f.SetCellValue(sheet1, "A2", fmt.Sprintf("Periode: %s s/d %s", startDate, endDate))
	_ = f.SetCellValue(sheet1, "A4", "Komponen")
	_ = f.SetCellValue(sheet1, "B4", "Nominal (IDR)")
	_ = f.SetCellValue(sheet1, "A5", "Total Pemasukan")
	_ = f.SetCellValue(sheet1, "B5", totalIncome)
	_ = f.SetCellValue(sheet1, "A6", "Total Pengeluaran")
	_ = f.SetCellValue(sheet1, "B6", totalExpense)
	_ = f.SetCellValue(sheet1, "A7", "Arus Kas Bersih")
	_ = f.SetCellValue(sheet1, "B7", totalIncome-totalExpense)
	_ = f.SetColWidth(sheet1, "A", "B", 28)

	// Sheet 2: Per Kategori
	sheet2 := "Per Kategori"
	_, _ = f.NewSheet(sheet2)
	_ = f.SetCellValue(sheet2, "A1", "Jenis")
	_ = f.SetCellValue(sheet2, "B1", "Kategori")
	_ = f.SetCellValue(sheet2, "C1", "Jumlah Transaksi")
	_ = f.SetCellValue(sheet2, "D1", "Nominal (IDR)")
	_ = f.SetCellValue(sheet2, "E1", "Persentase (%)")
	rowIdx := 2
	for _, c := range incCats {
		_ = f.SetCellValue(sheet2, fmt.Sprintf("A%d", rowIdx), "Pemasukan")
		_ = f.SetCellValue(sheet2, fmt.Sprintf("B%d", rowIdx), c.Name)
		_ = f.SetCellValue(sheet2, fmt.Sprintf("C%d", rowIdx), c.Count)
		_ = f.SetCellValue(sheet2, fmt.Sprintf("D%d", rowIdx), c.Amount)
		_ = f.SetCellValue(sheet2, fmt.Sprintf("E%d", rowIdx), c.Percentage)
		rowIdx++
	}
	for _, c := range expCats {
		_ = f.SetCellValue(sheet2, fmt.Sprintf("A%d", rowIdx), "Pengeluaran")
		_ = f.SetCellValue(sheet2, fmt.Sprintf("B%d", rowIdx), c.Name)
		_ = f.SetCellValue(sheet2, fmt.Sprintf("C%d", rowIdx), c.Count)
		_ = f.SetCellValue(sheet2, fmt.Sprintf("D%d", rowIdx), c.Amount)
		_ = f.SetCellValue(sheet2, fmt.Sprintf("E%d", rowIdx), c.Percentage)
		rowIdx++
	}
	_ = f.SetColWidth(sheet2, "A", "E", 22)

	// Sheet 3: Daftar Transaksi
	sheet3 := "Transaksi"
	_, _ = f.NewSheet(sheet3)
	headers := []string{"Tanggal", "Jenis", "Kategori", "Rekening Sumber", "Rekening Tujuan", "Deskripsi", "Nominal (IDR)"}
	for i, hd := range headers {
		col, _ := excelize.ColumnNumberToName(i + 1)
		_ = f.SetCellValue(sheet3, col+"1", hd)
	}
	for idx, t := range txList {
		rNum := idx + 2
		_ = f.SetCellValue(sheet3, fmt.Sprintf("A%d", rNum), t.Date)
		_ = f.SetCellValue(sheet3, fmt.Sprintf("B%d", rNum), t.Type)
		_ = f.SetCellValue(sheet3, fmt.Sprintf("C%d", rNum), t.CategoryName)
		_ = f.SetCellValue(sheet3, fmt.Sprintf("D%d", rNum), t.WalletName)
		_ = f.SetCellValue(sheet3, fmt.Sprintf("E%d", rNum), t.ToWalletName)
		_ = f.SetCellValue(sheet3, fmt.Sprintf("F%d", rNum), t.Description)
		_ = f.SetCellValue(sheet3, fmt.Sprintf("G%d", rNum), t.Amount)
	}
	_ = f.SetColWidth(sheet3, "A", "G", 22)

	buf, err := f.WriteToBuffer()
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal membuat file Excel")
		return
	}

	filename := fmt.Sprintf("Laporan_NotFinancialAdvice_%s_%s.xlsx", startDate, endDate)
	w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	w.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=\"%s\"", filename))
	_, _ = w.Write(buf.Bytes())
}

// ==================== FINANCIAL HEALTH SCORE (FR-095..FR-102) ====================

type HealthIndicator struct {
	Key              string  `json:"key"`
	Name             string  `json:"name"`
	BaseWeight       float64 `json:"base_weight"`
	NormalizedWeight float64 `json:"normalized_weight"`
	Scorable         bool    `json:"scorable"`
	StatusText       string  `json:"status_text"`
	RawScore         float64 `json:"raw_score"`
	WeightedScore    float64 `json:"weighted_score"`
	MetricSummary    string  `json:"metric_summary"`
	FormulaDetail    string  `json:"formula_detail"`
}

type HealthScoreResult struct {
	Period          string            `json:"period"`
	FinalScore      float64           `json:"final_score"`
	Grade           string            `json:"grade"`
	HasSufficient   bool              `json:"has_sufficient_data"`
	NormalizedNote  string            `json:"normalized_note"`
	Indicators      []HealthIndicator `json:"indicators"`
	Recommendations []string          `json:"recommendations"`
}

func gradeFromScore(score float64, hasData bool) string {
	if !hasData {
		return "Belum Dapat Dinilai"
	}
	switch {
	case score >= 85:
		return "Sangat Sehat"
	case score >= 70:
		return "Sehat"
	case score >= 55:
		return "Cukup Sehat"
	case score >= 40:
		return "Perlu Perhatian"
	default:
		return "Kritis"
	}
}

func (h *Handler) computeHealthScore(uid int64, period string) HealthScoreResult {
	if len(period) != 7 {
		period = time.Now().Format("2006-01")
	}

	var inc, exp float64
	var txCount, activeDays int
	_ = h.DB.QueryRow(`
		SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END), 0),
		       COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END), 0),
		       COUNT(*),
		       COUNT(DISTINCT date)
		FROM transactions
		WHERE user_id = ? AND substr(date, 1, 7) = ?
	`, uid, period).Scan(&inc, &exp, &txCount, &activeDays)

	// 1. Rasio Tabungan (25%)
	indSavings := HealthIndicator{
		Key:        "savings_ratio",
		Name:       "Rasio Tabungan",
		BaseWeight: 25,
	}
	if inc <= 0 {
		indSavings.Scorable = false
		indSavings.StatusText = "Belum dapat dinilai"
		indSavings.MetricSummary = "Belum ada pencatatan pemasukan pada periode ini"
		indSavings.FormulaDetail = "Membutuhkan data pemasukan > Rp 0 untuk menghitung rasio (Pemasukan - Pengeluaran) / Pemasukan."
	} else {
		indSavings.Scorable = true
		savingsRatio := ((inc - exp) / inc) * 100.0
		// Ideal >= 20% savings ratio -> 100 pts; 0% -> 25 pts; negative -> 0 pts
		var sc float64
		if savingsRatio >= 20 {
			sc = math.Min(100, 85+((savingsRatio-20)/15)*15)
		} else if savingsRatio >= 0 {
			sc = 25 + (savingsRatio/20)*60
		} else {
			sc = math.Max(0, 25+savingsRatio) // drops toward 0 if deficit
		}
		indSavings.RawScore = math.Round(sc*10) / 10
		indSavings.StatusText = "Dinilai"
		indSavings.MetricSummary = fmt.Sprintf("Rasio surplus/tabungan %.1f%% (%s dari %s)", savingsRatio, formatIDR(inc-exp), formatIDR(inc))
		indSavings.FormulaDetail = "Rasio = (Pemasukan - Pengeluaran) / Pemasukan. Target sehat >= 20% mendapatkan skor optimal (85-100)."
	}

	// 2. Kesiapan Dana Darurat (25%)
	indEmergency := HealthIndicator{
		Key:        "emergency_fund",
		Name:       "Kesiapan Dana Darurat",
		BaseWeight: 25,
	}
	var efTarget, efInit float64
	errEF := h.DB.QueryRow(`SELECT target_amount, initial_balance FROM emergency_funds WHERE user_id = ?`, uid).Scan(&efTarget, &efInit)
	var efDep, efWd float64
	_ = h.DB.QueryRow(`
		SELECT COALESCE(SUM(CASE WHEN type='deposit' THEN amount ELSE 0 END), 0),
		       COALESCE(SUM(CASE WHEN type='withdrawal' THEN amount ELSE 0 END), 0)
		FROM emergency_fund_entries WHERE user_id = ? AND substr(date, 1, 7) <= ?
	`, uid, period).Scan(&efDep, &efWd)
	efBal := math.Max(0, efInit+efDep-efWd)

	if errEF != nil || (efTarget <= 0 && efBal <= 0) {
		indEmergency.Scorable = false
		indEmergency.StatusText = "Belum dapat dinilai"
		indEmergency.MetricSummary = "Target dan saldo dana darurat belum diatur"
		indEmergency.FormulaDetail = "Atur target dana darurat pada menu Dana Darurat untuk mengaktifkan penilaian ini."
	} else {
		effectiveTarget := efTarget
		if effectiveTarget <= 0 && exp > 0 {
			effectiveTarget = exp * 6
		}
		if effectiveTarget <= 0 {
			indEmergency.Scorable = false
			indEmergency.StatusText = "Belum dapat dinilai"
			indEmergency.MetricSummary = "Target dana darurat belum ditentukan"
			indEmergency.FormulaDetail = "Tentukan nominal target dana darurat > Rp 0."
		} else {
			indEmergency.Scorable = true
			pct := (efBal / effectiveTarget) * 100.0
			indEmergency.RawScore = math.Min(100, math.Round(pct*10)/10)
			indEmergency.StatusText = "Dinilai"
			indEmergency.MetricSummary = fmt.Sprintf("Terkumpul %s dari target %s (%.1f%%)", formatIDR(efBal), formatIDR(effectiveTarget), pct)
			indEmergency.FormulaDetail = "Skor = min(100, (Saldo Dana Darurat / Target Dana Darurat) x 100)."
		}
	}

	// 3. Pengendalian Pengeluaran / Budgeting (20%)
	indExpenseCtrl := HealthIndicator{
		Key:        "expense_control",
		Name:       "Pengendalian Pengeluaran",
		BaseWeight: 20,
	}
	var budgetTotal, budgetedSpent float64
	var budgetCount, overBudgetCount int
	bRows, errB := h.DB.Query(`
		SELECT b.amount,
		       COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.user_id = b.user_id AND t.category_id = b.category_id AND t.type='expense' AND substr(t.date,1,7)=b.period), 0)
		FROM budgets b WHERE b.user_id = ? AND b.period = ?
	`, uid, period)
	if errB == nil {
		for bRows.Next() {
			var bAmt, bSp float64
			if bRows.Scan(&bAmt, &bSp) == nil {
				budgetCount++
				budgetTotal += bAmt
				budgetedSpent += bSp
				if bSp > bAmt {
					overBudgetCount++
				}
			}
		}
		bRows.Close()
	}

	if budgetCount > 0 && budgetTotal > 0 {
		indExpenseCtrl.Scorable = true
		utilRatio := (budgetedSpent / budgetTotal) * 100.0
		var sc float64
		if utilRatio <= 85 {
			sc = 100 - (utilRatio * 0.12) // 90..100
		} else if utilRatio <= 100 {
			sc = 90 - ((utilRatio - 85) * 1.3) // 70..90
		} else {
			sc = math.Max(0, 70-((utilRatio-100)*1.5))
		}
		// Penalty per category exceeding 100%
		if overBudgetCount > 0 {
			sc = math.Max(0, sc-float64(overBudgetCount)*8)
		}
		indExpenseCtrl.RawScore = math.Round(sc*10) / 10
		indExpenseCtrl.StatusText = "Dinilai"
		indExpenseCtrl.MetricSummary = fmt.Sprintf("Realisasi anggaran %.1f%% (%s dari %s, %d/%d kategori aman)", utilRatio, formatIDR(budgetedSpent), formatIDR(budgetTotal), budgetCount-overBudgetCount, budgetCount)
		indExpenseCtrl.FormulaDetail = "Dihitung dari persentase kepatuhan realisasi terhadap batas anggaran kategori periode berjalan."
	} else if inc > 0 && exp > 0 {
		indExpenseCtrl.Scorable = true
		expRatio := (exp / inc) * 100.0
		var sc float64
		if expRatio <= 70 {
			sc = 92
		} else if expRatio <= 90 {
			sc = 75 - ((expRatio - 70) * 1.2)
		} else {
			sc = math.Max(10, 50-((expRatio-90)*1.5))
		}
		indExpenseCtrl.RawScore = math.Round(sc*10) / 10
		indExpenseCtrl.StatusText = "Dinilai (Tanpa Budget Kategori)"
		indExpenseCtrl.MetricSummary = fmt.Sprintf("Pengeluaran %.1f%% dari pemasukan (belum ada anggaran per kategori)", expRatio)
		indExpenseCtrl.FormulaDetail = "Dievaluasi dari rasio pengeluaran terhadap pemasukan karena anggaran kategori belum dibuat pada periode ini."
	} else {
		indExpenseCtrl.Scorable = false
		indExpenseCtrl.StatusText = "Belum dapat dinilai"
		indExpenseCtrl.MetricSummary = "Belum ada anggaran maupun aktivitas pengeluaran"
		indExpenseCtrl.FormulaDetail = "Buat anggaran bulanan pada menu Budgeting untuk mengukur pengendalian pengeluaran."
	}

	// 4. Rasio Utang (20%)
	indDebt := HealthIndicator{
		Key:        "debt_ratio",
		Name:       "Rasio Utang",
		BaseWeight: 20,
	}
	var unpaidDebt, debtPaidInPeriod, liquidBalance float64
	_ = h.DB.QueryRow(`SELECT COALESCE(SUM(amount - paid_amount), 0) FROM debts WHERE user_id = ? AND type = 'debt' AND status != 'paid'`, uid).Scan(&unpaidDebt)
	_ = h.DB.QueryRow(`SELECT COALESCE(SUM(dp.amount), 0) FROM debt_payments dp JOIN debts d ON dp.debt_id = d.id WHERE dp.user_id = ? AND d.type = 'debt' AND substr(dp.payment_date, 1, 7) = ?`, uid, period).Scan(&debtPaidInPeriod)
	_ = h.DB.QueryRow(`SELECT COALESCE(SUM(balance), 0) FROM wallets WHERE user_id = ? AND is_active = 1`, uid).Scan(&liquidBalance)

	if inc <= 0 && liquidBalance <= 0 && unpaidDebt <= 0 && txCount == 0 {
		indDebt.Scorable = false
		indDebt.StatusText = "Belum dapat dinilai"
		indDebt.MetricSummary = "Data finansial belum mencukupi untuk evaluasi kewajiban"
		indDebt.FormulaDetail = "Membutuhkan data pemasukan atau saldo aset likuid."
	} else {
		indDebt.Scorable = true
		if unpaidDebt <= 0 && debtPaidInPeriod <= 0 {
			indDebt.RawScore = 100
			indDebt.StatusText = "Dinilai"
			indDebt.MetricSummary = "Rp 0 utang aktif (bebas kewajiban utang)"
			indDebt.FormulaDetail = "Tanpa utang aktif memberikan skor penuh 100 poin."
		} else {
			capacity := inc
			if capacity <= 0 {
				capacity = math.Max(1, liquidBalance)
			}
			// Estimate monthly debt burden as max(debtPaidInPeriod, unpaidDebt / 6) / capacity
			monthlyBurden := math.Max(debtPaidInPeriod, unpaidDebt/6.0)
			dti := (monthlyBurden / capacity) * 100.0
			var sc float64
			switch {
			case dti <= 15:
				sc = 100 - (dti * 0.8) // 88..100
			case dti <= 30:
				sc = 88 - ((dti - 15) * 1.4) // 67..88
			case dti <= 50:
				sc = 67 - ((dti - 30) * 1.6) // 35..67
			default:
				sc = math.Max(0, 35-((dti-50)*0.9))
			}
			indDebt.RawScore = math.Round(sc*10) / 10
			indDebt.StatusText = "Dinilai"
			indDebt.MetricSummary = fmt.Sprintf("Sisa utang %s (estimasi beban cicilan %.1f%% terhadap kapasitas bulanan)", formatIDR(unpaidDebt), dti)
			indDebt.FormulaDetail = "Beban utang ideal < 30% dari pemasukan bulanan (Debt-to-Income Ratio)."
		}
	}

	// 5. Konsistensi Pencatatan (10%)
	indConsistency := HealthIndicator{
		Key:        "recording_consistency",
		Name:       "Konsistensi Pencatatan",
		BaseWeight: 10,
	}
	if txCount == 0 && budgetCount == 0 && efBal == 0 {
		indConsistency.Scorable = false
		indConsistency.StatusText = "Belum dapat dinilai"
		indConsistency.MetricSummary = "Belum ada transaksi tercatat pada periode ini"
		indConsistency.FormulaDetail = "Diukur dari jumlah hari aktif pencatatan transaksi dalam satu bulan."
	} else {
		indConsistency.Scorable = true
		targetActiveDays := 10.0
		curYM := time.Now().Format("2006-01")
		if period == curYM {
			dayOfMonth := float64(time.Now().Day())
			targetActiveDays = math.Max(3.0, math.Min(10.0, math.Ceil(dayOfMonth*0.4)))
		}
		sc := math.Min(100, (float64(activeDays)/targetActiveDays)*100.0)
		indConsistency.RawScore = math.Round(sc*10) / 10
		indConsistency.StatusText = "Dinilai"
		indConsistency.MetricSummary = fmt.Sprintf("%d transaksi tercatat pada %d hari berbeda", txCount, activeDays)
		indConsistency.FormulaDetail = fmt.Sprintf("Skor penuh 100 dicapai dengan minimal %.0f hari aktif pencatatan pada periode ini.", targetActiveDays)
	}

	indicators := []HealthIndicator{indSavings, indEmergency, indExpenseCtrl, indDebt, indConsistency}

	// Business Rule: Normalisasi bobot jika ada indikator yang belum dapat dinilai
	var activeWeightSum float64
	unscorableCount := 0
	for _, ind := range indicators {
		if ind.Scorable {
			activeWeightSum += ind.BaseWeight
		} else {
			unscorableCount++
		}
	}

	var finalScore float64
	hasData := activeWeightSum > 0
	if hasData {
		for i := range indicators {
			if indicators[i].Scorable {
				normW := (indicators[i].BaseWeight / activeWeightSum) * 100.0
				indicators[i].NormalizedWeight = math.Round(normW*100) / 100
				ws := indicators[i].RawScore * (normW / 100.0)
				indicators[i].WeightedScore = math.Round(ws*100) / 100
				finalScore += ws
			}
		}
	}
	finalScore = math.Round(finalScore*10) / 10

	normNote := "Seluruh 5 indikator memiliki data cukup (menggunakan bobot standar 100%)."
	if unscorableCount > 0 && hasData {
		normNote = fmt.Sprintf("%d indikator belum memiliki data cukup, sehingga bobot %.0f%% indikator aktif dinormalisasi secara proporsional menjadi 100%%.", unscorableCount, activeWeightSum)
	} else if !hasData {
		normNote = "Belum ada data keuangan yang cukup pada periode ini untuk menghitung skor."
	}

	// Recommendations (FR-100)
	recs := []string{}
	if !indSavings.Scorable {
		recs = append(recs, "Catat pemasukan rutin Anda agar sistem dapat menghitung rasio tabungan secara akurat.")
	} else if indSavings.RawScore < 75 {
		recs = append(recs, "Tingkatkan porsi tabungan minimal 20% dari pemasukan bulanan dengan metode 'pay yourself first' di awal bulan.")
	}
	if !indEmergency.Scorable || indEmergency.RawScore < 70 {
		recs = append(recs, "Prioritaskan pengisian Dana Darurat hingga mencapai minimal 3–6 kali pengeluaran rutin bulanan.")
	}
	if !indExpenseCtrl.Scorable {
		recs = append(recs, "Buat anggaran (budget) pada kategori pengeluaran terbesar seperti Makanan dan Transportasi.")
	} else if indExpenseCtrl.RawScore < 75 {
		recs = append(recs, "Tinjau kembali kategori anggaran yang mendekati atau melewati 90% agar arus kas tetap positif.")
	}
	if indDebt.Scorable && indDebt.RawScore < 80 {
		recs = append(recs, "Jaga rasio cicilan utang di bawah 30% pemasukan bulanan dan hindari menambah utang konsumtif baru.")
	}
	if !indConsistency.Scorable || indConsistency.RawScore < 80 {
		recs = append(recs, "Biasakan mencatat transaksi harian setiap selesai bertransaksi agar analisis pola pengeluaran lebih presisi.")
	}
	if len(recs) == 0 {
		recs = append(recs, "Kondisi keuangan Anda sangat sehat! Pertahankan konsistensi menabung, disiplin anggaran, dan alokasikan surplus ke target tabungan jangka panjang.")
	}

	grade := gradeFromScore(finalScore, hasData)
	result := HealthScoreResult{
		Period:          period,
		FinalScore:      finalScore,
		Grade:           grade,
		HasSufficient:   hasData,
		NormalizedNote:  normNote,
		Indicators:      indicators,
		Recommendations: recs,
	}

	// Save snapshot to history if hasData (FR-101)
	if hasData {
		rawJSON, _ := json.Marshal(result)
		_, _ = h.DB.Exec(`
			INSERT INTO health_score_history (user_id, period, final_score, grade, details_json)
			VALUES (?, ?, ?, ?, ?)
			ON CONFLICT(user_id, period)
			DO UPDATE SET final_score = excluded.final_score, grade = excluded.grade, details_json = excluded.details_json, updated_at = CURRENT_TIMESTAMP
		`, uid, period, finalScore, grade, string(rawJSON))
	}

	return result
}

func (h *Handler) GetHealthScore(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	period := r.URL.Query().Get("period")
	if len(period) != 7 {
		period = time.Now().Format("2006-01")
	}
	comparePeriod := r.URL.Query().Get("compare_period")
	if len(comparePeriod) != 7 {
		if t, err := time.Parse("2006-01", period); err == nil {
			comparePeriod = t.AddDate(0, -1, 0).Format("2006-01")
		}
	}

	current := h.computeHealthScore(uid, period)
	previous := h.computeHealthScore(uid, comparePeriod)

	// Also ensure last 4 months history is computed for comparison chart (FR-102)
	type HistoryPoint struct {
		Period     string  `json:"period"`
		FinalScore float64 `json:"final_score"`
		Grade      string  `json:"grade"`
	}
	now := time.Now()
	for i := 3; i >= 1; i-- {
		ym := now.AddDate(0, -i, 0).Format("2006-01")
		_ = h.computeHealthScore(uid, ym)
	}

	history := []HistoryPoint{}
	hRows, err := h.DB.Query(`SELECT period, final_score, grade FROM health_score_history WHERE user_id = ? ORDER BY period ASC LIMIT 12`, uid)
	if err == nil {
		defer hRows.Close()
		for hRows.Next() {
			var hp HistoryPoint
			if hRows.Scan(&hp.Period, &hp.FinalScore, &hp.Grade) == nil {
				history = append(history, hp)
			}
		}
	}

	var delta float64
	if current.HasSufficient && previous.HasSufficient {
		delta = math.Round((current.FinalScore-previous.FinalScore)*10) / 10
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"current": current,
		"comparison": map[string]interface{}{
			"compare_period": comparePeriod,
			"previous_score": previous.FinalScore,
			"previous_grade": previous.Grade,
			"has_previous":   previous.HasSufficient,
			"score_delta":    delta,
		},
		"history": history,
	})
}

// ==================== NOTIFICATIONS (FR-103..FR-109) ====================

func (h *Handler) ListNotifications(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	h.syncBillsAndNotifications(uid)
	h.syncRecurringSchedules(uid)

	rows, err := h.DB.Query(`
		SELECT id, type, title, message, link, is_read, created_at
		FROM notifications
		WHERE user_id = ?
		ORDER BY is_read ASC, id DESC
		LIMIT 100
	`, uid)
	if err != nil {
		middleware.WriteError(w, http.StatusInternalServerError, "Gagal memuat daftar notifikasi")
		return
	}
	defer rows.Close()

	type NotifItem struct {
		ID        int64  `json:"id"`
		Type      string `json:"type"`
		Title     string `json:"title"`
		Message   string `json:"message"`
		Link      string `json:"link"`
		IsRead    bool   `json:"is_read"`
		CreatedAt string `json:"created_at"`
	}
	list := []NotifItem{}
	unread := 0
	for rows.Next() {
		var n NotifItem
		var rd int
		if rows.Scan(&n.ID, &n.Type, &n.Title, &n.Message, &n.Link, &rd, &n.CreatedAt) == nil {
			n.IsRead = rd == 1
			if !n.IsRead {
				unread++
			}
			list = append(list, n)
		}
	}

	middleware.WriteJSON(w, http.StatusOK, map[string]interface{}{
		"notifications": list,
		"unread_count":  unread,
	})
}

func (h *Handler) MarkNotificationRead(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	id, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	_, _ = h.DB.Exec(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`, id, uid)
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Notifikasi ditandai telah dibaca"})
}

func (h *Handler) MarkAllNotificationsRead(w http.ResponseWriter, r *http.Request) {
	uid := middleware.GetUserID(r)
	_, _ = h.DB.Exec(`UPDATE notifications SET is_read = 1 WHERE user_id = ?`, uid)
	middleware.WriteJSON(w, http.StatusOK, map[string]string{"message": "Semua notifikasi ditandai telah dibaca"})
}
