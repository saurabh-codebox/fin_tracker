/* ─── app.js – FinanceFlow ─────────────────────────────────────────────────── */

// ── API Base URL (auto-detect: same origin when served by backend) ─────────────
const API = window.location.port === '3000' || window.location.port === ''
  ? '/api'
  : 'http://localhost:3000/api';

// ── State ─────────────────────────────────────────────────────────────────────
let expenses   = [];
let budget     = {};
let catBudgets = {};

// currentMonth is stored as "YYYY-MM"
let currentMonth = getTodayMonth();

// ── Utilities ─────────────────────────────────────────────────────────────────
function getTodayMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function fmt(n) {
  return '₹' + Number(n).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
function fmtDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
}
function monthLabel(ym) {
  const [y,m] = ym.split('-');
  const names = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${names[+m-1]} ${y}`;
}
function daysInMonth(ym) {
  const [y,m] = ym.split('-');
  return new Date(+y, +m, 0).getDate();
}

// ── Status indicator ──────────────────────────────────────────────────────────
let dbOnline = false;

function setDbStatus(online) {
  dbOnline = online;
  const dot = document.getElementById('db-status-dot');
  const lbl = document.getElementById('db-status-label');
  if (!dot) return;
  dot.className = 'db-dot ' + (online ? 'online' : 'offline');
  lbl.textContent = online ? 'MongoDB' : 'Local only';
  lbl.title = online ? 'Data is saved to MongoDB' : 'Backend not reachable – using localStorage';
}

// ── localStorage fallback ─────────────────────────────────────────────────────
function saveLocal() {
  localStorage.setItem('ff_expenses',    JSON.stringify(expenses));
  localStorage.setItem('ff_budget',      JSON.stringify(budget));
  localStorage.setItem('ff_cat_budgets', JSON.stringify(catBudgets));
}
function loadLocal() {
  expenses   = JSON.parse(localStorage.getItem('ff_expenses')    || '[]');
  budget     = JSON.parse(localStorage.getItem('ff_budget')      || '{}');
  catBudgets = JSON.parse(localStorage.getItem('ff_cat_budgets') || '{}');
}

// ── API helpers ───────────────────────────────────────────────────────────────
async function apiGet(path) {
  const r = await fetch(API + path);
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
async function apiPost(path, body) {
  const r = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
async function apiPut(path, body) {
  const r = await fetch(API + path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
async function apiDelete(path) {
  const r = await fetch(API + path, { method: 'DELETE' });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ── Load all data on startup ──────────────────────────────────────────────────
async function loadData() {
  try {
    // Check health
    await apiGet('/health');
    setDbStatus(true);

    const [expList, budgets] = await Promise.all([
      apiGet('/expenses'),
      apiGet('/budgets'),
    ]);

    expenses = expList;
    // Split budgets: monthly vs category
    budget = {};
    catBudgets = {};
    Object.entries(budgets).forEach(([key, val]) => {
      if (key === 'monthly') budget.monthly = val;
      else catBudgets[key] = val;
    });

    // Sync to localStorage as backup
    saveLocal();
  } catch (e) {
    console.warn('Backend unavailable, using localStorage:', e.message);
    setDbStatus(false);
    loadLocal();
  }
}

// ── Category colors & icons ───────────────────────────────────────────────────
const CAT_META = {
  'Food & Dining':  { color: '#6c63ff', icon: '🍔' },
  'Transport':      { color: '#00d4aa', icon: '🚗' },
  'Shopping':       { color: '#ff6584', icon: '🛍' },
  'Entertainment':  { color: '#ffb347', icon: '🎬' },
  'Health':         { color: '#56ccf2', icon: '💊' },
  'Utilities':      { color: '#a29bfe', icon: '💡' },
  'Education':      { color: '#fd79a8', icon: '📚' },
  'Travel':         { color: '#55efc4', icon: '✈' },
  'Rent / EMI':     { color: '#ffeaa7', icon: '🏠' },
  'Other':          { color: '#b2bec3', icon: '📦' },
};
function catColor(cat) { return (CAT_META[cat] || { color:'#b2bec3' }).color; }
function catIcon(cat)  { return (CAT_META[cat] || { icon:'📦' }).icon; }

// ── Navigation ────────────────────────────────────────────────────────────────
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('view-' + name).classList.add('active');
  const navBtn = document.getElementById('nav-' + name);
  if (navBtn) navBtn.classList.add('active');
  if (name === 'dashboard') renderDashboard();
  if (name === 'history')   renderHistory();
  if (name === 'monthly')   renderMonthlySummary();
  if (name === 'budget')    renderBudgetView();
  document.getElementById('sidebar').classList.remove('open');
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

// ── Month navigation ──────────────────────────────────────────────────────────
function changeMonth(delta) {
  const [y, m] = currentMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  currentMonth = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  const active = document.querySelector('.view.active').id.replace('view-', '');
  if (active === 'dashboard') renderDashboard();
  if (active === 'monthly')   renderMonthlySummary();
}

// ── Filter expenses by month ──────────────────────────────────────────────────
function expensesForMonth(ym) {
  return expenses.filter(e => e.date.startsWith(ym));
}

// ── ADD EXPENSE ───────────────────────────────────────────────────────────────
async function addExpense() {
  const amount = parseFloat(document.getElementById('exp-amount').value);
  const desc   = document.getElementById('exp-desc').value.trim();
  const cat    = document.getElementById('exp-cat').value;
  const date   = document.getElementById('exp-date').value;
  const notes  = document.getElementById('exp-notes').value.trim();

  const toast = document.getElementById('add-toast');
  toast.className = 'toast';

  if (!amount || amount <= 0) return showToast(toast, 'Enter a valid amount ❌', 'error');
  if (!desc)                  return showToast(toast, 'Enter a description ❌', 'error');
  if (!date)                  return showToast(toast, 'Select a date ❌', 'error');

  const exp = { id: Date.now(), amount, desc, cat, date, notes };

  // Save to DB if online, else localStorage
  if (dbOnline) {
    try {
      await apiPost('/expenses', exp);
      expenses.unshift(exp);
    } catch (e) {
      showToast(toast, 'DB error – saved locally ⚠', 'error');
      expenses.unshift(exp);
    }
  } else {
    expenses.unshift(exp);
  }
  saveLocal();

  // reset form
  document.getElementById('exp-amount').value = '';
  document.getElementById('exp-desc').value   = '';
  document.getElementById('exp-notes').value  = '';
  document.getElementById('exp-date').value   = todayStr();

  showToast(toast, `Added ${fmt(amount)} ✅`, 'success');
}

function showToast(el, msg, type) {
  el.textContent = msg;
  el.className = 'toast ' + type;
  setTimeout(() => { el.className = 'toast'; }, 3000);
}

// Quick category shortcut
function quickCat(cat) {
  document.getElementById('exp-cat').value = cat;
  document.getElementById('exp-amount').focus();
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
function renderDashboard() {
  const monthExp = expensesForMonth(currentMonth);
  const total    = monthExp.reduce((s,e) => s + e.amount, 0);
  const today    = monthExp.filter(e => e.date === todayStr()).reduce((s,e) => s + e.amount, 0);
  const spentDays = [...new Set(monthExp.map(e => e.date))].length;
  const avg      = spentDays ? total / spentDays : 0;
  const bud      = budget.monthly || 0;
  const left     = bud ? Math.max(0, bud - total) : 0;

  document.getElementById('month-display').textContent = monthLabel(currentMonth);
  document.getElementById('summary-month-display') && (document.getElementById('summary-month-display').textContent = monthLabel(currentMonth));
  document.getElementById('dash-date-label').textContent = new Date().toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  document.getElementById('kpi-total').textContent  = fmt(total);
  document.getElementById('kpi-today').textContent  = fmt(today);
  document.getElementById('kpi-avg').textContent    = fmt(avg);
  document.getElementById('kpi-budget').textContent = bud ? fmt(left) : '—';
  document.getElementById('mobile-month-badge') && (document.getElementById('mobile-month-badge').textContent = monthLabel(currentMonth));

  // Budget bar
  const pct = bud ? Math.min(100, Math.round((total / bud) * 100)) : 0;
  document.getElementById('budget-bar').style.width = pct + '%';
  document.getElementById('budget-bar').style.background = pct >= 90
    ? 'linear-gradient(90deg,#ff6584,#cc3355)'
    : pct >= 70
    ? 'linear-gradient(90deg,#ffb347,#ff6584)'
    : 'linear-gradient(90deg,var(--accent2),var(--accent))';
  document.getElementById('budget-pct-label').textContent = bud ? pct + '%' : '—';
  document.getElementById('budget-hint').textContent = bud
    ? `${fmt(total)} spent of ${fmt(bud)} budget`
    : 'Set a budget goal on the Budget Goals page';

  renderTxnList(document.getElementById('recent-list'), monthExp.slice(0,5), true);
  renderCatBreakdown(document.getElementById('cat-breakdown'), monthExp);
  renderSpendChart(monthExp);
}

function renderTxnList(el, list, showDel = true) {
  if (!list.length) {
    el.innerHTML = '<div class="empty-state">No expenses yet 🌱</div>';
    return;
  }
  el.innerHTML = list.map(e => `
    <div class="txn-item" id="txn-${e.id}">
      <div class="txn-cat-dot" style="background:${catColor(e.cat)}22;color:${catColor(e.cat)}">${catIcon(e.cat)}</div>
      <div class="txn-body">
        <div class="txn-desc" title="${e.desc}">${e.desc}</div>
        <div class="txn-meta">${e.cat} · ${fmtDate(e.date)}${e.notes ? ' · ' + e.notes : ''}</div>
      </div>
      <div class="txn-amount">${fmt(e.amount)}</div>
      ${showDel ? `<button class="txn-del" onclick="confirmDelete(${e.id})" title="Delete">✕</button>` : ''}
    </div>
  `).join('');
}

function renderCatBreakdown(el, list) {
  if (!list.length) { el.innerHTML = '<div class="empty-state">No data yet</div>'; return; }
  const map = {};
  list.forEach(e => { map[e.cat] = (map[e.cat] || 0) + e.amount; });
  const total = list.reduce((s,e) => s + e.amount, 0);
  const sorted = Object.entries(map).sort((a,b) => b[1] - a[1]);
  el.innerHTML = sorted.map(([cat, amt]) => {
    const pct = total ? Math.round((amt/total)*100) : 0;
    return `
      <div class="cat-row">
        <div class="cat-swatch" style="background:${catColor(cat)}"></div>
        <span class="cat-name">${catIcon(cat)} ${cat}</span>
        <div class="cat-bar-wrap">
          <div class="cat-mini-bar">
            <div class="cat-mini-fill" style="width:${pct}%;background:${catColor(cat)}"></div>
          </div>
        </div>
        <span class="cat-pct">${pct}%</span>
        <span class="cat-amt">${fmt(amt)}</span>
      </div>`;
  }).join('');
}

// ── Spend trend chart (canvas) ────────────────────────────────────────────────
let spendChartInst = null;
function renderSpendChart(monthExp) {
  const days   = daysInMonth(currentMonth);
  const labels = Array.from({length: days}, (_,i) => i+1);
  const data   = labels.map(d => {
    const ds = `${currentMonth}-${String(d).padStart(2,'0')}`;
    return monthExp.filter(e => e.date === ds).reduce((s,e) => s + e.amount, 0);
  });
  const hasData = data.some(v => v > 0);
  const canvas  = document.getElementById('spendChart');
  const emptyEl = document.getElementById('chart-empty');
  emptyEl.style.display = hasData ? 'none' : 'block';
  canvas.style.display  = hasData ? 'block' : 'none';
  document.getElementById('chart-month-label').textContent = monthLabel(currentMonth);
  if (!hasData) return;

  if (spendChartInst) { spendChartInst.destroy(); spendChartInst = null; }
  if (!window.Chart) return;
  const ctx  = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0,-10,0,180);
  grad.addColorStop(0, 'rgba(108,99,255,.45)');
  grad.addColorStop(1, 'rgba(108,99,255,0)');
  spendChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Spent (₹)',
        data: data,
        backgroundColor: data.map(v => v > 0 ? 'rgba(108,99,255,.7)' : 'rgba(108,99,255,.12)'),
        borderRadius: 5,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: ctx => ' ₹' + ctx.raw.toLocaleString('en-IN') } }
      },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,.04)' }, ticks: { color: '#7a8099', font: { size: 10 } } },
        y: { grid: { color: 'rgba(255,255,255,.04)' }, ticks: { color: '#7a8099', callback: v => '₹'+v } }
      }
    }
  });
}

// ── DELETE ────────────────────────────────────────────────────────────────────
let pendingDeleteId = null;
function confirmDelete(id) {
  pendingDeleteId = id;
  const exp = expenses.find(e => e.id === id);
  document.getElementById('modal-title').textContent = 'Delete Expense';
  document.getElementById('modal-body').textContent  = `Delete "${exp?.desc}" (${fmt(exp?.amount)})?`;
  document.getElementById('modal-confirm-btn').onclick = deleteExpense;
  document.getElementById('modal-overlay').classList.add('open');
}
async function deleteExpense() {
  if (dbOnline) {
    try { await apiDelete('/expenses/' + pendingDeleteId); }
    catch (e) { console.warn('DB delete failed:', e); }
  }
  expenses = expenses.filter(e => e.id !== pendingDeleteId);
  saveLocal();
  closeModal();
  const active = document.querySelector('.view.active').id.replace('view-', '');
  if (active === 'dashboard') renderDashboard();
  if (active === 'history')   renderHistory();
  if (active === 'monthly')   renderMonthlySummary();
}
function closeModal() { document.getElementById('modal-overlay').classList.remove('open'); }

// ── CONFIRM CLEAR ALL ─────────────────────────────────────────────────────────
function confirmClearAll() {
  document.getElementById('modal-title').textContent = '⚠ Clear All Data';
  document.getElementById('modal-body').textContent  = 'This will permanently delete ALL expenses. Are you sure?';
  document.getElementById('modal-confirm-btn').onclick = async () => {
    if (dbOnline) {
      try { await apiDelete('/expenses'); } catch (e) { console.warn(e); }
    }
    expenses = [];
    saveLocal();
    closeModal();
    renderDashboard();
  };
  document.getElementById('modal-overlay').classList.add('open');
}

// ── HISTORY VIEW ──────────────────────────────────────────────────────────────
function renderHistory() {
  const q   = (document.getElementById('search-box')?.value || '').toLowerCase();
  const cat = document.getElementById('filter-cat')?.value || '';
  let list  = [...expenses];
  if (q)   list = list.filter(e => e.desc.toLowerCase().includes(q) || e.cat.toLowerCase().includes(q) || (e.notes||'').toLowerCase().includes(q));
  if (cat) list = list.filter(e => e.cat === cat);
  document.getElementById('history-count').textContent = `${list.length} record${list.length !== 1 ? 's' : ''}`;
  renderTxnList(document.getElementById('history-list'), list, true);
}

// ── MONTHLY SUMMARY ───────────────────────────────────────────────────────────
let catChartInst = null;
function renderMonthlySummary() {
  const monthExp = expensesForMonth(currentMonth);
  const total    = monthExp.reduce((s,e) => s + e.amount, 0);
  const days     = [...new Set(monthExp.map(e => e.date))].length;
  const avg      = days ? total / days : 0;

  document.getElementById('summary-month-display').textContent = monthLabel(currentMonth);
  document.getElementById('sum-total').textContent = fmt(total);
  document.getElementById('sum-count').textContent = monthExp.length;
  document.getElementById('sum-avg').textContent   = fmt(avg);

  const catMap = {};
  monthExp.forEach(e => { catMap[e.cat] = (catMap[e.cat] || 0) + e.amount; });
  const topCat = Object.entries(catMap).sort((a,b) => b[1]-a[1])[0];
  document.getElementById('sum-top-cat').textContent = topCat ? catIcon(topCat[0]) + ' ' + topCat[0] : '—';

  renderCatDonut(monthExp, catMap, total);
  renderCatTable(catMap, total);
  renderDayLog(monthExp);
}

function renderCatDonut(monthExp, catMap, total) {
  const canvas  = document.getElementById('catChart');
  const emptyEl = document.getElementById('cat-chart-empty');
  if (!monthExp.length) {
    canvas.style.display = 'none'; emptyEl.style.display = 'block'; return;
  }
  canvas.style.display = 'block'; emptyEl.style.display = 'none';
  if (catChartInst) { catChartInst.destroy(); catChartInst = null; }
  if (!window.Chart) return;
  const cats = Object.keys(catMap);
  catChartInst = new Chart(document.getElementById('catChart').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: cats,
      datasets: [{ data: cats.map(c => catMap[c]), backgroundColor: cats.map(c => catColor(c)), borderWidth: 0, hoverOffset: 8 }]
    },
    options: {
      cutout: '68%',
      plugins: {
        legend: { position: 'bottom', labels: { color: '#7a8099', font:{size:11}, padding:12 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${fmt(ctx.raw)} (${Math.round(ctx.raw/total*100)}%)` } }
      }
    }
  });
}

function renderCatTable(catMap, total) {
  const el = document.getElementById('cat-table');
  const sorted = Object.entries(catMap).sort((a,b) => b[1]-a[1]);
  if (!sorted.length) { el.innerHTML = '<div class="empty-state">No data</div>'; return; }
  el.innerHTML = sorted.map(([cat, amt]) => {
    const pct = total ? Math.round((amt/total)*100) : 0;
    return `
      <div class="cat-row">
        <div class="cat-swatch" style="background:${catColor(cat)}"></div>
        <span class="cat-name">${catIcon(cat)} ${cat}</span>
        <div class="cat-bar-wrap" style="width:100px">
          <div class="cat-mini-bar">
            <div class="cat-mini-fill" style="width:${pct}%;background:${catColor(cat)}"></div>
          </div>
        </div>
        <span class="cat-pct">${pct}%</span>
        <span class="cat-amt">${fmt(amt)}</span>
      </div>`;
  }).join('');
}

function renderDayLog(monthExp) {
  const el = document.getElementById('day-log');
  if (!monthExp.length) { el.innerHTML = '<div class="empty-state">No data for this month</div>'; return; }
  const groups = {};
  monthExp.forEach(e => { (groups[e.date] = groups[e.date] || []).push(e); });
  const sortedDates = Object.keys(groups).sort((a,b) => b.localeCompare(a));
  el.innerHTML = sortedDates.map(date => {
    const dayTotal = groups[date].reduce((s,e) => s+e.amount, 0);
    const items = groups[date].map(e => `
      <div class="txn-item">
        <div class="txn-cat-dot" style="background:${catColor(e.cat)}22;color:${catColor(e.cat)}">${catIcon(e.cat)}</div>
        <div class="txn-body">
          <div class="txn-desc">${e.desc}</div>
          <div class="txn-meta">${e.cat}${e.notes?' · '+e.notes:''}</div>
        </div>
        <div class="txn-amount">${fmt(e.amount)}</div>
      </div>`).join('');
    return `
      <div class="day-group-header">
        <span>${fmtDate(date)}</span>
        <span class="day-group-total">${fmt(dayTotal)}</span>
      </div>
      ${items}`;
  }).join('');
}

// ── BUDGET VIEW ───────────────────────────────────────────────────────────────
const CATEGORIES = Object.keys(CAT_META);

function renderBudgetView() {
  const bval = budget.monthly || '';
  document.getElementById('budget-total').value = bval;

  const monthExp = expensesForMonth(currentMonth);
  const catMap   = {};
  monthExp.forEach(e => { catMap[e.cat] = (catMap[e.cat] || 0) + e.amount; });

  const el = document.getElementById('cat-budget-list');
  el.innerHTML = CATEGORIES.map(cat => {
    const spent  = catMap[cat] || 0;
    const catBud = catBudgets[cat] || '';
    const pct    = catBud ? Math.min(100, Math.round((spent / catBud) * 100)) : 0;
    const barColor = pct >= 90 ? '#ff6584' : pct >= 70 ? '#ffb347' : '#00d4aa';
    return `
      <div class="cat-budget-row">
        <div class="cat-budget-name">${catIcon(cat)} ${cat}</div>
        <input class="cat-budget-input" type="number" placeholder="Limit ₹" value="${catBud}"
          onchange="saveCatBudget('${cat}', this.value)" min="0" />
        <div class="cat-budget-bar">
          <div class="cat-mini-bar">
            <div class="cat-mini-fill" style="width:${pct}%;background:${barColor}"></div>
          </div>
          <div style="font-size:.72rem;color:var(--text-muted);margin-top:.2rem">
            ${catBud ? fmt(spent) + ' of ' + fmt(catBud) : `${fmt(spent)} spent`}
          </div>
        </div>
        <span class="cat-budget-pct">${catBud ? pct+'%' : '—'}</span>
      </div>`;
  }).join('');
}

async function saveBudget() {
  const val   = parseFloat(document.getElementById('budget-total').value);
  const toast = document.getElementById('budget-toast');
  if (!val || val <= 0) return showToast(toast, 'Enter a valid amount ❌', 'error');
  budget.monthly = val;

  if (dbOnline) {
    try { await apiPut('/budgets/monthly', { value: val }); }
    catch (e) { console.warn('DB save failed:', e); }
  }
  saveLocal();
  showToast(toast, `Budget set to ${fmt(val)} ✅`, 'success');
  renderBudgetView();
}

async function saveCatBudget(cat, val) {
  catBudgets[cat] = parseFloat(val) || 0;
  if (dbOnline) {
    try { await apiPut('/budgets/' + encodeURIComponent(cat), { value: catBudgets[cat] }); }
    catch (e) { console.warn('DB save failed:', e); }
  }
  saveLocal();
}

// ── CSV EXPORT ────────────────────────────────────────────────────────────────
function exportCSV() {
  const monthExp = expensesForMonth(currentMonth);
  if (!monthExp.length) return alert('No data for this month!');
  const header = ['Date', 'Description', 'Category', 'Amount (₹)', 'Notes'];
  const rows   = monthExp.map(e => [e.date, `"${e.desc}"`, e.cat, e.amount, `"${e.notes||''}"`]);
  const csv    = [header, ...rows].map(r => r.join(',')).join('\n');
  const blob   = new Blob([csv], { type: 'text/csv' });
  const url    = URL.createObjectURL(blob);
  const a      = document.createElement('a');
  a.href = url; a.download = `expenses_${currentMonth}.csv`; a.click();
  URL.revokeObjectURL(url);
}

// ── INIT ──────────────────────────────────────────────────────────────────────
async function init() {
  const dateInput = document.getElementById('exp-date');
  if (dateInput) dateInput.value = todayStr();

  // Load Chart.js
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js';
  script.onload = async () => {
    await loadData();
    renderDashboard();
  };
  document.head.appendChild(script);
}

document.addEventListener('DOMContentLoaded', init);
