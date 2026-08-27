// pages/dashboard.js — role-aware dashboard
// Admin / Manager: real-data stats, P&L table, charts (month-scoped, active store)
// Cashier: today's own sales only (as teller)

let dashActiveStoreId = null;
let dashRole = null; // 'admin' | 'manager' | 'cashier' | other
let dashTypesCache = [];       // trans_type rows
let dashSelectedMonth = '';    // 'YYYY-MM'
let dashBarChartInstance = null;
let dashPieChartInstance = null;

const DASH_ADMIN_ROLES = ['admin', 'manager'];

function render_dashboard() {
    return `
            <div class="dashboard-body">
                <div class="page-header" style="margin-bottom: 24px;">
                    <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                        <h1 style="margin: 0;">Dashboard Overview</h1>
                        <span id="dashboard-active-store-badge" style="font-size: 0.85rem; font-weight: 600; color: var(--success); background-color: #ecfdf5; border: 1px solid #a7f3d0; padding: 4px 12px; border-radius: 20px; display: inline-flex; align-items: center; gap: 6px;"><i class="fa-solid fa-store"></i> <span id="dashboard-active-store-name">Loading...</span></span>
                    </div>
                </div>

                <div id="dashboard-content">
                    <p class="text-muted" style="text-align:center; padding: 40px;">Loading dashboard...</p>
                </div>
            </div>
    `;
}

// --- Admin/Manager content template ---
function renderAdminDashboardContent() {
    return `
        <!-- Stats Cards -->
        <div class="stats-grid" style="grid-template-columns: repeat(5, 1fr); gap: 16px;">
            <div class="stat-card">
                <div class="stat-icon revenue"><i class="fa-solid fa-chart-line"></i></div>
                <div class="stat-details">
                    <p>SALES</p>
                    <h3 id="dash-stat-sales">-</h3>
                    <span id="dash-trend-sales" class="trend neutral">-</span>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon orders"><i class="fa-solid fa-cart-shopping"></i></div>
                <div class="stat-details">
                    <p>PURCHASE</p>
                    <h3 id="dash-stat-purchase">-</h3>
                    <span id="dash-trend-purchase" class="trend neutral">-</span>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background-color: rgba(16, 185, 129, 0.1); color: var(--success);"><i class="fa-solid fa-boxes-stacked"></i></div>
                <div class="stat-details">
                    <p>STOCK UP</p>
                    <h3 id="dash-stat-stockup">-</h3>
                    <span id="dash-trend-stockup" class="trend neutral">-</span>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon" style="background-color: var(--warning-bg); color: var(--warning);"><i class="fa-solid fa-rotate-left"></i></div>
                <div class="stat-details">
                    <p>RETURN</p>
                    <h3 id="dash-stat-return">-</h3>
                    <span id="dash-trend-return" class="trend neutral">-</span>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon stock"><i class="fa-solid fa-file-invoice-dollar"></i></div>
                <div class="stat-details">
                    <p>EXPENSES</p>
                    <h3 id="dash-stat-expenses">-</h3>
                    <span id="dash-trend-expenses" class="trend neutral">-</span>
                </div>
            </div>
        </div>

        <!-- Profit & Loss Table -->
        <div class="data-card" style="margin-bottom: 24px;">
            <div class="card-header" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
                <h2 style="display: flex; align-items: center; gap: 12px; margin: 0;">
                    Profit & Loss
                    <input type="month" id="dash-pl-month" class="form-input" style="padding: 4px 8px; width: auto; font-size: 0.9rem;">
                </h2>
                <button class="outline-btn" id="dash-pl-pdf-btn" title="Export as PDF" style="padding: 6px 12px;"><i class="fa-solid fa-file-pdf" style="color: #ef4444;"></i> Export PDF</button>
            </div>
            <div class="table-responsive" style="max-height: 400px; overflow-y: auto; overflow-x: auto; position: relative;">
                <table class="data-table" style="min-width: 800px; border-collapse: separate; border-spacing: 0;">
                    <thead style="position: sticky; top: 0; background: #ffffff; z-index: 10;">
                        <tr>
                            <th style="position: sticky; left: 0; top: 0; background: #ffffff; z-index: 11; width: 120px; box-shadow: 1px 1px 0 var(--border-color), 0 1px 0 var(--border-color);">DATE</th>
                            <th style="box-shadow: 0 1px 0 var(--border-color);">SALES (+)</th>
                            <th style="box-shadow: 0 1px 0 var(--border-color);">PURCHASE (-)</th>
                            <th style="box-shadow: 0 1px 0 var(--border-color);">STOCK UP (+)</th>
                            <th style="box-shadow: 0 1px 0 var(--border-color);">RETURN (-)</th>
                            <th style="box-shadow: 0 1px 0 var(--border-color);">EXPENSES (-)</th>
                            <th style="box-shadow: 0 1px 0 var(--border-color);">BALANCE</th>
                        </tr>
                    </thead>
                    <tbody id="dash-pl-tbody">
                        <tr><td colspan="7" class="text-muted" style="text-align:center; padding:24px;">Loading...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Charts Section -->
        <div class="charts-grid" style="display: grid; grid-template-columns: 2fr 1fr; gap: 24px; margin-bottom: 24px;">
            <div class="data-card">
                <div class="card-header">
                    <h2 id="dash-bar-chart-title">Sales vs Purchase vs Expenses</h2>
                </div>
                <div style="padding: 16px; position: relative; height: 300px;">
                    <canvas id="salesPurchaseChart"></canvas>
                </div>
            </div>
            <div class="data-card">
                <div class="card-header">
                    <h2>Sales by Category (product subtotal)</h2>
                </div>
                <div style="padding: 16px; position: relative; height: 300px; display: flex; justify-content: center; align-items: center;">
                    <canvas id="salesByCategoryChart"></canvas>
                </div>
            </div>
        </div>
    `;
}

// --- Cashier content template ---
function renderCashierDashboardContent() {
    return `
        <div class="stats-grid" style="grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px;">
            <div class="stat-card">
                <div class="stat-icon orders"><i class="fa-solid fa-receipt"></i></div>
                <div class="stat-details">
                    <p>MY SALES TODAY</p>
                    <h3 id="dash-cashier-count">-</h3>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon revenue"><i class="fa-solid fa-money-bill-wave"></i></div>
                <div class="stat-details">
                    <p>MY TOTAL RM TODAY</p>
                    <h3 id="dash-cashier-total">-</h3>
                </div>
            </div>
        </div>

        <div class="data-card">
            <div class="card-header">
                <h2>My Sales Today</h2>
                <a href="#" data-link="pos" class="view-all">+ New Sale</a>
            </div>
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Trans No</th>
                            <th>Time</th>
                            <th>Status</th>
                            <th class="text-right">Amount (RM)</th>
                        </tr>
                    </thead>
                    <tbody id="dash-cashier-tbody">
                        <tr><td colspan="4" class="text-muted" style="text-align:center; padding:24px;">Loading...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

window.init_dashboard = async function() {
    await populateDashboardActiveStoreBadge();

    dashActiveStoreId = await window.getActiveStoreId();
    const contentDiv = document.getElementById('dashboard-content');
    if (!dashActiveStoreId) {
        if (contentDiv) contentDiv.innerHTML = `<p class="text-muted" style="text-align:center; padding:40px;">You are not assigned to any store.</p>`;
        return;
    }

    dashRole = await resolveDashboardRole();

    if (DASH_ADMIN_ROLES.includes(dashRole)) {
        contentDiv.innerHTML = renderAdminDashboardContent();
        await initAdminDashboard();
    } else {
        contentDiv.innerHTML = renderCashierDashboardContent();
        await initCashierDashboard();
    }
};

async function resolveDashboardRole() {
    if (!window.currentUserProfile) await window.getUserStores();
    const profile = window.currentUserProfile;
    if (!profile) return null;
    const match = profile.roles.find(r => String(r.storeId) === String(dashActiveStoreId));
    return match ? (match.roleName || '').toLowerCase() : null;
}

async function populateDashboardActiveStoreBadge() {
    const nameEl = document.getElementById('dashboard-active-store-name');
    if (!nameEl) return;

    const activeStoreId = await window.getActiveStoreId();
    const userStores = await window.getUserStores();
    const activeStore = userStores.find(s => String(s.id) === String(activeStoreId));

    nameEl.textContent = activeStore?.name || '-';
}

// ============================================================
// CASHIER DASHBOARD
// ============================================================

async function initCashierDashboard() {
    const contactId = await window.getCurrentContactId();
    const { data: scRow } = await window.supabaseClient
        .from('store_contact')
        .select('id')
        .eq('store', dashActiveStoreId)
        .eq('contact', contactId)
        .maybeSingle();

    const tellerScId = scRow?.id || null;
    const countEl = document.getElementById('dash-cashier-count');
    const totalEl = document.getElementById('dash-cashier-total');
    const tbody = document.getElementById('dash-cashier-tbody');

    if (!tellerScId) {
        if (countEl) countEl.textContent = '0';
        if (totalEl) totalEl.textContent = 'RM 0.00';
        if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="text-muted" style="text-align:center; padding:24px;">Unable to determine your staff record for this store.</td></tr>`;
        return;
    }

    const now = new Date();
    const start = window.formatDateTime(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0));
    const end = window.formatDateTime(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59));

    const { data: rows, error } = await window.supabaseClient
        .from('trans')
        .select(`
            id, trans_no, date, status, rm_discount, rounding,
            trans_product (qty_order, price_final),
            trans_ship (amount),
            trans_tax (amount)
        `)
        .eq('store', dashActiveStoreId)
        .eq('teller', tellerScId)
        .gte('date', start)
        .lte('date', end)
        .order('date', { ascending: false });

    if (error || !rows) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="text-muted" style="text-align:center; padding:24px;">Failed to load your sales.</td></tr>`;
        return;
    }

    const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
    const withTotals = rows.map(r => {
        const subtotal = (r.trans_product || []).reduce((s, tp) => s + (Number(tp.qty_order) || 0) * (Number(tp.price_final) || 0), 0);
        const shipping = (r.trans_ship || []).reduce((s, sh) => s + (Number(sh.amount) || 0), 0);
        const tax = (r.trans_tax || []).reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
        const discount = Number(r.rm_discount) || 0;
        const rounding = Number(r.rounding) || 0;
        const amount = round2(subtotal + shipping + tax - discount + rounding);
        return { ...r, _amount: amount };
    });

    const totalRm = withTotals.reduce((s, r) => s + r._amount, 0);

    if (countEl) countEl.textContent = withTotals.length;
    if (totalEl) totalEl.textContent = `RM ${totalRm.toFixed(2)}`;

    if (!withTotals.length) {
        if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="text-muted" style="text-align:center; padding:24px;">No sales recorded today.</td></tr>`;
        return;
    }

    if (tbody) {
        tbody.innerHTML = withTotals.map(r => `
            <tr>
                <td><a href="#" class="dash-view-trans font-mono" data-trans-id="${r.id}" style="color:#2563eb; font-weight:600; text-decoration:none;">${r.trans_no || '-'}</a></td>
                <td>${r.date ? window.formatDateTime(r.date) : '-'}</td>
                <td><span class="status ${TV_STATUS_LABELS_DASH_CLASS[r.status] || 'pending'}">${TV_STATUS_LABELS_DASH[r.status] || '-'}</span></td>
                <td class="text-right" style="font-weight: 600;">${r._amount.toFixed(2)}</td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.dash-view-trans').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                localStorage.setItem('view_trans_id', link.getAttribute('data-trans-id'));
                navigateTo('transaction-view');
            });
        });
    }
}

const TV_STATUS_LABELS_DASH = { 1: 'Waiting', 2: 'Shipping', 3: 'Completed' };
const TV_STATUS_LABELS_DASH_CLASS = { 1: 'pending', 2: 'manager', 3: 'completed' };

// ============================================================
// ADMIN / MANAGER DASHBOARD
// ============================================================

async function initAdminDashboard() {
    const { data: types } = await window.supabaseClient.from('trans_type').select('id, name, iso, ope_rm, ope_qty').order('id');
    dashTypesCache = types || [];

    const now = new Date();
    dashSelectedMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const monthInput = document.getElementById('dash-pl-month');
    if (monthInput) {
        monthInput.value = dashSelectedMonth;
        monthInput.addEventListener('change', async () => {
            if (!monthInput.value) return;
            dashSelectedMonth = monthInput.value;
            await loadAdminStatsAndPl();
        });
    }

    const pdfBtn = document.getElementById('dash-pl-pdf-btn');
    if (pdfBtn) pdfBtn.addEventListener('click', exportDashboardPlPdf);

    await loadAdminStatsAndPl();
    await loadAdminCharts();
}

function dashMonthRange(monthStr) {
    const [y, m] = monthStr.split('-').map(Number);
    const start = new Date(y, m - 1, 1, 0, 0, 0);
    const end = new Date(y, m, 0, 23, 59, 59); // last day of month
    return {
        startStr: window.formatDateTime(start),
        endStr: window.formatDateTime(end),
        daysInMonth: end.getDate(),
        year: y,
        month: m
    };
}

function dashPrevMonthStr(monthStr) {
    const [y, m] = monthStr.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1); // m-1 is current month index, -1 more for prev
    return `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
}

// Fetches all RM-bearing trans (Sales/Purchase/Stock Up/Return, whichever exist) for a date range,
// plus expenses, and returns per-day + total aggregates keyed by trans_type name and 'Expenses'.
async function fetchDashFinancials(startStr, endStr) {
    const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

    const { data: transRows } = await window.supabaseClient
        .from('trans')
        .select(`
            date, rm_discount, rounding,
            trans_type (name, ope_rm),
            trans_product (qty_order, price_final),
            trans_ship (amount),
            trans_tax (amount)
        `)
        .eq('store', dashActiveStoreId)
        .gte('date', startStr)
        .lte('date', endStr);

    const { data: supplierRows } = await window.supabaseClient
        .from('store_contact').select('id').eq('store', dashActiveStoreId);
    const supplierIds = (supplierRows || []).map(r => r.id);

    let expenseRows = [];
    if (supplierIds.length) {
        const { data } = await window.supabaseClient
            .from('expenses')
            .select('amount, date, category')
            .in('supplier', supplierIds)
            .gte('date', startStr)
            .lte('date', endStr)
            .neq('category', 1); // exclude Salary category from general Expenses stat
        expenseRows = data || [];
    }

    // byType[typeName] = { total, byDay: { 'YYYY-MM-DD': amount } }
    const byType = {};
    (transRows || []).forEach(r => {
        const typeName = r.trans_type?.name;
        if (!typeName || !r.trans_type?.ope_rm || !r.trans_type.ope_rm.trim()) return; // RM-bearing only
        const subtotal = (r.trans_product || []).reduce((s, tp) => s + (Number(tp.qty_order) || 0) * (Number(tp.price_final) || 0), 0);
        const shipping = (r.trans_ship || []).reduce((s, sh) => s + (Number(sh.amount) || 0), 0);
        const tax = (r.trans_tax || []).reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
        const discount = Number(r.rm_discount) || 0;
        const rounding = Number(r.rounding) || 0;
        const amount = round2(subtotal + shipping + tax - discount + rounding);
        const day = (r.date || '').slice(0, 10);

        if (!byType[typeName]) byType[typeName] = { total: 0, byDay: {} };
        byType[typeName].total = round2(byType[typeName].total + amount);
        byType[typeName].byDay[day] = round2((byType[typeName].byDay[day] || 0) + amount);
    });

    const expenses = { total: 0, byDay: {} };
    expenseRows.forEach(e => {
        const amt = Number(e.amount) || 0;
        const day = (e.date || '').slice(0, 10);
        expenses.total = round2(expenses.total + amt);
        expenses.byDay[day] = round2((expenses.byDay[day] || 0) + amt);
    });

    return { byType, expenses };
}

function dashTrendHtml(current, previous) {
    if (!previous || previous === 0) {
        if (!current || current === 0) return '<span class="trend neutral">No data</span>';
        return '<span class="trend positive"><i class="fa-solid fa-arrow-up"></i> New</span>';
    }
    const pct = ((current - previous) / previous) * 100;
    const cls = pct >= 0 ? 'positive' : 'negative';
    const icon = pct >= 0 ? 'fa-arrow-up' : 'fa-arrow-down';
    return `<span class="trend ${cls}"><i class="fa-solid ${icon}"></i> ${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%</span>`;
}

async function loadAdminStatsAndPl() {
    const { startStr, endStr, daysInMonth, year, month } = dashMonthRange(dashSelectedMonth);
    const prevMonthStr = dashPrevMonthStr(dashSelectedMonth);
    const prevRange = dashMonthRange(prevMonthStr);

    const [current, previous] = await Promise.all([
        fetchDashFinancials(startStr, endStr),
        fetchDashFinancials(prevRange.startStr, prevRange.endStr)
    ]);

    const salesTotal = current.byType['Sales']?.total || 0;
    const purchaseTotal = current.byType['Purchase']?.total || 0;
    const stockUpTotal = current.byType['Stock Up']?.total || 0;
    const returnTotal = current.byType['Return']?.total || 0;
    const expensesTotal = current.expenses.total;

    const prevSales = previous.byType['Sales']?.total || 0;
    const prevPurchase = previous.byType['Purchase']?.total || 0;
    const prevStockUp = previous.byType['Stock Up']?.total || 0;
    const prevReturn = previous.byType['Return']?.total || 0;
    const prevExpenses = previous.expenses.total;

    setDashStat('dash-stat-sales', salesTotal);
    setDashStat('dash-stat-purchase', purchaseTotal);
    setDashStat('dash-stat-stockup', stockUpTotal);
    setDashStat('dash-stat-return', returnTotal);
    setDashStat('dash-stat-expenses', expensesTotal);

    setDashTrend('dash-trend-sales', salesTotal, prevSales);
    setDashTrend('dash-trend-purchase', purchaseTotal, prevPurchase);
    setDashTrend('dash-trend-stockup', stockUpTotal, prevStockUp);
    setDashTrend('dash-trend-return', returnTotal, prevReturn);
    setDashTrend('dash-trend-expenses', expensesTotal, prevExpenses);

    renderAdminPlTable(current, year, month, daysInMonth);

    // Cache for PDF export
    window._dashPlCache = { current, year, month, daysInMonth, monthStr: dashSelectedMonth };
}

function setDashStat(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function setDashTrend(id, current, previous) {
    const el = document.getElementById(id);
    if (el) el.outerHTML = dashTrendHtml(current, previous).replace('<span', `<span id="${id}"`);
}

function renderAdminPlTable(current, year, month, daysInMonth) {
    const tbody = document.getElementById('dash-pl-tbody');
    if (!tbody) return;

    const getDay = (typeName, dayStr) => (current.byType[typeName]?.byDay?.[dayStr]) || 0;
    const getExpDay = (dayStr) => current.expenses.byDay[dayStr] || 0;

    let rows = '';
    for (let d = daysInMonth; d >= 1; d--) {
        const dayStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const sales = getDay('Sales', dayStr);
        const purchase = getDay('Purchase', dayStr);
        const stockUp = getDay('Stock Up', dayStr);
        const returns = getDay('Return', dayStr);
        const expenses = getExpDay(dayStr);
        const balance = sales - purchase + stockUp - returns - expenses;
        const bColor = balance >= 0 ? '#10b981' : '#ef4444';

        rows += `
        <tr>
            <td style="position: sticky; left: 0; background: #ffffff; font-weight: 500; white-space: nowrap; box-shadow: 1px 0 0 var(--border-color); z-index: 1;">${window.formatDateOnly(dayStr)}</td>
            <td style="color: #10b981;">${sales.toFixed(2)}</td>
            <td style="color: #ef4444;">${purchase.toFixed(2)}</td>
            <td style="color: #10b981;">${stockUp.toFixed(2)}</td>
            <td style="color: #ef4444;">${returns.toFixed(2)}</td>
            <td style="color: #ef4444;">${expenses.toFixed(2)}</td>
            <td style="font-weight: bold; color: ${bColor};">${balance.toFixed(2)}</td>
        </tr>`;
    }

    tbody.innerHTML = rows || `<tr><td colspan="7" class="text-muted" style="text-align:center; padding:24px;">No data for this month.</td></tr>`;
}

async function exportDashboardPlPdf() {
    const btn = document.getElementById('dash-pl-pdf-btn');
    if (!window.jspdf || !window.jspdf.jsPDF) {
        alert('PDF library not loaded. Please add jsPDF + jspdf-autotable to index.html.');
        return;
    }
    const cache = window._dashPlCache;
    if (!cache) { alert('No data loaded yet.'); return; }

    const originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

    try {
        const { current, year, month, daysInMonth, monthStr } = cache;
        const { data: store } = await window.supabaseClient.from('store').select('name, address, tel, email').eq('id', dashActiveStoreId).maybeSingle();

        const getDay = (typeName, dayStr) => (current.byType[typeName]?.byDay?.[dayStr]) || 0;
        const getExpDay = (dayStr) => current.expenses.byDay[dayStr] || 0;

        const rows = [];
        let totS = 0, totP = 0, totSU = 0, totR = 0, totE = 0;
        for (let d = 1; d <= daysInMonth; d++) {
            const dayStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const sales = getDay('Sales', dayStr);
            const purchase = getDay('Purchase', dayStr);
            const stockUp = getDay('Stock Up', dayStr);
            const returns = getDay('Return', dayStr);
            const expenses = getExpDay(dayStr);
            const balance = sales - purchase + stockUp - returns - expenses;
            totS += sales; totP += purchase; totSU += stockUp; totR += returns; totE += expenses;
            rows.push([window.formatDateOnly(dayStr), sales.toFixed(2), purchase.toFixed(2), stockUp.toFixed(2), returns.toFixed(2), expenses.toFixed(2), balance.toFixed(2)]);
        }
        const totalBalance = totS - totP + totSU - totR - totE;

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
        const marginLeft = 40;
        let y = 44;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(15);
        doc.text(store?.name || 'ADVRetail', marginLeft, y);
        y += 18;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(90);
        if (store?.address) { doc.text(store.address, marginLeft, y); y += 13; }
        const contactLine = [store?.tel, store?.email].filter(Boolean).join('   |   ');
        if (contactLine) { doc.text(contactLine, marginLeft, y); y += 13; }

        y += 8;
        doc.setDrawColor(226, 232, 240);
        doc.line(marginLeft, y, doc.internal.pageSize.getWidth() - marginLeft, y);
        y += 20;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(20);
        doc.text(`Profit & Loss - ${monthStr}`, marginLeft, y);
        y += 12;

        doc.autoTable({
            head: [['Date', 'Sales (+)', 'Purchase (-)', 'Stock Up (+)', 'Return (-)', 'Expenses (-)', 'Balance']],
            body: rows,
            foot: [['TOTAL', totS.toFixed(2), totP.toFixed(2), totSU.toFixed(2), totR.toFixed(2), totE.toFixed(2), totalBalance.toFixed(2)]],
            startY: y + 8,
            margin: { left: marginLeft, right: marginLeft },
            theme: 'grid',
            styles: { fontSize: 8.5, cellPadding: 6, lineColor: [203, 213, 225], lineWidth: 0.75 },
            headStyles: { fillColor: [99, 102, 241], textColor: 255, fontStyle: 'bold', lineColor: [99, 102, 241], lineWidth: 0.75 },
            footStyles: { fillColor: [248, 250, 252], textColor: 20, fontStyle: 'bold', lineColor: [203, 213, 225], lineWidth: 0.75 },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' } },
            didParseCell: (data) => { if ([1,2,3,4,5,6].includes(data.column.index)) data.cell.styles.halign = 'right'; }
        });

        doc.save(`PL_${monthStr}.pdf`);
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
    }
}

// --- Charts: full-year Sales/Purchase/Expenses bar + Sales-by-category doughnut for selected month ---
async function loadAdminCharts() {
    if (typeof Chart === 'undefined') return;

    const [y] = dashSelectedMonth.split('-').map(Number);
    const yearStart = window.formatDateTime(new Date(y, 0, 1, 0, 0, 0));
    const yearEnd = window.formatDateTime(new Date(y, 11, 31, 23, 59, 59));

    const barTitleEl = document.getElementById('dash-bar-chart-title');
    if (barTitleEl) barTitleEl.textContent = `Sales vs Purchase vs Expenses ${y}`;

    // Full year financials, bucketed by month
    const yearData = await fetchDashFinancials(yearStart, yearEnd);
    const monthlySales = Array(12).fill(0);
    const monthlyPurchase = Array(12).fill(0);
    const monthlyExpenses = Array(12).fill(0);

    Object.entries(yearData.byType['Sales']?.byDay || {}).forEach(([day, amt]) => {
        const m = parseInt(day.slice(5, 7), 10) - 1;
        if (m >= 0 && m < 12) monthlySales[m] += amt;
    });
    Object.entries(yearData.byType['Purchase']?.byDay || {}).forEach(([day, amt]) => {
        const m = parseInt(day.slice(5, 7), 10) - 1;
        if (m >= 0 && m < 12) monthlyPurchase[m] += amt;
    });
    Object.entries(yearData.expenses.byDay || {}).forEach(([day, amt]) => {
        const m = parseInt(day.slice(5, 7), 10) - 1;
        if (m >= 0 && m < 12) monthlyExpenses[m] += amt;
    });

    const spCanvas = document.getElementById('salesPurchaseChart');
    if (spCanvas) {
        if (dashBarChartInstance) dashBarChartInstance.destroy();
        dashBarChartInstance = new Chart(spCanvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
                datasets: [
                    { label: 'Sales', data: monthlySales.map(n => Math.round(n * 100) / 100), backgroundColor: '#6366f1' },
                    { label: 'Purchase', data: monthlyPurchase.map(n => Math.round(n * 100) / 100), backgroundColor: '#cbd5e1' },
                    { label: 'Expenses', data: monthlyExpenses.map(n => Math.round(n * 100) / 100), backgroundColor: '#f43f5e' }
                ]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    // Sales by category, for the selected month only
    const { startStr, endStr } = dashMonthRange(dashSelectedMonth);
    const { data: salesTypeRow } = await window.supabaseClient.from('trans_type').select('id').eq('name', 'Sales').maybeSingle();

    let categoryTotals = {};
    if (salesTypeRow) {
        const { data: salesTrans } = await window.supabaseClient
            .from('trans')
            .select('id, trans_product (qty_order, price_final, store_product (product (category (id, name))))')
            .eq('store', dashActiveStoreId)
            .eq('type', salesTypeRow.id)
            .gte('date', startStr)
            .lte('date', endStr);

        (salesTrans || []).forEach(t => {
            (t.trans_product || []).forEach(tp => {
                const catName = tp.store_product?.product?.category?.name || 'Uncategorized';
                const amt = (Number(tp.qty_order) || 0) * (Number(tp.price_final) || 0);
                categoryTotals[catName] = (categoryTotals[catName] || 0) + amt;
            });
        });
    }

    const catCanvas = document.getElementById('salesByCategoryChart');
    if (catCanvas) {
        if (dashPieChartInstance) dashPieChartInstance.destroy();
        const labels = Object.keys(categoryTotals);
        const values = Object.values(categoryTotals).map(n => Math.round(n * 100) / 100);
        const palette = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#3b82f6', '#8b5cf6', '#ef4444', '#14b8a6'];

        if (!labels.length) {
            dashPieChartInstance = null;
            const ctx = catCanvas.getContext('2d');
            ctx.clearRect(0, 0, catCanvas.width, catCanvas.height);
        } else {
            dashPieChartInstance = new Chart(catCanvas.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{ data: values, backgroundColor: labels.map((_, i) => palette[i % palette.length]) }]
                },
                options: { responsive: true, maintainAspectRatio: false }
            });
        }
    }
}