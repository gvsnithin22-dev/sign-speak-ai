/**
 * API client service for SignSpeak AI FastAPI backend.
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function handleResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : { detail: await response.text() };

  if (!response.ok) {
    const message = data?.detail || data?.message || `HTTP ${response.status}`;
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return handleResponse(res);
}

export async function fetchLabels() {
  const res = await fetch(`${API_BASE}/labels`);
  return handleResponse(res);
}

export async function predictFrame(imageBlob, saveHistory = false) {
  const formData = new FormData();
  formData.append('file', imageBlob, 'frame.jpg');
  formData.append('save_history', String(Boolean(saveHistory)));

  const res = await fetch(`${API_BASE}/predict`, {
    method: 'POST',
    body: formData,
  });
  return handleResponse(res);
}

export async function fetchHistory(limit = 100) {
  const res = await fetch(`${API_BASE}/history?limit=${limit}`);
  return handleResponse(res);
}

export async function saveHistoryEntry({ recognized_label, confidence, consent }) {
  const res = await fetch(`${API_BASE}/history`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recognized_label, confidence, consent }),
  });
  return handleResponse(res);
}

export async function clearHistory() {
  const res = await fetch(`${API_BASE}/history`, {
    method: 'DELETE',
  });
  return handleResponse(res);
}

export async function submitFeedback(payload) {
  const res = await fetch(`${API_BASE}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function fetchFeedback(limit = 20) {
  const res = await fetch(`${API_BASE}/feedback?limit=${limit}`);
  return handleResponse(res);
}
