import { state, initializeStore, restoreState, saveState, resetState } from "./store.js";
import { CURRENCY_META, CURRENCY_ORDER, closeEmpModal, closeStreamModal, displayName, fromDisplay, openEmpModal, openStreamModal, populateManagers, renderAll, renderTable, switchTab, toast, toDisplay } from "./view.js";
import { buildCashForecastCsv } from "./forecast.js";

function showStorageError(error) {
  const banner = document.getElementById("storageError");
  banner.hidden = false;
  banner.textContent = `Local database error: ${error instanceof Error ? error.message : String(error)}. Your data may not have been saved.`;
}

window.addEventListener("app-storage-error", event => showStorageError(event.detail));
window.addEventListener("app-storage-saved", () => {
  document.getElementById("storageError").hidden = true;
});

function showRestoreError(error) {
  const banner = document.getElementById("storageError");
  banner.hidden = false;
  banner.textContent = `Could not restore backup: ${error instanceof Error ? error.message : String(error)}`;
}

function showImportError(error) {
  const banner = document.getElementById("storageError");
  banner.hidden = false;
  banner.textContent = `CSV import failed: ${error instanceof Error ? error.message : String(error)}`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function bindEvents() {
  // CSV Import Parser (Name, Role, Tier, Dept, Center, Status, Revenue, Margin%, Cost)
  function parseCsvRow(line) {
    const columns = [];
    let value = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const character = line[index];
      if (character === '"' && quoted && line[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = !quoted;
      } else if (character === "," && !quoted) {
        columns.push(value);
        value = "";
      } else {
        value += character;
      }
    }
    if (quoted) throw new Error("CSV row contains an unclosed quoted field.");
    columns.push(value);
    return columns;
  }

  function parseCsv(text) {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return 0;
    const imported = [];
    const ceoId = state.employees.find(x => x.level === 'ceo')?.id || '';
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvRow(lines[i]);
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
      const revenue = Math.max(0, fromDisplay(Number(clean(cols[6]).replace(/[^0-9.-]/g, '')) || 0));
      const parsedMargin = Number(clean(cols[7]).replace(/[^0-9.-]/g, ''));
      const margin = Math.min(100, Math.max(0, Number.isFinite(parsedMargin) ? parsedMargin : 70));
      const expense = Math.max(0, fromDisplay(Number(clean(cols[8]).replace(/[^0-9.-]/g, '')) || 0));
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
  const tabButtons = [...document.querySelectorAll('.tab-btn')];
  tabButtons.forEach((button, index) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
    button.addEventListener('keydown', event => {
      const direction = getComputedStyle(document.documentElement).direction === 'rtl' ? -1 : 1;
      let nextIndex;
      if (event.key === 'ArrowRight') nextIndex = index + direction;
      else if (event.key === 'ArrowLeft') nextIndex = index - direction;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabButtons.length - 1;
      else return;

      event.preventDefault();
      const nextButton = tabButtons[(nextIndex + tabButtons.length) % tabButtons.length];
      switchTab(nextButton.dataset.tab);
      nextButton.focus();
    });
  });
  document.getElementById('btnGoFunds').addEventListener('click', () => {
    switchTab('funds');
    document.getElementById('nav-funds').focus();
  });
  document.getElementById('btnPeriodMonthly').addEventListener('click', () => { state.period = 'monthly'; saveState(); renderAll(); });
  document.getElementById('btnPeriodAnnual').addEventListener('click', () => { state.period = 'annual'; saveState(); renderAll(); });
  document.getElementById('btnCurrency').addEventListener('click', () => {
    const index = CURRENCY_ORDER.indexOf(state.currency);
    state.currency = CURRENCY_ORDER[(index + 1) % CURRENCY_ORDER.length];
    saveState();
    renderAll();
    const currency = CURRENCY_META[state.currency];
    toast(`Display currency: ${currency.name} · illustrative rate`);
  });
  document.getElementById('btnTheme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    saveState();
    renderAll();
    toast(state.theme === 'dark' ? 'Dark mode' : 'Light mode');
  });
  document.getElementById('btnPrivacy').addEventListener('click', () => {
    state.privacyMode = !state.privacyMode;
    saveState();
    renderAll();
    toast(state.privacyMode ? 'Role Mode on — personal names hidden' : 'Names visible');
  });

  const moreMenu = document.getElementById('moreMenu');
  const menuButton = document.getElementById('btnMenu');
  function closeMoreMenu() {
    moreMenu.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
  }
  menuButton.addEventListener('click', event => {
    event.stopPropagation();
    const isOpen = !moreMenu.classList.contains('open');
    moreMenu.classList.toggle('open', isOpen);
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
  document.addEventListener('click', closeMoreMenu);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && moreMenu.classList.contains('open')) {
      closeMoreMenu();
      menuButton.focus();
    }
  });

  document.getElementById('btnAddEmp').addEventListener('click', () => openEmpModal(null, 'active'));
  document.getElementById('btnAddHire').addEventListener('click', () => openEmpModal(null, 'hire'));
  document.getElementById('btnAddInflow').addEventListener('click', () => openStreamModal('inflow'));
  document.getElementById('btnAddOutflow').addEventListener('click', () => openStreamModal('outflow'));
  document.getElementById('btnPrint').addEventListener('click', () => { closeMoreMenu(); window.print(); });
  document.getElementById('btnExportForecast').addEventListener('click', () => {
    const filename = `business-flow-cash-forecast-${new Date().toISOString().slice(0, 10)}.csv`;
    downloadBlob(new Blob([buildCashForecastCsv(state)], { type: 'text/csv;charset=utf-8;' }), filename);
    toast('Exported six-month cash forecast');
  });
  document.getElementById('btnImportCsv').addEventListener('click', () => { closeMoreMenu(); document.getElementById('csvFileInput').click(); });
  document.getElementById('csvFileInput').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const count = parseCsv(String(reader.result || ''));
        toast(count ? `Imported ${count} roles from CSV` : 'No valid rows found in CSV');
      } catch (error) {
        showImportError(error);
        console.error("Business Flow CSV import failed", error);
      }
    };
    reader.onerror = () => showImportError(reader.error || new Error("Could not read the selected file."));
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('cashOnHandInput').addEventListener('change', e => {
    state.cashOnHand = Math.max(0, fromDisplay(e.target.value));
    saveState();
    renderAll();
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
      revenue: Math.max(0, fromDisplay(document.getElementById('fRevenue').value)),
      margin: Math.min(100, Math.max(0, Number(document.getElementById('fMargin').value) || 0)),
      expense: Math.max(0, fromDisplay(document.getElementById('fExpense').value)),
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
      amount: Math.max(0, fromDisplay(document.getElementById('sAmount').value)),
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
        else item.amount = Math.max(0, fromDisplay(t.value));
        saveState(); renderAll();
      }
    }
  });

  document.getElementById('btnExportCsv').addEventListener('click', () => {
    closeMoreMenu();
    const header = ['Name', 'Role', 'Tier', 'Dept', 'Center', 'Status', `Monthly Revenue (${state.currency})`, 'Gross Margin %', `Monthly Cost (${state.currency})`, 'Ramp Months', 'Severance Months'];
    const lines = [header.join(',')];
    state.employees.forEach(e => {
      lines.push([displayName(e), e.role, e.level, e.dept, e.roleType, e.status, Math.round(toDisplay(e.revenue)), e.margin, Math.round(toDisplay(e.expense)), e.rampMonths || 0, e.severanceMonths || 0].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, 'business-flow.csv');
    toast('Exported CSV');
  });

  document.getElementById('btnExportBackup').addEventListener('click', () => {
    closeMoreMenu();
    const backup = {
      format: "business-flow-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      state
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `business-flow-backup-${new Date().toISOString().slice(0, 10)}.json`);
    toast('Downloaded local backup');
  });

  document.getElementById('btnImportBackup').addEventListener('click', () => {
    closeMoreMenu();
    document.getElementById('backupFileInput').click();
  });
  document.getElementById('backupFileInput').addEventListener('change', async event => {
    const input = event.target;
    const file = input.files && input.files[0];
    if (!file) return;
    if (!window.confirm("Restoring this backup replaces the current local plan. Continue?")) {
      input.value = "";
      return;
    }
    try {
      const backup = JSON.parse(await file.text());
      if (backup.format !== "business-flow-backup" || backup.version !== 1) {
        throw new Error("Unsupported backup file.");
      }
      await restoreState(backup.state);
      renderAll();
      toast("Backup restored");
    } catch (error) {
      showRestoreError(error);
      console.error("Business Flow backup restore failed", error);
    } finally {
      input.value = "";
    }
  });

  document.getElementById('btnReset').addEventListener('click', () => {
    closeMoreMenu();
    if (!window.confirm("Reset all local data to the fictional demo?")) return;
    resetState()
      .then(() => { renderAll(); toast('Reset demo data'); })
      .catch(showStorageError);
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
