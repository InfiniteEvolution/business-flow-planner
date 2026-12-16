import { toDisplay } from "./currency.js";
import { computeModel } from "./model.js";

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function displayAmount(value, currency) {
  return toDisplay(value, currency).toFixed(2);
}

export function buildCashForecastCsv(state) {
  const { months } = computeModel(state);
  const currency = state.currency;
  const rows = [
    ["Period", `Baseline cash (${currency})`, `Planned cash (${currency})`, `Planned EBITDA (${currency})`, `Plan variance (${currency})`],
    ["Current", displayAmount(state.cashOnHand, currency), displayAmount(state.cashOnHand, currency), "", "0.00"],
    ...months.map(month => [
      `Month ${month.m}`,
      displayAmount(month.baseCash, currency),
      displayAmount(month.planCash, currency),
      displayAmount(month.monthPlanEbitda, currency),
      displayAmount(month.planCash - month.baseCash, currency)
    ])
  ];

  return rows.map(row => row.map(csvCell).join(",")).join("\r\n");
}
