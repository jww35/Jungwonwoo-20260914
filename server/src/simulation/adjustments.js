import { runSimulation } from './engine.js';

const MONEY_STEP = 10_000;
const MIN_MONTHLY_EXPENSE_REFERENCE = 1_400_000;
const MAX_MONTHLY_CONTRIBUTION = 10_000_000;
const MAX_RETIREMENT_AGE = 80;

const PLAN_RESULT_KEY = {
  maintenance: 'maintenancePlan',
  utilization: 'utilizationPlan',
};

export const ADJUSTMENT_LEVERS = ['retirementAge', 'monthlyContribution', 'monthlyExpense'];
export const TARGET_PLANS = Object.keys(PLAN_RESULT_KEY);
export const ADJUSTMENT_LIMITS = {
  maxRetirementAge: MAX_RETIREMENT_AGE,
  minMonthlyExpenseReference: MIN_MONTHLY_EXPENSE_REFERENCE,
  maxMonthlyContribution: MAX_MONTHLY_CONTRIBUTION,
};

function rateFor(result, targetPlan) {
  return result[PLAN_RESULT_KEY[targetPlan]].successRate;
}

function simulateRate(input, targetPlan, overrides = {}) {
  return rateFor(runSimulation({ ...input, ...overrides }, { summaryOnly: true }), targetPlan);
}

function recommendation({
  lever,
  from,
  to,
  achievedSuccessRate,
  reachable = true,
  limitValue = null,
  limitSuccessRate = null,
}) {
  return {
    lever,
    from,
    to,
    achievedSuccessRate,
    reachable,
    limitValue,
    limitSuccessRate,
  };
}

function minimumExpenseFor(from) {
  const half = Math.floor((from * 0.5) / MONEY_STEP) * MONEY_STEP;
  // 생활비가 이미 140만원보다 낮다면 강제로 값을 올리지 않는다.
  return Math.min(from, Math.max(MIN_MONTHLY_EXPENSE_REFERENCE, half));
}

function findRetirementAge(input, targetPlan, targetSuccessRate) {
  const from = Number(input.retirementAge);
  const maxAge = Math.min(Number(input.lifeExpectancy) - 1, MAX_RETIREMENT_AGE);

  if (maxAge <= from) {
    const limitRate = simulateRate(input, targetPlan, { retirementAge: from });
    return recommendation({
      lever: 'retirementAge',
      from,
      to: null,
      achievedSuccessRate: null,
      reachable: false,
      limitValue: from,
      limitSuccessRate: limitRate,
    });
  }

  let limitRate = null;
  for (let age = from + 1; age <= maxAge; age += 1) {
    const achievedSuccessRate = simulateRate(input, targetPlan, { retirementAge: age });
    limitRate = achievedSuccessRate;
    if (achievedSuccessRate >= targetSuccessRate) {
      return recommendation({ lever: 'retirementAge', from, to: age, achievedSuccessRate });
    }
  }

  return recommendation({
    lever: 'retirementAge',
    from,
    to: null,
    achievedSuccessRate: null,
    reachable: false,
    limitValue: maxAge,
    limitSuccessRate: limitRate,
  });
}

function findMonthlyContribution(input, targetPlan, targetSuccessRate) {
  const from = Number(input.monthlyContribution);
  const maxContribution = Math.max(from, MAX_MONTHLY_CONTRIBUTION);

  if (maxContribution <= from) {
    const limitRate = simulateRate(input, targetPlan, { monthlyContribution: from });
    return recommendation({
      lever: 'monthlyContribution',
      from,
      to: null,
      achievedSuccessRate: null,
      reachable: false,
      limitValue: from,
      limitSuccessRate: limitRate,
    });
  }

  const highRate = simulateRate(input, targetPlan, { monthlyContribution: maxContribution });
  if (highRate < targetSuccessRate) {
    return recommendation({
      lever: 'monthlyContribution',
      from,
      to: null,
      achievedSuccessRate: null,
      reachable: false,
      limitValue: maxContribution,
      limitSuccessRate: highRate,
    });
  }

  let low = Math.floor(from / MONEY_STEP) + 1;
  let high = Math.ceil(maxContribution / MONEY_STEP);
  let best = high;
  let bestRate = highRate;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const value = mid * MONEY_STEP;
    const rate = simulateRate(input, targetPlan, { monthlyContribution: value });

    if (rate >= targetSuccessRate) {
      best = mid;
      bestRate = rate;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }

  const to = best * MONEY_STEP;
  bestRate = simulateRate(input, targetPlan, { monthlyContribution: to });
  return recommendation({ lever: 'monthlyContribution', from, to, achievedSuccessRate: bestRate });
}

function findMonthlyExpense(input, targetPlan, targetSuccessRate) {
  const from = Number(input.monthlyExpense);
  const minimum = minimumExpenseFor(from);

  if (minimum >= from) {
    const limitRate = simulateRate(input, targetPlan, { monthlyExpense: from });
    return recommendation({
      lever: 'monthlyExpense',
      from,
      to: null,
      achievedSuccessRate: null,
      reachable: false,
      limitValue: from,
      limitSuccessRate: limitRate,
    });
  }

  const minimumRate = simulateRate(input, targetPlan, { monthlyExpense: minimum });
  if (minimumRate < targetSuccessRate) {
    return recommendation({
      lever: 'monthlyExpense',
      from,
      to: null,
      achievedSuccessRate: null,
      reachable: false,
      limitValue: minimum,
      limitSuccessRate: minimumRate,
    });
  }

  // success >= target 인 범위에서 가장 큰 생활비(=최소한의 삭감)를 찾는다.
  let low = Math.ceil(minimum / MONEY_STEP);
  let high = Math.floor((from - 1) / MONEY_STEP);
  let best = low;
  let bestRate = minimumRate;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const value = mid * MONEY_STEP;
    const rate = simulateRate(input, targetPlan, { monthlyExpense: value });

    if (rate >= targetSuccessRate) {
      best = mid;
      bestRate = rate;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const to = best * MONEY_STEP;
  bestRate = simulateRate(input, targetPlan, { monthlyExpense: to });
  return recommendation({ lever: 'monthlyExpense', from, to, achievedSuccessRate: bestRate });
}

export function calculateAdjustments(input, targetPlan, targetSuccessRate, levers) {
  const baseResult = runSimulation(input, { summaryOnly: true });
  const currentSuccessRate = rateFor(baseResult, targetPlan);

  if (currentSuccessRate >= targetSuccessRate) {
    return {
      targetPlan,
      targetSuccessRate,
      currentSuccessRate,
      alreadyMet: true,
      recommendations: [],
    };
  }

  const recommendations = levers.map((lever) => {
    if (lever === 'retirementAge') return findRetirementAge(input, targetPlan, targetSuccessRate);
    if (lever === 'monthlyContribution') return findMonthlyContribution(input, targetPlan, targetSuccessRate);
    return findMonthlyExpense(input, targetPlan, targetSuccessRate);
  });

  return {
    targetPlan,
    targetSuccessRate,
    currentSuccessRate,
    alreadyMet: false,
    recommendations,
  };
}
