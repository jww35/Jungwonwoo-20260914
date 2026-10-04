import { MODEL_ASSUMPTIONS } from '../config/modelAssumptions.js';
import { clamp, lognormalSimpleReturn, mulberry32, normalSample } from './random.js';
import { percentileSummary, quantile } from './statistics.js';

function withdrawProportionally(buckets, amount) {
  const total = buckets.directSafe + buckets.directEquity + buckets.managedSafe + buckets.managedEquity;
  if (amount <= 0) return { ...buckets, depleted: false };
  if (total + 1e-8 < amount) {
    return { directSafe: 0, directEquity: 0, managedSafe: 0, managedEquity: 0, depleted: true };
  }
  if (total <= 0) {
    return { directSafe: 0, directEquity: 0, managedSafe: 0, managedEquity: 0, depleted: amount > 0 };
  }

  const remainingRatio = Math.max(0, (total - amount) / total);
  return {
    directSafe: buckets.directSafe * remainingRatio,
    directEquity: buckets.directEquity * remainingRatio,
    managedSafe: buckets.managedSafe * remainingRatio,
    managedEquity: buckets.managedEquity * remainingRatio,
    depleted: false,
  };
}

export function rebalanceManagedAssets(managedSafe, managedEquity, allocation) {
  const total = managedSafe + managedEquity;
  if (total <= 0) return { managedSafe: 0, managedEquity: 0 };
  return {
    managedSafe: total * allocation.safe,
    managedEquity: total * allocation.equity,
  };
}

function normalizeInput(raw) {
  return {
    currentAge: Number(raw.currentAge),
    retirementAge: Number(raw.retirementAge),
    lifeExpectancy: Number(raw.lifeExpectancy),
    monthlyExpense: Number(raw.monthlyExpense),
    cashAssets: Number(raw.cashAssets),
    stockAssets: Number(raw.stockAssets),
    retirementPensionAssets: Number(raw.retirementPensionAssets),
    privatePensionAssets: Number(raw.privatePensionAssets),
    riskProfile: raw.riskProfile,
    npsMonthly: Number(raw.npsMonthly),
    npsStartAge: Number(raw.npsStartAge),
    monthlyContribution: Number(raw.monthlyContribution),
    seed: Number.isFinite(Number(raw.seed)) ? Number(raw.seed) : MODEL_ASSUMPTIONS.defaultSeed,
  };
}

export function runSimulation(rawInput, { summaryOnly = false } = {}) {
  const input = normalizeInput(rawInput);
  const assumptions = MODEL_ASSUMPTIONS;
  const allocation = assumptions.pensionAllocation[input.riskProfile];
  const pensionAssets = input.retirementPensionAssets + input.privatePensionAssets;

  const initialDirectSafe = input.cashAssets;
  const initialDirectEquity = input.stockAssets;
  const initialManagedSafe = pensionAssets * allocation.safe;
  const initialManagedEquity = pensionAssets * allocation.equity;
  const initialSafe = initialDirectSafe + initialManagedSafe;
  const initialEquity = initialDirectEquity + initialManagedEquity;
  const initialTotal = initialSafe + initialEquity;

  const ages = [];
  for (let age = input.currentAge; age <= input.lifeExpectancy; age += 1) ages.push(age);

  const valuesByAge = summaryOnly ? null : ages.map(() => new Float64Array(assumptions.simulationCount));
  const retirementBalances = summaryOnly ? null : new Float64Array(assumptions.simulationCount);
  const endingBalances = summaryOnly ? null : new Float64Array(assumptions.simulationCount);
  let maintenanceSuccessCount = 0;
  let utilizationSuccessCount = 0;

  // 동일 seed를 재사용하면 What-if와 조정안 계산에서 같은 시장경로를 비교할 수 있다.
  const random = mulberry32(input.seed);

  for (let pathIndex = 0; pathIndex < assumptions.simulationCount; pathIndex += 1) {
    let directSafe = initialDirectSafe;
    let directEquity = initialDirectEquity;
    let managedSafe = initialManagedSafe;
    let managedEquity = initialManagedEquity;
    let depleted = false;
    let retirementBalance = 0;

    if (!summaryOnly) valuesByAge[0][pathIndex] = initialTotal;

    for (let age = input.currentAge; age < input.lifeExpectancy; age += 1) {
      const equityNominalReturn = lognormalSimpleReturn(
        random,
        assumptions.equity.expectedNominalReturn,
        assumptions.equity.annualVolatility,
      );
      const inflation = clamp(
        normalSample(random, assumptions.inflation.mean, assumptions.inflation.std),
        assumptions.inflation.min,
        assumptions.inflation.max,
      );

      const safeRealReturn = (1 + assumptions.safeAssetNominalReturn) / (1 + inflation) - 1;
      const equityRealReturn = (1 + equityNominalReturn) / (1 + inflation) - 1;

      if (!depleted) {
        directSafe *= 1 + safeRealReturn;
        directEquity *= 1 + equityRealReturn;
        managedSafe *= 1 + safeRealReturn;
        managedEquity *= 1 + equityRealReturn;

        if (age < input.retirementAge) {
          // 월 추가저축액은 현재가치 기준의 저축 의지로 보고 실질금액을 유지한다.
          const annualContribution = input.monthlyContribution * 12;
          managedSafe += annualContribution * allocation.safe;
          managedEquity += annualContribution * allocation.equity;
        } else {
          const annualExpense = input.monthlyExpense * 12;
          const annualPension = age >= input.npsStartAge ? input.npsMonthly * 12 : 0;
          const annualWithdrawal = Math.max(0, annualExpense - annualPension);
          const withdrawal = withdrawProportionally(
            { directSafe, directEquity, managedSafe, managedEquity },
            annualWithdrawal,
          );
          directSafe = withdrawal.directSafe;
          directEquity = withdrawal.directEquity;
          managedSafe = withdrawal.managedSafe;
          managedEquity = withdrawal.managedEquity;
          depleted = withdrawal.depleted;
        }

        if (!depleted) {
          // 연금계좌와 추가저축은 선택한 운용성향의 목표비중으로 매년 리밸런싱한다.
          // 사용자가 직접 입력한 현금·예적금과 주식·ETF는 해당 자산군에 그대로 둔다.
          const rebalanced = rebalanceManagedAssets(managedSafe, managedEquity, allocation);
          managedSafe = rebalanced.managedSafe;
          managedEquity = rebalanced.managedEquity;
        }
      }

      const nextAge = age + 1;
      const total = directSafe + directEquity + managedSafe + managedEquity;
      if (!summaryOnly) valuesByAge[nextAge - input.currentAge][pathIndex] = total;

      if (nextAge === input.retirementAge) {
        retirementBalance = total;
        if (!summaryOnly) retirementBalances[pathIndex] = total;
      }
    }

    const endingBalance = directSafe + directEquity + managedSafe + managedEquity;
    if (!summaryOnly) endingBalances[pathIndex] = endingBalance;

    // 원금 사용: 기대수명 전에 고갈되지 않으면 성공.
    const utilizationSuccess = !depleted;
    // 자산 유지: 원금 사용 조건 + 기대수명 시 실질자산이 은퇴 시점 이상.
    const maintenanceSuccess = utilizationSuccess && endingBalance + 1e-6 >= retirementBalance;

    if (utilizationSuccess) utilizationSuccessCount += 1;
    if (maintenanceSuccess) maintenanceSuccessCount += 1;
  }

  if (summaryOnly) {
    return {
      maintenancePlan: { successRate: maintenanceSuccessCount / assumptions.simulationCount },
      utilizationPlan: { successRate: utilizationSuccessCount / assumptions.simulationCount },
    };
  }

  const chartData = ages.map((age, index) => {
    const summary = percentileSummary(valuesByAge[index]);
    return {
      age,
      p25: Math.round(summary.p25),
      median: Math.round(summary.median),
      p75: Math.round(summary.p75),
      band: [Math.round(summary.p25), Math.round(summary.p75)],
    };
  });

  const retirementMedian = quantile(retirementBalances, 0.5);
  const endingMedian = quantile(endingBalances, 0.5);
  const bridgeYears = Math.max(0, input.npsStartAge - input.retirementAge);
  const postPensionMonthlyGap = Math.max(0, input.monthlyExpense - input.npsMonthly);

  return {
    meta: {
      simulationCount: assumptions.simulationCount,
      seed: input.seed,
      valueBasis: 'real-current-krw',
    },
    maintenancePlan: {
      successRate: maintenanceSuccessCount / assumptions.simulationCount,
      retirementMedian: Math.round(retirementMedian),
      endingMedian: Math.round(endingMedian),
      definition: '기대수명 시점에도 물가를 고려한 은퇴 당시 자산가치를 유지',
    },
    utilizationPlan: {
      successRate: utilizationSuccessCount / assumptions.simulationCount,
      retirementMedian: Math.round(retirementMedian),
      endingMedian: Math.round(endingMedian),
      definition: '원금까지 사용하되 기대수명 이전에는 자산이 고갈되지 않음',
    },
    chartData,
    summary: {
      initialAssets: Math.round(initialTotal),
      initialSafeAssets: Math.round(initialSafe),
      initialEquityAssets: Math.round(initialEquity),
      retirementAge: input.retirementAge,
      pensionStartAge: input.npsStartAge,
      lifeExpectancy: input.lifeExpectancy,
      bridgeYears,
      monthlyExpense: input.monthlyExpense,
      monthlyPension: input.npsMonthly,
      postPensionMonthlyGap,
      allocation,
    },
    assumptions: {
      safeAssetNominalReturn: assumptions.safeAssetNominalReturn,
      equityExpectedNominalReturn: assumptions.equity.expectedNominalReturn,
      equityAnnualVolatility: assumptions.equity.annualVolatility,
      inflationMean: assumptions.inflation.mean,
      inflationStd: assumptions.inflation.std,
    },
  };
}
