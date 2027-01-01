import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAdjustments } from './adjustments.js';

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

test('adjustment search keeps each selected lever independent', () => {
  const result = calculateAdjustments(
    baseInput,
    'maintenance',
    0.9,
    ['retirementAge', 'monthlyContribution', 'monthlyExpense'],
  );

  assert.equal(result.targetPlan, 'maintenance');
  assert.equal(result.recommendations.length, 3);
  assert.deepEqual(result.recommendations.map((item) => item.lever), [
    'retirementAge',
    'monthlyContribution',
    'monthlyExpense',
  ]);
});

test('unreachable adjustments return the tested MVP boundary and its success rate', () => {
  const result = calculateAdjustments(
    baseInput,
    'maintenance',
    0.99,
    ['retirementAge', 'monthlyContribution', 'monthlyExpense'],
  );

  const byLever = Object.fromEntries(result.recommendations.map((item) => [item.lever, item]));

  assert.equal(byLever.retirementAge.reachable, false);
  assert.equal(byLever.retirementAge.limitValue, 80);
  assert.ok(Number.isFinite(byLever.retirementAge.limitSuccessRate));

  assert.equal(byLever.monthlyContribution.reachable, false);
  assert.equal(byLever.monthlyContribution.limitValue, 10_000_000);
  assert.ok(Number.isFinite(byLever.monthlyContribution.limitSuccessRate));

  assert.equal(byLever.monthlyExpense.reachable, false);
  assert.equal(byLever.monthlyExpense.limitValue, 1_400_000);
  assert.ok(Number.isFinite(byLever.monthlyExpense.limitSuccessRate));
});

test('adjustments take the minimum ending assets into account', () => {
  const input = { ...baseInput, monthlyExpense: 2_500_000, monthlyContribution: 0 };
  const base = calculateAdjustments(input, 'utilization', 0.9, ['monthlyContribution']);
  const withMinimum = calculateAdjustments(
    { ...input, minEndingAssets: 100_000_000 },
    'utilization',
    0.9,
    ['monthlyContribution'],
  );
  assert.ok(withMinimum.currentSuccessRate < base.currentSuccessRate);
  assert.ok(withMinimum.recommendations[0].to > base.recommendations[0].to);
});
