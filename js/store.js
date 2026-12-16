import { DEFAULT_STATE } from "./defaults.js";
import { loadState as loadFromDatabase, saveState as saveToDatabase } from "./database.js";
import { fromDisplay } from "./currency.js";

const LEGACY_STORAGE_KEY = "business_flow_v3_exec";
const CURRENCIES = new Set(["AED", "INR", "USD", "EUR", "GBP"]);
const ID_PATTERN = /^[a-zA-Z0-9._-]+$/;
export let state = structuredClone(DEFAULT_STATE);

function validAmount(value) {
  return Number.isFinite(value) && value >= 0;
}

function validLineItem(item, requireMargin) {
  return item && typeof item === "object"
    && typeof item.id === "string" && ID_PATTERN.test(item.id)
    && typeof item.name === "string"
    && validAmount(item.amount)
    && (!requireMargin || (Number.isFinite(item.margin) && item.margin >= 0 && item.margin <= 100));
}

function validEmployee(employee) {
  return employee && typeof employee === "object"
    && typeof employee.id === "string" && ID_PATTERN.test(employee.id)
    && ["name", "role", "dept", "managerId"].every(key => typeof employee[key] === "string")
    && ["ceo", "head", "ground"].includes(employee.level)
    && ["revenue", "support"].includes(employee.roleType)
    && ["active", "hire", "exit"].includes(employee.status)
    && validAmount(employee.revenue)
    && Number.isFinite(employee.margin) && employee.margin >= 0 && employee.margin <= 100
    && validAmount(employee.expense)
    && (employee.rampMonths === undefined || validAmount(employee.rampMonths))
    && (employee.severanceMonths === undefined || validAmount(employee.severanceMonths));
}

function isAppState(value) {
  return value && typeof value === "object"
    && CURRENCIES.has(value.currency)
    && ["monthly", "annual"].includes(value.period)
    && (value.theme === undefined || ["light", "dark"].includes(value.theme))
    && typeof value.privacyMode === "boolean"
    && validAmount(value.cashOnHand)
    && Array.isArray(value.employees)
    && value.employees.every(validEmployee)
    && Array.isArray(value.extraInflows)
    && value.extraInflows.every(item => validLineItem(item, true))
    && Array.isArray(value.companyExpenses)
    && value.companyExpenses.every(item => validLineItem(item, false));
}

function migrateCurrencyToUsd(value) {
  if (value.currencyConverted) return value;
  const toUsd = amount => fromDisplay(amount, value.currency);
  value.cashOnHand = toUsd(value.cashOnHand);
  value.extraInflows.forEach(item => { item.amount = toUsd(item.amount); });
  value.companyExpenses.forEach(item => { item.amount = toUsd(item.amount); });
  value.employees.forEach(employee => {
    employee.revenue = toUsd(employee.revenue);
    employee.expense = toUsd(employee.expense);
  });
  value.currencyConverted = true;
  return value;
}

export async function initializeStore() {
  let savedState = await loadFromDatabase();
  if (savedState === undefined) {
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy !== null) {
      const parsed = JSON.parse(legacy);
      if (!isAppState(parsed)) {
        throw new Error("The previous saved data has an unexpected format.");
      }
      savedState = parsed;
    }
  }

  if (savedState !== undefined && !isAppState(savedState)) {
    throw new Error("Saved data has an unexpected format.");
  }
  state = savedState === undefined ? structuredClone(DEFAULT_STATE) : migrateCurrencyToUsd(savedState);
  state.theme ||= "dark";
  await saveToDatabase(state);
}

export async function saveState() {
  window.dispatchEvent(new CustomEvent("app-storage-pending"));
  try {
    await saveToDatabase(state);
    window.dispatchEvent(new CustomEvent("app-storage-saved"));
  } catch (error) {
    window.dispatchEvent(new CustomEvent("app-storage-error", { detail: error }));
  }
}

export async function restoreState(nextState) {
  if (!isAppState(nextState)) {
    throw new Error("Backup data has an unexpected format or invalid values.");
  }
  const restoredState = migrateCurrencyToUsd(structuredClone(nextState));
  restoredState.theme ||= "dark";
  window.dispatchEvent(new CustomEvent("app-storage-pending"));
  await saveToDatabase(restoredState);
  state = restoredState;
  window.dispatchEvent(new CustomEvent("app-storage-saved"));
}

export async function resetState() {
  const reset = structuredClone(DEFAULT_STATE);
  window.dispatchEvent(new CustomEvent("app-storage-pending"));
  await saveToDatabase(reset);
  state = reset;
  window.dispatchEvent(new CustomEvent("app-storage-saved"));
}
