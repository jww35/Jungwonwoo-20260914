import test from 'node:test';
import assert from 'node:assert/strict';
import { runSimulation } from './engine.js';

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
