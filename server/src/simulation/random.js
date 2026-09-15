export function mulberry32(seed) {
  let value = seed >>> 0;
  return function random() {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function standardNormal(random) {
  // Box-Muller transform. 0 방지.
  const u1 = Math.max(random(), Number.EPSILON);
  const u2 = Math.max(random(), Number.EPSILON);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function normalSample(random, mean, std) {
  return mean + std * standardNormal(random);
}

export function lognormalSimpleReturn(random, arithmeticMean, arithmeticStd) {
  // simple return R = exp(X) - 1 의 산술평균/표준편차가 목표값에 맞도록 변환한다.
  const grossMean = 1 + arithmeticMean;
  const variance = arithmeticStd ** 2;
  const sigma2 = Math.log(1 + variance / grossMean ** 2);
  const sigma = Math.sqrt(sigma2);
  const mu = Math.log(grossMean) - sigma2 / 2;
  return Math.exp(mu + sigma * standardNormal(random)) - 1;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
