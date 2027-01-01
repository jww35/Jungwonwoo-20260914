export function formatWon(value) {
  const amount = Number(value) || 0;
  if (Math.abs(amount) >= 100000000) {
    const eok = amount / 100000000;
    return `${Number.isInteger(eok) ? eok.toFixed(0) : eok.toFixed(1)}억 원`;
  }
  if (Math.abs(amount) >= 10000) {
    const man = amount / 10000;
    return `${Math.round(man).toLocaleString('ko-KR')}만 원`;
  }
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

// 장기 시뮬레이션 자산값은 과도한 정밀도를 피하면서도 입력 변화가 보이도록 100만원 단위로 표시한다.
export function formatAssetWon(value) {
  const amount = Number(value) || 0;
  const rounded = Math.round(amount / 1000000) * 1000000;
  const sign = rounded < 0 ? '-' : '';
  const absolute = Math.abs(rounded);
  const eok = Math.floor(absolute / 100000000);
  const man = Math.round((absolute % 100000000) / 10000);

  if (eok > 0 && man > 0) return `${sign}${eok.toLocaleString('ko-KR')}억 ${man.toLocaleString('ko-KR')}만 원`;
  if (eok > 0) return `${sign}${eok.toLocaleString('ko-KR')}억 원`;
  if (man > 0) return `${sign}${man.toLocaleString('ko-KR')}만 원`;
  return '0원';
}

// 사용자가 직접 입력한 현재 자산 합계는 만원 단위로 표시한다.
export function formatInputAssetWon(value) {
  const amount = Number(value) || 0;
  const rounded = Math.round(amount / 10000) * 10000;
  const sign = rounded < 0 ? '-' : '';
  const absolute = Math.abs(rounded);
  const eok = Math.floor(absolute / 100000000);
  const man = Math.round((absolute % 100000000) / 10000);

  if (eok > 0 && man > 0) return `${sign}${eok.toLocaleString('ko-KR')}억 ${man.toLocaleString('ko-KR')}만 원`;
  if (eok > 0) return `${sign}${eok.toLocaleString('ko-KR')}억 원`;
  if (man > 0) return `${sign}${man.toLocaleString('ko-KR')}만 원`;
  return '0원';
}

// 성공 판정 금액은 사용자가 입력한 원 단위의 정확한 값으로 표기한다.
export function formatMinimumAssetWon(value) {
  const amount = Number(value) || 0;
  return amount % 10000 === 0 ? formatInputAssetWon(amount) : `${amount.toLocaleString('ko-KR')}원`;
}

export function formatMonthlyWon(value) {
  const man = (Number(value) || 0) / 10000;
  return `월 ${Math.round(man).toLocaleString('ko-KR')}만 원`;
}

export function formatPercent(value, digits = 0) {
  return `${((Number(value) || 0) * 100).toFixed(digits)}%`;
}

export function formatInputNumber(value) {
  if (value === '' || value == null) return '';
  return Number(value).toLocaleString('ko-KR');
}

export function parseInputNumber(value) {
  const parsed = Number(String(value).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}
