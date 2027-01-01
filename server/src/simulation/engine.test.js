import test from 'node:test';
import assert from 'node:assert/strict';
import { rebalancePortfolio, runSimulation } from './engine.js';

const baseInput = {
  currentAge: 52,
  retirementAge: 65,
  lifeExpectancy: 90,
  monthlyExpense: 1980000,
  cashAssets: 70000000,
  stockAssets: 80000000,
  retirementPensionAssets: 90000000,
  privatePensionAssets: 30000000,
  riskProfile: 'balanced',
  npsMonthly: 1300000,
  npsStartAge: 65,
  monthlyContribution: 1000000,
  seed: 20260914,
};

test('the whole financial portfolio rebalances to the selected target allocation', () => {
  const rebalanced = rebalancePortfolio(800, 200, { safe: 0.5, equity: 0.5 });
  assert.equal(rebalanced.safe, 500);
  assert.equal(rebalanced.equity, 500);
});

test('all current financial assets use the selected allocation from the starting point', () => {
  const result = runSimulation(baseInput);
  // total current financial assets = 270m; balanced = 50/50.
  assert.equal(result.summary.initialSafeAssets, 135000000);
  assert.equal(result.summary.initialEquityAssets, 135000000);
});

test('simulation is deterministic for the same seed', () => {
  const first = runSimulation(baseInput);
  const second = runSimulation(baseInput);
  assert.equal(first.maintenancePlan.successRate, second.maintenancePlan.successRate);
  assert.equal(first.utilizationPlan.successRate, second.utilizationPlan.successRate);
  assert.deepEqual(first.chartData, second.chartData);
});

test('asset utilization success is not lower than asset maintenance success', () => {
  const result = runSimulation(baseInput);
  assert.ok(result.utilizationPlan.successRate >= result.maintenancePlan.successRate);
});

test('higher monthly contribution does not lower median retirement assets with same seed', () => {
  const base = runSimulation(baseInput);
  const more = runSimulation({ ...baseInput, monthlyContribution: 1500000 });
  assert.ok(more.utilizationPlan.retirementMedian >= base.utilizationPlan.retirementMedian);
});

test('omitting the minimum ending assets gives the same result as 0', () => {
  const omitted = runSimulation(baseInput);
  const zero = runSimulation({ ...baseInput, minEndingAssets: 0 });
  assert.deepEqual(omitted, zero);
  assert.equal(zero.utilizationPlan.successRate, zero.utilizationPlan.survivalRate);
});

test('a higher minimum never raises success and never changes the asset paths', () => {
  const base = runSimulation(baseInput);
  const low = runSimulation({ ...baseInput, minEndingAssets: 50_000_000 });
  const high = runSimulation({ ...baseInput, minEndingAssets: 200_000_000 });
  assert.ok(low.utilizationPlan.successRate <= base.utilizationPlan.successRate);
  assert.ok(high.utilizationPlan.successRate < low.utilizationPlan.successRate);
  assert.equal(high.utilizationPlan.survivalRate, base.utilizationPlan.survivalRate);
  assert.deepEqual(high.chartData, base.chartData);
});

test('utilization success stays at or above maintenance success with a very large minimum', () => {
  const result = runSimulation({ ...baseInput, minEndingAssets: 1_000_000_000 });
  assert.ok(result.utilizationPlan.successRate >= result.maintenancePlan.successRate);
});
