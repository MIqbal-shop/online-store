const express = require('express');
const router = express.Router();
const db = require('../db');
const { round2 } = require('../round');

function lastDayOfMonth(yearMonthStr) {
  const [y, m] = yearMonthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 0)); // day 0 of next month = last day of this month
  return d.toISOString().slice(0, 10);
}

function getRange(period, value) {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  // Day: value = "YYYY-MM-DD"
  if (period === 'day') {
    const d = value || todayStr;
    return { start: d, end: d };
  }

  // Month: value = "YYYY-MM"
  if (period === 'month') {
    const ym = value || todayStr.slice(0, 7);
    return { start: `${ym}-01`, end: lastDayOfMonth(ym) };
  }

  // Year: value = "YYYY"
  if (period === 'year') {
    const y = value || todayStr.slice(0, 4);
    return { start: `${y}-01-01`, end: `${y}-12-31` };
  }

  return { start: todayStr, end: todayStr };
}

router.get('/', (req, res) => {
  const period = req.query.period || 'day';
  const value = req.query.value;
  const { start, end } = getRange(period, value);

  // Sales profit is booked the moment a sale is made, regardless of whether
  // payment has been received yet - so "Profit" always reflects real sales,
  // not cash collected.
  const sales = db.prepare(`SELECT COALESCE(SUM(total_amount),0) t FROM sales WHERE sale_date BETWEEN ? AND ?`).get(start, end).t;
  const purchases = db.prepare(`SELECT COALESCE(SUM(total_amount),0) t FROM purchases WHERE purchase_date BETWEEN ? AND ?`).get(start, end).t;
  const profit = db.prepare(`SELECT COALESCE(SUM(profit),0) t FROM sales WHERE sale_date BETWEEN ? AND ?`).get(start, end).t;
  const returnedProfitImpact = db.prepare(`SELECT COALESCE(SUM(total_profit_impact),0) t FROM customer_returns WHERE return_date BETWEEN ? AND ?`).get(start, end).t;
  const netSalesProfit = profit - returnedProfitImpact;
  const expenses = db.prepare(`SELECT COALESCE(SUM(amount),0) t FROM expenses WHERE date BETWEEN ? AND ?`).get(start, end).t;
  const netProfit = netSalesProfit - expenses;

  // Every batch may sit at a different purchase price (old stock at Rs 1000,
  // newer stock at Rs 900, etc). Value each batch's own remaining pieces at
  // its own price and sum - never at the product's single "active" price.
  const stockValue = db.prepare(`SELECT COALESCE(SUM(remaining_pieces * price_per_piece),0) t FROM stock_batches WHERE remaining_pieces > 0`).get().t;
  const lowStock = db.prepare(`SELECT COUNT(*) c FROM products WHERE stock_pieces <= (CASE WHEN minimum_stock_unit='piece' THEN minimum_stock WHEN minimum_stock_unit='box' THEN minimum_stock * COALESCE(pieces_per_box,1) ELSE minimum_stock * COALESCE(pieces_per_carton,1) END) AND stock_pieces > 0`).get().c;
  const outOfStock = db.prepare(`SELECT COUNT(*) c FROM products WHERE stock_pieces <= 0`).get().c;

  const totalCustomers = db.prepare(`SELECT COUNT(*) c FROM customers`).get().c;
  const totalSuppliers = db.prepare(`SELECT COUNT(*) c FROM suppliers`).get().c;

  // Must match the outstanding calculation used on the Customers/Suppliers
  // list pages: opening_balance (legacy) + unpaid sales/purchases +
  // dated "previous balance" entries added from the ledger page. Summing
  // only sales.remaining_amount / purchases.remaining_balance (as before)
  // silently dropped any previous balance entered via the ledger.
  const pendingCustomer = db.prepare(`
    SELECT COALESCE(SUM(opening_balance),0)
      + COALESCE((SELECT SUM(remaining_amount) FROM sales),0)
      + COALESCE((SELECT SUM(remaining_amount) FROM customer_debits),0) t
    FROM customers
  `).get().t;
  const pendingSupplier = db.prepare(`
    SELECT COALESCE(SUM(opening_balance),0)
      + COALESCE((SELECT SUM(remaining_balance) FROM purchases),0)
      + COALESCE((SELECT SUM(remaining_amount) FROM supplier_debits),0) t
    FROM suppliers
  `).get().t;

  const customerReturnsAmount = db.prepare(`SELECT COALESCE(SUM(total_amount),0) t FROM customer_returns WHERE return_date BETWEEN ? AND ?`).get(start, end).t;
  const supplierReturnsAmount = db.prepare(`SELECT COALESCE(SUM(total_amount),0) t FROM supplier_returns WHERE return_date BETWEEN ? AND ?`).get(start, end).t;

  // "Received from customers this period" = actual cash that came in during
  // [start, end], read from customer_payments' own date (not the sale's
  // date) - a payment can pay off an older invoice from a previous period,
  // so this is the only way the amount shown here matches money that
  // genuinely arrived in hand during the selected Day/Month/Year. Returns
  // aren't cash in hand, so they're excluded (same as the Reports page).
  const receivedFromCustomers = db.prepare(
    `SELECT COALESCE(SUM(amount),0) t FROM customer_payments WHERE date BETWEEN ? AND ? AND method != 'Return'`
  ).get(start, end).t;

  const recentSales = db.prepare(`SELECT s.*, c.shop_name FROM sales s LEFT JOIN customers c ON s.customer_id=c.id ORDER BY s.id DESC LIMIT 5`).all();
  const recentPurchases = db.prepare(`SELECT p.*, s.company_name FROM purchases p LEFT JOIN suppliers s ON p.supplier_id=s.id ORDER BY p.id DESC LIMIT 5`).all();
  const recentExpenses = db.prepare(`SELECT * FROM expenses ORDER BY id DESC LIMIT 5`).all();

  res.json({
    period, start, end,
    sales: round2(sales), purchases: round2(purchases), profit: round2(netSalesProfit),
    expenses: round2(expenses), netProfit: round2(netProfit),
    stockValue: round2(stockValue), lowStock, outOfStock,
    totalCustomers, totalSuppliers,
    pendingCustomer: round2(pendingCustomer), pendingSupplier: round2(pendingSupplier),
    receivedFromCustomers: round2(receivedFromCustomers),
    customerReturnsAmount: round2(customerReturnsAmount), supplierReturnsAmount: round2(supplierReturnsAmount), returnedProfitImpact: round2(returnedProfitImpact),
    recentSales, recentPurchases, recentExpenses
  });
});

// Unified last-6-calendar-months series (always the same 6 month buckets for
// both sales and purchases, even if a month has zero activity) so charts line up.
router.get('/monthly-chart', (req, res) => {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const salesStmt = db.prepare(`SELECT COALESCE(SUM(total_amount),0) s, COALESCE(SUM(profit),0) p FROM sales WHERE substr(sale_date,1,7)=?`);
  const purchStmt = db.prepare(`SELECT COALESCE(SUM(total_amount),0) t FROM purchases WHERE substr(purchase_date,1,7)=?`);
  const expStmt = db.prepare(`SELECT COALESCE(SUM(amount),0) t FROM expenses WHERE substr(date,1,7)=?`);

  const rows = months.map(m => {
    const s = salesStmt.get(m);
    const pr = purchStmt.get(m);
    const ex = expStmt.get(m);
    return { month: m, sales: s.s, profit: s.p, purchases: pr.t, expenses: ex.t };
  });

  res.json({ months: rows });
});

// Top 5 products by sale amount for the selected Day/Month/Year period.
router.get('/top-products', (req, res) => {
  const period = req.query.period || 'day';
  const value = req.query.value;
  const { start, end } = getRange(period, value);

  const rows = db.prepare(`
    SELECT p.name, COALESCE(p.brand,'') brand, SUM(si.quantity) qty, SUM(si.total) amount
    FROM sale_items si
    JOIN sales s ON s.id = si.sale_id
    JOIN products p ON p.id = si.product_id
    WHERE s.sale_date BETWEEN ? AND ?
    GROUP BY si.product_id
    ORDER BY amount DESC
    LIMIT 5
  `).all(start, end);

  res.json({ period, start, end, products: rows.map(r => ({ ...r, amount: round2(r.amount), qty: round2(r.qty) })) });
});

// Expense breakdown by category for the selected Day/Month/Year period.
router.get('/expense-categories', (req, res) => {
  const period = req.query.period || 'day';
  const value = req.query.value;
  const { start, end } = getRange(period, value);

  const rows = db.prepare(`
    SELECT COALESCE(NULLIF(category,''),'Other') category, SUM(amount) amount
    FROM expenses
    WHERE date BETWEEN ? AND ?
    GROUP BY category
    ORDER BY amount DESC
  `).all(start, end);

  res.json({ period, start, end, categories: rows.map(r => ({ ...r, amount: round2(r.amount) })) });
});

// Top 5 customers by sale amount for the selected Day/Month/Year period.
router.get('/top-customers', (req, res) => {
  const period = req.query.period || 'day';
  const value = req.query.value;
  const { start, end } = getRange(period, value);

  const rows = db.prepare(`
    SELECT COALESCE(c.shop_name,'Walk-in') shop_name, SUM(s.total_amount) amount
    FROM sales s
    LEFT JOIN customers c ON c.id = s.customer_id
    WHERE s.sale_date BETWEEN ? AND ?
    GROUP BY s.customer_id
    ORDER BY amount DESC
    LIMIT 5
  `).all(start, end);

  res.json({ period, start, end, customers: rows.map(r => ({ ...r, amount: round2(r.amount) })) });
});

// Top 5 customers by PROFIT (not just revenue) for the selected period -
// a customer who buys a lot isn't always the one actually making money;
// this is "who buys the good-margin stuff", separate from "Top Customers"
// above which is purely by amount spent.
router.get('/top-customers-profit', (req, res) => {
  const period = req.query.period || 'day';
  const value = req.query.value;
  const { start, end } = getRange(period, value);

  const rows = db.prepare(`
    SELECT COALESCE(c.shop_name,'Walk-in') shop_name, SUM(s.profit) profit
    FROM sales s
    LEFT JOIN customers c ON c.id = s.customer_id
    WHERE s.sale_date BETWEEN ? AND ?
    GROUP BY s.customer_id
    ORDER BY profit DESC
    LIMIT 5
  `).all(start, end);

  res.json({ period, start, end, customers: rows.map(r => ({ ...r, profit: round2(r.profit) })) });
});

// Products still sitting in stock that haven't sold in the longest time (or
// have never sold at all) - the "this is tying up money on the shelf" list.
// Independent of the Day/Month/Year period selector above since "slow" is
// inherently an all-time question, not a single-day one.
router.get('/slow-moving', (req, res) => {
  const rows = db.prepare(`
    SELECT p.id, p.name, COALESCE(p.brand,'') brand, p.stock_pieces,
           (SELECT MAX(s.sale_date) FROM sale_items si JOIN sales s ON s.id = si.sale_id WHERE si.product_id = p.id) as last_sold
    FROM products p
    WHERE p.stock_pieces > 0
    ORDER BY (last_sold IS NOT NULL), last_sold ASC
    LIMIT 10
  `).all();

  const todayMs = Date.now();
  res.json({
    products: rows.map(r => ({
      id: r.id,
      name: r.name,
      brand: r.brand,
      stock_pieces: r.stock_pieces,
      last_sold: r.last_sold,
      days_since_sold: r.last_sold ? Math.floor((todayMs - new Date(r.last_sold).getTime()) / 86400000) : null,
    })),
  });
});

module.exports = router;
