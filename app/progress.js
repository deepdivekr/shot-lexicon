// Learning progress, kept only in this browser (no server, no account).
// collected: every technique found in one of the learner's analyzed clips (with where it was found).
// learned: techniques the learner has mastered (quiz answered right, or marked as learned).
// Plate pictures (a frame from the learner's own video) live in IndexedDB.
const KEY = 'sl-progress';
const blank = () => ({ collected: {}, learned: {}, uses: {}, quiz: { right: 0, total: 0, byCat: {} }, days: [], studied: {} });
let P;
try { P = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { P = blank(); }
if (!localStorage.getItem(KEY + ':v2')) {   // before v2, "collected" meant learned
  for (const [id, c] of Object.entries(P.collected)) if (c.how !== 'found') P.learned[id] ??= c;
  try { localStorage.setItem(KEY + ':v2', '1'); } catch {}
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* storage full or blocked */ } };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const touch = () => { const t = today(); if (P.days.at(-1) !== t) { P.days.push(t); P.days = P.days.slice(-400); } };

export const isCollected = id => !!P.collected[id];
export const collectedInfo = id => P.collected[id];
export const collectedIds = () => Object.keys(P.collected);
export const collectedCount = () => collectedIds().length;
export const isLearned = id => !!P.learned[id];
export const learnedCount = () => Object.keys(P.learned).length;
export const level = () => 1 + Math.floor((collectedCount() + 2 * learnedCount()) / 10);
export const quizStats = () => P.quiz;

// a technique was found in a clip: it joins the collection (first find is kept)
export function found(id, meta) {
  const fresh = !P.collected[id];
  if (fresh) P.collected[id] = { at: Date.now(), how: 'found', ...meta };
  // every clip that uses the technique is kept as an example (one per clip)
  const u = P.uses[id] ??= [];
  if (meta.key && !u.some(x => x.key === meta.key)) u.push({ key: meta.key, clip: meta.clip, t: meta.t, end: meta.end, at: Date.now() });
  touch(); save();
  return fresh;
}
export const usesOf = id => P.uses[id] || [];
export function learn(id, how) {
  const fresh = !P.learned[id];
  if (fresh) P.learned[id] = { at: Date.now(), how };
  P.collected[id] ??= { at: Date.now(), how };
  touch(); save();
  return fresh;
}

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
  const r = indexedDB.open('shot-lexicon', 2);
  r.onupgradeneeded = () => { for (const s of ['plates', 'clips']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
export async function hasPlate(id) {
  try { const d = await db(); return await new Promise(res => { const r = d.transaction('plates').objectStore('plates').count(id); r.onsuccess = () => res(r.result > 0); r.onerror = () => res(false); }); } catch { return false; }
}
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

// ---- analyzed clips, kept so the collection can replay every example ----
const reqP = r => new Promise(res => { r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); });
export async function saveClip(key, blob) {
  try {
    const d = await db();
    if (await reqP(d.transaction('clips').objectStore('clips').count(key))) return;
    d.transaction('clips', 'readwrite').objectStore('clips').put(blob, key);
  } catch { /* storage full: examples from this clip just won't play */ }
}
export async function getClip(key) {
  try { const d = await db(); return await reqP(d.transaction('clips').objectStore('clips').get(key)); } catch { return undefined; }
}
