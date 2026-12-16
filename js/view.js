import { state } from "./store.js";
import { classify, computeModel, empGrossProfit } from "./model.js";
import { CURRENCY_META, CURRENCY_ORDER, fromDisplay as convertFromDisplay, toDisplay as convertToDisplay } from "./currency.js";

export { CURRENCY_META, CURRENCY_ORDER };

const currentDate = new Date();
const CURRENT_MONTH_LABEL = currentDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();
const CURRENT_MONTH_NAME = currentDate.toLocaleString('en-US', { month: 'long' });
const CURRENT_YEAR_LABEL = String(currentDate.getFullYear());

export function mult() { return state.period === 'annual' ? 12 : 1; }
export function toDisplay(usdValue) { return convertToDisplay(usdValue, state.currency); }
export function fromDisplay(displayValue) { return convertFromDisplay(displayValue, state.currency); }

export function fmt(n, applyPeriod = true) {
    const val = toDisplay(n) * (applyPeriod ? mult() : 1);
    const meta = CURRENCY_META[state.currency] || CURRENCY_META.USD;
    const sign = val < 0 ? '-' : '';
    return sign + meta.symbol + Math.abs(Math.round(val)).toLocaleString(meta.locale);
  }

export function fmtCompact(n, applyPeriod = true) {
    const val = toDisplay(n) * (applyPeriod ? mult() : 1);
    const meta = CURRENCY_META[state.currency] || CURRENCY_META.USD;
    const sign = val < 0 ? '-' : '';
    const abs = Math.abs(val);
    if (abs >= 1000000000) return sign + meta.symbol + (abs / 1000000000).toFixed(1) + 'B';
    if (abs >= 1000000) return sign + meta.symbol + (abs / 1000000).toFixed(1) + 'M';
    if (abs >= 1000) return sign + meta.symbol + Math.round(abs / 1000) + 'k';
    return sign + meta.symbol + Math.round(abs);
  }

export function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

export function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('show'), 2300);
  }

export function displayName(e) {
    if (state.privacyMode) return e.role;
    return e.name;
  }

export function displaySubRole(e) {
    if (state.privacyMode) return e.dept + ' · ' + (e.roleType === 'support' ? 'Cost Center' : 'Profit Center');
    return e.role;
  }

export function mgrName(id) {
    if (!id) return 'Board';
    const m = state.employees.find(x => x.id === id);
    return m ? displayName(m) : '—';
  }

export function renderKPIs(t) {
    const runwayText = t.runwayMonths === Infinity
      ? `Cash-positive · ${fmtCompact(state.cashOnHand, false)} cash`
      : `${t.runwayMonths.toFixed(1)} mo runway (${fmtCompact(state.cashOnHand, false)})`;
    const breakEvenGap = t.breakEvenRevenue === null ? null : t.totalRev - t.breakEvenRevenue;
    const breakEvenText = breakEvenGap === null
      ? 'No positive gross margin to estimate break-even.'
      : Math.abs(breakEvenGap) < 0.5
        ? 'At break-even revenue.'
        : `${breakEvenGap > 0 ? 'Above' : 'Below'} break-even by ${fmt(Math.abs(breakEvenGap))}`;
    document.getElementById('kpiGrid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label"><span>Gross Profit</span><span class="badge badge-green">${t.grossMarginPct.toFixed(0)}% Margin</span></div>
        <div class="kpi-val text-green">${fmt(t.totalGP)}</div>
        <div class="kpi-sub">On ${fmt(t.totalRev)} total revenue</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>Operating Expenses</span><span class="badge badge-slate">G&amp;A ${t.overheadPct.toFixed(0)}% of GP</span></div>
        <div class="kpi-val text-red">${fmt(t.totalOpex)}</div>
        <div class="kpi-sub">${t.current.length} FTEs (${fmtCompact(t.staffExp)}) · Ops ${fmtCompact(t.compExp)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>Operating Profit (EBITDA)</span><span class="badge ${t.ebitda >= 0 ? 'badge-green' : 'badge-red'}">${t.ebitdaMargin.toFixed(1)}%</span></div>
        <div class="kpi-val ${t.ebitda >= 0 ? 'text-green' : 'text-red'}">${fmt(t.ebitda)}</div>
        <div class="kpi-sub">${runwayText} · Post-ramp: <strong class="text-blue">${fmtCompact(t.steadyStateEbitda)}</strong></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>Break-even Revenue</span><span class="badge badge-blue">Current margin</span></div>
        <div class="kpi-val text-blue">${t.breakEvenRevenue === null ? '—' : fmt(t.breakEvenRevenue)}</div>
        <div class="kpi-sub">${breakEvenText}</div>
      </div>
    `;
  }

export function renderMoneyFlow(t) {
    const extra = state.extraInflows.map(i => `<li><span>${esc(i.name)} (${i.margin}%)</span><strong>${fmt(i.amount * (i.margin / 100))}</strong></li>`).join('');
    const exp = state.companyExpenses.map(i => `<li><span>${esc(i.name)}</span><strong>${fmt(i.amount)}</strong></li>`).join('');
    document.getElementById('moneyFlowStrip').innerHTML = `
      <div class="flow-box inflow">
        <div style="display:flex;justify-content:space-between;font-size:13px;"><strong class="text-green">Gross Profit In</strong><strong class="text-green">${fmt(t.totalGP)}</strong></div>
        <ul class="flow-list"><li><span>Staff Gross Profit</span><strong>${fmt(t.staffGP)}</strong></li>${extra}</ul>
      </div>
      <div class="flow-arrow">→</div>
      <div class="flow-box pool">
        <div style="font-size:11px;font-weight:600;color:var(--muted);">OPERATING PROFIT (EBITDA)</div>
        <div style="font-size:22px;font-weight:700;margin:3px 0;" class="${t.ebitda >= 0 ? 'text-green' : 'text-red'}">${fmt(t.ebitda)}</div>
        <div style="font-size:12px;color:var(--muted);">Post-ramp plan: <strong class="text-blue">${fmt(t.steadyStateEbitda)}</strong></div>
      </div>
      <div class="flow-arrow">→</div>
      <div class="flow-box outflow">
        <div style="display:flex;justify-content:space-between;font-size:13px;"><strong class="text-red">OPEX Out</strong><strong class="text-red">${fmt(t.totalOpex)}</strong></div>
        <ul class="flow-list"><li><span>Loaded Payroll (${t.current.length} FTE)</span><strong>${fmt(t.staffExp)}</strong></li>${exp}</ul>
      </div>
    `;
  }

export function renderCard(e) {
    const c = classify(state, e);
    const statsHtml = e.roleType === 'support'
      ? `<span class="card-sub">Cost Center</span><strong class="text-red">Cost ${fmtCompact(e.expense)}</strong>`
      : `<span class="text-green">GP ${fmtCompact(c.gp)}</span><span class="text-red">Cost ${fmtCompact(e.expense)}</span><strong class="${c.net >= 0 ? 'text-green' : 'text-red'}">${c.net >= 0 ? '+' : ''}${fmtCompact(c.net)}</strong>`;
    return `
      <div class="emp-node ${c.cls}" data-edit-id="${esc(e.id)}" role="button" tabindex="0">
        <div class="emp-top">
          <div class="emp-name">${esc(displayName(e))}</div>
          <span class="badge ${c.badge}">${c.label}</span>
        </div>
        <div class="emp-role">${esc(displaySubRole(e))}</div>
        <div class="emp-stats">${statsHtml}</div>
      </div>
    `;
  }

export function renderOrgTree() {
    const ceos = state.employees.filter(e => e.level === 'ceo');
    const heads = state.employees.filter(e => e.level === 'head');
    const ground = state.employees.filter(e => e.level === 'ground');
    const assigned = new Set();

    const branches = heads.map(h => {
      const reps = ground.filter(g => g.managerId === h.id);
      reps.forEach(r => assigned.add(r.id));
      const podActive = [h, ...reps].filter(x => x.status === 'active' || x.status === 'exit');
      const podGP = podActive.reduce((s, x) => s + empGrossProfit(state, x), 0);
      const podCost = podActive.reduce((s, x) => s + (Number(x.expense) || 0), 0);
      const podNet = podGP - podCost;
      const podLabel = h.roleType === 'support'
        ? `${esc(h.dept)} Pod · Overhead ${fmtCompact(podCost)}`
        : `${esc(h.dept)} Pod · Net ${podNet >= 0 ? '+' : ''}${fmtCompact(podNet)}`;
      return `
        <div class="dept-branch">
          <div class="pod-pill">${podLabel}</div>
          ${renderCard(h)}
          ${reps.length ? `<div class="children-stack">${reps.map(renderCard).join('')}</div>` : ''}
        </div>
      `;
    }).join('');

    const rest = ground.filter(g => !assigned.has(g.id));
    const restBranch = rest.length ? `<div class="dept-branch"><div class="pod-pill">Other Roles</div><div class="children-stack" style="margin-top:0;padding-top:0;">${rest.map(renderCard).join('')}</div></div>` : '';

    document.getElementById('orgTree').innerHTML = `
      <div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center;">
        ${ceos.length ? ceos.map(renderCard).join('') : '<span class="card-sub">No CEO defined</span>'}
      </div>
      <div class="tree-branch-row">${branches}${restBranch}</div>
    `;
  }

export function renderCashAndMargins(t) {
    document.getElementById('cashOnHandInput').value = Math.round(toDisplay(state.cashOnHand));
    document.getElementById('cashCurrencyCode').textContent = state.currency;
    const m6 = t.months[5];
    const diff6 = m6.planCash - m6.baseCash;
    document.getElementById('runwaySummary').innerHTML =
      `Month 6 Cash: <strong>${fmt(m6.planCash, false)}</strong> (${diff6 >= 0 ? '+' : ''}${fmt(diff6, false)} vs. baseline) · Lowest point: <strong>${fmt(t.minPlanCash, false)}</strong>`;

    // 6-Month Cash SVG Chart (Baseline vs. With Ramp & Severance Plan)
    const allVals = [state.cashOnHand, ...t.months.map(x => x.baseCash), ...t.months.map(x => x.planCash)];
    const minV = Math.min(...allVals) * 0.92;
    const maxV = Math.max(...allVals, 1) * 1.05;
    const span = Math.max(1, maxV - minV);
    const W = 680, H = 175, padL = 62, padR = 24, padT = 18, padB = 28;
    const xAt = idx => padL + (idx / 6) * (W - padL - padR);
    const yAt = v => padT + (1 - (v - minV) / span) * (H - padT - padB);

    const basePts = [state.cashOnHand, ...t.months.map(x => x.baseCash)].map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
    const planPts = [state.cashOnHand, ...t.months.map(x => x.planCash)].map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
    const labels = ['Now', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6'];

    document.getElementById('cashProjectionChart').innerHTML = `
      <div style="overflow-x:auto;">
        <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-labelledby="cashChartTitle cashChartDescription" style="min-width:500px;display:block;">
          <title id="cashChartTitle">Six-month cash balance forecast</title>
          <desc id="cashChartDescription">Baseline cash and the planned cash balance with hiring ramps and exit costs. Planned month six cash is ${fmt(m6.planCash, false)}.</desc>
          <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--hairline)" />
          <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="var(--hairline)" />
          <text x="0" y="${padT + 4}" font-size="10.5" fill="var(--muted)">${fmtCompact(maxV, false)}</text>
          <text x="0" y="${H - padB}" font-size="10.5" fill="var(--muted)">${fmtCompact(minV, false)}</text>
          <polyline fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 4" points="${basePts}" />
          <polyline fill="none" stroke="var(--blue)" stroke-width="3" points="${planPts}" />
          ${labels.map((lb, i) => {
            const pv = i === 0 ? state.cashOnHand : t.months[i - 1].planCash;
            return `
              <circle cx="${xAt(i)}" cy="${yAt(pv)}" r="4" fill="var(--blue)" />
              <text x="${xAt(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${lb}</text>
            `;
          }).join('')}
          <text x="${W - padR}" y="${padT - 4}" text-anchor="end" font-size="10.5" font-weight="600" fill="var(--blue)">Blue: With Hires (Ramp) &amp; Exits (Severance) · Dashed: Baseline</text>
        </svg>
      </div>
    `;

    document.getElementById('inflowList').innerHTML = `
      <div class="stream-row">
        <div><strong>Staff Gross Profit</strong><div class="card-sub">From ${fmt(t.staffRev)} attributed revenue</div></div>
        <div class="num text-green" style="font-weight:700;">${fmt(t.staffGP)}</div>
        <span class="badge badge-slate">Auto</span>
      </div>
      ${state.extraInflows.map(i => `
        <div class="stream-row">
          <input type="text" value="${esc(i.name)}" data-stream-name="inflow" data-id="${i.id}">
          <input type="number" min="0" step="500" value="${Math.round(toDisplay(i.amount))}" data-stream-amt="inflow" data-id="${i.id}" title="Monthly revenue (${state.currency})">
          <button class="btn btn-sm btn-red" data-del-stream="inflow" data-id="${i.id}">✕</button>
        </div>
      `).join('')}
    `;

    document.getElementById('outflowList').innerHTML = `
      <div class="stream-row">
        <div><strong>Loaded Payroll (${t.current.length} FTE)</strong></div>
        <div class="num text-red" style="font-weight:700;">${fmt(t.staffExp)}</div>
        <span class="badge badge-slate">Auto</span>
      </div>
      ${state.companyExpenses.map(i => `
        <div class="stream-row">
          <input type="text" value="${esc(i.name)}" data-stream-name="outflow" data-id="${i.id}">
          <input type="number" min="0" step="500" value="${Math.round(toDisplay(i.amount))}" data-stream-amt="outflow" data-id="${i.id}" title="Monthly expense (${state.currency})">
          <button class="btn btn-sm btn-red" data-del-stream="outflow" data-id="${i.id}">✕</button>
        </div>
      `).join('')}
    `;

    const scored = t.current.map(e => ({ e, c: classify(state, e) }));
    const profit = scored.filter(x => x.c.key === 'profit').sort((a, b) => b.c.net - a.c.net);
    const low = scored.filter(x => x.c.key === 'low' || x.c.key === 'exit').sort((a, b) => a.c.net - b.c.net);
    const support = scored.filter(x => x.c.key === 'support');

    document.getElementById('profitCountBadge').textContent = profit.length;
    document.getElementById('overheadBadge').textContent = 'Support Overhead: ' + t.overheadPct.toFixed(1) + '% of GP';

    document.getElementById('profitMakersList').innerHTML = profit.length
      ? profit.map(({ e, c }) => `
          <div class="perf-item" data-edit-id="${e.id}">
            <div><strong>${esc(displayName(e))}</strong><div class="card-sub">${esc(displaySubRole(e))} · ${e.margin}% GM</div></div>
            <div style="text-align:right;"><strong class="text-green">+${fmt(c.net)}</strong><div class="card-sub">${c.roi.toFixed(1)}x GP/Cost</div></div>
          </div>
        `).join('')
      : '<p class="card-sub">None</p>';

    document.getElementById('lowMakersList').innerHTML = (low.length
      ? low.map(({ e, c }) => `
          <div class="perf-item" data-edit-id="${e.id}">
            <div><strong>${esc(displayName(e))}</strong><div class="card-sub">${esc(displaySubRole(e))} · ${e.margin}% GM</div></div>
            <div style="text-align:right;"><strong class="${c.net >= 0 ? 'text-amber' : 'text-red'}">${c.net >= 0 ? '+' : ''}${fmt(c.net)}</strong><div><span class="badge ${c.badge}">${c.label}</span></div></div>
          </div>
        `).join('')
      : '<p class="card-sub">All revenue roles are above target.</p>') + (support.length ? `
        <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--hairline);">
          <div class="card-sub" style="margin-bottom:6px;">Core Cost Centers (Tracked as % of Gross Profit, not Loss)</div>
          ${support.map(({ e }) => `<div class="perf-item" data-edit-id="${e.id}"><div><strong>${esc(displayName(e))}</strong><div class="card-sub">${esc(displaySubRole(e))}</div></div><strong>${fmt(e.expense)}</strong></div>`).join('')}
        </div>
      ` : '');
  }

export function renderDecisions(t) {
    document.getElementById('hireList').innerHTML = t.hires.length
      ? t.hires.map(e => {
          const gp = empGrossProfit(state, e);
          const net = gp - (Number(e.expense) || 0);
          return `
            <div class="perf-item" style="cursor:default;">
              <div style="cursor:pointer;" data-edit-id="${e.id}">
                <strong>${esc(displayName(e))}</strong> <span class="badge badge-blue">${e.rampMonths || 0}m ramp</span>
                <div class="card-sub">${esc(displaySubRole(e))} · Post-ramp ${net >= 0 ? '+' : ''}${fmt(net)}</div>
              </div>
              <button class="btn btn-sm btn-green" data-promote-hire="${e.id}">Hire</button>
            </div>
          `;
        }).join('')
      : '<p class="card-sub">No planned hires.</p>';

    document.getElementById('layoffImpactBadge').textContent = 'Run-rate saves ' + fmt(t.exitMonthlySavings);
    document.getElementById('layoffList').innerHTML = t.exits.length
      ? t.exits.map(e => {
          const gp = empGrossProfit(state, e);
          const net = gp - (Number(e.expense) || 0);
          const sevCash = (Number(e.expense) || 0) * (Number(e.severanceMonths) || 0);
          return `
            <div class="perf-item" style="cursor:default;background:rgba(255,59,48,0.06);">
              <div style="cursor:pointer;" data-edit-id="${e.id}">
                <strong>${esc(displayName(e))}</strong> <span class="badge badge-red">${e.severanceMonths || 0}m sev (${fmtCompact(sevCash, false)})</span>
                <div class="card-sub">${esc(displaySubRole(e))} · Current net ${fmt(net)}</div>
              </div>
              <div style="display:flex;gap:5px;">
                <button class="btn btn-sm" data-keep-emp="${e.id}">Retain</button>
                <button class="btn btn-sm btn-red" data-remove-emp="${e.id}">Confirm</button>
              </div>
            </div>
          `;
        }).join('')
      : '<p class="card-sub">No exit scenarios active.</p>';

    renderTable();
  }

export function renderTable() {
    const q = (document.getElementById('searchInput').value || '').trim().toLowerCase();
    const f = document.getElementById('statusFilter').value;
    const rows = state.employees.filter(e => {
      const c = classify(state, e);
      if (q && !(`${displayName(e)} ${e.role} ${e.dept}`).toLowerCase().includes(q)) return false;
      if (f === 'profit') return c.key === 'profit';
      if (f === 'low') return c.key === 'low';
      if (f === 'hire') return c.key === 'hire';
      if (f === 'exit') return c.key === 'exit';
      if (f === 'support') return c.key === 'support';
      return true;
    });
    document.getElementById('empTableBody').innerHTML = rows.length
      ? rows.map(e => {
          const c = classify(state, e);
          return `
            <tr>
              <td><strong>${esc(displayName(e))}</strong><div class="card-sub">${esc(displaySubRole(e))}</div></td>
              <td>${esc(e.dept)}<div class="card-sub">→ ${esc(mgrName(e.managerId))}</div></td>
              <td class="num">${e.roleType === 'support' ? '—' : fmt(e.revenue)}</td>
              <td class="num text-green">${e.roleType === 'support' ? '—' : fmt(c.gp)}</td>
              <td class="num text-red">${fmt(e.expense)}</td>
              <td class="num ${c.net >= 0 ? 'text-green' : 'text-red'}" style="font-weight:700;">${e.roleType === 'support' ? 'Cost Center' : ((c.net >= 0 ? '+' : '') + fmt(c.net))}</td>
              <td><span class="badge ${c.badge}">${c.label}</span></td>
              <td><button class="btn btn-sm" data-edit-id="${e.id}">Edit</button></td>
            </tr>
          `;
        }).join('')
      : '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:16px;">No matching roles.</td></tr>';
  }

export function populateManagers(currentId, selectedId) {
    const sel = document.getElementById('fManager');
    const mgrs = state.employees.filter(x => x.id !== currentId && (x.level === 'ceo' || x.level === 'head'));
    sel.innerHTML = `<option value="">Board / Top Level</option>` + mgrs.map(m => `<option value="${m.id}">${esc(displayName(m))}</option>`).join('');
    sel.value = selectedId || '';
  }

export function openEmpModal(emp, presetStatus) {
    const isEdit = Boolean(emp);
    document.getElementById('modalTitle').textContent = isEdit ? 'Edit Role' : (presetStatus === 'hire' ? 'Plan New Hire' : 'Add Role');
    document.getElementById('fId').value = isEdit ? emp.id : '';
    document.getElementById('fName').value = isEdit ? emp.name : '';
    document.getElementById('fRole').value = isEdit ? emp.role : '';
    document.getElementById('fLevel').value = isEdit ? emp.level : 'ground';
    document.getElementById('fDept').value = isEdit ? emp.dept : 'Sales';
    document.getElementById('fRoleType').value = isEdit ? emp.roleType : 'revenue';
    document.getElementById('fStatus').value = isEdit ? emp.status : (presetStatus || 'active');
    document.querySelector('label[for="fRevenue"]').textContent = `Monthly Attributed Revenue (${state.currency})`;
    document.querySelector('label[for="fExpense"]').textContent = `Monthly Fully-Loaded Cost (${state.currency})`;
    document.getElementById('fRevenue').value = isEdit ? Math.round(toDisplay(emp.revenue)) : 0;
    document.getElementById('fMargin').value = isEdit ? (emp.margin ?? 70) : 70;
    document.getElementById('fExpense').value = isEdit ? Math.round(toDisplay(emp.expense)) : Math.round(toDisplay(6500));
    document.getElementById('fRamp').value = isEdit ? (emp.rampMonths ?? 3) : 3;
    document.getElementById('fSeverance').value = isEdit ? (emp.severanceMonths ?? 2) : 2;
    document.getElementById('fNotes').value = isEdit ? (emp.notes || '') : '';
    const defMgr = state.employees.find(x => x.level === 'head')?.id || state.employees.find(x => x.level === 'ceo')?.id || '';
    populateManagers(isEdit ? emp.id : '', isEdit ? emp.managerId : defMgr);
    document.getElementById('btnDeleteEmp').style.display = isEdit ? 'inline-flex' : 'none';
    document.getElementById('empModal').classList.add('open');
  }

export function closeEmpModal() { document.getElementById('empModal').classList.remove('open'); }
export function openStreamModal(type) {
    document.getElementById('sType').value = type;
    document.getElementById('streamModalTitle').textContent = type === 'inflow' ? 'Add Revenue Channel' : 'Add Expense';
    document.getElementById('sMarginWrap').style.display = type === 'inflow' ? 'flex' : 'none';
    document.querySelector('label[for="sAmount"]').textContent = `Monthly Amount (${state.currency})`;
    document.getElementById('sName').value = '';
    document.getElementById('sAmount').value = Math.round(toDisplay(5000));
    document.getElementById('sMargin').value = 75;
    document.getElementById('streamModal').classList.add('open');
  }
export function closeStreamModal() { document.getElementById('streamModal').classList.remove('open'); }
export function switchTab(name) {
    document.querySelectorAll('.tab-btn').forEach(button => {
      const selected = button.dataset.tab === name;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    document.querySelectorAll('.panel').forEach(panel => {
      const selected = panel.id === `tab-${name}`;
      panel.classList.toggle('active', selected);
      panel.setAttribute('aria-hidden', String(!selected));
    });
  }


const ICON_EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
const ICON_EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

export function applyTheme() {
  const isDark = state.theme !== 'light';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  const button = document.getElementById('btnTheme');
  button.title = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
  button.setAttribute('aria-label', button.title);
}

export function renderAll() {
    applyTheme();
    const currencyButton = document.getElementById('btnCurrency');
    const currency = CURRENCY_META[state.currency] || CURRENCY_META.USD;
    const nextCode = CURRENCY_ORDER[(CURRENCY_ORDER.indexOf(state.currency) + 1) % CURRENCY_ORDER.length];
    const nextCurrency = CURRENCY_META[nextCode];
    currencyButton.textContent = currency.label;
    currencyButton.title = `Currency: ${currency.name} — click to switch to ${nextCurrency.label}`;
    currencyButton.setAttribute('aria-label', `Current currency ${currency.name}. Click to switch to ${nextCurrency.name}`);
    const btnMonthly = document.getElementById('btnPeriodMonthly');
    const btnAnnual = document.getElementById('btnPeriodAnnual');
    btnMonthly.textContent = CURRENT_MONTH_LABEL;
    btnAnnual.textContent = CURRENT_YEAR_LABEL;
    const isAnnual = state.period === 'annual';
    btnMonthly.classList.toggle('active', !isAnnual);
    btnAnnual.classList.toggle('active', isAnnual);
    btnMonthly.setAttribute('aria-label', `Monthly view for ${CURRENT_MONTH_NAME}`);
    btnAnnual.setAttribute('aria-label', `Annualized view for ${CURRENT_YEAR_LABEL} (12 times the monthly run rate)`);
    btnMonthly.setAttribute('aria-pressed', String(!isAnnual));
    btnAnnual.setAttribute('aria-pressed', String(isAnnual));
    btnMonthly.title = `Monthly run rate for ${CURRENT_MONTH_NAME}`;
    btnAnnual.title = `Annualized run rate for ${CURRENT_YEAR_LABEL}`;
    const privBtn = document.getElementById('btnPrivacy');
    privBtn.classList.toggle('active-toggle', state.privacyMode);
    privBtn.innerHTML = state.privacyMode ? ICON_EYE_OFF : ICON_EYE;
    privBtn.title = state.privacyMode ? 'Role Mode On — Click to Show Names' : 'Enable Role Mode (Hide Personal Names)';
    privBtn.setAttribute('aria-label', privBtn.title);
    document.querySelectorAll('.period-label').forEach(el => el.textContent = state.period === 'annual' ? CURRENT_YEAR_LABEL : CURRENT_MONTH_LABEL);

    const t = computeModel(state);
    renderKPIs(t);
    renderMoneyFlow(t);
    renderOrgTree();
    renderCashAndMargins(t);
    renderDecisions(t);
  }
