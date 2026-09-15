import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import InfoTip from './InfoTip.jsx';
import { formatAssetWon } from '../lib/format.js';

function axisMoney(value) {
  const amount = Number(value) || 0;
  if (amount === 0) return '0원';
  if (Math.abs(amount) >= 100000000) {
    const eok = amount / 100000000;
    return `${Number.isInteger(eok) ? eok.toFixed(0) : eok.toFixed(1)}억`;
  }
  if (Math.abs(amount) >= 10000) {
    return `${Math.round(amount / 10000).toLocaleString('ko-KR')}만`;
  }
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="chart-tooltip">
      <strong>{label}세</strong>
      <span>예상 자산 중앙값 {formatAssetWon(row.median)}</span>
      <span>가운데 50% 범위 {formatAssetWon(row.p25)} ~ {formatAssetWon(row.p75)}</span>
    </div>
  );
}

export default function AssetChart({ data, summary }) {
  return (
    <article className="chart-card single-chart">
      <div className="chart-heading">
        <div>
          <h3>나이에 따른 예상 금융자산 변화</h3>
          <p>10,000번의 미래 시뮬레이션에서 나타난 자산 흐름입니다.</p>
        </div>
        <span className="chart-note">현재 구매력 기준</span>
      </div>
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 20, right: 88, left: 14, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e9edf3" />
            <XAxis dataKey="age" tick={{ fontSize: 14, fill: '#687284' }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={axisMoney} width={72} tick={{ fontSize: 14, fill: '#687284' }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Area type="monotone" dataKey="band" stroke="none" fill="#dfe6ff" fillOpacity={0.8} />
            <Area type="monotone" dataKey="median" stroke="#325cff" strokeWidth={3} fill="none" />
            <ReferenceLine x={summary.retirementAge} stroke="#7f8998" strokeDasharray="4 4" label={{ value: '은퇴', position: 'insideTopRight', fill: '#596274', fontSize: 14 }} />
            {summary.pensionStartAge !== summary.retirementAge ? (
              <ReferenceLine x={summary.pensionStartAge} stroke="#969eaa" strokeDasharray="2 5" label={{ value: '국민연금', position: 'insideTopRight', fill: '#596274', fontSize: 14 }} />
            ) : null}
            <ReferenceLine x={summary.lifeExpectancy} stroke="#b1b7c1" strokeDasharray="4 4" label={{ value: '기대수명', position: 'insideTopLeft', fill: '#596274', fontSize: 14 }} />
            <ReferenceLine y={0} stroke="#d7dce4" strokeWidth={1.5} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-caption-row">
        <p>굵은 선은 예상 자산의 중앙값, 옅은 영역은 시뮬레이션 결과 중 가운데 50% 범위입니다.</p>
        <InfoTip label="그래프 설명">
          각 나이마다 10,000개의 자산 결과를 작은 순서대로 놓았을 때 가운데 값이 중앙값입니다. 옅은 영역은 그중 중간 절반이 위치한 범위로, 영역이 넓을수록 미래 결과의 차이가 크다는 뜻입니다.
        </InfoTip>
      </div>
    </article>
  );
}
