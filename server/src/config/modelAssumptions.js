export const MODEL_ASSUMPTIONS = Object.freeze({
  simulationCount: 10000,
  defaultSeed: 20260914,

  // 한국은행 실제 수신금리를 참고한 MVP 대표값 (명목)
  safeAssetNominalReturn: 0.025,

  equity: {
    // JPM 2026 LTCMA 한국주식 원화 기준 장기 가정을 단순화한 중심값
    expectedNominalReturn: 0.05,
    // 2000~2024 KOSPI 연간수익률의 역사적 표준편차 약 25%
    annualVolatility: 0.25,
  },

  inflation: {
    // 2015~2025 한국 CPI 연간 상승률 기반
    mean: 0.0196,
    std: 0.0142,
    // 정규분포 꼬리의 비현실적 값을 막기 위한 MVP 가드레일
    min: -0.01,
    max: 0.06,
  },

  pensionAllocation: {
    stable: { safe: 0.8, equity: 0.2 },
    balanced: { safe: 0.5, equity: 0.5 },
    aggressive: { safe: 0.2, equity: 0.8 },
  },
});
