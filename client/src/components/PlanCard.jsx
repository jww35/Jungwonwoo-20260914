import InfoTip from './InfoTip.jsx';
import { formatPercent } from '../lib/format.js';

function definition(kind) {
  if (kind === 'maintenance') {
    return '생활비를 쓰면서도 물가를 고려해 은퇴할 때의 자산가치를 유지';
  }
  return '원금까지 생활비에 사용하되 기대수명 전에는 자산이 고갈되지 않음';
}

export default function PlanCard({ subtitle, result, tone, delta, kind, simulationCount }) {
  const success = result?.successRate ?? 0;
  const degree = Math.max(0, Math.min(360, success * 360));
  const successCount = Math.round(success * simulationCount);

  return (
    <article className={`plan-card ${tone}`}>
      <div className="plan-card-heading">
        <div>
          <h3>{subtitle}</h3>
        </div>
        <div className="success-ring" style={{ '--degree': `${degree}deg` }}>
          <span>{formatPercent(success)}</span>
        </div>
      </div>
      <p className="plan-definition">{definition(kind)}</p>
      <div className="simulation-count-copy">
        <span>
          {simulationCount.toLocaleString('ko-KR')}번 중 약 <strong>{successCount.toLocaleString('ko-KR')}번</strong>이 이 조건을 충족했습니다.
        </span>
        <InfoTip label="성공확률 설명">
          현재 입력값과 모델 가정을 바탕으로 만든 {simulationCount.toLocaleString('ko-KR')}개의 미래 시나리오 중 이 플랜의 조건을 충족한 비율입니다. 미래를 보장하는 예측값은 아닙니다.
        </InfoTip>
      </div>
      {typeof delta === 'number' && Math.abs(delta) >= 0.0005 ? (
        <div className={`delta ${delta > 0 ? 'positive' : 'negative'}`}>
          처음 계획 대비 {delta > 0 ? '+' : ''}{(delta * 100).toFixed(1)}%p
        </div>
      ) : null}
    </article>
  );
}
