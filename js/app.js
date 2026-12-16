import { state, initializeStore, saveState, resetState } from "./store.js";
import { closeEmpModal, closeStreamModal, displayName, esc, fmt, openEmpModal, openStreamModal, populateManagers, renderAll, renderTable, switchTab, toast } from "./view.js";

function showStorageError(error) {
  const banner = document.getElementById("storageError");
  banner.hidden = false;
  banner.textContent = `Local database error: ${error instanceof Error ? error.message : String(error)}. Your data may not have been saved.`;
}

window.addEventListener("app-storage-error", event => showStorageError(event.detail));

function bindEvents() {
  // CSV Import Parser (Name, Role, Tier, Dept, Center, Status, Revenue, Margin%, Cost)
  function parseCsv(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return 0;
    const imported = [];
    const ceoId = state.employees.find(x => x.level === 'ceo')?.id || '';
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g);
      if (!cols || cols.length < 2) continue;
      const clean = c => String(c || '').replace(/^"|"$/g, '').trim();
      const name = clean(cols[0]) || ('Role ' + i);
      const role = clean(cols[1]) || 'Team Member';
      const tierRaw = clean(cols[2]).toLowerCase();
      const level = tierRaw.includes('ceo') ? 'ceo' : (tierRaw.includes('head') || tierRaw.includes('vp') ? 'head' : 'ground');
      const dept = clean(cols[3]) || 'General';
      const centerRaw = clean(cols[4]).toLowerCase();
      const roleType = centerRaw.includes('support') || centerRaw.includes('cost') ? 'support' : 'revenue';
      const statusRaw = clean(cols[5]).toLowerCase();
      const status = statusRaw.includes('hire') ? 'hire' : (statusRaw.includes('exit') || statusRaw.includes('layoff') ? 'exit' : 'active');
      const revenue = Math.max(0, Number(clean(cols[6]).replace(/[^0-9.-]/g, '')) || 0);
      const margin = Math.min(100, Math.max(0, Number(clean(cols[7]).replace(/[^0-9.-]/g, '')) || 70));
      const expense = Math.max(0, Number(clean(cols[8]).replace(/[^0-9.-]/g, '')) || 0);
      imported.push({
        id: 'csv-' + Date.now() + '-' + i, name, role, level, managerId: level === 'ceo' ? '' : ceoId,
        dept, roleType, status, revenue, margin, expense, rampMonths: 3, severanceMonths: 2, notes: 'Imported via CSV'
      });
    }
    if (imported.length) {
      state.employees = imported;
      saveState();
      renderAll();
    }
    return imported.length;
  }

  // Events
  document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.getElementById('btnGoFunds').addEventListener('click', () => switchTab('funds'));
  document.getElementById('btnPeriodMonthly').addEventListener('click', () => { state.period = 'monthly'; saveState(); renderAll(); });
  document.getElementById('btnPeriodAnnual').addEventListener('click', () => { state.period = 'annual'; saveState(); renderAll(); });
  document.getElementById('currencySelect').addEventListener('change', e => { state.currency = e.target.value; saveState(); renderAll(); });
  document.getElementById('btnPrivacy').addEventListener('click', () => {
    state.privacyMode = !state.privacyMode;
    saveState();

    toast(state.privacyMode ? 'Role Mode on — personal names hidden' : 'Names visible');
  });

  const moreMenu = document.getElementById('moreMenu');
  document.getElementById('btnMenu').addEventListener('click', e => {
    e.stopPropagation();
    moreMenu.classList.toggle('open');
  });
  document.addEventListener('click', () => moreMenu.classList.remove('open'));

  document.getElementById('btnAddEmp').addEventListener('click', () => openEmpModal(null, 'active'));
  document.getElementById('btnAddHire').addEventListener('click', () => openEmpModal(null, 'hire'));
  document.getElementById('btnAddInflow').addEventListener('click', () => openStreamModal('inflow'));
  document.getElementById('btnAddOutflow').addEventListener('click', () => openStreamModal('outflow'));
  document.getElementById('btnPrint').addEventListener('click', () => { moreMenu.classList.remove('open'); window.print(); });
  document.getElementById('btnImportCsv').addEventListener('click', () => { moreMenu.classList.remove('open'); document.getElementById('csvFileInput').click(); });
  document.getElementById('csvFileInput').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const count = parseCsv(String(reader.result || ''));
      toast(count ? `Imported ${count} roles from CSV` : 'No valid rows found in CSV');
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('cashOnHandInput').addEventListener('change', e => {
    state.cashOnHand = Math.max(0, Number(e.target.value) || 0);
    saveState();

  });

  document.getElementById('btnCloseModal').addEventListener('click', closeEmpModal);
  document.getElementById('btnCancelModal').addEventListener('click', closeEmpModal);
  document.getElementById('btnCloseStreamModal').addEventListener('click', closeStreamModal);
  document.getElementById('btnCancelStream').addEventListener('click', closeStreamModal);
  document.getElementById('empModal').addEventListener('click', e => { if (e.target.id === 'empModal') closeEmpModal(); });
  document.getElementById('streamModal').addEventListener('click', e => { if (e.target.id === 'streamModal') closeStreamModal(); });
  document.getElementById('searchInput').addEventListener('input', renderTable);
  document.getElementById('statusFilter').addEventListener('change', renderTable);

  document.getElementById('empForm').addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('fId').value;
    const payload = {
      id: id || ('e-' + Date.now()),
      name: document.getElementById('fName').value.trim(),
      role: document.getElementById('fRole').value.trim(),
      level: document.getElementById('fLevel').value,
      managerId: document.getElementById('fManager').value,
      dept: document.getElementById('fDept').value.trim(),
      roleType: document.getElementById('fRoleType').value,
      status: document.getElementById('fStatus').value,
      revenue: Math.max(0, Number(document.getElementById('fRevenue').value) || 0),
      margin: Math.min(100, Math.max(0, Number(document.getElementById('fMargin').value) || 0)),
      expense: Math.max(0, Number(document.getElementById('fExpense').value) || 0),
      rampMonths: Math.max(0, Number(document.getElementById('fRamp').value) || 0),
      severanceMonths: Math.max(0, Number(document.getElementById('fSeverance').value) || 0),
      notes: document.getElementById('fNotes').value.trim()
    };
    if (id) {
      const i = state.employees.findIndex(x => x.id === id);
      if (i !== -1) state.employees[i] = payload;
      toast('Saved changes');
    } else {
      state.employees.push(payload);
      toast('Added role');
    }
    saveState(); closeEmpModal(); renderAll();
  });

  document.getElementById('btnDeleteEmp').addEventListener('click', () => {
    const id = document.getElementById('fId').value;
    state.employees = state.employees.filter(x => x.id !== id);
    saveState(); closeEmpModal(); renderAll(); toast('Role removed');
  });

  document.getElementById('streamForm').addEventListener('submit', e => {
    e.preventDefault();
    const type = document.getElementById('sType').value;
    const item = {
      id: (type === 'inflow' ? 'in-' : 'ex-') + Date.now(),
      name: document.getElementById('sName').value.trim(),
      amount: Math.max(0, Number(document.getElementById('sAmount').value) || 0),
      margin: Math.min(100, Math.max(0, Number(document.getElementById('sMargin').value) || 75))
    };
    if (type === 'inflow') state.extraInflows.push(item); else state.companyExpenses.push(item);
    saveState(); closeStreamModal(); renderAll(); toast('Added ' + item.name);
  });

  document.addEventListener('click', e => {
    const ed = e.target.closest('[data-edit-id]');
    if (ed) { const emp = state.employees.find(x => x.id === ed.dataset.editId); if (emp) openEmpModal(emp); return; }
    const hr = e.target.closest('[data-promote-hire]');
    if (hr) { const emp = state.employees.find(x => x.id === hr.dataset.promoteHire); if (emp) { emp.status = 'active'; saveState(); renderAll(); toast('Marked as Active FTE'); } return; }
    const kp = e.target.closest('[data-keep-emp]');
    if (kp) { const emp = state.employees.find(x => x.id === kp.dataset.keepEmp); if (emp) { emp.status = 'active'; saveState(); renderAll(); toast('Retained role'); } return; }
    const rm = e.target.closest('[data-remove-emp]');
    if (rm) { const emp = state.employees.find(x => x.id === rm.dataset.removeEmp); if (emp) { state.employees = state.employees.filter(x => x.id !== emp.id); saveState(); renderAll(); toast('Exit confirmed'); } return; }
    const ds = e.target.closest('[data-del-stream]');
    if (ds) {
      if (ds.dataset.delStream === 'inflow') state.extraInflows = state.extraInflows.filter(x => x.id !== ds.dataset.id);
      else state.companyExpenses = state.companyExpenses.filter(x => x.id !== ds.dataset.id);
      saveState(); renderAll(); toast('Removed');
    }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.streamName || t.dataset.streamAmt) {
      const list = (t.dataset.streamName || t.dataset.streamAmt) === 'inflow' ? state.extraInflows : state.companyExpenses;
      const item = list.find(x => x.id === t.dataset.id);
      if (item) {
        if (t.dataset.streamName) item.name = t.value.trim();
        else item.amount = Math.max(0, Number(t.value) || 0);
        saveState(); renderAll();
      }
    }
  });

  document.getElementById('btnExportCsv').addEventListener('click', () => {
    moreMenu.classList.remove('open');
    const header = ['Name', 'Role', 'Tier', 'Dept', 'Center', 'Status', 'Monthly Revenue', 'Gross Margin %', 'Monthly Cost', 'Ramp Months', 'Severance Months'];
    const lines = [header.join(',')];
    state.employees.forEach(e => {
      lines.push([displayName(e), e.role, e.level, e.dept, e.roleType, e.status, e.revenue, e.margin, e.expense, e.rampMonths || 0, e.severanceMonths || 0].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'business-flow.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    toast('Exported CSV');
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    moreMenu.classList.remove('open');
    resetState().then(() => { renderAll(); toast('Reset demo data'); });
  });
}

async function startApp() {
  await initializeStore();
  bindEvents();
  renderAll();
}

startApp().catch(error => {
  showStorageError(error);
  console.error("Business Flow initialization failed", error);
});
