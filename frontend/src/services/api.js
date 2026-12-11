/**
 * API client service for SignSpeak AI FastAPI backend.
 */

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const API_BASE = RAW_API_BASE
  ? (RAW_API_BASE.endsWith('/api') ? RAW_API_BASE : `${RAW_API_BASE}/api`)
  : '/api';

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

export async function reloadModel() {
  const res = await fetch(`${API_BASE}/model/reload`, {
    method: 'POST',
  });
  return handleResponse(res);
}

export async function fetchDatasetStats() {
  const res = await fetch(`${API_BASE}/dataset/stats`);
  return handleResponse(res);
}

export async function recordDatasetSample(imageBlob, label, sessionId) {
  const formData = new FormData();
  formData.append('file', imageBlob, 'sample.jpg');
  formData.append('label', label);
  formData.append('session_id', sessionId);

  const res = await fetch(`${API_BASE}/dataset/sample`, {
    method: 'POST',
    body: formData,
  });
  return handleResponse(res);
}

export async function trainGestureModel() {
  const res = await fetch(`${API_BASE}/model/train`, {
    method: 'POST',
  });
  return handleResponse(res);
}

export async function deleteDatasetClass(label) {
  const res = await fetch(`${API_BASE}/dataset/class/${encodeURIComponent(label)}`, {
    method: 'DELETE',
  });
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

export async function fetchNeuralTtsVoices() {
  const res = await fetch(`${API_BASE}/tts/voices`);
  return handleResponse(res);
}

export async function synthesizeSpeechBlob({ text, lang = 'en-IN', voice = null, rate = 1.0 }) {
  const res = await fetch(`${API_BASE}/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang, voice, rate }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.blob();
}

export async function translateText(text, targetLang = 'en-IN', sourceLang = 'auto') {
  const res = await fetch(`${API_BASE}/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, target_lang: targetLang, source_lang: sourceLang }),
  });
  return handleResponse(res);
}
