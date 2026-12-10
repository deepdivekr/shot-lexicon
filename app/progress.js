// Learning progress, kept only in this browser (no server, no account).
// collected: terms the learner owns (quiz answered right, or marked as learned).
// Plate pictures (a frame from the learner's own video) live in IndexedDB.
const KEY = 'sl-progress';
const blank = () => ({ collected: {}, quiz: { right: 0, total: 0, byCat: {} }, days: [], studied: {} });
let P;
try { P = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { P = blank(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* storage full or blocked */ } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const touch = () => { const t = today(); if (P.days.at(-1) !== t) { P.days.push(t); P.days = P.days.slice(-400); } };

export const isCollected = id => !!P.collected[id];
export const collectedIds = () => Object.keys(P.collected);
export const collectedCount = () => collectedIds().length;
export const level = () => 1 + Math.floor(collectedCount() / 10);
export const levelProgress = () => (collectedCount() % 10) / 10;
export const quizStats = () => P.quiz;

export function collect(id, how) {
  const fresh = !P.collected[id];
  if (fresh) P.collected[id] = { at: Date.now(), how };
  touch(); save();
  return fresh;
}
export function uncollect(id) { delete P.collected[id]; save(); }

export function answer(id, cat, ok) {
  P.quiz.total++; if (ok) P.quiz.right++;
  const c = P.quiz.byCat[cat] ??= { right: 0, total: 0 };
  c.total++; if (ok) c.right++;
  touch(); save();
}
export function markStudied(key) { P.studied[key] = Date.now(); touch(); save(); }

// Consecutive days with study activity, ending today or yesterday.
export function streak() {
  const set = new Set(P.days); let n = 0; const d = new Date();
  if (!set.has(today())) d.setDate(d.getDate() - 1);
  for (;;) { const k = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (!set.has(k)) break; n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---- plate pictures ----
let dbp;
const db = () => dbp ??= new Promise((res, rej) => {
  const r = indexedDB.open('shot-lexicon', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('plates');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
export async function savePlate(id, dataUrl) {
  try { const d = await db(); d.transaction('plates', 'readwrite').objectStore('plates').put(dataUrl, id); } catch { /* optional */ }
}
export async function loadPlates() {
  try {
    const d = await db();
    return await new Promise(res => {
      const out = {}; const c = d.transaction('plates').objectStore('plates').openCursor();
      c.onsuccess = () => { const cur = c.result; if (!cur) return res(out); out[cur.key] = cur.value; cur.continue(); };
      c.onerror = () => res(out);
    });
  } catch { return {}; }
}
