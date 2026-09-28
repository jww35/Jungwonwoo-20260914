const REQUIRED_NUMBERS = [
  'currentAge',
  'retirementAge',
  'lifeExpectancy',
  'monthlyExpense',
  'cashAssets',
  'stockAssets',
  'retirementPensionAssets',
  'privatePensionAssets',
  'npsMonthly',
  'npsStartAge',
  'monthlyContribution',
];

export function validateSimulationInput(input) {
  const errors = [];

  for (const key of REQUIRED_NUMBERS) {
    if (!Number.isFinite(Number(input[key]))) {
      errors.push(`${key} 값이 필요합니다.`);
    }
  }

  if (errors.length) return errors;

  const currentAge = Number(input.currentAge);
  const retirementAge = Number(input.retirementAge);
  const lifeExpectancy = Number(input.lifeExpectancy);
  const npsStartAge = Number(input.npsStartAge);

  if (currentAge < 18 || currentAge > 79) errors.push('현재 나이는 18~79세 범위로 입력해 주세요.');
  if (retirementAge <= currentAge) errors.push('은퇴 나이는 현재 나이보다 커야 합니다.');
  if (retirementAge > 80) errors.push('은퇴 나이는 80세 이하로 입력해 주세요.');
  if (lifeExpectancy <= retirementAge) errors.push('기대수명은 은퇴 나이보다 커야 합니다.');
  if (lifeExpectancy > 120) errors.push('기대수명은 120세 이하로 입력해 주세요.');
  if (npsStartAge < 56 || npsStartAge > 70 || npsStartAge > lifeExpectancy) errors.push('국민연금 시작 나이는 56~70세 범위에서 기대수명 이하로 입력해 주세요.');

  for (const key of [
    'monthlyExpense',
    'cashAssets',
    'stockAssets',
    'retirementPensionAssets',
    'privatePensionAssets',
    'npsMonthly',
    'monthlyContribution',
  ]) {
    if (Number(input[key]) < 0) errors.push(`${key} 값은 0 이상이어야 합니다.`);
  }

  if (!['stable', 'balanced', 'aggressive'].includes(input.riskProfile)) {
    errors.push('운용성향을 선택해 주세요.');
  }

  return errors;
}
