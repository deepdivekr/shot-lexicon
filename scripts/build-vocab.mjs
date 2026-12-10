// 사전 합치기: vocab-src/core.json + motion-prompt-ko.json + extracted.json → app/vocab-data.js
// 같은 이름(영문 정규화)이 겹치면 core → motion-prompt → extracted 순서로 앞의 것을 남긴다.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const CATS = ['cam', 'tr', 'size', 'angle', 'comp', 'lens', 'light', 'color', 'mg', 'fx', 'stage', 'style', 'web'];
const read = f => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [];
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const EN = existsSync('vocab-src/en-meanings.json') ? JSON.parse(readFileSync('vocab-src/en-meanings.json', 'utf8')) : {};   // 영문 뜻풀이(id → 문장)
const out = [], seenName = new Set(), seenId = new Set();
const add = (v, src, extra = {}) => {
  if (!v.en || !v.ko || !CATS.includes(v.cat)) return;
  const k = norm(v.en); if (seenName.has(k)) return;
  let id = slug(v.id || v.en); if (seenId.has(id)) id = `${id}-${src}`;
  if (seenId.has(id)) return;
  seenName.add(k); seenId.add(id);
  out.push({ id, cat: v.cat, ko: v.ko, en: v.en, m: v.m || '', p: v.p || '', src, ...extra });
};

for (const v of read('vocab-src/core.json')) add(v, 'core');
for (const v of read('vocab-src/motion-prompt-ko.json')) add({ ...v, id: v.slug }, 'mp', { mp: v.mp });
for (const v of read('vocab-src/extracted.json')) add(v, v.src?.startsWith('seedance') ? 'seedance' : 'omni');

const by = {}; out.forEach(v => { by[v.cat] = (by[v.cat] || 0) + 1; });
out.forEach(v => { v.me = EN[v.id] || ''; });
const miss = out.filter(v => !v.me).length; if (miss) console.log('missing English meaning:', miss);
writeFileSync('app/vocab-data.js', '// 자동 생성: scripts/build-vocab.mjs. 직접 고치지 말고 vocab-src/를 고친다.\nexport const DATA = ' + JSON.stringify(out) + ';\n');
console.log('total', out.length, by);
