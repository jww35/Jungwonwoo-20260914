async function parseResponse(response, fallbackMessage) {
  const data = await response.json();
  if (!response.ok || !data.ok) {
    throw new Error(data.errors?.join(' ') || fallbackMessage);
  }
  return data;
}

export async function simulateRetirement(payload, signal) {
  const response = await fetch('/api/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  return parseResponse(response, '계산에 실패했습니다.');
}

export async function calculateAdjustments(payload) {
  const response = await fetch('/api/adjustments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  return parseResponse(response, '조정안 계산에 실패했습니다.');
}
