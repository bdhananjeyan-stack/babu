// ===== State =====
const state = {
  stocks: [...STOCKS],
  filtered: [...STOCKS],
  sortCol: 'marketCap',
  sortDir: 'desc',
  page: 1,
  perPage: 15,
  view: 'table', // 'table' | 'card'
};

// ===== Helpers =====
function fmt(n, digits = 2) {
  if (n == null || isNaN(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
function fmtPct(n) {
  if (n == null || isNaN(n)) return '—';
  const s = (n >= 0 ? '+' : '') + fmt(n) + '%';
  return s;
}
function fmtCap(b) {
  if (b == null) return '—';
  if (b >= 1000) return '$' + fmt(b / 1000, 2) + 'T';
  if (b >= 1)    return '$' + fmt(b, 1) + 'B';
  return '$' + fmt(b * 1000, 0) + 'M';
}
function fmtVol(v) {
  if (!v) return '—';
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M';
  if (v >= 1_000)     return (v / 1_000).toFixed(0) + 'K';
  return v;
}
function changeClass(n) {
  if (!n && n !== 0) return 'neutral';
  return n > 0 ? 'positive' : n < 0 ? 'negative' : 'neutral';
}
function getMarketCapCategory(b) {
  if (b >= 200)  return 'mega';
  if (b >= 10)   return 'large';
  if (b >= 2)    return 'mid';
  if (b >= 0.3)  return 'small';
  return 'micro';
}
function inRange(val, min, max) {
  if (val == null) return false;
  if (min !== '' && min !== null && !isNaN(min) && val < +min) return false;
  if (max !== '' && max !== null && !isNaN(max) && val > +max) return false;
  return true;
}

// ===== Filter Logic =====
function applyFilters() {
  const sector   = document.getElementById('filterSector').value;
  const capCat   = document.getElementById('filterMarketCap').value;
  const peMin    = document.getElementById('peMin').value;
  const peMax    = document.getElementById('peMax').value;
  const divMin   = document.getElementById('divMin').value;
  const divMax   = document.getElementById('divMax').value;
  const w52Min   = document.getElementById('w52Min').value;
  const w52Max   = document.getElementById('w52Max').value;
  const priceMin = document.getElementById('priceMin').value;
  const priceMax = document.getElementById('priceMax').value;
  const revMin   = document.getElementById('revMin').value;
  const revMax   = document.getElementById('revMax').value;
  const search   = document.getElementById('globalSearch').value.trim().toLowerCase();

  state.filtered = state.stocks.filter(s => {
    if (sector && s.sector !== sector) return false;
    if (capCat && getMarketCapCategory(s.marketCap) !== capCat) return false;
    if ((peMin || peMax) && !inRange(s.pe, peMin, peMax)) return false;
    if ((divMin || divMax) && !inRange(s.dividend, divMin, divMax)) return false;
    if ((w52Min || w52Max) && !inRange(s.change52w, w52Min, w52Max)) return false;
    if ((priceMin || priceMax) && !inRange(s.price, priceMin, priceMax)) return false;
    if ((revMin || revMax) && !inRange(s.revenueGrowth, revMin, revMax)) return false;
    if (search) {
      const q = search;
      if (!s.ticker.toLowerCase().includes(q) && !s.company.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  state.page = 1;
  sortAndRender();
}

function resetFilters() {
  ['filterSector','filterMarketCap'].forEach(id => document.getElementById(id).value = '');
  ['peMin','peMax','divMin','divMax','w52Min','w52Max','priceMin','priceMax','revMin','revMax','globalSearch']
    .forEach(id => document.getElementById(id).value = '');
  state.filtered = [...state.stocks];
  state.page = 1;
  sortAndRender();
}

// ===== Sort Logic =====
function sortFiltered() {
  const { sortCol, sortDir } = state;
  state.filtered.sort((a, b) => {
    let av = a[sortCol], bv = b[sortCol];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'string') av = av.toLowerCase(), bv = bv.toLowerCase();
    if (av < bv) return sortDir === 'asc' ? -1 : 1;
    if (av > bv) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });
}

function sortAndRender() {
  sortFiltered();
  updateSummary();
  if (state.view === 'table') renderTable();
  else renderCards();
}

function setSort(col) {
  if (state.sortCol === col) {
    state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    state.sortCol = col;
    state.sortDir = col === 'ticker' || col === 'company' || col === 'sector' ? 'asc' : 'desc';
  }
  sortAndRender();
  updateSortHeaders();
}

function updateSortHeaders() {
  document.querySelectorAll('.stocks-table th').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    const icon = th.querySelector('.sort-icon');
    if (icon) icon.textContent = '↕';
    if (th.dataset.col === state.sortCol) {
      th.classList.add(state.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
      if (icon) icon.textContent = state.sortDir === 'asc' ? '↑' : '↓';
    }
  });
}

// ===== Summary Bar =====
function updateSummary() {
  const f = state.filtered;
  document.getElementById('statTotal').textContent = f.length;
  document.getElementById('statGainers').textContent = f.filter(s => s.change1d > 0).length;
  document.getElementById('statLosers').textContent = f.filter(s => s.change1d < 0).length;
  const peStocks = f.filter(s => s.pe != null);
  const avgPE = peStocks.length ? (peStocks.reduce((a, s) => a + s.pe, 0) / peStocks.length) : null;
  document.getElementById('statAvgPE').textContent = avgPE ? fmt(avgPE, 1) : '—';
}

// ===== Pagination =====
function pageSlice() {
  const start = (state.page - 1) * state.perPage;
  return state.filtered.slice(start, start + state.perPage);
}
function totalPages() { return Math.max(1, Math.ceil(state.filtered.length / state.perPage)); }

function renderPagination(containerId) {
  const el = document.getElementById(containerId);
  const total = totalPages();
  if (total <= 1) { el.innerHTML = ''; return; }
  let html = '';
  html += `<button class="page-btn" onclick="goPage(${state.page - 1})" ${state.page === 1 ? 'disabled' : ''}>← Prev</button>`;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - state.page) <= 2) {
      html += `<button class="page-btn ${i === state.page ? 'active' : ''}" onclick="goPage(${i})">${i}</button>`;
    } else if (Math.abs(i - state.page) === 3) {
      html += `<span style="color:var(--text3);padding:0 4px">…</span>`;
    }
  }
  html += `<button class="page-btn" onclick="goPage(${state.page + 1})" ${state.page === total ? 'disabled' : ''}>Next →</button>`;
  el.innerHTML = html;
}
window.goPage = function(p) {
  const total = totalPages();
  if (p < 1 || p > total) return;
  state.page = p;
  if (state.view === 'table') renderTable();
  else renderCards();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// ===== Table Render =====
function renderTable() {
  const tbody = document.getElementById('tableBody');
  const slice = pageSlice();
  if (!slice.length) {
    tbody.innerHTML = `<tr><td colspan="11"><div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 48 48"><path d="M24 4C12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20S35.05 4 24 4zm2 30h-4v-4h4v4zm0-8h-4V14h4v12z" fill="currentColor" opacity=".3"/></svg>
      <div class="empty-title">No stocks match your filters</div>
      <div>Try adjusting or resetting the filters</div>
    </div></td></tr>`;
    renderPagination('pagination');
    return;
  }
  tbody.innerHTML = slice.map(s => `
    <tr>
      <td class="td-ticker">${s.ticker}</td>
      <td class="td-company">${s.company}</td>
      <td><span class="td-sector sector-${s.sector}">${s.sector}</span></td>
      <td class="td-price">$${fmt(s.price)}</td>
      <td class="td-change ${changeClass(s.change1d)}">${fmtPct(s.change1d)}</td>
      <td class="td-change ${changeClass(s.change52w)}">${fmtPct(s.change52w)}</td>
      <td>${fmtCap(s.marketCap)}</td>
      <td>${s.pe ? fmt(s.pe, 1) : '—'}</td>
      <td>${s.dividend ? fmt(s.dividend, 2) + '%' : '—'}</td>
      <td class="${changeClass(s.revenueGrowth)}">${fmtPct(s.revenueGrowth)}</td>
      <td><button class="btn-detail" onclick="openModal('${s.ticker}')">Details</button></td>
    </tr>
  `).join('');
  renderPagination('pagination');
}

// ===== Card Render =====
function renderCards() {
  const grid = document.getElementById('cardsGrid');
  const slice = pageSlice();
  if (!slice.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-title">No stocks match your filters</div>
      <div>Try adjusting or resetting the filters</div>
    </div>`;
    renderPagination('paginationCards');
    return;
  }
  grid.innerHTML = slice.map(s => `
    <div class="stock-card" onclick="openModal('${s.ticker}')">
      <div class="card-top">
        <div>
          <div class="card-ticker">${s.ticker}</div>
          <div class="card-company">${s.company}</div>
        </div>
        <div style="text-align:right">
          <div class="card-price">$${fmt(s.price)}</div>
          <div class="card-change ${changeClass(s.change1d)}">${fmtPct(s.change1d)}</div>
        </div>
      </div>
      <div class="card-divider"></div>
      <div class="card-stats">
        <div class="card-stat"><span class="cs-label">Mkt Cap</span><span class="cs-val">${fmtCap(s.marketCap)}</span></div>
        <div class="card-stat"><span class="cs-label">P/E</span><span class="cs-val">${s.pe ? fmt(s.pe, 1) : '—'}</span></div>
        <div class="card-stat"><span class="cs-label">52W Chg</span><span class="cs-val ${changeClass(s.change52w)}">${fmtPct(s.change52w)}</span></div>
        <div class="card-stat"><span class="cs-label">Div Yield</span><span class="cs-val">${s.dividend ? fmt(s.dividend, 2) + '%' : '—'}</span></div>
      </div>
      <span style="font-size:.7rem;padding:2px 8px;border-radius:20px" class="td-sector sector-${s.sector}">${s.sector}</span>
    </div>
  `).join('');
  renderPagination('paginationCards');
}

// ===== Modal =====
window.openModal = function(ticker) {
  const s = STOCKS.find(x => x.ticker === ticker);
  if (!s) return;

  document.getElementById('modalTicker').textContent = s.ticker;
  document.getElementById('modalCompany').textContent = s.company;
  document.getElementById('modalPrice').textContent = '$' + fmt(s.price);
  const chEl = document.getElementById('modalChange');
  chEl.textContent = fmtPct(s.change1d) + ' today';
  chEl.className = 'modal-change ' + changeClass(s.change1d);

  document.getElementById('msMktCap').textContent = fmtCap(s.marketCap);
  document.getElementById('msPE').textContent = s.pe ? fmt(s.pe, 1) : '—';
  document.getElementById('msDiv').textContent = s.dividend ? fmt(s.dividend, 2) + '%' : '—';
  document.getElementById('ms52H').textContent = '$' + fmt(s.high52w);
  document.getElementById('ms52L').textContent = '$' + fmt(s.low52w);
  document.getElementById('msVol').textContent = fmtVol(s.volume);
  document.getElementById('msSec').textContent = s.sector;
  document.getElementById('msRev').textContent = fmtPct(s.revenueGrowth);

  drawChart(s);
  document.getElementById('modalOverlay').classList.remove('hidden');
};

document.getElementById('modalClose').addEventListener('click', () => {
  document.getElementById('modalOverlay').classList.add('hidden');
});
document.getElementById('modalOverlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) document.getElementById('modalOverlay').classList.add('hidden');
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.getElementById('modalOverlay').classList.add('hidden');
});

// ===== Sparkline Chart =====
function drawChart(stock) {
  const canvas = document.getElementById('priceChart');
  const ctx = canvas.getContext('2d');
  const W = canvas.offsetWidth || 680;
  const H = 200;
  canvas.width = W;
  canvas.height = H;

  // Generate mock price series (52 weeks of weekly closes)
  const low = stock.low52w;
  const high = stock.high52w;
  const current = stock.price;
  const points = 52;
  const prices = [];

  // Simple pseudo-random walk seeded by ticker
  let seed = stock.ticker.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  function rand() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }

  prices.push(low + rand() * (high - low) * 0.5);
  for (let i = 1; i < points - 1; i++) {
    const prev = prices[i - 1];
    const drift = (rand() - 0.48) * (high - low) * 0.08;
    const next = Math.max(low * 0.97, Math.min(high * 1.01, prev + drift));
    prices.push(next);
  }
  prices.push(current);

  const minP = Math.min(...prices) * 0.98;
  const maxP = Math.max(...prices) * 1.02;
  const pad = { top: 16, right: 16, bottom: 24, left: 52 };
  const cw = W - pad.left - pad.right;
  const ch = H - pad.top - pad.bottom;

  function px(i) { return pad.left + (i / (points - 1)) * cw; }
  function py(v) { return pad.top + (1 - (v - minP) / (maxP - minP)) * ch; }

  ctx.clearRect(0, 0, W, H);

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (i / 4) * ch;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + cw, y); ctx.stroke();
    const label = fmt(maxP - (i / 4) * (maxP - minP));
    ctx.fillStyle = '#64748b'; ctx.font = '10px system-ui'; ctx.textAlign = 'right';
    ctx.fillText('$' + label, pad.left - 4, y + 4);
  }

  // Determine color
  const upward = prices[prices.length - 1] >= prices[0];
  const lineColor = upward ? '#22c55e' : '#ef4444';
  const gradColor = upward ? 'rgba(34,197,94,' : 'rgba(239,68,68,';

  // Gradient fill
  const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + ch);
  grad.addColorStop(0, gradColor + '0.25)');
  grad.addColorStop(1, gradColor + '0.0)');
  ctx.beginPath();
  ctx.moveTo(px(0), py(prices[0]));
  for (let i = 1; i < points; i++) ctx.lineTo(px(i), py(prices[i]));
  ctx.lineTo(px(points - 1), pad.top + ch);
  ctx.lineTo(px(0), pad.top + ch);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Line
  ctx.beginPath();
  ctx.moveTo(px(0), py(prices[0]));
  for (let i = 1; i < points; i++) ctx.lineTo(px(i), py(prices[i]));
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Current price dot
  const lx = px(points - 1), ly = py(current);
  ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2);
  ctx.fillStyle = lineColor; ctx.fill();

  // Month labels on x axis
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  ctx.fillStyle = '#64748b'; ctx.font = '10px system-ui'; ctx.textAlign = 'center';
  for (let m = 0; m < 12; m++) {
    const i = Math.round(m * (points - 1) / 11);
    ctx.fillText(months[m], px(i), H - 4);
  }
}

// ===== View Toggle =====
document.getElementById('tableViewBtn').addEventListener('click', () => {
  state.view = 'table';
  document.getElementById('tableView').classList.remove('hidden');
  document.getElementById('cardView').classList.add('hidden');
  document.getElementById('tableViewBtn').classList.add('active');
  document.getElementById('cardViewBtn').classList.remove('active');
  renderTable();
});
document.getElementById('cardViewBtn').addEventListener('click', () => {
  state.view = 'card';
  document.getElementById('cardView').classList.remove('hidden');
  document.getElementById('tableView').classList.add('hidden');
  document.getElementById('cardViewBtn').classList.add('active');
  document.getElementById('tableViewBtn').classList.remove('active');
  renderCards();
});

// ===== Column Sort =====
document.querySelectorAll('.stocks-table th.sortable').forEach(th => {
  th.addEventListener('click', () => setSort(th.dataset.col));
});

// ===== Filter Buttons =====
document.getElementById('applyFilters').addEventListener('click', applyFilters);
document.getElementById('resetFilters').addEventListener('click', resetFilters);
document.getElementById('globalSearch').addEventListener('input', applyFilters);

// ===== Keyboard shortcut: / to focus search =====
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT') {
    e.preventDefault();
    document.getElementById('globalSearch').focus();
  }
});

// ===== Init =====
updateSortHeaders();
applyFilters();
