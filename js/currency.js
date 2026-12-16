export const CURRENCY_ORDER = ["AED", "INR", "USD", "EUR", "GBP"];

export const CURRENCY_META = {
  AED: { label: "AED", name: "UAE Dirham", symbol: "AED ", locale: "en-US", rate: 3.6725 },
  INR: { label: "₹ INR", name: "Indian Rupee", symbol: "₹", locale: "en-IN", rate: 92.25 },
  USD: { label: "$ USD", name: "US Dollar", symbol: "$", locale: "en-US", rate: 1 },
  EUR: { label: "€ EUR", name: "Euro", symbol: "€", locale: "en-US", rate: 0.9309 },
  GBP: { label: "£ GBP", name: "British Pound", symbol: "£", locale: "en-US", rate: 0.7799 }
};

export function toDisplay(value, currency) {
  return (Number(value) || 0) * (CURRENCY_META[currency] || CURRENCY_META.USD).rate;
}

export function fromDisplay(value, currency) {
  return (Number(value) || 0) / (CURRENCY_META[currency] || CURRENCY_META.USD).rate;
}
