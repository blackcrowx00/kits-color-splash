// Family sync, the network part: reads and writes player records in the
// family's Firestore database through its plain web API (no SDK).
// Every call returns { ... } on success or { error } where error is one of
// 'off' (not set up), 'offline', 'refused' (wrong family code), 'server'.

import { CLOUD } from '../cloud-config.js';
import { toFirestore, fromFirestore, playerId } from '../engine/family.js';

const API = 'https://firestore.googleapis.com/v1/projects/';
const TIMEOUT_MS = 12000;

export function cloudReady() {
  return Boolean(CLOUD.projectId);
}

function docsUrl(path) {
  const url = `${API}${encodeURIComponent(CLOUD.projectId)}/databases/(default)/documents/${path}`;
  if (!CLOUD.apiKey) return url;
  return `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(CLOUD.apiKey)}`;
}

async function call(path, options = {}) {
  if (!cloudReady()) return { error: 'off' };
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
  let res;
  try {
    res = await fetch(docsUrl(path), { ...options, cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
  } catch {
    return { error: 'offline' };
  } finally {
    if (timer) clearTimeout(timer);
  }
  if (res.status === 401 || res.status === 403) return { error: 'refused' };
  if (!res.ok) return { error: 'server' };
  try {
    return { data: await res.json() };
  } catch {
    return { error: 'server' };
  }
}

/** Every valid player record in the family. */
export async function listFamily(code) {
  const r = await call(`families/${encodeURIComponent(code)}/players?pageSize=100`);
  if (r.error) return r;
  const docs = Array.isArray(r.data.documents) ? r.data.documents : [];
  return { records: docs.map(fromFirestore).filter(Boolean) };
}

/** Save (create or replace) this player's record. */
export async function putRecord(code, record) {
  const id = playerId(record.name);
  if (!id) return { error: 'server' };
  const r = await call(`families/${encodeURIComponent(code)}/players/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toFirestore(record)),
  });
  return r.error ? r : { ok: true };
}
