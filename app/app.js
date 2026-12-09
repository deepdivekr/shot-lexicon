import { VOCAB, BY_ID, CATS, LANES, SRC } from './vocab.js';
import { LIMITS, sample, detect, contactSheet } from './detect.js';
import { PROVIDERS, analyzeShots, manualPrompt, parseManual, analyzeBridge, bridgeHealth } from './providers.js';

const $ = id => document.getElementById(id);
const player = $('player');
const S = { src: null, name: '', duration: 0, shots: [], labels: [], sel: -1, loop: null, filter: 'all', sortByName: false, quiz: null };

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const status = (t, p) => { $('status').textContent = t; if (p != null) $('prog').style.width = `${Math.round(p * 100)}%`; };
const catOf = id => BY_ID[id]?.cat;
const colors = c => ['cam', 'tr', 'size', 'angle', 'mg'][CATS[c].lane];
const laneOf = id => CATS[catOf(id)].lane;

// ---------- 설정 ----------
for (const [k, v] of Object.entries(PROVIDERS)) $('provider').add(new Option(v.label, k));
const saved = JSON.parse(localStorage.getItem('sl-cfg') || '{}');
$('provider').value = saved.provider || 'bridge';
$('engine').value = saved.engine || 'claude';
$('model').value = saved.model || PROVIDERS[$('provider').value].model;
$('key').value = sessionStorage.getItem('sl-key') || localStorage.getItem('sl-key') || '';
$('remember').checked = !!localStorage.getItem('sl-key');
const syncCfg = () => {
  const pv = $('provider').value, manual = pv === 'manual', bridge = pv === 'bridge';
  $('model').hidden = $('key').hidden = $('remember').parentElement.hidden = manual;
  $('engine').hidden = $('ping').hidden = !bridge;
  $('key').placeholder = bridge ? '페어링 코드' : 'API 키';
  $('model').placeholder = bridge ? '모델 (비우면 기본)' : '모델';
  localStorage.setItem('sl-cfg', JSON.stringify({ provider: pv, model: $('model').value, engine: $('engine').value }));
};
$('engine').onchange = syncCfg;
$('ping').onclick = async () => {
  try { const h = await bridgeHealth($('key').value.trim()); status(`브리지 연결됨 · 쓸 수 있는 CLI: ${Object.keys(h.engines).filter(k => h.engines[k]).join(', ') || '없음'}`); }
  catch (e) { status(`브리지에 연결하지 못했어요: ${e.message}. 터미널에서 브리지를 켰는지, 페어링 코드가 맞는지 확인하세요.`); }
};
$('provider').onchange = () => { $('model').value = PROVIDERS[$('provider').value].model; syncCfg(); };
$('model').onchange = syncCfg;
$('key').onchange = $('remember').onchange = () => {
  sessionStorage.setItem('sl-key', $('key').value);
  if ($('remember').checked) localStorage.setItem('sl-key', $('key').value); else localStorage.removeItem('sl-key');
};
syncCfg();

// ---------- 영상 불러오기 + 로컬 분석 ----------
$('pick').onclick = () => $('file').click();
$('file').onchange = () => { const f = $('file').files[0]; if (f) load(f); };
$('demo').onclick = async () => {
  const blob = await (await fetch('demo/demo.mp4')).blob();
  await load(new File([blob], 'demo.mp4', { type: 'video/mp4' }));
  const demo = await (await fetch('demo/demo.json')).json();
  S.labels = S.labels.filter(l => l.src === 'local');
  for (const l of demo.labels) {
    const mid = (l.start + l.end) / 2;
    const shot = S.shots.find(s => mid >= s.start && mid < s.end) || S.shots.at(-1);
    addLabels({ ...shot, start: Math.min(shot.start, l.start), end: Math.max(shot.end, l.end) }, [l], 'demo');
  }
  render();
  status(`데모: 로컬 감지 + 미리 받아 둔 AI 결과 ${S.labels.filter(l => l.src === 'demo').length}개`, 1);
};

async function load(file) {
  if (file.size > LIMITS.maxBytes) return status('200MB가 넘는 파일은 받을 수 없어요. 줄여서 올려 주세요.');
  if (S.src) URL.revokeObjectURL(S.src);
  S.src = URL.createObjectURL(file); S.name = file.name; S.size = file.size;
  Object.assign(S, { shots: [], labels: [], sel: -1, loop: null, quiz: null });
  player.src = S.src;
  await new Promise((res, rej) => { player.onloadedmetadata = res; player.onerror = () => rej(new Error('이 브라우저가 재생할 수 없는 형식이에요 (mp4 H.264 권장)')); })
    .catch(e => { status(e.message); throw e; });
  S.duration = Math.min(player.duration, LIMITS.maxSec);
  if (player.duration > LIMITS.maxSec + 0.5) status(`${Math.round(player.duration)}초 영상이라 앞 60초만 분석해요.`);
  const work = document.createElement('video');   // 분석은 보이지 않는 영상으로
  work.muted = true; work.src = S.src;
  await new Promise(r => { work.onloadeddata = r; });
  Object.defineProperty(work, 'duration', { value: S.duration });
  status('장면 전환을 찾는 중…', 0);
  const frames = await sample(work, p => status('장면 전환을 찾는 중…', p * 0.7));
  const { shots, events } = detect(frames, S.duration);
  S.shots = shots;
  S.labels = events.map(e => ({ ...e }));
  for (const s of shots) { s.sheet = await contactSheet(work, s); status(`장면 이미지 만드는 중… ${s.index}/${shots.length}`, 0.7 + 0.3 * s.index / shots.length); }
  work.removeAttribute('src'); work.load();
  const cached = localStorage.getItem(cacheKey(file));
  if (cached) applyShotLabels(JSON.parse(cached), 'cache');
  status(`샷 ${shots.length}개, 전환 ${events.filter(e => !e.tick).length}개를 찾았어요. AI 분석은 요청 ${shots.length}회예요.`, 1);
  render();
}
const cacheKey = f => `sl-res:${f.name}:${f.size}`;

// AI 결과(샷별 labels)를 합치고 검사한다
function applyShotLabels(shotResults, src) {
  S.labels = S.labels.filter(l => l.src === 'local');
  for (const r of shotResults) {
    const shot = S.shots[(r.shot ?? r.index) - 1]; if (!shot) continue;
    addLabels(shot, r.labels, src);
  }
  render();
}
function addLabels(shot, labels, src) {
  for (const l of labels || []) {
    if (!BY_ID[l.id]) continue;                                    // 사전에 없는 이름은 버림
    let a = Math.max(shot.start, Math.min(+l.start || shot.start, shot.end));
    let b = Math.max(a + 0.1, Math.min(+l.end || shot.end, shot.end));
    if (['size', 'angle'].includes(catOf(l.id))) { a = shot.start; b = shot.end; }
    S.labels.push({ id: l.id, start: a, end: b, conf: Math.max(0, Math.min(1, +l.conf || 0.5)), why: String(l.why || ''), src, shot: shot.index });
  }
}

// ---------- AI 분석 ----------
$('analyze').onclick = async () => {
  if (!S.shots.length) return status('먼저 영상을 올려 주세요.');
  const provider = $('provider').value;
  if (provider === 'manual') return openManual();
  const key = $('key').value.trim();
  if (provider === 'bridge') {
    if (!key) return status('브리지 터미널에 뜬 6자리 페어링 코드를 넣어 주세요.');
    S.labels = S.labels.filter(l => l.src === 'local');
    const results = []; let done = 0, fails = 0;
    status(`내 ${$('engine').value === 'claude' ? 'Claude Code' : 'Codex'}로 분석 중… 0/${S.shots.length}샷 (샷 6개씩, 묶음 하나에 1~3분)`, 0);
    await analyzeBridge({ key, engine: $('engine').value, model: $('model').value.trim() }, S.shots, (batch, shotRes, err) => {
      done += batch.length;
      if (err) fails += batch.length;
      else for (const r of shotRes) { const sh = S.shots[r.shot - 1]; if (sh) { addLabels(sh, r.labels, 'ai'); results.push(r); } }
      status(`분석 중… ${done}/${S.shots.length}샷${fails ? ` (실패 ${fails})` : ''}${err ? ' · ' + err.message : ''}`, done / S.shots.length);
      render();
    });
    localStorage.setItem(cacheKey({ name: S.name, size: S.size }), JSON.stringify(results));
    return;
  }
  if (!key) return status('API 키를 넣어 주세요. 키는 이 브라우저에만 저장돼요.');
  if (!confirm(`${PROVIDERS[provider].label}로 요청 ${S.shots.length}회(이미지 ${S.shots.length}장)를 보내요. 요금은 키 주인에게 청구돼요. 진행할까요?`)) return;
  S.labels = S.labels.filter(l => l.src === 'local');
  const results = []; let done = 0, fails = 0;
  await analyzeShots({ provider, key, model: $('model').value }, S.shots, (shot, labels, err) => {
    done++;
    if (err) fails++; else { addLabels(shot, labels, 'ai'); results.push({ shot: shot.index, labels }); }
    status(`AI 분석 중… ${done}/${S.shots.length}${fails ? ` (실패 ${fails})` : ''}${err ? ' · ' + err.message : ''}`, done / S.shots.length);
    render();
  });
  localStorage.setItem(cacheKey({ name: S.name, size: S.size }), JSON.stringify(results));
};

function openManual() {
  $('promptText').value = manualPrompt(S.shots); $('manualErr').textContent = ''; $('manual').showModal();
}
$('closeManual').onclick = () => $('manual').close();
$('copyPrompt').onclick = () => navigator.clipboard.writeText($('promptText').value);
$('dlSheets').onclick = () => S.shots.forEach((s, i) => setTimeout(() => {
  const a = document.createElement('a'); a.href = s.sheet; a.download = `shot${String(s.index).padStart(2, '0')}.jpg`; a.click();
}, i * 250));
$('applyManual').onclick = () => {
  try { applyShotLabels(parseManual($('answer').value), 'manual'); $('manual').close(); status('붙여넣은 결과를 적용했어요.'); }
  catch (e) { $('manualErr').textContent = e.message; }
};
$('answer').oninput = () => { $('manualErr').textContent = ''; };

// ---------- 화면 ----------
function visible() {
  let L = S.labels.map((l, i) => ({ ...l, i })).filter(l => !l.tick);
  if (S.filter !== 'all') L = L.filter(l => laneOf(l.id) === S.filter);
  L.sort(S.sortByName ? (a, b) => BY_ID[a.id].ko.localeCompare(BY_ID[b.id].ko) || a.start - b.start : (a, b) => a.start - b.start || CATS[catOf(a.id)].lane - CATS[catOf(b.id)].lane);
  return L;
}

function render() {
  // 필터
  const f = $('filters'); f.innerHTML = '';
  [['all', '전체'], ...LANES.map((t, i) => [i, t])].forEach(([k, t]) => {
    const n = S.labels.filter(l => !l.tick && (k === 'all' || laneOf(l.id) === k)).length;
    const b = document.createElement('button'); b.textContent = `${t} ${n}`; b.className = S.filter === k ? 'on' : '';
    b.onclick = () => { S.filter = k; render(); }; f.appendChild(b);
  });
  $('sort').textContent = S.sortByName ? '이름별' : '시간순';

  // 레인
  const lanes = $('lanes'); lanes.innerHTML = '';
  LANES.forEach((name, li) => {
    lanes.append(Object.assign(document.createElement('span'), { textContent: name }));
    const lane = document.createElement('div'); lane.className = 'lane'; lane.dataset.lane = li;
    lane.onclick = e => { if (e.target === lane) player.currentTime = S.duration * e.offsetX / lane.clientWidth; };
    S.labels.forEach((l, i) => {
      if (CATS[catOf(l.id)].lane !== li) return;
      const el = document.createElement('div');
      el.className = l.tick ? 'tick' : 'seg' + (i === S.sel ? ' on' : '');
      el.style.left = `${100 * l.start / S.duration}%`;
      if (!l.tick) { el.style.width = `${100 * (l.end - l.start) / S.duration}%`; el.style.background = `var(--${colors(catOf(l.id))})`; }
      el.title = `${BY_ID[l.id].ko} ${fmt(l.start)}–${fmt(l.end)}`;
      el.onclick = ev => { ev.stopPropagation(); select(i, true); };
      lane.appendChild(el);
    });
    if (li === 0) { const h = document.createElement('div'); h.className = 'head'; h.id = 'head'; lane.appendChild(h); }
    lanes.appendChild(lane);
  });

  // 카드
  const list = $('list'); list.innerHTML = '';
  const L = visible();
  $('count').textContent = S.shots.length ? `구간 ${L.length}개 · 샷 ${S.shots.length}개` : '';
  if (!L.length) { list.innerHTML = `<p class="empty">${S.shots.length ? 'AI 분석을 돌리면 카메라 무브·샷 크기·모션그래픽이 여기에 붙어요.' : '여기에 이 영상에 쓰인 기법이 구간별로 쭉 떠요.'}</p>`; return; }
  let lastName = null;
  for (const l of L) {
    const v = BY_ID[l.id], c = colors(v.cat);
    if (S.sortByName && v.id !== lastName) {
      const cnt = L.filter(x => x.id === v.id).length;
      list.append(Object.assign(document.createElement('div'), { className: 'meta', textContent: `${v.ko} ×${cnt}` }));
      lastName = v.id;
    }
    const card = document.createElement('div'); card.className = 'card' + (l.i === S.sel ? ' on' : ''); card.dataset.i = l.i;
    const clip = document.createElement('video');
    clip.muted = true; clip.playsInline = true; clip.preload = 'metadata'; clip.src = `${S.src}#t=${((l.start + l.end) / 2).toFixed(2)}`;   // 정지 화면은 구간 가운데
    clip.onmouseenter = () => { clip.currentTime = l.start; clip.play(); };
    clip.onmouseleave = () => { clip.pause(); clip.currentTime = l.start; };
    clip.ontimeupdate = () => { if (clip.currentTime >= l.end) clip.currentTime = l.start; };
    const body = document.createElement('div'); body.style.minWidth = '0'; body.style.flex = '1';
    body.innerHTML = `<div class="row"><span class="name"></span><span class="en"></span>
      <span class="chip" style="background:var(--${c}-bg);color:var(--${c}-ink)">${CATS[v.cat].ko}</span>
      ${l.conf < 0.6 ? '<span class="chip" style="background:var(--angle-bg);color:var(--angle-ink)">애매</span>' : ''}
      ${l.src === 'local' ? '<span class="chip" style="background:var(--bg)">자동 감지</span>' : ''}</div>
      <div class="meta"></div>`;
    body.querySelector('.name').textContent = v.ko;
    body.querySelector('.en').textContent = v.en;
    body.querySelector('.meta').textContent = `${fmt(l.start)}–${fmt(l.end)} · ${v.m}`;
    if (l.i === S.sel) {
      const d = document.createElement('div'); d.className = 'dict';
      d.innerHTML = `<div class="why"></div><div class="row" style="margin-top:4px">프롬프트 <code></code><button class="cp">복사</button></div>`;
      d.querySelector('.why').textContent = l.why ? `근거: ${l.why}` : '';
      d.querySelector('code').textContent = v.p;
      d.querySelector('.cp').onclick = e => { e.stopPropagation(); navigator.clipboard.writeText(v.p); e.target.textContent = '복사됨'; };
      if (SRC[v.src]) {
        const a = Object.assign(document.createElement('a'), { href: SRC[v.src].url(v.mp), target: '_blank', rel: 'noopener',
          textContent: v.src === 'mp' ? '움직이는 예시 보기 (motion-prompt)' : `출처: ${SRC[v.src].name}` });
        a.onclick = e => e.stopPropagation(); a.style.display = 'block'; a.style.marginTop = '4px'; d.appendChild(a);
      }
      body.appendChild(d);
    }
    card.append(clip, body);
    card.onclick = () => select(l.i, true);
    list.appendChild(card);
  }
}

function select(i, loop) {
  S.sel = i; const l = S.labels[i];
  if (loop) { S.loop = [l.start, l.end]; player.currentTime = l.start; player.play(); $('unloop').hidden = false; }
  render();
  document.querySelector(`.card[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
$('unloop').onclick = () => { S.loop = null; $('unloop').hidden = true; };
$('sort').onclick = () => { S.sortByName = !S.sortByName; render(); };

player.ontimeupdate = () => {
  const t = player.currentTime;
  if (S.loop && (t >= S.loop[1] || t < S.loop[0] - 0.3)) player.currentTime = S.loop[0];
  const h = $('head'); if (h && S.duration) h.style.left = `${100 * t / S.duration}%`;
  if (!S.loop && !player.paused) {       // 그냥 재생 중이면 지금 시각의 카드를 따라감
    const L = visible(); const cur = L.find(l => t >= l.start && t < l.end && l.i !== S.sel && laneOf(l.id) !== 2);
    if (cur) { S.sel = cur.i; render(); document.querySelector(`.card[data-i="${cur.i}"]`)?.scrollIntoView({ block: 'nearest' }); }
  }
};

// ---------- 퀴즈 ----------
$('quiz').onclick = () => {
  const pool = S.labels.map((l, i) => ({ ...l, i })).filter(l => !l.tick);
  if (pool.length < 2) return status('퀴즈를 하려면 분석된 구간이 더 필요해요.');
  const wrong = JSON.parse(localStorage.getItem('sl-wrong') || '{}');
  pool.sort((a, b) => (wrong[b.id] || 0) - (wrong[a.id] || 0) + (Math.random() - 0.5) * 2);   // 자주 틀린 이름이 먼저
  const q = pool[0], cat = catOf(q.id);
  const others = VOCAB.filter(v => v.cat === cat && v.id !== q.id).sort(() => Math.random() - 0.5).slice(0, 3);
  const opts = [BY_ID[q.id], ...others].sort(() => Math.random() - 0.5);
  S.loop = [q.start, q.end]; player.currentTime = q.start; player.play(); $('unloop').hidden = false;
  const box = $('quizbox'); box.innerHTML = '';
  box.append(Object.assign(document.createElement('span'), { className: 'meta', textContent: `이 ${CATS[cat].ko}의 이름은?` }));
  opts.forEach(o => {
    const b = document.createElement('button'); b.textContent = o.ko;
    b.onclick = () => {
      const ok = o.id === q.id;
      if (!ok) { wrong[q.id] = (wrong[q.id] || 0) + 1; localStorage.setItem('sl-wrong', JSON.stringify(wrong)); }
      box.innerHTML = '';
      box.append(Object.assign(document.createElement('span'), { textContent: ok ? `맞아요: ${BY_ID[q.id].ko} — ${BY_ID[q.id].m}` : `정답은 ${BY_ID[q.id].ko} — ${BY_ID[q.id].m}` }));
      select(q.i, false);
    };
    box.appendChild(b);
  });
};

// ---------- 내보내기 ----------
$('export').onclick = () => {
  const rows = S.labels.filter(l => !l.tick).sort((a, b) => a.start - b.start)
    .map(l => `| ${fmt(l.start)}–${fmt(l.end)} | ${CATS[catOf(l.id)].ko} | ${BY_ID[l.id].ko} (${BY_ID[l.id].en}) | ${l.why || ''} | \`${BY_ID[l.id].p}\` |`);
  const md = `# 샷 리스트 — ${S.name}\n\n| 구간 | 분류 | 기법 | 근거 | 프롬프트 |\n|---|---|---|---|---|\n${rows.join('\n')}\n`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
  a.download = 'shot-list.md'; a.click();
};

render();
