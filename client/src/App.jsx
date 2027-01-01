import { useEffect, useMemo, useRef, useState } from 'react';
import AssetChart from './components/AssetChart.jsx';
import MoneyInput from './components/MoneyInput.jsx';
import NumberInput from './components/NumberInput.jsx';
import PlanCard from './components/PlanCard.jsx';
import WhatIfSlider from './components/WhatIfSlider.jsx';
import InfoTip from './components/InfoTip.jsx';
import { calculateAdjustments as requestAdjustments, simulateRetirement } from './lib/api.js';
import { formatAssetWon, formatInputAssetWon, formatMonthlyWon, formatPercent, formatMinimumAssetWon } from './lib/format.js';

const DEFAULT_FORM = {
  currentAge: 52,
  retirementAge: 65,
  lifeExpectancy: 90,
  monthlyExpense: 1980000,
  cashAssets: 0,
  stockAssets: 0,
  retirementPensionAssets: 0,
  privatePensionAssets: 0,
  riskProfile: 'balanced',
  npsMonthly: 0,
  npsStartAge: 65,
  monthlyContribution: 0,
  minEndingAssets: 0,
  seed: 20260914,
};

const SAMPLE_ASSETS = {
  cashAssets: 45000000,
  stockAssets: 54000000,
  retirementPensionAssets: 63000000,
  privatePensionAssets: 18000000,
  riskProfile: 'balanced',
  npsMonthly: 1100000,
  monthlyContribution: 700000,
};

const LEVERS = [
  { key: 'retirementAge', label: '은퇴시점', description: '조금 더 일하면 저축기간은 늘고 은퇴기간은 줄어듭니다.' },
  { key: 'monthlyContribution', label: '월 추가저축액', description: '은퇴 전까지 매달 더 준비할 수 있는 금액입니다.' },
  { key: 'monthlyExpense', label: '희망 노후생활비', description: '은퇴 후 원하는 월 생활비 수준을 조정합니다.' },
];

function Section({ step, title, description, children }) {
  return (
    <section className="form-section">
      <div className="section-heading">
        <span className="step-badge">{step}</span>
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      <div className="field-grid">{children}</div>
    </section>
  );
}

function planResult(result, targetPlan) {
  if (!result) return null;
  return targetPlan === 'maintenance' ? result.maintenancePlan : result.utilizationPlan;
}

function recommendationCopy(item) {
  if (item.lever === 'retirementAge') {
    return {
      title: '은퇴 늦추기',
      before: `${item.from}세`,
      after: item.to == null ? null : `${item.to}세`,
    };
  }
  if (item.lever === 'monthlyContribution') {
    return {
      title: '더 저축하기',
      before: formatMonthlyWon(item.from),
      after: item.to == null ? null : formatMonthlyWon(item.to),
    };
  }
  return {
    title: '생활비 조정하기',
    before: formatMonthlyWon(item.from),
    after: item.to == null ? null : formatMonthlyWon(item.to),
  };
}

function expenseAdjustmentMinimum(monthlyExpense) {
  const current = Number(monthlyExpense) || 0;
  const half = Math.floor((current * 0.5) / 10_000) * 10_000;
  return Math.min(current, Math.max(1_400_000, half));
}

function unreachableCopy(item, targetPercent) {
  const rate = item.limitSuccessRate == null ? null : formatPercent(item.limitSuccessRate, 1);
  const target = `${targetPercent}%`;

  if (item.lever === 'retirementAge' && item.limitValue != null) {
    return `은퇴 나이를 ${item.limitValue}세까지 늦춰도 성공확률은 ${rate}입니다. 목표 ${target}에는 도달하지 못했습니다.`;
  }
  if (item.lever === 'monthlyContribution' && item.limitValue != null) {
    return `월 추가 저축·투자를 ${formatMonthlyWon(item.limitValue)}까지 늘려도 성공확률은 ${rate}입니다. 목표 ${target}에는 도달하지 못했습니다.`;
  }
  if (item.lever === 'monthlyExpense' && item.limitValue != null) {
    if (item.limitValue >= item.from) {
      return `현재 생활비가 MVP의 최소 조정 기준에 있어 더 낮추는 조정안은 제안하지 않습니다.`;
    }
    return `희망 생활비를 ${formatMonthlyWon(item.limitValue)}까지 줄여도 성공확률은 ${rate}입니다. 목표 ${target}에는 도달하지 못했습니다.`;
  }
  return `현재 MVP의 조정 범위에서는 이 항목 하나만으로 목표 ${target}에 도달하지 못했습니다.`;
}

export default function App() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [baselineInput, setBaselineInput] = useState(null);
  const [baselineResult, setBaselineResult] = useState(null);
  const [result, setResult] = useState(null);
  const [whatIf, setWhatIf] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [error, setError] = useState('');
  const [elapsedMs, setElapsedMs] = useState(null);
  const [numberValidity, setNumberValidity] = useState({ currentAge: true, retirementAge: true, lifeExpectancy: true, npsStartAge: true });

  const [targetPlan, setTargetPlan] = useState('utilization');
  const [targetPercent, setTargetPercent] = useState(80);
  const [targetPercentDraft, setTargetPercentDraft] = useState('80');
  const [selectedLevers, setSelectedLevers] = useState([]);
  const [decisionSkipped, setDecisionSkipped] = useState(false);
  const [adjustmentResult, setAdjustmentResult] = useState(null);
  const [adjustmentLoading, setAdjustmentLoading] = useState(false);
  const [adjustmentError, setAdjustmentError] = useState('');
  const [whatIfVisible, setWhatIfVisible] = useState(false);

  const [feedbackRating, setFeedbackRating] = useState(null);
  const [feedbackReason, setFeedbackReason] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const resultsRef = useRef(null);
  const whatIfRef = useRef(null);

  const setValue = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const setNumberValid = (key, valid) => setNumberValidity((previous) => (
    previous[key] === valid ? previous : { ...previous, [key]: valid }
  ));

  const totalAssets = useMemo(
    () => form.cashAssets + form.stockAssets + form.retirementPensionAssets + form.privatePensionAssets,
    [form],
  );

  const hasInvalidNumberInput = Object.values(numberValidity).some((valid) => !valid);

  async function run(payload, { baseline = false } = {}) {
    setLoading(true);
    setError('');
    try {
      const response = await simulateRetirement(payload);
      setResult(response.result);
      setElapsedMs(response.elapsedMs);
      if (baseline) {
        setBaselineInput(payload);
        setBaselineResult(response.result);
        setWhatIf({
          retirementAge: payload.retirementAge,
          monthlyExpense: payload.monthlyExpense,
          monthlyContribution: payload.monthlyContribution,
        });
        setTargetPlan('utilization');
        setTargetPercent(80);
        setTargetPercentDraft('80');
        setSelectedLevers([]);
        setDecisionSkipped(false);
        setAdjustmentResult(null);
        setAdjustmentError('');
        setWhatIfVisible(false);
        setFeedbackRating(null);
        setFeedbackReason('');
        setFeedbackSubmitted(false);
        window.setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleCalculate(event) {
    event.preventDefault();
    if (hasInvalidNumberInput) return;
    run(form, { baseline: true });
  }

  function loadSampleAssets() {
    setSampleLoading(true);
    window.setTimeout(() => {
      setForm((previous) => ({ ...previous, ...SAMPLE_ASSETS }));
      setSampleLoading(false);
    }, 450);
  }

  useEffect(() => {
    if (!baselineInput || !baselineResult || !whatIf) return undefined;

    const isBaseline =
      whatIf.retirementAge === baselineInput.retirementAge
      && whatIf.monthlyExpense === baselineInput.monthlyExpense
      && whatIf.monthlyContribution === baselineInput.monthlyContribution;

    if (isBaseline) {
      setResult(baselineResult);
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const nextPayload = { ...baselineInput, ...whatIf };
      setLoading(true);
      setError('');
      try {
        const response = await simulateRetirement(nextPayload, controller.signal);
        setResult(response.result);
        setElapsedMs(response.elapsedMs);
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 320);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [whatIf, baselineInput, baselineResult]);

  const currentTargetResult = planResult(baselineResult, targetPlan);
  const targetRate = Number(targetPercent) / 100;

  function resetWhatIfToBaseline() {
    if (!baselineInput) return;
    setWhatIf({
      retirementAge: baselineInput.retirementAge,
      monthlyExpense: baselineInput.monthlyExpense,
      monthlyContribution: baselineInput.monthlyContribution,
    });
  }

  function changeTargetPlan(value) {
    setTargetPlan(value);
    setAdjustmentResult(null);
    setAdjustmentError('');
    setWhatIfVisible(false);
    resetWhatIfToBaseline();
  }

  function handleTargetPercentChange(event) {
    const digits = event.target.value.replace(/[^0-9]/g, '');
    const next = digits === '' ? '' : String(Number(digits));
    setTargetPercentDraft(next);

    const numeric = Number(next);
    if (next !== '' && numeric >= 1 && numeric <= 99) {
      setTargetPercent(numeric);
      setAdjustmentResult(null);
      setAdjustmentError('');
      setWhatIfVisible(false);
      resetWhatIfToBaseline();
    }
  }

  function commitTargetPercent() {
    if (targetPercentDraft === '') {
      setTargetPercentDraft(String(targetPercent));
    }
  }

  const targetPercentInvalid = targetPercentDraft !== ''
    && (Number(targetPercentDraft) < 1 || Number(targetPercentDraft) > 99);

  function toggleLever(key) {
    setSelectedLevers((current) => (
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
    ));
    setAdjustmentResult(null);
    setAdjustmentError('');
    setWhatIfVisible(false);
    resetWhatIfToBaseline();
  }

  async function handleAdjustmentCalculation() {
    if (!baselineInput) return;
    if (!Number.isFinite(targetRate) || targetRate <= 0 || targetRate >= 1) {
      setAdjustmentError('목표 성공확률은 1~99% 사이로 입력해 주세요.');
      return;
    }
    if (!selectedLevers.length) {
      setAdjustmentError('비교할 항목을 하나 이상 선택해 주세요.');
      return;
    }

    setAdjustmentLoading(true);
    setAdjustmentError('');
    setWhatIfVisible(false);
    resetWhatIfToBaseline();
    try {
      const response = await requestAdjustments({
        input: baselineInput,
        targetPlan,
        targetSuccessRate: targetRate,
        levers: selectedLevers,
      });
      setAdjustmentResult(response.result);
    } catch (err) {
      setAdjustmentError(err.message);
    } finally {
      setAdjustmentLoading(false);
    }
  }

  function openWhatIf() {
    if (!baselineInput) return;
    resetWhatIfToBaseline();
    setWhatIfVisible(true);
    window.setTimeout(() => whatIfRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  function applyRecommendation(item) {
    if (!baselineInput || !item?.reachable || item.to == null) return;
    const nextWhatIf = {
      retirementAge: baselineInput.retirementAge,
      monthlyExpense: baselineInput.monthlyExpense,
      monthlyContribution: baselineInput.monthlyContribution,
    };
    nextWhatIf[item.lever] = item.to;
    setWhatIf(nextWhatIf);
    setWhatIfVisible(true);
    window.setTimeout(() => whatIfRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }

  const whatIfContributionMax = baselineInput
    ? Math.max(10_000_000, baselineInput.monthlyContribution)
    : 10_000_000;
  const whatIfExpenseMin = baselineInput
    ? expenseAdjustmentMinimum(baselineInput.monthlyExpense)
    : 1_400_000;
  const whatIfExpenseMax = baselineInput
    ? Math.max(5_000_000, baselineInput.monthlyExpense)
    : 5_000_000;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">R</span>
          <span>Retire Path</span>
        </div>
        <span className="topbar-note">노후 계획을 확률로 확인하는 MVP</span>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-kicker">RETIREMENT SIMULATOR</span>
            <h1>노후, 감이 아니라<br />확률로 확인하세요.</h1>
            <p>
              현재 자산과 연금을 한 번에 넣고, 10,000개의 미래를 시뮬레이션합니다.<br />
              자산을 지키는 경우와 원금까지 사용하는 경우를 함께 비교해보세요.
            </p>
          </div>
          <div className="hero-facts">
            <div><strong>10,000</strong><span>미래 경로</span></div>
            <div><strong>2</strong><span>성공 기준</span></div>
            <div><strong>3</strong><span>조정 변수</span></div>
          </div>
        </section>

        <section className="content-grid">
          <form className="input-panel" onSubmit={handleCalculate}>
            <div className="input-panel-heading">
              <div>
                <span className="eyebrow">MY RETIREMENT</span>
                <h2>내 계획 입력하기</h2>
              </div>
              <div className="asset-link-action">
                <button className="ghost-button" type="button" onClick={loadSampleAssets} disabled={sampleLoading}>
                  {sampleLoading ? '자산을 불러오는 중...' : '자산 연동하기'}
                </button>
                <span>실제 금융연동이 아닌 MVP 데모용 예시 자산입니다.</span>
              </div>
            </div>
            {sampleLoading ? <div className="loading-strip"><span /></div> : null}

            <Section step="01" title="노후 계획" description="생활비와 최소 자산은 현재가치 기준으로 입력합니다.">
              <NumberInput
                label="현재 나이"
                value={form.currentAge}
                onChange={(value) => setValue('currentAge', value)}
                min={18}
                minError="현재 나이는 18세 이상으로 입력해 주세요."
                onValidityChange={(valid) => setNumberValid('currentAge', valid)}
              />
              <NumberInput
                label="희망 은퇴 나이"
                value={form.retirementAge}
                onChange={(value) => setValue('retirementAge', value)}
                min={form.currentAge + 1}
                minError="은퇴 나이는 현재 나이보다 늦어야 합니다."
                onValidityChange={(valid) => setNumberValid('retirementAge', valid)}
              />
              <NumberInput
                label="기대수명"
                value={form.lifeExpectancy}
                onChange={(value) => setValue('lifeExpectancy', value)}
                min={form.retirementAge + 1}
                max={120}
                minError="기대수명은 은퇴 나이보다 늦어야 합니다."
                maxError="MVP에서는 기대수명을 120세까지 계산할 수 있습니다."
                onValidityChange={(valid) => setNumberValid('lifeExpectancy', valid)}
              />
              <MoneyInput label="희망 월 노후생활비" value={form.monthlyExpense} onChange={(value) => setValue('monthlyExpense', value)} helper="기본값 198만원 · 국민연금연구원 1인 적정 노후생활비 기준" />
              <MoneyInput label="남기고 싶은 최소 자산 (선택)" value={form.minEndingAssets} onChange={(value) => setValue('minEndingAssets', value)} helper="기대수명 시점 기준 · 0원이면 기존 성공 기준 적용" />
            </Section>

            <Section step="02" title="현재 자산" description={`현재 입력 자산 합계 ${formatInputAssetWon(totalAssets)}`}>
              <MoneyInput label="현금·예적금" value={form.cashAssets} onChange={(value) => setValue('cashAssets', value)} />
              <MoneyInput label="주식·ETF" value={form.stockAssets} onChange={(value) => setValue('stockAssets', value)} />
              <MoneyInput label="퇴직연금·IRP" value={form.retirementPensionAssets} onChange={(value) => setValue('retirementPensionAssets', value)} />
              <MoneyInput label="개인연금" value={form.privatePensionAssets} onChange={(value) => setValue('privatePensionAssets', value)} />
              <label className="field field-span-2">
                <span className="field-label">자산 운용성향</span>
                <span className="field-helper">전체 금융자산 기준 · 매년 목표비중으로 리밸런싱</span>
                <div className="segment-control">
                  {[
                    ['stable', '안정형', '예적금형 80 · 주식형 20'],
                    ['balanced', '균형형', '예적금형 50 · 주식형 50'],
                    ['aggressive', '적극형', '예적금형 20 · 주식형 80'],
                  ].map(([value, title, sub]) => (
                    <button key={value} className={form.riskProfile === value ? 'active' : ''} type="button" onClick={() => setValue('riskProfile', value)}>
                      <strong>{title}</strong><span>{sub}</span>
                    </button>
                  ))}
                </div>
              </label>
            </Section>

            <Section step="03" title="앞으로의 준비" description="국민연금과 추가저축을 함께 반영합니다.">
              <MoneyInput label="예상 국민연금 월 수령액" value={form.npsMonthly} onChange={(value) => setValue('npsMonthly', value)} helper="현재가치 기준" />
              <NumberInput
                label="국민연금 수령 시작"
                value={form.npsStartAge}
                onChange={(value) => setValue('npsStartAge', value)}
                min={55}
                max={Math.min(70, form.lifeExpectancy)}
                minError="국민연금 수령 시작은 55세 이상으로 입력해 주세요."
                maxError={form.lifeExpectancy < 70 ? `국민연금 수령 시작은 기대수명(${form.lifeExpectancy}세) 이하여야 합니다.` : '국민연금 수령 시작은 70세 이하로 입력해 주세요.'}
                helper="실제 수령 가능 연령은 출생연도·수급요건에 따라 다름"
                onValidityChange={(valid) => setNumberValid('npsStartAge', valid)}
              />
              <MoneyInput label="월 추가 저축·투자액" value={form.monthlyContribution} onChange={(value) => setValue('monthlyContribution', value)} helper="현재부터 은퇴 직전까지만 반영" />
            </Section>

            {error ? <div className="error-box">{error}</div> : null}
            <button className="primary-button" type="submit" disabled={loading || hasInvalidNumberInput}>
              {loading && !result ? (
                <>10,000개의 미래를 계산하는 중<span className="calculation-loading-dots" aria-hidden="true">...</span></>
              ) : '내 노후 성공확률 확인하기'}
            </button>
            <p className="form-footnote">이 결과는 투자 권유가 아닌 MVP 시뮬레이션이며, 모든 금액은 현재 구매력 기준으로 표시됩니다.</p>
          </form>

          <aside className="method-panel">
            <span className="eyebrow">HOW IT WORKS</span>
            <h2>숫자의 출처와 가정을<br />분리했습니다.</h2>
            <div className="method-list">
              <div><span>01</span><p><strong>예적금형 자산 2.5%</strong>한국은행 수신금리를 참고한 MVP 장기 가정</p></div>
              <div><span>02</span><p><strong>주식 기대수익 8.28%</strong>JPM 2026 LTCMA · 글로벌 주식(MSCI ACWI), 원화 기준 산술 기대수익률</p></div>
              <div><span>03</span><p><strong>주식 변동성 16.78%</strong>JPM 2026 LTCMA · 글로벌 주식(MSCI ACWI), 원화 기준 연간 변동성</p></div>
              <div><span>04</span><p><strong>물가 1.96% ± 1.42%p</strong>2015~2025 실제 CPI 기반</p></div>
              <div><span>05</span><p><strong>같은 시장 시나리오 사용</strong>조건을 바꿀 때 시장운이 아니라 선택의 차이를 비교</p></div>
            </div>
            <p className="method-footnote">전체 SOURCE · TRANSFORMATION · ASSUMPTION은 README와 docs/MODEL.md에 정리했습니다.</p>
          </aside>

        </section>

        {result ? (
          <section className="results" ref={resultsRef}>
            <div className="results-heading">
              <div>
                <span className="eyebrow">YOUR RESULT</span>
                <h2>현재 계획의 노후 성공확률</h2>
                <p>같은 10,000개 미래를 두 가지 성공 기준으로 평가했습니다.</p>
              </div>
              <div className="simulation-meta">
                <span>{result.meta.simulationCount.toLocaleString('ko-KR')}회</span>
                <span>seed {result.meta.seed}</span>
                {elapsedMs != null ? <span>{elapsedMs}ms</span> : null}
                {loading ? <span className="recalculating">재계산 중</span> : null}
              </div>
            </div>
            {error ? <div className="error-box results-error">{error}</div> : null}

            <div className="plan-grid">
              <PlanCard
                subtitle="자산 유지 플랜"
                result={(baselineResult ?? result).maintenancePlan}
                tone="blue"
                kind="maintenance"
                simulationCount={(baselineResult ?? result).meta.simulationCount}
                minEndingAssets={(baselineResult ?? result).summary.minEndingAssets}
              />
              <PlanCard
                subtitle="원금 사용 플랜"
                result={(baselineResult ?? result).utilizationPlan}
                tone="green"
                kind="utilization"
                simulationCount={(baselineResult ?? result).meta.simulationCount}
                minEndingAssets={(baselineResult ?? result).summary.minEndingAssets}
              />
            </div>

            <section className="asset-summary-card">
              <div className="asset-summary-heading">
                <div>
                  <h3>예상 금융자산</h3>
                  <p>두 플랜은 같은 자산경로를 서로 다른 성공 기준으로 평가합니다.</p>
                </div>
                <div className="asset-summary-note">
                  <span>10,000번 시뮬레이션 결과의 중앙값</span>
                  <InfoTip label="중앙값 설명">10,000개의 결과를 작은 순서대로 놓았을 때 가운데에 있는 값입니다.</InfoTip>
                </div>
              </div>
              <div className="asset-summary-values">
                <div><span>은퇴할 때 예상 금융자산</span><strong>{formatAssetWon((baselineResult ?? result).maintenancePlan.retirementMedian)}</strong></div>
                <div><span>기대수명 시점 예상 금융자산</span><strong>{formatAssetWon((baselineResult ?? result).maintenancePlan.endingMedian)}</strong></div>
              </div>
              {(baselineResult ?? result).maintenancePlan.endingMedian === 0 ? (
                <div className="median-zero-note">
                  <span>중앙값이 0원이어도 모든 경우에 자산이 고갈된 것은 아닙니다.</span>
                  <InfoTip label="중앙값 0원과 성공확률의 차이">
                    기대수명 시점 중앙값 0원은 10,000개 시뮬레이션 중 절반 이상에서 자산이 0원이 되었다는 뜻입니다. 나머지 일부 경로에는 자산이 남아 있을 수 있어 원금 사용·자산 유지 플랜의 성공확률이 0%가 아닐 수 있습니다. 성공확률은 각 경로를 하나씩 따로 판정합니다.
                  </InfoTip>
                </div>
              ) : null}
            </section>

            <div className={`bridge-banner ${(baselineResult ?? result).summary.bridgeYears > 0 ? '' : 'single'}`}>
              {(baselineResult ?? result).summary.bridgeYears > 0 ? (
                <div>
                  <span>국민연금 수령 전 · {(baselineResult ?? result).summary.retirementAge}~{(baselineResult ?? result).summary.pensionStartAge - 1}세</span>
                  <strong>매달 자산에서 필요한 금액 {formatMonthlyWon((baselineResult ?? result).summary.monthlyExpense)}</strong>
                  <small>국민연금을 받기 전에는 희망 생활비 전액을 금융자산에서 사용합니다.</small>
                </div>
              ) : null}
              <div>
                <span>국민연금 수령 후</span>
                <strong>국민연금을 제외하고 매달 자산에서 필요한 금액 {formatMonthlyWon((baselineResult ?? result).summary.postPensionMonthlyGap)}</strong>
                <small>희망 생활비에서 예상 국민연금 수령액을 뺀 금액입니다.</small>
              </div>
            </div>

            {!whatIfVisible ? <AssetChart data={(baselineResult ?? result).chartData} summary={(baselineResult ?? result).summary} /> : null}

            {baselineInput ? (
              <section className="decision-card">
                <div className="decision-heading">
                  <div>
                    <span className="eyebrow">SET YOUR TARGET</span>
                    <h2>어느 정도의 노후를 목표로 하나요?</h2>
                    <p>목표를 정하면 필요한 변화량을 각각 독립적으로 계산합니다.</p>
                  </div>
                </div>

                <div className="target-grid">
                  <div className="target-field">
                    <span className="target-label">어떤 플랜을 목표로 하나요?</span>
                    <div className="target-plan-buttons">
                      <button type="button" className={targetPlan === 'maintenance' ? 'active' : ''} onClick={() => changeTargetPlan('maintenance')}>
                        <strong>자산 유지 플랜</strong><span>생활하면서 자산도 지키기</span>
                      </button>
                      <button type="button" className={targetPlan === 'utilization' ? 'active' : ''} onClick={() => changeTargetPlan('utilization')}>
                        <strong>원금 사용 플랜</strong><span>원금까지 사용해 기대수명까지 생활하기</span>
                      </button>
                    </div>
                  </div>
                  <label className="target-field">
                    <span className="target-label">원하는 성공확률은?</span>
                    <div className="percent-input-wrap">
                      <input
                        className={`percent-input ${targetPercentInvalid ? 'input-invalid' : ''}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={targetPercentDraft}
                        aria-invalid={targetPercentInvalid}
                        onChange={handleTargetPercentChange}
                        onBlur={commitTargetPercent}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            event.currentTarget.blur();
                          }
                        }}
                      />
                      <span>%</span>
                    </div>
                    {targetPercentInvalid ? <small className="field-error">목표 성공확률은 1~99%로 입력해 주세요.</small> : null}
                    <small>현재 {targetPlan === 'maintenance' ? '자산 유지 플랜' : '원금 사용 플랜'} 성공확률은 {formatPercent(currentTargetResult?.successRate)}</small>
                  </label>
                </div>

                {!decisionSkipped ? (
                  <div className="lever-section">
                    <div className="lever-heading">
                      <div>
                        <h3>결과를 보고 무엇을 바꿔보고 싶나요?</h3>
                        <p>복수 선택하면 각 항목만 바꿨을 때 필요한 값을 따로 계산합니다.</p>
                      </div>
                      <button className="skip-button" type="button" onClick={() => {
                        setDecisionSkipped(true);
                        setSelectedLevers([]);
                        setAdjustmentResult(null);
                        setAdjustmentError('');
                        setWhatIfVisible(false);
                        resetWhatIfToBaseline();
                      }}>아직 결정하기 어렵다면 건너뛰기</button>
                    </div>
                    <div className="lever-grid">
                      {LEVERS.map((lever) => {
                        const selected = selectedLevers.includes(lever.key);
                        return (
                          <button
                            key={lever.key}
                            type="button"
                            className={`lever-option ${selected ? 'selected' : ''}`}
                            onClick={() => toggleLever(lever.key)}
                          >
                            <span className="lever-check">{selected ? '✓' : ''}</span>
                            <strong>{lever.label}</strong>
                            <small>{lever.description}</small>
                          </button>
                        );
                      })}
                    </div>
                    {adjustmentError ? <div className="error-box adjustment-error">{adjustmentError}</div> : null}
                    <button className="secondary-button" type="button" onClick={handleAdjustmentCalculation} disabled={adjustmentLoading || targetPercentInvalid || targetPercentDraft === ''}>
                      {adjustmentLoading ? (
                        <>필요한 조정폭을 계산하는 중<span className="calculation-loading-dots" aria-hidden="true">...</span></>
                      ) : '조정안 계산'}
                    </button>
                  </div>
                ) : (
                  <div className="skipped-state">
                    <span>조정안 선택을 건너뛰었습니다. 필요하면 다시 선택할 수 있습니다.</span>
                    <button type="button" onClick={() => setDecisionSkipped(false)}>다시 선택하기</button>
                  </div>
                )}

                {adjustmentResult ? (
                  <div className="recommendation-section">
                    {adjustmentResult.alreadyMet ? (
                      <div className="already-met">
                        <strong>현재 계획으로 이미 목표를 달성하고 있습니다.</strong>
                        <span>원하면 조건을 직접 바꿔 더 여유 있는 계획을 비교해볼 수 있습니다.</span>
                      </div>
                    ) : (
                      <>
                        <div className="recommendation-title">
                          <span>{targetPlan === 'maintenance' ? '자산 유지 플랜' : '원금 사용 플랜'} 성공확률 {targetPercent}%를 목표로 할 때{baselineInput.minEndingAssets > 0 ? ` · 마지막에 ${formatMinimumAssetWon(baselineInput.minEndingAssets)} 이상 남기는 조건` : ''}</span>
                          <strong>다른 조건을 그대로 둔 독립적인 조정안입니다.</strong>
                        </div>
                        <div className="recommendation-grid">
                          {adjustmentResult.recommendations.map((item) => {
                            const copy = recommendationCopy(item);
                            return (
                              <article className="recommendation-card" key={item.lever}>
                                <span>{copy.title}</span>
                                {item.reachable ? (
                                  <>
                                    <div className="recommendation-values">
                                      <del>{copy.before}</del><strong>→ {copy.after}</strong>
                                    </div>
                                    <small>이 값만 바꿨을 때 계산상 성공확률 {formatPercent(item.achievedSuccessRate, 1)}</small>
                                    <button type="button" onClick={() => applyRecommendation(item)}>이 값 적용해서 보기</button>
                                  </>
                                ) : (
                                  <p>{unreachableCopy(item, targetPercent)}</p>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      </>
                    )}
                    <button className="open-whatif-button" type="button" onClick={openWhatIf}>
                      직접 조정해보기
                    </button>
                  </div>
                ) : null}
              </section>
            ) : null}

            {whatIfVisible && whatIf ? (
              <section className="whatif-card" ref={whatIfRef}>
                <div className="whatif-heading">
                  <div>
                    <h2>조건을 직접 바꿔보세요</h2>
                    <p>은퇴시점·생활비·저축액을 바꿔 성공확률과 자산 변화를 확인해보세요.</p>
                  </div>
                  <button className="text-button" type="button" onClick={resetWhatIfToBaseline}>처음 계획으로 초기화</button>
                </div>
                <div className="whatif-grid">
                  <WhatIfSlider
                    label="은퇴 나이"
                    value={whatIf.retirementAge}
                    min={baselineInput.currentAge + 1}
                    max={baselineInput.lifeExpectancy - 1}
                    step={1}
                    onChange={(value) => setWhatIf((prev) => ({ ...prev, retirementAge: value }))}
                    format={(value) => `${value}세`}
                    helper="늦출수록 저축·투자기간은 늘고 은퇴기간은 줄어듭니다."
                  />
                  <WhatIfSlider
                    label="희망 월 생활비"
                    value={whatIf.monthlyExpense}
                    min={whatIfExpenseMin}
                    max={whatIfExpenseMax}
                    step={10000}
                    onChange={(value) => setWhatIf((prev) => ({ ...prev, monthlyExpense: value }))}
                    format={formatMonthlyWon}
                    helper="국민연금 수령 이후에는 연금액을 뺀 차액만 자산에서 사용합니다."
                  />
                  <WhatIfSlider
                    label="월 추가 저축·투자"
                    value={whatIf.monthlyContribution}
                    min={0}
                    max={whatIfContributionMax}
                    step={10000}
                    onChange={(value) => setWhatIf((prev) => ({ ...prev, monthlyContribution: value }))}
                    format={formatMonthlyWon}
                    helper="현재부터 선택한 은퇴 직전까지만 추가됩니다."
                  />
                </div>
                <div className="whatif-outcome">
                  <span>현재 조정 결과</span>
                  <strong>자산 유지 플랜 {formatPercent(result.maintenancePlan.successRate)} · 원금 사용 플랜 {formatPercent(result.utilizationPlan.successRate)}</strong>
                </div>
                <AssetChart data={result.chartData} summary={result.summary} />
              </section>
            ) : null}

            {whatIfVisible ? (
            <section className="feedback-card">
              <span className="eyebrow">QUICK CHECK</span>
              <h2>이 결과가 노후계획을 판단하는 데 도움이 되었나요?</h2>
              {!feedbackSubmitted ? (
                <>
                  <div className="rating-row" aria-label="도움 정도 5점 척도">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <button
                        type="button"
                        key={rating}
                        className={feedbackRating === rating ? 'active' : ''}
                        onClick={() => setFeedbackRating(rating)}
                      >{rating}</button>
                    ))}
                  </div>
                  <textarea
                    className="feedback-text"
                    placeholder="이유가 있다면 짧게 적어주세요. (선택)"
                    value={feedbackReason}
                    onChange={(event) => setFeedbackReason(event.target.value)}
                    rows={3}
                  />
                  <button className="feedback-submit" type="button" disabled={!feedbackRating} onClick={() => setFeedbackSubmitted(true)}>
                    응답 남기기
                  </button>
                  <p className="feedback-note">MVP라 응답은 서버에 저장하지 않습니다.</p>
                </>
              ) : (
                <div className="feedback-thanks">응답 감사합니다. 실제 검증에서는 이 응답과 직접 조정 행동을 함께 확인합니다.</div>
              )}
            </section>
            ) : null}

          </section>
        ) : null}
      </main>

      <footer>
        <span>Retire Path MVP</span>
        <span>현재가치 기반 확률 시뮬레이션 · 투자 권유 아님</span>
      </footer>
    </div>
  );
}
