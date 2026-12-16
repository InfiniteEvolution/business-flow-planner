export function empGrossProfit(state, e) {
    if (e.roleType === 'support') return 0;
    const m = Number(e.margin);
    const pct = isNaN(m) ? 70 : m;
    return (Number(e.revenue) || 0) * (pct / 100);
  }

export function classify(state, e) {
    const gp = empGrossProfit(state, e);
    const cost = Number(e.expense) || 0;
    const net = gp - cost;
    const roi = cost > 0 ? gp / cost : (gp > 0 ? 99 : 0);
    if (e.status === 'hire') return { key: 'hire', label: 'Planned Hire', badge: 'badge-blue', cls: 'status-hire', gp, net, roi };
    if (e.status === 'exit') return { key: 'exit', label: 'Exit Scenario', badge: 'badge-red', cls: 'status-exit', gp, net, roi };
    if (e.roleType === 'support') return { key: 'support', label: 'Cost Center', badge: 'badge-slate', cls: 'status-support', gp, net, roi };
    if (net > 0 && roi >= 1.5) return { key: 'profit', label: 'Above Target', badge: 'badge-green', cls: 'status-profit', gp, net, roi };
    return { key: 'low', label: 'Below Target', badge: 'badge-amber', cls: 'status-low', gp, net, roi };
  }

export function computeModel(state) {
    const current = state.employees.filter(e => e.status === 'active' || e.status === 'exit');
    const hires = state.employees.filter(e => e.status === 'hire');
    const exits = state.employees.filter(e => e.status === 'exit');

    const staffRev = current.reduce((s, e) => s + (Number(e.revenue) || 0), 0);
    const extraRev = state.extraInflows.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const totalRev = staffRev + extraRev;

    const staffGP = current.reduce((s, e) => s + empGrossProfit(state, e), 0);
    const extraGP = state.extraInflows.reduce((s, x) => s + (Number(x.amount) || 0) * ((Number(x.margin) || 75) / 100), 0);
    const totalGP = staffGP + extraGP;
    const grossMarginPct = totalRev > 0 ? (totalGP / totalRev) * 100 : 0;

    const staffExp = current.reduce((s, e) => s + (Number(e.expense) || 0), 0);
    const supportExp = current.filter(e => e.roleType === 'support').reduce((s, e) => s + (Number(e.expense) || 0), 0);
    const compExp = state.companyExpenses.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const totalOpex = staffExp + compExp;

    const ebitda = totalGP - totalOpex;
    const ebitdaMargin = totalRev > 0 ? (ebitda / totalRev) * 100 : 0;
    const overheadPct = totalGP > 0 ? (supportExp / totalGP) * 100 : 0;
    const breakEvenRevenue = grossMarginPct > 0 ? totalOpex / (grossMarginPct / 100) : null;

    // 6-Month Cash Projection (Baseline vs. With Plan: ramp-up + severance)
    const months = [];
    let baseCash = Number(state.cashOnHand) || 0;
    let planCash = Number(state.cashOnHand) || 0;
    let minPlanCash = planCash;

    for (let m = 1; m <= 6; m++) {
      baseCash += ebitda;

      let deltaGP = 0;
      let deltaCost = 0;
      hires.forEach(h => {
        const ramp = Math.max(0, Number(h.rampMonths) || 0);
        const factor = ramp === 0 ? 1 : Math.min(1, m / (ramp + 1));
        deltaGP += empGrossProfit(state, h) * factor;
        deltaCost += Number(h.expense) || 0;
      });
      exits.forEach(x => {
        const sev = Math.max(0, Number(x.severanceMonths) || 0);
        // Lost GP starts Month 1; payroll stops after severance/notice months
        deltaGP -= empGrossProfit(state, x);
        if (m > sev) {
          deltaCost -= Number(x.expense) || 0;
        }
      });

      const monthPlanEbitda = ebitda + deltaGP - deltaCost;
      planCash += monthPlanEbitda;
      if (planCash < minPlanCash) minPlanCash = planCash;
      months.push({ m, baseCash, planCash, monthPlanEbitda });
    }

    const steadyHireNet = hires.reduce((s, h) => s + (empGrossProfit(state, h) - (Number(h.expense) || 0)), 0);
    const steadyExitNet = exits.reduce((s, x) => s + (empGrossProfit(state, x) - (Number(x.expense) || 0)), 0);
    const steadyStateEbitda = ebitda + steadyHireNet - steadyExitNet;
    const exitMonthlySavings = exits.reduce((s, x) => s + (Number(x.expense) || 0), 0);
    const runwayMonths = ebitda < 0 ? Math.max(0, (Number(state.cashOnHand) || 0) / Math.abs(ebitda)) : Infinity;

    return {
      current, hires, exits,
      staffRev, extraRev, totalRev,
      staffGP, extraGP, totalGP, grossMarginPct,
      staffExp, supportExp, compExp, totalOpex,
      ebitda, ebitdaMargin, overheadPct, breakEvenRevenue,
      months, minPlanCash, steadyStateEbitda, exitMonthlySavings, runwayMonths
    };
  }
