import { VOCAB, BY_ID, CATS, DOMAINS, inDomain, LANE_KEYS, SRC } from './vocab.js';
import { LIMITS, sample, detect, contactSheet } from './detect.js';
import { PROVIDERS, analyzeShots, manualPrompt, parseManual, analyzeBridge, bridgeHealth } from './providers.js';
import * as PG from './progress.js';

const $ = id => document.getElementById(id);
const player = $('player');
const S = { src: null, name: '', title: '', size: 0, duration: 0, shots: [], labels: [], sel: -1, loop: false,
  tab: 'all', live: true, maxT: 0, revealed: new Set(), shownCards: new Set(), newAtLoad: new Set(), quiz: null,
  domain: (() => { try { return localStorage.getItem('sl-domain') === 'motion' ? 'motion' : 'cinema'; } catch { return 'cinema'; } })() };

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const fmtShort = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const smpte = s => { const f = Math.floor((s % 1) * 30); const t = Math.floor(s); return `00:${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:${String(f).padStart(2, '0')}`; };
const status = (t, p) => {
  $('status').textContent = t; if (p == null) return;
  $('prog').style.width = `${Math.round(p * 100)}%`;
  if (!$('loading').hidden) { $('loadTxt').textContent = t.replace(/ \d+\/\d+$/, ''); $('loadBar').style.width = `${Math.round(p * 100)}%`; $('loadPct').textContent = `${Math.round(p * 100)}%`; }
};
// the clip can't be played until its cuts are found, so bars can reveal from the first frame
const setLoading = on => { S.ready = !on; setTimeout(() => anBtn()); $('loading').hidden = !on; $('stage').classList.toggle('busy', on); if (on) { player.pause(); status('Reading the clip…', 0); } };
const catOf = id => BY_ID[id]?.cat;
const laneOf = id => CATS[catOf(id)].lane;
const laneVar = id => `var(--${LANE_KEYS[laneOf(id)]})`;
const meaning = v => v.me || v.m;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- connect AI ----------
for (const [k, v] of Object.entries(PROVIDERS)) $('provider').add(new Option(v.label, k));
let saved = {}; try { saved = JSON.parse(localStorage.getItem('sl-cfg') || '{}'); } catch {}
$('provider').value = saved.provider || 'bridge';
$('engine').value = saved.engine || 'claude';
$('model').value = saved.model ?? PROVIDERS[$('provider').value].model;
try { $('key').value = sessionStorage.getItem('sl-key') || localStorage.getItem('sl-key') || ''; $('remember').checked = !!localStorage.getItem('sl-key'); } catch {}
const syncCfg = () => {
  const pv = $('provider').value, manual = pv === 'manual', bridge = pv === 'bridge';
  $('model').hidden = $('key').hidden = $('remember').parentElement.hidden = manual;
  $('engine').hidden = $('ping').hidden = $('bridgeHelp').hidden = !bridge;
  $('key').placeholder = bridge ? 'Pairing code' : 'API key';
  $('model').placeholder = bridge ? 'Model (optional)' : 'Model';
  try { localStorage.setItem('sl-cfg', JSON.stringify({ provider: pv, model: $('model').value, engine: $('engine').value })); } catch {}
};
$('engine').onchange = () => { syncCfg(); if ($('connBtn').classList.contains('live')) ping(false); };
$('model').onchange = syncCfg;
$('provider').onchange = () => { $('model').value = PROVIDERS[$('provider').value].model; syncCfg(); setConn(null); };
$('key').onchange = $('remember').onchange = () => {
  try { sessionStorage.setItem('sl-key', $('key').value);
    if ($('remember').checked) localStorage.setItem('sl-key', $('key').value); else localStorage.removeItem('sl-key'); } catch {}
};
$('connBtn').onclick = e => { e.stopPropagation(); $('connPop').hidden = !$('connPop').hidden; };
document.addEventListener('click', e => { if (!$('connPop').hidden && !$('connPop').contains(e.target) && e.target !== $('connBtn')) $('connPop').hidden = true; });
const ENGINE_NAME = { claude: 'Claude Code', codex: 'Codex' };
const setConn = (state, msg) => {   // state: 'ok' | 'bad' | 'wait' | null
  $('connBtn').classList.toggle('live', state === 'ok');
  $('connLbl').textContent = state === 'ok' ? `${ENGINE_NAME[$('engine').value]} connected` : 'Connect AI';
  anBtn?.(); const r = $('connRes'); r.hidden = !state; r.className = `connres ${state || ''}`; r.textContent = msg || '';
};
async function ping(quiet) {
  const code = $('key').value.trim();
  if (!code) { if (!quiet) setConn('bad', 'Type the 6-digit code the bridge printed.'); return; }
  if (!quiet) { setConn('wait', 'Checking the bridge…'); $('ping').disabled = true; }
  try {
    const h = await bridgeHealth(code), eng = $('engine').value;
    if (!h.engines[eng]) throw new Error(`${ENGINE_NAME[eng]} is not installed on this computer. Pick ${Object.keys(h.engines).filter(k => h.engines[k]).map(k => ENGINE_NAME[k]).join(' or ') || 'another option'}.`);
    setConn('ok', S.shots.length ? `Connected to your ${ENGINE_NAME[eng]}. Press Analyze under the video.` : `Connected to your ${ENGINE_NAME[eng]}. Upload a clip, then press Analyze under the video.`);
    anBtn();
  } catch (e) { if (!quiet) setConn('bad', /fetch|network/i.test(e.message) ? 'The bridge is not running. Start it in a terminal and try again.' : e.message); else setConn(null); }
  $('ping').disabled = false;
}
$('ping').onclick = () => ping(false);
if ($('provider').value === 'bridge' && $('key').value) ping(true);
syncCfg();

// ---------- load a clip ----------
$('pick').onclick = () => $('file').click();
$('file').onchange = () => { const f = $('file').files[0]; if (f) load(f); };
const stage = $('stage');
stage.ondragover = e => { e.preventDefault(); stage.classList.add('dragover'); };
stage.ondragleave = () => stage.classList.remove('dragover');
stage.ondrop = e => { e.preventDefault(); stage.classList.remove('dragover'); const f = e.dataTransfer.files[0]; if (f) load(f); };
$('demo').onclick = async e => {
  e.preventDefault(); e.stopPropagation(); demoLoading = true; setDomain('cinema');
  const blob = await (await fetch('demo/demo.mp4')).blob();
  const demo = await (await fetch('demo/demo.json')).json();
  await load(new File([blob], 'demo.mp4', { type: 'video/mp4' }), demo.title);
  const edges = [0, ...demo.cuts, S.duration];
  S.shots = edges.slice(1).map((e, k) => ({ index: k + 1, start: edges[k], end: e }));
  $('clipMeta').textContent = `${fmtShort(S.duration)} · ${S.shots.length} shots`;
  S.labels = S.labels.filter(l => l.src === 'local');
  for (const l of demo.labels) {
    const mid = (l.start + l.end) / 2, shot = S.shots.find(s => mid >= s.start && mid < s.end) || S.shots.at(-1);
    addLabels({ index: shot.index, start: l.start, end: l.end }, [l], 'demo');
  }
  labelsChanged();
  status('Demo: the app found the cuts and fades; the camera and look labels were written in advance.', 1);
  await makeThumbs(namedTerms()); renderList(); recordFound();
  demoLoading = false; setLoading(false); seek(0);
  status('Demo: the app found the cuts and fades; the camera and look labels were written in advance.', 1);
  player.muted = true; player.play().catch(() => {});
};

let demoLoading = false;
async function load(file, title) {
  if (file.size > LIMITS.maxBytes) return status('Files over 200 MB are not accepted. Trim it and try again.');
  if (S.src) URL.revokeObjectURL(S.src);
  S.src = URL.createObjectURL(file); S.name = file.name; S.size = file.size; S.file = file;
  S.title = title || file.name.replace(/\.[^.]+$/, '');
  thumbs.clear(); cardCache.clear(); S.newAtLoad = new Set();
  Object.assign(S, { sheetsDone: null, shots: [], labels: [], sel: -1, loop: false, maxT: 0, revealed: new Set(), shownCards: new Set(), studiedShown: false });
  closeQuiz();
  player.src = S.src;
  $('drop').hidden = true; setLoading(true);
  await new Promise((res, rej) => { player.onloadedmetadata = res; player.onerror = () => rej(new Error('This browser cannot play that format (MP4 with H.264 works best).')); })
    .catch(e => { setLoading(false); status(e.message); $('drop').hidden = false; throw e; });
  S.duration = Math.min(player.duration, LIMITS.maxSec);
  const work = document.createElement('video');
  work.muted = true; work.src = S.src;
  await new Promise(r => { work.onloadeddata = r; });
  Object.defineProperty(work, 'duration', { value: S.duration });
  status('Finding the cuts…', 0);
  const frames = await sample(work, p => status('Finding the cuts…', p));
  const { shots, events } = detect(frames, S.duration);
  S.shots = shots;
  S.labels = events.map(e => ({ ...e }));
  work.removeAttribute('src'); work.load();
  restoreCache();
  status(`${shots.length} shots and ${events.filter(e => !e.tick).length} transitions found. Connect AI to name the rest.`, 1);
  $('clipName').textContent = S.title; $('domClip').hidden = false;
  $('clipMeta').textContent = `${fmtShort(S.duration)} · ${shots.length} shots`;
  $('tDur').textContent = fmt(S.duration);
  labelsChanged();
  if (!demoLoading) { await makeThumbs(namedTerms()); renderList(); recordFound(); setLoading(false); seek(0); status(namedTerms().length ? `${shots.length} shots found. Press play.` : `${shots.length} shots found. Connect AI to name the techniques in them.`, 1); }
}
const cacheKey = f => `sl-res:${f.name}:${f.size}`;
const resKey = f => cacheKey(f) + (S.domain === 'motion' ? ':motion' : '');   // AI answers are kept per world
function restoreCache() {
  let cached = null; try { cached = localStorage.getItem(resKey({ name: S.name, size: S.size })); } catch {}
  if (cached) for (const r of JSON.parse(cached)) { const sh = S.shots[(r.shot ?? r.index) - 1]; if (sh) addLabels(sh, r.labels, 'cache'); }
}
// Film & drama or Motion design: chosen at upload, changeable before analyzing
const laneNames = () => DOMAINS[S.domain].lanes;
function drawDomain() {
  for (const id of ['domPick', 'domClip']) $(id).innerHTML = Object.entries(DOMAINS).map(([k, d]) =>
    `<button type="button" class="${k === S.domain ? 'on' : ''}" data-d="${k}">${d.en}</button>`).join('');
}
function setDomain(d) {
  if (d === S.domain) return;
  S.domain = d; try { localStorage.setItem('sl-domain', d); } catch {}
  drawDomain();
  if (!S.shots.length) return;
  S.labels = S.labels.filter(l => l.src === 'local' || l.src === 'demo');
  restoreCache(); labelsChanged(); anBtn();
  makeThumbs(namedTerms()).then(renderList);
}
drawDomain();
for (const id of ['domPick', 'domClip']) $(id).addEventListener('click', e => {
  const b = e.target.closest('button[data-d]'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); setDomain(b.dataset.d);
});
// shot images are only needed when an AI looks at the clip, so they are made then, not on load
// Shot images are made in order in the background; the AI gets each batch as soon as its images exist,
// so making images and analyzing overlap instead of one waiting for the other.
function startSheets() {
  if (S.sheetsDone) return S.sheetsDone;
  for (const s of S.shots) if (!s.sheet) s.sheetReady = new Promise(r => { s.sheetDone = r; });
  S.sheetsDone = (async () => {
    const todo = S.shots.filter(s => !s.sheet); if (!todo.length) return;
    const work = document.createElement('video'); work.muted = true; work.src = S.src;
    await new Promise(r => { work.onloadeddata = r; });
    for (const s of todo) {
      s.sheet = await contactSheet(work, s); s.sheetDone();
      if (S.busy?.prep) busy({ ...S.busy, line: `Making one image per shot… ${s.index} of ${S.shots.length}`, p: s.index / S.shots.length });
    }
    work.removeAttribute('src'); work.load();
  })();
  return S.sheetsDone;
}
const sheetsFor = shots => Promise.all(shots.map(s => s.sheet || s.sheetReady));

function addLabels(shot, labels, src) {
  for (const l of labels || []) {
    if (!BY_ID[l.id] || !inDomain(catOf(l.id), S.domain)) continue;   // ids outside the lexicon or this clip's world are dropped
    let a = Math.max(shot.start, Math.min(+l.start || shot.start, shot.end));
    let b = Math.max(a + 0.1, Math.min(+l.end || shot.end, shot.end));
    const conf = Math.max(0, Math.min(1, +l.conf || 0.5));
    if (['size', 'angle'].includes(catOf(l.id))) {
      // a shot has exactly one size and one angle: keep the surest answer and drop the rest
      a = shot.start; b = shot.end;
      const k = S.labels.findIndex(x => x.shot === shot.index && !x.tick && catOf(x.id) === catOf(l.id));
      if (k >= 0) { if (S.labels[k].conf >= conf) continue; S.labels.splice(k, 1); }
    }
    S.labels.push({ id: l.id, start: a, end: b, conf, why: String(l.why || ''), src, shot: shot.index });
  }
}
function labelsChanged() {
  S.labels.forEach((l, i) => { l.i = i; });
  for (const id of terms()) if (!PG.isCollected(id)) S.newAtLoad.add(id);   // new to the collection because of this clip
  buildTimeline(); reveal(true); renderList(); renderMine(); renderStats();
}
// unique term ids in this clip, in time order
const terms = () => [...new Set([...S.labels].sort((a, b) => a.start - b.start).map(l => l.id))];
const namedTerms = () => terms().filter(id => S.labels.some(l => l.id === id && !l.tick));

// ---------- AI analysis ----------
// Analyze sits under the video once a clip is ready; Connect AI only connects
function anBtn(state) {
  const b = $('analyze'), live = $('connBtn').classList.contains('live'), pv = $('provider').value;
  b.hidden = !S.shots.length || !S.ready;
  b.disabled = !!state;
  const done = S.labels.some(l => l.src === 'ai' || l.src === 'manual' || l.src === 'cache');
  $('anLbl').textContent = state || (pv === 'bridge' ? (live ? `${done ? 'Re-analyze' : 'Analyze'} with ${ENGINE_NAME[$('engine').value]}` : 'Analyze with AI') : done ? 'Re-analyze' : 'Analyze with AI');
  b.classList.toggle('amber', !done || !!state); b.classList.toggle('busyk', !!state);
}
$('analyze').onclick = async e => {
  e?.stopPropagation();
  if (!S.shots.length) return status('Upload a clip first.');
  const provider = $('provider').value;
  if (provider === 'bridge' && !$('connBtn').classList.contains('live')) {
    $('connPop').hidden = false; setConn('bad', 'Connect your AI first. Type the code the bridge printed and press Connect.'); return;
  }
  $('connPop').hidden = true;
  if (provider === 'bridge' && !$('key').value.trim()) return busy({ title: 'Type the pairing code first', line: 'Open Connect AI and type the 6-digit code the bridge printed.', bad: true });
  startSheets();
  if (provider === 'manual') {
    busy({ title: 'Getting the clip ready', line: 'Making one image per shot…', p: 0, prep: true }); anBtn('Preparing…');
    await S.sheetsDone; busy(null); anBtn(); return openManual();
  }
  const key = $('key').value.trim();
  const keep = () => { S.labels = S.labels.filter(l => l.src === 'local'); };
  if (provider === 'bridge') {
    if (!key) return status('Type the 6-digit pairing code the bridge printed.');
    const eng = ENGINE_NAME[$('engine').value];
    keep(); const results = []; let done = 0, fails = 0, lastErr = '';
    busy({ title: `Your ${eng} is analyzing the clip`, line: `Sending ${S.shots.length} shots in batches of 6 as their images are made. Each batch takes about 25 seconds.`, p: 0 }); anBtn(`Analyzing… 0/${S.shots.length}`);
    await analyzeBridge({ key, engine: $('engine').value, model: $('model').value.trim(), domain: S.domain, prepare: sheetsFor }, S.shots, (batch, shotRes, err) => {
      done += batch.length; if (err) { fails += batch.length; lastErr = err.message; }
      else for (const r of shotRes) { const sh = S.shots[r.shot - 1]; if (sh) { addLabels(sh, r.labels, 'ai'); results.push(r); } }
      busy({ title: `Your ${eng} is analyzing the clip`, line: `${done} of ${S.shots.length} shots done${fails ? ` · ${fails} failed` : ''}`, p: done / S.shots.length }); anBtn(`Analyzing… ${done}/${S.shots.length}`);
      status(`Analyzing… ${done}/${S.shots.length} shots${fails ? ` (${fails} failed)` : ''}${err ? ' · ' + err.message : ''}`, done / S.shots.length);
      labelsChanged(); makeThumbs(namedTerms()).then(() => { renderList(); recordFound(); });
    });
    anBtn();
    if (fails === S.shots.length) busy({ title: 'The analysis failed', line: lastErr, bad: true });
    else { busy(null); status(`Analysis finished: ${namedTerms().length} techniques named${fails ? `, ${fails} shots failed` : ''}.`, 1); }
    try { localStorage.setItem(resKey({ name: S.name, size: S.size }), JSON.stringify(results)); } catch {}
    return;
  }
  if (!key) return status('Add your API key. It is stored only in this browser.');
  if (!confirm(`This sends ${S.shots.length} requests (${S.shots.length} images) to ${PROVIDERS[provider].label}. The key owner is billed. Continue?`)) return;
  keep(); const results = []; let done = 0, fails = 0;
  await analyzeShots({ provider, key, model: $('model').value, domain: S.domain, prepare: sheetsFor }, S.shots, (shot, labels, err) => {
    done++; if (err) fails++; else { addLabels(shot, labels, 'ai'); results.push({ shot: shot.index, labels }); }
    status(`Analyzing… ${done}/${S.shots.length}${fails ? ` (${fails} failed)` : ''}${err ? ' · ' + err.message : ''}`, done / S.shots.length);
    labelsChanged(); makeThumbs(namedTerms()).then(() => { renderList(); recordFound(); });
  });
  try { localStorage.setItem(resKey({ name: S.name, size: S.size }), JSON.stringify(results)); } catch {}
};
function openManual() { $('promptText').value = manualPrompt(S.shots, S.domain); $('manualErr').textContent = ''; $('manual').showModal(); }
$('closeManual').onclick = () => $('manual').close();
$('copyPrompt').onclick = () => navigator.clipboard.writeText($('promptText').value).catch(() => {});
$('dlSheets').onclick = () => S.shots.forEach((s, i) => setTimeout(() => {
  const a = document.createElement('a'); a.href = s.sheet; a.download = `shot${String(s.index).padStart(2, '0')}.jpg`; a.click();
}, i * 250));
$('applyManual').onclick = () => {
  try {
    S.labels = S.labels.filter(l => l.src === 'local');
    for (const r of parseManual($('answer').value)) { const sh = S.shots[(r.shot ?? r.index) - 1]; if (sh) addLabels(sh, r.labels, 'manual'); }
    $('manual').close(); labelsChanged(); status('Pasted labels applied.'); makeThumbs(namedTerms()).then(() => { renderList(); recordFound(); });
  } catch (e) { $('manualErr').textContent = e.message; }
};
$('answer').oninput = () => { $('manualErr').textContent = ''; };

// ---------- timeline ----------
const bars = new Map();   // label index -> element
function buildTimeline() {
  const r = $('ruler'); r.innerHTML = '';
  if (S.duration) {
    const step = S.duration > 40 ? 10 : S.duration > 20 ? 5 : 2;
    for (let k = 0; k * step / 2 <= S.duration + 0.01; k++) {
      const t = k * step / 2, x = `${100 * t / S.duration}%`, big = k % 2 === 0;
      r.insertAdjacentHTML('beforeend', `<i class="${big ? 'big' : ''}" style="left:${x}"></i>${big ? `<span style="left:${x}">${fmtShort(t)}</span>` : ''}`);
    }
  }
  const lanes = $('lanes'); lanes.innerHTML = ''; bars.clear();
  laneNames().forEach((name, li) => {
    // overlapping techniques in one lane stack into sub-rows
    const rowEnd = [], rowOf = new Map();
    // a short bar's name sits beside it, so it takes that room on its row too
    const secPx = S.duration / Math.max(300, lanes.clientWidth - 148);
    const span = l => {
      if ((l.end - l.start) / S.duration >= 0.07) return [l.start, l.end];
      const w = (BY_ID[l.id].en.length * 7 + 16) * secPx;
      return l.start / S.duration > 0.6 ? [l.start - w, l.end] : [l.start, l.end + w];
    };
    S.labels.filter(l => !l.tick && laneOf(l.id) === li).sort((a, b) => span(a)[0] - span(b)[0]).forEach(l => {
      const [s, e] = span(l);
      let r = rowEnd.findIndex(x => x <= s + 0.01); if (r < 0) r = rowEnd.length;
      rowEnd[r] = e; rowOf.set(l.i, r);
    });
    const h = 6 + 26 * Math.max(1, rowEnd.length);
    lanes.insertAdjacentHTML('beforeend', `<div class="lane-name" style="height:${h}px"><i class="sw" style="background:var(--${LANE_KEYS[li]})"></i>${name}</div>`);
    const lane = document.createElement('div'); lane.className = 'lane'; lane.style.height = `${h}px`;
    lane.onclick = e => { if (e.target === lane && S.duration) seek(S.duration * e.offsetX / lane.clientWidth); };
    if (li === 0) { const h = document.createElement('i'); h.className = 'playhead'; h.id = 'playhead'; lane.appendChild(h); }
    lanes.appendChild(lane);
    S.labels.forEach(l => {
      if (laneOf(l.id) !== li) return;
      const el = document.createElement('div');
      el.style.left = `${100 * l.start / S.duration}%`;
      if (l.tick) el.className = 'tick';
      else {
        el.className = 'bar' + (l.conf < 0.6 ? ' low' : '');
        el.style.top = `${3 + 26 * rowOf.get(l.i)}px`; el.style.height = '23px';
        el.style.setProperty('--c', laneVar(l.id));
        el.innerHTML = `<span>${esc(BY_ID[l.id].en)}</span>`;
        if ((l.end - l.start) / S.duration < 0.07) el.classList.add('short', ...(l.start / S.duration > 0.6 ? ['left'] : []));
        el.title = `${BY_ID[l.id].en} · ${fmt(l.start)}–${fmt(l.end)}`;
        el.onclick = ev => { ev.stopPropagation(); select(l.i, true); };
      }
      el.hidden = true;
      bars.set(l.i, el); lane.appendChild(el);
    });
  });
  movePlayhead(player.currentTime || 0);
}

// Bars appear when the playhead first reaches them and grow with it.
function reveal(quiet) {
  const t = S.live ? S.maxT : Infinity;
  let added = false;
  for (const l of S.labels) {
    const el = bars.get(l.i); if (!el) continue;
    if (l.start <= t + 0.02) {
      if (!S.revealed.has(l.i)) {
        S.revealed.add(l.i); el.hidden = false; added = true;
        if (!quiet && S.live) { el.classList.remove('popin'); void el.offsetWidth; el.classList.add('popin'); if (!l.tick) spark(el, l); }
      }
      el.hidden = false;
      if (!l.tick) {
        const reach = Math.min(l.end, t);
        el.style.width = `${Math.max(0.6, 100 * (reach - l.start) / S.duration)}%`;
        el.classList.toggle('growing', S.live && reach < l.end && !player.paused);
      }
    }
  }
  if (added) renderList();
}
const sparked = new Set();
function spark(el, l) {
  const k = `${S.src}|${l.id}`; if (sparked.has(k)) return; sparked.add(k);
  const r = el.getBoundingClientRect();
  const s = document.createElement('span'); s.className = 'spark';
  s.textContent = (S.newAtLoad.has(l.id) ? 'New · ' : '') + BY_ID[l.id].en;
  s.style.left = `${r.left + 4}px`; s.style.top = `${r.top + window.scrollY - 18}px`;
  document.body.appendChild(s); setTimeout(() => s.remove(), 1400);
}
function movePlayhead(t) {
  const h = $('playhead'); if (h) h.hidden = !S.duration; if (h && S.duration) { h.style.left = `${100 * Math.min(t, S.duration) / S.duration}%`; h.dataset.t = fmtShort(t); }
  $('tNow').textContent = fmt(t); $('tcBig').textContent = smpte(t);
  const shot = S.shots.find(s => t >= s.start && t < s.end) || S.shots.at(-1);
  $('shotNo').textContent = shot ? `Shot ${String(shot.index).padStart(2, '0')} / ${String(S.shots.length).padStart(2, '0')}` : '';
}
$('live').onchange = () => { S.live = $('live').checked; reveal(true); renderList(); };

// ---------- playback loop ----------
function seek(t) { player.currentTime = Math.max(0, Math.min(t, S.duration - 0.05)); }
function frame() {
  const t = player.currentTime;
  if (S.loop && S.sel >= 0 && !S.quiz) { const l = S.labels[S.sel]; if (l && (t >= l.end || t < l.start - 0.3)) player.currentTime = l.start; }
  if (S.quiz?.seg) { const q = S.quiz.seg; if (t >= q.end || t < q.start - 0.3) player.currentTime = q.start; }
  if (!player.paused && !S.quiz) { if (t > S.maxT) { S.maxT = t; reveal(false); } followCard(t); }
  movePlayhead(t); drawScope();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
player.onplay = player.onpause = () => { $('playBtn').textContent = player.paused ? '▶' : '❚❚'; reveal(true); };
player.onseeked = () => drawScope(true);
$('playBtn').onclick = () => { if (!S.src || !S.ready) return; player.paused ? player.play() : player.pause(); };
document.addEventListener('keydown', e => {
  if (e.target.matches('input, textarea, select')) return;
  if (e.code === 'Space' && S.src && S.ready && location.hash !== '#collection') { e.preventDefault(); player.paused ? player.play() : player.pause(); }
  if (S.quiz && !S.quiz.done && /^[1-4]$/.test(e.key)) document.querySelectorAll('.opt')[+e.key - 1]?.click();
});
const shotAt = t => S.shots.findIndex(s => t >= s.start - 0.01 && t < s.end);
$('prevShot').onclick = () => { const i = shotAt(player.currentTime - 0.3); if (i >= 0) seek(S.shots[i].start); };
$('nextShot').onclick = () => { const i = shotAt(player.currentTime); if (i >= 0 && S.shots[i + 1]) seek(S.shots[i + 1].start); };
$('loopBtn').onclick = () => { S.loop = !S.loop; $('loopBtn').classList.toggle('on', S.loop); if (S.loop && S.sel < 0) status('Pick a technique to loop it.'); };

// highlight the technique under the playhead (one card per term)
let lastFollow = null;
function followCard(t) {
  const l = S.labels.find(x => !x.tick && t >= x.start && t < x.end && laneOf(x.id) !== 2 && S.revealed.has(x.i));
  if (!l || l.id === lastFollow || S.sel >= 0) return; lastFollow = l.id;
  document.querySelectorAll('.card').forEach(c => c.classList.toggle('sel', c.dataset.id === l.id));
}

// ---------- RGB parade ----------
const sc = $('scope'), sx = sc.getContext('2d'), tiny = Object.assign(document.createElement('canvas'), { width: 96, height: 54 });
const tx = tiny.getContext('2d', { willReadFrequently: true });
let lastScope = 0;
function drawScope(force) {
  const now = performance.now();
  if (!force && (player.paused || now - lastScope < 120)) return; lastScope = now;
  if (!player.videoWidth || document.hidden) return;
  tx.drawImage(player, 0, 0, 96, 54); sc.classList.add('on');
  const d = tx.getImageData(0, 0, 96, 54).data, W = sc.width, H = sc.height, third = W / 3;
  sx.fillStyle = force ? '#050606' : 'rgba(5,6,6,.55)'; sx.fillRect(0, 0, W, H);
  sx.strokeStyle = 'rgba(255,255,255,.07)'; sx.beginPath();
  for (let k = 1; k < 4; k++) { sx.moveTo(0, H * k / 4); sx.lineTo(W, H * k / 4); }
  sx.moveTo(third, 0); sx.lineTo(third, H); sx.moveTo(third * 2, 0); sx.lineTo(third * 2, H); sx.stroke();
  const col = ['rgba(255,70,60,.5)', 'rgba(60,230,100,.5)', 'rgba(70,120,255,.6)'];
  for (let c = 0; c < 3; c++) {
    sx.fillStyle = col[c];
    for (let i = 0; i < d.length; i += 4) {
      const p = i / 4, x = (p % 96) / 96 * third + third * c, y = H - 4 - d[i + c] / 255 * (H - 8);
      sx.fillRect(x, y, 2, 2);
    }
  }
}

// ---------- technique cards ----------
const TABS = [['all', 'All'], ['new', 'New'], ['learned', 'Learned']];
function renderList() {
  const shown = new Set(S.labels.filter(l => S.revealed.has(l.i) && !l.tick).map(l => l.id));
  const all = namedTerms().filter(id => shown.has(id)), total = namedTerms().length;
  const isNew = id => S.newAtLoad.has(id);
  const counts = { all: all.length, new: all.filter(isNew).length, learned: all.filter(PG.isLearned).length };
  $('tabs').innerHTML = TABS.map(([k, t]) => `<button class="${S.tab === k ? 'on' : ''}" data-k="${k}">${t} ${counts[k]}</button>`).join('');
  $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => { S.tab = b.dataset.k; renderList(); });
  $('found').textContent = S.shots.length ? `${all.length} of ${total} found` : '';
  const newFound = all.filter(id => S.newAtLoad.has(id)).length;
  $('clipNew').textContent = newFound ? `+${newFound} new terms` : '';
  const ids = all.filter(id => S.tab === 'all' || (S.tab === 'new' ? isNew(id) : PG.isLearned(id)));
  const list = $('list');
  checkStudied();
  if (!S.shots.length) { list.innerHTML = `<div class="empty"><b>Nothing here yet</b>Drop a clip or try the demo. Every technique the clip uses lands here as the video plays.</div>`; return; }
  if (!total) {
    list.innerHTML = `<div class="empty"><b>Only cuts and fades so far</b>This browser can find cuts on its own. Naming camera moves, framing and look needs your AI.<br><button class="key amber" id="askAI" style="margin-top:14px">Analyze with AI</button></div>`;
    $('askAI').onclick = e => { e.stopPropagation(); $('analyze').onclick(e); };
    return;
  }
  if (!ids.length) { list.innerHTML = `<div class="empty"><b>${S.tab === 'all' ? 'Press play' : 'None in this tab'}</b>${S.tab === 'all' ? 'Techniques appear here the moment the video reaches them.' : ''}</div>`; return; }
  const selId = S.sel >= 0 ? S.labels[S.sel]?.id : null;
  const els = ids.map(id => {
    const k = `${id}|${id === selId ? S.sel : ''}|${PG.isLearned(id)}|${thumbs.has(id)}`;
    let el = cardCache.get(id);
    if (!el || el.dataset.k !== k) { el = card(id, id === selId); el.dataset.k = k; cardCache.set(id, el); }
    return el;
  });
  if (els.length !== list.children.length || els.some((e, i) => list.children[i] !== e)) list.replaceChildren(...els);
}
const thumbs = new Map(), cardCache = new Map();
// one hidden video seeks to each technique once, before playback, so playing never decodes extra copies
async function makeThumbs(ids) {
  const todo = ids.filter(id => !thumbs.has(id)); if (!todo.length) return;
  const v = document.createElement('video'); v.muted = true; v.src = S.src; const src = S.src;
  await new Promise(r => { v.onloadeddata = r; });
  // keep the clip's own shape: a vertical short gets a tall preview, never a squashed one
  const vw = v.videoWidth || 16, vh = v.videoHeight || 9, k0 = 320 / Math.max(vw, vh);
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(vw * k0), height: Math.round(vh * k0) }), g = c.getContext('2d');
  for (const [k, id] of todo.entries()) {
    const l = S.labels.find(x => x.id === id && !x.tick); if (!l || S.src !== src) continue;
    await new Promise(r => { v.onseeked = r; v.currentTime = Math.min((l.start + l.end) / 2, S.duration - 0.05); });
    g.drawImage(v, 0, 0, c.width, c.height); thumbs.set(id, c.toDataURL('image/jpeg', 0.7));
    status('Preparing previews…', (k + 1) / todo.length);
  }
  v.removeAttribute('src'); v.load();
}
// every named technique in an analyzed clip joins the collection, with its preview frame as the plate picture
async function recordFound() {
  let added = 0; const key = cacheKey({ name: S.name, size: S.size });
  if (namedTerms().length && S.file) PG.saveClip(key, S.file);
  for (const id of namedTerms()) {
    const l = S.labels.find(x => x.id === id && !x.tick);
    if (PG.found(id, { clip: S.title, key, t: l.start, end: l.end })) added++;
    if (thumbs.has(id) && (PG.collectedInfo(id)?.clip === S.title || !(await PG.hasPlate(id)))) PG.savePlate(id, thumbs.get(id));
  }
  if (added) { renderStats(true); renderMine(); toast(`+${added} added to your collection`); }
}
// analysis progress shown at the top of the technique panel, with elapsed time
const busyEl = Object.assign(document.createElement('div'), { className: 'busy', hidden: true });
$('list').before(busyEl);
let busyTimer;
function busy(b) {
  if (b && !S.busy) S.busyT0 = Date.now();
  S.busy = b; clearInterval(busyTimer); busyEl.hidden = !b; if (!b) return;
  const draw = () => {
    const s = Math.round((Date.now() - S.busyT0) / 1000);
    busyEl.className = 'busy' + (b.bad ? ' bad' : '');
    busyEl.innerHTML = `<div class="bh"><i></i><b></b>${b.bad ? '' : `<span class="tc">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span>`}</div><p></p>${b.bad ? '<button class="key sm">Close</button>' : `<span class="meter"><i style="width:${Math.round((b.p || 0) * 100)}%"></i></span>`}`;
    busyEl.querySelector('b').textContent = b.title; busyEl.querySelector('p').textContent = b.line;
    busyEl.querySelector('button')?.addEventListener('click', () => busy(null));
  };
  draw(); if (!b.bad) busyTimer = setInterval(draw, 1000);
}
function toast(msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  t.onclick = () => { location.hash = '#collection'; };
  document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
}
function card(id, open) {
  const v = BY_ID[id], occ = S.labels.filter(l => l.id === id && !l.tick), l = occ[0];
  const el = document.createElement('article');
  el.className = 'card' + (open ? ' sel' : ''); el.dataset.id = id; el.style.setProperty('--c', laneVar(id));
  if (!S.shownCards.has(id)) { el.classList.add('enter'); S.shownCards.add(id); }
  const got = PG.isLearned(id);
  el.innerHTML = `<div class="thumb"><img alt="" ${thumbs.has(id) ? `src="${thumbs.get(id)}"` : ''}><span class="tc"><i class="ic" style="--i:url(icons/ui-repeat.svg)"></i>${fmt(l.start)} – ${fmt(l.end)}</span></div>
    <div><div class="t"><h3>${esc(v.en)}</h3><span class="chip">${esc(CATS[v.cat].en)}</span>${l.src === 'local' ? '<span class="chip plain">auto</span>' : ''}${l.conf < 0.6 ? '<span class="chip plain">unsure</span>' : ''}
      ${got ? '<span class="learned"><i class="ic" style="--i:url(icons/ui-circle-check.svg)"></i>Learned</span>' : ''}</div>
      <p>${esc(meaning(v))}</p><div class="range tc">${occ.map(o => `${fmt(o.start)}–${fmt(o.end)}`).join('  ·  ')}</div></div>`;
  const th = el.querySelector('.thumb');
  th.onmouseenter = () => {
    const clip = Object.assign(document.createElement('video'), { muted: true, playsInline: true, src: S.src });
    clip.currentTime = l.start; clip.ontimeupdate = () => { if (clip.currentTime >= l.end) clip.currentTime = l.start; };
    clip.play().catch(() => {}); th.prepend(clip);
  };
  th.onmouseleave = () => th.querySelector('video')?.remove();
  if (open) {
    const sl = S.labels[S.sel] || l;
    const more = document.createElement('div'); more.className = 'more';
    more.innerHTML = `${sl.why ? '<div class="why"></div>' : ''}<div class="phrase"><span class="tc"></span><button class="key sm ghost cp" title="Copy prompt phrase"><i class="ic" style="--i:url(icons/ui-copy.svg)"></i></button></div>
      <div class="acts">${got ? '' : '<button class="key sm amber mark">Mark as learned</button>'}<button class="key sm loop">Loop it</button></div>`;
    if (sl.why) more.querySelector('.why').textContent = sl.why;
    more.querySelector('.phrase span').textContent = v.p;
    more.querySelector('.cp').onclick = e => { e.stopPropagation(); navigator.clipboard.writeText(v.p).catch(() => {}); status(`Copied: ${v.p}`); };
    more.querySelector('.loop').onclick = e => { e.stopPropagation(); S.loop = true; $('loopBtn').classList.add('on'); seek(sl.start); player.play().catch(() => {}); };
    const mk = more.querySelector('.mark');
    if (mk) mk.onclick = e => { e.stopPropagation(); learn(id, 'mark', el); };
    if (SRC[v.src]) {
      const a = Object.assign(document.createElement('a'), { href: SRC[v.src].url(v.mp), target: '_blank', rel: 'noopener',
        textContent: v.src === 'mp' ? 'See an animated example' : `Source: ${SRC[v.src].name}` });
      a.onclick = e => e.stopPropagation(); more.querySelector('.acts').appendChild(a);
    }
    el.appendChild(more);
  }
  el.onclick = () => select(l.i, true);
  return el;
}
function select(i, loop) {
  S.sel = i; const l = S.labels[i];
  if (loop) { seek(l.start); S.loop = true; $('loopBtn').classList.add('on'); player.play().catch(() => {}); }
  document.querySelectorAll('.bar.sel').forEach(b => b.classList.remove('sel'));
  bars.get(i)?.classList.add('sel');
  renderList();
  document.querySelector(`.card[data-id="${CSS.escape(l.id)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- learning: collect, stats, studied ----------
function learn(id, how, cardEl) {
  const fresh = PG.learn(id, how);
  if (fresh) {
    if (cardEl) { const s = document.createElement('span'); s.className = 'stamp'; s.textContent = 'LEARNED'; cardEl.appendChild(s); }
  }
  setTimeout(() => { renderList(); renderMine(); }, cardEl ? 700 : 0);
  renderStats(true);
  return fresh;
}
let lastStats = null;
function renderStats(bump) {
  const n = PG.collectedCount(), st = PG.streak(), lv = PG.level();
  $('stCount').textContent = n; $('stMeter').style.width = `${100 * n / VOCAB.length}%`;
  $('stStreak').textContent = `${st} ${st === 1 ? 'day' : 'days'}`; $('stLevel').textContent = lv;
  if (bump && lastStats) {
    if (n !== lastStats.n) pulse($('stCount'));
    if (st !== lastStats.st) pulse($('stStreak'));
    if (lv !== lastStats.lv) pulse($('stLevel'));
  }
  lastStats = { n, st, lv };
}
const pulse = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
function renderMine() {
  const got = new Set(PG.collectedIds());
  const rows = laneNames().map((name, li) => {
    const inLane = VOCAB.filter(v => CATS[v.cat].lane === li && inDomain(v.cat, S.domain)), n = inLane.filter(v => got.has(v.id)).length;
    return `<div class="mrow" style="--c:var(--${LANE_KEYS[li]})"><span>${name}</span><span class="meter"><i style="width:${100 * n / inLane.length}%"></i></span><span class="tc">${n} / ${inLane.length}</span></div>`;
  });
  const q = PG.quizStats();
  $('mine').innerHTML = rows.join('') + `<div class="mrow" style="color:var(--muted)"><span>Quiz accuracy</span><span></span><span class="tc">${q.total ? Math.round(100 * q.right / q.total) + '%' : '—'}</span></div>`;
  $('mineTotal').textContent = `${got.size} / ${VOCAB.length}`;
}
function checkStudied() {
  const ids = namedTerms();
  const done = ids.length > 0 && ids.every(PG.isLearned);
  const b = $('studied');
  if (!done) { b.hidden = true; return; }
  const q = PG.quizStats();
  $('studiedTxt').textContent = `${ids.length} terms learned${q.total ? ` · ${Math.round(100 * q.right / q.total)}% quiz accuracy` : ''}`;
  if (b.hidden) {
    b.hidden = false;
    if (!S.studiedShown) {
      S.studiedShown = true; b.classList.remove('burst'); void b.offsetWidth; b.classList.add('burst');
      confetti(b); PG.markStudied(cacheKey({ name: S.name, size: S.size }));
    }
  }
}
function confetti(from) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = from.getBoundingClientRect(), cols = ['#f2a93b', '#ffcf7a', '#2fa595', '#4479c4', '#ece8df', '#b8664c'];
  for (let k = 0; k < 46; k++) {
    const p = document.createElement('i'); p.className = 'confetti';
    p.style.left = `${r.left + r.width / 2}px`; p.style.top = `${r.top + 10}px`; p.style.background = cols[k % cols.length];
    document.body.appendChild(p);
    const a = Math.random() * Math.PI - Math.PI, v = 180 + Math.random() * 260;
    p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 220}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
      { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => p.remove();
  }
}

// ---------- quiz: your clip replays, answers pop in over it ----------
const QUESTION = ['What is the camera doing?', 'What is this transition called?', 'How is this shot framed?', 'What is this look called?', 'What is this motion called?'];
$('quizBtn').onclick = () => startQuiz();
function startQuiz() {
  const pool = namedTerms();
  if (pool.length < 2) return status('The quiz needs at least two named techniques. Try the demo or connect AI.');
  pool.sort(() => Math.random() - 0.5);
  pool.sort((a, b) => PG.isLearned(a) - PG.isLearned(b));   // not-yet-learned first
  S.quiz = { list: pool.slice(0, 8), n: 0, right: 0, row: 0, fresh: 0 };
  S.loop = false; $('loopBtn').classList.remove('on');
  $('quiz').hidden = false; ask();
}
function ask() {
  const Q = S.quiz, id = Q.list[Q.n], v = BY_ID[id];
  const l = S.labels.find(x => x.id === id && !x.tick);
  Q.seg = { start: l.start, end: Math.max(l.end, l.start + 1.2) }; Q.done = false;
  const same = VOCAB.filter(x => x.id !== id && x.cat === v.cat);
  const near = same.length >= 3 ? same : VOCAB.filter(x => x.id !== id && CATS[x.cat].lane === CATS[v.cat].lane && inDomain(x.cat, S.domain));
  const opts = [v, ...near.sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5);
  const dur = 20;
  $('quiz').innerHTML = `<div class="qtop"><span class="q">${QUESTION[CATS[v.cat].lane]}</span>
    <span class="qmeta"><span>Question ${Q.n + 1} of ${Q.list.length}</span>
    <svg class="ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" stroke="rgba(255,255,255,.15)"/><circle id="qring" cx="18" cy="18" r="15" stroke="var(--amber)" stroke-dasharray="94.25" stroke-dashoffset="0" transform="rotate(-90 18 18)"/></svg>
    <span style="color:var(--amber)">${Q.row ? `${Q.row} in a row` : ''}</span><button class="key sm ghost" id="qExit">Exit</button></span></div>
    <div></div><div class="tray" style="--c:${laneVar(id)}"><div class="opts">${opts.map((o, k) => `<button class="opt" data-id="${o.id}"><kbd>${k + 1}</kbd><span>${esc(o.en)}</span></button>`).join('')}</div></div>`;
  $('qExit').onclick = closeQuiz;
  seek(Q.seg.start); player.play().catch(() => {});
  const t0 = performance.now();
  clearInterval(Q.timer);
  Q.timer = setInterval(() => {
    const k = (performance.now() - t0) / 1000 / dur;
    const r = $('qring'); if (r) r.setAttribute('stroke-dashoffset', String(94.25 * Math.min(1, k)));
    if (k >= 1) pick(null);
  }, 100);
  $('quiz').querySelectorAll('.opt').forEach(b => b.onclick = () => pick(b.dataset.id));
}
function pick(choice) {
  const Q = S.quiz; if (!Q || Q.done) return; Q.done = true; clearInterval(Q.timer);
  const id = Q.list[Q.n], v = BY_ID[id], ok = choice === id;
  document.querySelectorAll('.opt').forEach(b => { b.disabled = true; b.classList.add(b.dataset.id === id ? 'right' : b.dataset.id === choice ? 'wrong' : 'dim'); });
  PG.answer(id, v.cat, ok);
  let fresh = false;
  if (ok) { Q.right++; Q.row++; fresh = learn(id, 'quiz'); if (fresh) Q.fresh++; } else Q.row = 0;
  const vd = document.createElement('div'); vd.className = 'verdict ' + (ok ? 'ok' : 'bad');
  vd.innerHTML = `<b>${ok ? (fresh ? 'Correct, marked as learned' : 'Correct') : choice ? `It's ${esc(v.en)}` : `Time's up. It's ${esc(v.en)}`}</b><span></span>`;
  vd.querySelector('span').textContent = meaning(v);
  $('quiz').querySelector('.tray').prepend(vd);
  renderMine();
  setTimeout(() => { if (S.quiz !== Q) return; Q.n++; Q.n < Q.list.length ? ask() : summary(); }, ok ? 1500 : 2600);
}
function summary() {
  const Q = S.quiz; Q.seg = null; player.pause();
  $('quiz').innerHTML = `<div></div><div class="sum"><span>Quiz finished</span><b>${Q.right} / ${Q.list.length}</b>
    <span>${Q.fresh ? `${Q.fresh} more ${Q.fresh === 1 ? 'technique' : 'techniques'} learned` : 'Nothing new learned this round'}</span>
    <div class="acts"><button class="key amber" id="qAgain">Quiz again</button><button class="key" id="qColl">Open collection</button><button class="key ghost" id="qDone">Back to study</button></div></div><div></div>`;
  $('qAgain').onclick = startQuiz; $('qDone').onclick = closeQuiz;
  $('qColl').onclick = () => { closeQuiz(); location.hash = '#collection'; };
  renderList();
}
function closeQuiz() {
  if (S.quiz) clearInterval(S.quiz.timer);
  S.quiz = null; $('quiz').hidden = true; $('quiz').innerHTML = '';
}

// ---------- export ----------
$('export').onclick = () => {
  const rows = S.labels.filter(l => !l.tick).sort((a, b) => a.start - b.start)
    .map(l => `| ${fmt(l.start)}–${fmt(l.end)} | ${CATS[catOf(l.id)].en} | ${BY_ID[l.id].en} | ${l.why || ''} | \`${BY_ID[l.id].p}\` |`);
  const md = `# Shot list — ${S.title}\n\n| Time | Category | Technique | Why | Prompt phrase |\n|---|---|---|---|---|\n${rows.join('\n')}\n`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = 'shot-list.md'; a.click();
};

// ---------- views ----------
let coll = null;
async function route() {
  const isColl = location.hash === '#collection';
  $('viewStudy').hidden = isColl; $('viewColl').hidden = !isColl;
  $('navStudy').classList.toggle('on', !isColl); $('navColl').classList.toggle('on', isColl);
  if (isColl) {
    player.pause();
    coll ??= await import('./collection.js');
    coll.open({ domain: S.domain, clip: S.src ? { src: S.src, labels: S.labels } : null, onLearn: () => { renderStats(true); renderMine(); renderList(); }, onStudy: id => {
      location.hash = '#study'; const l = S.labels.find(x => x.id === id && !x.tick); if (l) setTimeout(() => select(l.i, true), 50);
    } });
  } else coll?.close();
}
addEventListener('hashchange', route);
route();
labelsChanged();
