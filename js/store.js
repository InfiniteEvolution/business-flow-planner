import { DEFAULT_STATE } from "./defaults.js";
import { loadState as loadFromDatabase, saveState as saveToDatabase } from "./database.js";

const LEGACY_STORAGE_KEY = "business_flow_v3_exec";
export let state = structuredClone(DEFAULT_STATE);

function isAppState(value) {
  return value && Array.isArray(value.employees)
    && Array.isArray(value.extraInflows)
    && Array.isArray(value.companyExpenses);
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
  state = savedState === undefined ? structuredClone(DEFAULT_STATE) : savedState;
  await saveToDatabase(state);
}

export async function saveState() {
  try {
    await saveToDatabase(state);
  } catch (error) {
    window.dispatchEvent(new CustomEvent("app-storage-error", { detail: error }));
  }
}

export async function resetState() {
  state = structuredClone(DEFAULT_STATE);
  await saveState();
}
