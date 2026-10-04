export const MODEL_ASSUMPTIONS = Object.freeze({
  simulationCount: 10000,
  defaultSeed: 20260914,

  // 한국은행 실제 수신금리를 참고한 MVP 대표값 (명목)
  safeAssetNominalReturn: 0.025,

  equity: {
    // JPM 2026 LTCMA AC World Equity(MSCI ACWI), KRW 기준 산술 기대수익률
    expectedNominalReturn: 0.0828,
    // 동일 LTCMA의 KRW 기준 연간 변동성. 대응 장기 복리수익률은 약 7.0%
    annualVolatility: 0.1678,
  },

  inflation: {
    // 2015~2025 한국 CPI 연간 상승률 기반
    mean: 0.0196,
    std: 0.0142,
    // 정규분포 꼬리의 비현실적 값을 막기 위한 MVP 가드레일
    min: -0.01,
    max: 0.06,
  },

  portfolioAllocation: {
    stable: { safe: 0.8, equity: 0.2 },
    balanced: { safe: 0.5, equity: 0.5 },
    aggressive: { safe: 0.2, equity: 0.8 },
  },
});
