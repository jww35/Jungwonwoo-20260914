import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { calculateAdjustments, ADJUSTMENT_LEVERS, TARGET_PLANS } from './simulation/adjustments.js';
import { runSimulation } from './simulation/engine.js';
import { validateSimulationInput } from './simulation/validate.js';

const app = express();
const PORT = process.env.PORT || 3001;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDist = path.resolve(__dirname, '../../client/dist');
const clientIndex = path.join(clientDist, 'index.html');

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'retirement-simulator', timestamp: new Date().toISOString() });
});

app.post('/api/simulate', (req, res) => {
  const errors = validateSimulationInput(req.body ?? {});
  if (errors.length) return res.status(400).json({ ok: false, errors });

  try {
    const startedAt = performance.now();
    const result = runSimulation(req.body);
    const elapsedMs = Math.round(performance.now() - startedAt);
    return res.json({ ok: true, elapsedMs, result });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ ok: false, errors: ['시뮬레이션 중 오류가 발생했습니다.'] });
  }
});

app.post('/api/adjustments', (req, res) => {
  const input = req.body?.input ?? {};
  const targetPlan = req.body?.targetPlan;
  const targetSuccessRate = Number(req.body?.targetSuccessRate);
  const levers = Array.isArray(req.body?.levers) ? [...new Set(req.body.levers)] : [];
  const errors = validateSimulationInput(input);

  if (!TARGET_PLANS.includes(targetPlan)) errors.push('목표 플랜을 선택해 주세요.');
  if (!Number.isFinite(targetSuccessRate) || targetSuccessRate <= 0 || targetSuccessRate >= 1) {
    errors.push('목표 성공확률은 1~99% 사이로 입력해 주세요.');
  }
  if (!levers.length || levers.some((lever) => !ADJUSTMENT_LEVERS.includes(lever))) {
    errors.push('조정할 항목을 하나 이상 선택해 주세요.');
  }
  if (errors.length) return res.status(400).json({ ok: false, errors });

  try {
    const startedAt = performance.now();
    const result = calculateAdjustments(input, targetPlan, targetSuccessRate, levers);
    const elapsedMs = Math.round(performance.now() - startedAt);
    return res.json({ ok: true, elapsedMs, result });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ ok: false, errors: ['조정안 계산 중 오류가 발생했습니다.'] });
  }
});

if (fs.existsSync(clientIndex)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    return res.sendFile(clientIndex);
  });
}

app.listen(PORT, () => {
  console.log(`Retirement simulator server listening on http://localhost:${PORT}`);
});
