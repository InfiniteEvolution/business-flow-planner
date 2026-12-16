export const DEFAULT_STATE = {
  currency: "AED",
  currencyConverted: true,
  period: "monthly",
  theme: "dark",
  privacyMode: false,
  cashOnHand: 120000,
  extraInflows: [
    { id: "in-1", name: "Demo Retainers", amount: 26000, margin: 78 },
    { id: "in-2", name: "Demo Online Sales", amount: 14000, margin: 64 }
  ],
  companyExpenses: [
    { id: "ex-1", name: "Demo Marketing", amount: 8500 },
    { id: "ex-2", name: "Demo Operations", amount: 6200 }
  ],
  employees: [
    { id: "e-1", name: "Alex Example", role: "Chief Executive Officer", level: "ceo", managerId: "", dept: "Executive", roleType: "revenue", status: "active", revenue: 18000, margin: 72, expense: 7500, rampMonths: 0, severanceMonths: 0, notes: "Fictional demo role." },
    { id: "e-2", name: "Casey Sample", role: "Sales Lead", level: "head", managerId: "e-1", dept: "Sales", roleType: "revenue", status: "active", revenue: 24000, margin: 68, expense: 6200, rampMonths: 0, severanceMonths: 0, notes: "Fictional demo role." },
    { id: "e-3", name: "Taylor Demo", role: "Delivery Lead", level: "head", managerId: "e-1", dept: "Delivery", roleType: "revenue", status: "active", revenue: 21000, margin: 70, expense: 6100, rampMonths: 0, severanceMonths: 0, notes: "Fictional demo role." },
    { id: "e-4", name: "Morgan Placeholder", role: "Account Specialist", level: "ground", managerId: "e-2", dept: "Sales", roleType: "revenue", status: "active", revenue: 16000, margin: 65, expense: 4800, rampMonths: 0, severanceMonths: 0, notes: "Fictional demo role." },
    { id: "e-5", name: "Open Demo Role", role: "Delivery Specialist", level: "ground", managerId: "e-3", dept: "Delivery", roleType: "revenue", status: "hire", revenue: 14000, margin: 70, expense: 4300, rampMonths: 3, severanceMonths: 0, notes: "Fictional planned hire." }
  ]
};
