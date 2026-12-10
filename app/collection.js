// Collection: plates on a rotating ring (three.js).
// "My collection" holds only the techniques found in the learner's analyzed clips, each with a frame from that clip.
// "All terms" is the full lexicon: owned plates are lit, the rest are frosted and show only their number.
import * as THREE from './vendor/three.module.min.js';
import { VOCAB as ALL, CATS, DOMAINS, inDomain, LANE_KEYS, SRC } from './vocab.js';
import * as PG from './progress.js';

const $ = id => document.getElementById(id);
const NO = Object.fromEntries(ALL.map((v, i) => [v.id, i + 1]));
const pad = n => String(n).padStart(3, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const LANE_COLOR = ['#2fa595', '#c4913c', '#4479c4', '#6b9a6f', '#b8664c'];
const laneOf = v => CATS[v.cat].lane;

let R, scene, camera, ring, plates = [], raf = 0, ctx = null, built = false;
let dom = 'cinema', VOCAB = ALL, LANES = DOMAINS.cinema.lanes;
let mode = 'mine', lane = -1, angle = 0, target = 0, vel = 0, dragging = false, lastX = 0, moved = 0, focus = 0;
let pics = {}; const tallOf = {};
const W = 1.0, H = 0.7, GAP = 0.14, PER_ROW = 56;

function setup() {
  const canvas = $('ring');
  R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b0d0e, 9, 26);
  camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const spot = new THREE.SpotLight(0xffd9a0, 60, 30, 0.7, 0.6); spot.position.set(0, 10, 4); scene.add(spot);
  const fc = document.createElement('canvas'); fc.width = fc.height = 256;
  const g = fc.getContext('2d'), grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(70,74,72,.9)'); grd.addColorStop(.55, 'rgba(30,33,34,.6)'); grd.addColorStop(1, 'rgba(11,13,14,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.62; scene.add(floor);
  ring = new THREE.Group(); scene.add(ring);

  const ray = new THREE.Raycaster(), m = new THREE.Vector2();
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx);
    vel = dx * 0.0042; target += vel;
  });
  canvas.addEventListener('pointerup', e => {
    dragging = false;
    if (moved < 6) {   // a click: bring that plate to the front
      const r = canvas.getBoundingClientRect();
      m.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(m, camera);
      const hit = ray.intersectObjects(plates.map(p => p.mesh))[0];
      if (hit) { goTo(plates.findIndex(p => p.mesh === hit.object)); openUses(); }
    } else { target += vel * 8; snap(); }
  });
  addEventListener('resize', size);
  addEventListener('keydown', e => { if (!ctx) return; if (e.key === 'ArrowRight') goTo(focus + 1); if (e.key === 'ArrowLeft') goTo(focus - 1); });
  $('rPrev').onclick = () => goTo(focus - 1); $('rNext').onclick = () => goTo(focus + 1);
  $('plate').addEventListener('click', e => { if (!e.target.closest('button, a')) openUses(); });
  $('usesClose').onclick = closeUses;
  addEventListener('keydown', e => { if (ctx && e.key === 'Escape') closeUses(); });
  built = true;
}

function size() {
  if (!R) return;
  const c = $('ring'), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
  R.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}

// ---- plate faces drawn on canvas ----
const isTall = img => img && img.naturalHeight > img.naturalWidth;
// draw img into the box, cropped to fill it without stretching
function cover(g, img, x, y, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / s, sh = h / s;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}
function face(v, got, img) {
  const tall = isTall(img), CW = tall ? 224 : 320, CH = tall ? 340 : 224;
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d'), col = LANE_COLOR[laneOf(v)];
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  if (got) {
    const top = tall ? 46 : 58;
    rr(0, 0, CW, CH, 18); g.fillStyle = '#1b1f21'; g.fill();
    if (img) { g.save(); rr(12, top, CW - 24, CH - top - 12, 10); g.clip(); cover(g, img, 12, top, CW - 24, CH - top - 12); g.restore(); }
    else { const gr = g.createLinearGradient(0, top, 0, CH - 12); gr.addColorStop(0, col); gr.addColorStop(1, '#101314'); rr(12, top, CW - 24, CH - top - 12, 10); g.fillStyle = gr; g.fill(); }
    g.fillStyle = '#ece8df'; g.font = `600 ${tall ? 24 : 30}px Geist, system-ui, sans-serif`; g.textBaseline = 'top';
    let name = v.en; while (g.measureText(name).width > CW - 30 && name.length > 4) name = name.slice(0, -2);
    if (name !== v.en) name += '…';
    g.fillText(name, 14, tall ? 12 : 14);
    g.strokeStyle = PG.isLearned(v.id) ? 'rgba(242,169,59,.9)' : col; g.lineWidth = 4; rr(2, 2, CW - 4, CH - 4, 17); g.stroke();
  } else {
    rr(0, 0, 320, 224, 18); g.fillStyle = 'rgba(52,58,62,.55)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; rr(2, 2, 316, 220, 16); g.stroke();
    g.fillStyle = 'rgba(236,232,223,.42)'; g.font = '500 52px Geist Mono, ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(pad(NO[v.id]), 160, 112);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const mine = () => VOCAB.filter(v => PG.isCollected(v.id));
function terms() {
  if (mode === 'mine') {
    const at = id => PG.collectedInfo(id)?.at || 0;
    return mine().filter(v => lane < 0 || laneOf(v) === lane).sort((a, b) => at(b.id) - at(a.id));   // newest first
  }
  return VOCAB.filter(v => laneOf(v) === lane)
    .sort((a, b) => PG.isCollected(b.id) - PG.isCollected(a.id) || NO[a.id] - NO[b.id]);
}

function build() {
  for (const p of plates) { ring.remove(p.mesh); p.mesh.material.forEach(m => m.map?.dispose()); }
  plates = [];
  const list = terms();
  const rows = Math.max(1, Math.ceil(list.length / PER_ROW)), per = Math.max(1, Math.ceil(list.length / rows));
  const radius = Math.max(4.2, per * (W + GAP) / (2 * Math.PI));
  // a few plates sit side by side at the front; many wrap all the way round
  const s = Math.min((W + GAP) / radius * 1.02, Math.PI * 2 / per) === Math.PI * 2 / per ? Math.PI * 2 / per : (W + GAP) / radius * 1.02;
  const geo = new THREE.BoxGeometry(W, H, 0.035), tallGeo = new THREE.BoxGeometry(H * 0.94, H * 1.43, 0.035);
  list.forEach((v, i) => {
    const row = Math.floor(i / per), k = i % per, a = -k * s;
    const got = PG.isCollected(v.id);
    const edge = new THREE.MeshStandardMaterial({ color: got ? 0x6b4a1c : 0x23292c, roughness: .5, metalness: .3 });
    const front = new THREE.MeshStandardMaterial({ map: face(v, got, null), transparent: !got, roughness: got ? .45 : .9, metalness: 0,
      emissive: got ? 0x2a1a06 : 0x000000 });
    const mesh = new THREE.Mesh(geo, [edge, edge, edge, edge, front, edge]);
    mesh.position.set(Math.sin(a) * radius, row * (H + 0.18), Math.cos(a) * radius);
    mesh.rotation.y = a;
    ring.add(mesh);
    plates.push({ v, mesh, a, row });
    if (got && pics[v.id]) {
      const img = new Image();
      img.onload = () => {
        front.map.dispose(); front.map = face(v, true, img); front.needsUpdate = true;
        if (isTall(img)) mesh.geometry = tallGeo;   // a vertical short stands as a tall plate
      };
      img.src = pics[v.id];
    }
  });
  ring.position.y = 0.1;
  camera.position.set(0, 1.25 + rows * 0.25, radius + 4.6 + rows * 0.4); camera.lookAt(0, 0.1, radius * 0.35);
  focus = 0; angle = target = 0; vel = 0; closeUses();
  $('plate').hidden = !plates.length; $('rPrev').parentElement.hidden = plates.length < 2;
  modes(); tabs(); progress(); detail();
}

// rotate so a plate faces the camera, the short way round
function turnTo(a) { let d = -a - target; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; target += d; }
function goTo(i) {
  if (!plates.length) return;
  focus = ((i % plates.length) + plates.length) % plates.length; vel = 0;
  turnTo(plates[focus].a); detail(); if (!$('uses').hidden) openUses();
}
function snap() {
  if (!plates.length) return;
  const row = plates[focus].row, dist = a => { const d = ((-a - target) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; return Math.abs(d); };
  let best = focus;
  plates.forEach((p, i) => { if (p.row === row && dist(p.a) < dist(plates[best].a)) best = i; });
  if (best !== focus) { focus = best; detail(); }
  turnTo(plates[focus].a);
}

function loop() {
  raf = requestAnimationFrame(loop);
  angle += (target - angle) * (dragging ? 0.5 : 0.09);
  ring.rotation.y = angle;
  plates.forEach((p, i) => { const y = p.row * (H + 0.18) + (i === focus ? 0.12 : 0); p.mesh.position.y += (y - p.mesh.position.y) * 0.15; });
  R.render(scene, camera);
}

function modes() {
  $('cmode').innerHTML = `<button class="${mode === 'mine' ? 'on' : ''}" data-m="mine">My collection <span class="tc">${mine().length}</span></button>`
    + `<button class="${mode === 'all' ? 'on' : ''}" data-m="all">All terms <span class="tc">${VOCAB.length}</span></button>`;
  $('cmode').querySelectorAll('button').forEach(b => b.onclick = () => {
    if (mode === b.dataset.m) return; mode = b.dataset.m; lane = mode === 'mine' ? -1 : Math.max(lane, 0); build();
  });
  // Film & drama and Motion design are separate shelves
  let seg = $('cdom');
  if (!seg) { seg = Object.assign(document.createElement('div'), { id: 'cdom', className: 'seg' }); $('cmode').after(seg); }
  seg.innerHTML = Object.entries(DOMAINS).map(([k, d]) => `<button class="${k === dom ? 'on' : ''}" data-d="${k}">${d.en}</button>`).join('');
  seg.querySelectorAll('button').forEach(b => b.onclick = () => { if (dom !== b.dataset.d) { setDom(b.dataset.d); lane = mode === 'mine' ? -1 : 0; build(); } });
}
function tabs() {
  const own = mine(), cnt = li => own.filter(v => laneOf(v) === li).length;
  const items = mode === 'mine' ? [[-1, 'All', own.length], ...LANES.map((n, i) => [i, n, cnt(i)])] : LANES.map((n, i) => [i, n, null]);
  $('ctabs').innerHTML = items.map(([i, n, c]) => `<button class="${i === lane ? 'on' : ''}" data-i="${i}"${c === 0 && i >= 0 ? ' disabled' : ''}>${n}${c != null ? ` <span class="tc">${c}</span>` : ''}</button>`).join('');
  $('ctabs').querySelectorAll('button').forEach(b => b.onclick = () => { lane = +b.dataset.i; build(); });
  $('ctabs').hidden = mode === 'mine' && !own.length;
}
function progress() {
  const own = mine().length, learned = mine().filter(v => PG.isLearned(v.id)).length;
  $('collTotal').textContent = `${PG.collectedCount()} collected · ${PG.learnedCount()} learned · level ${PG.level()}`;
  if (mode === 'mine') {
    $('collSub').textContent = own ? 'Every technique found in the clips you analyzed. Learn one to edge its plate in amber.' : '';
    $('cMeter').style.width = `${own ? 100 * learned / own : 0}%`;
    $('cMeter').style.background = 'linear-gradient(90deg, #e3962a, var(--amber-2))';
    $('cText').textContent = own ? `${learned} of ${own} learned` : '';
  } else {
    const list = terms(), n = list.filter(v => PG.isCollected(v.id)).length;
    $('collSub').textContent = 'The whole lexicon. Plates you have found in your clips are lit.';
    $('cMeter').style.width = `${100 * n / list.length}%`;
    $('cMeter').style.background = `linear-gradient(90deg, ${LANE_COLOR[lane]}, var(--amber-2))`;
    $('cText').textContent = `${LANES[lane]}: ${n} of ${list.length} found`;
  }
  $('cEmpty').hidden = !(mode === 'mine' && !own);
  $('cMeter').parentElement.parentElement.hidden = !$('cText').textContent;
  $('collHint').hidden = !plates.length;
}

let swapT;
function detail() {
  const p = plates[focus]; if (!p) return;
  const el = $('plate'), v = p.v, got = PG.isCollected(v.id), learned = PG.isLearned(v.id), info = PG.collectedInfo(v.id);
  el.classList.add('swap');
  clearTimeout(swapT);
  swapT = setTimeout(() => {
    el.className = 'plate' + (got ? '' : ' locked') + (tallOf[v.id] ? ' tall' : '');
    el.style.setProperty('--c', `var(--${LANE_KEYS[laneOf(v)]})`);
    const inClip = ctx?.clip?.labels.find(l => l.id === v.id && !l.tick);
    el.innerHTML = `<span class="no tc">No. ${pad(NO[v.id])} / ${ALL.length}</span><span class="tag">${learned ? 'Learned' : got ? 'Collected' : 'Not found yet'}</span>
      <h2>${esc(v.en)}</h2>
      <div class="pic">${got && pics[v.id] ? '<img alt="">' : inClip ? '<video muted playsinline autoplay loop></video>' :
        `<div class="lockfog"><b>Not found yet</b><span>Analyze a clip that uses it and it joins your collection.</span></div>`}</div>
      ${info?.clip ? `<div class="found tc">Found in ${esc(info.clip)} at ${fmt(info.t || 0)}</div>` : ''}
      <p>${esc(v.me || v.m)}</p>
      <div class="acts"><span class="chip" style="--c:${LANE_COLOR[laneOf(v)]}">${esc(CATS[v.cat].en)}</span>
        ${got && !learned ? '<button class="key sm amber" id="plLearn">Mark as learned</button>' : ''}
        ${inClip ? '<button class="key sm" id="plStudy">Study it in your clip</button>' : ''}
        ${SRC[v.src] ? `<a class="key sm ghost" target="_blank" rel="noopener" href="${esc(SRC[v.src].url(v.mp))}">${v.src === 'mp' ? 'Animated example' : 'Source'}</a>` : ''}</div>`;
    const img = el.querySelector('img'); if (img) { img.onload = () => el.classList.toggle('tall', tallOf[v.id] = isTall(img)); img.src = pics[v.id]; }
    const vid = el.querySelector('video');
    if (vid) {
      vid.onloadedmetadata = () => el.classList.toggle('tall', vid.videoHeight > vid.videoWidth);
      vid.src = ctx.clip.src; vid.currentTime = inClip.start;
      vid.ontimeupdate = () => { if (vid.currentTime >= inClip.end) vid.currentTime = inClip.start; };
      vid.play().catch(() => {});
    }
    el.querySelector('#plStudy')?.addEventListener('click', () => ctx.onStudy(v.id));
    el.querySelector('#plLearn')?.addEventListener('click', () => { PG.learn(v.id, 'mark'); ctx.onLearn?.(); const f = focus; build(); goTo(f); });
    el.classList.remove('swap');
  }, 180);
}

function setDom(d) { dom = d; VOCAB = ALL.filter(v => inDomain(v.cat, d)); LANES = DOMAINS[d].lanes; }
export async function open(c) {
  ctx = c; setDom(c.domain || dom);
  if (!built) setup();
  pics = await PG.loadPlates();
  size(); build();
  cancelAnimationFrame(raf); loop();
}
export function close() { ctx = null; cancelAnimationFrame(raf); closeUses(); }

// ---- every clip that used the focused technique, playing in a strip along the bottom ----
const urls = new Map();   // clip key → object URL, made once per session
async function urlOf(key) {
  if (!urls.has(key)) { const b = await PG.getClip(key); urls.set(key, b ? URL.createObjectURL(b) : null); }
  return urls.get(key);
}
let usesFor = null;
async function openUses() {
  const p = plates[focus]; if (!p || !PG.isCollected(p.v.id)) return closeUses();
  const v = p.v; if (usesFor === v.id && !$('uses').hidden) return;
  usesFor = v.id;
  const list = PG.usesOf(v.id).slice().sort((a, b) => b.at - a.at).slice(0, 8);
  $('usesTitle').textContent = v.en;
  $('usesCount').textContent = list.length ? `${list.length} ${list.length === 1 ? 'clip' : 'clips'} use it` : '';
  const strip = $('usesStrip'); strip.replaceChildren();
  $('uses').hidden = false; $('viewColl').classList.add('with-uses');
  if (!list.length) { strip.innerHTML = '<p class="unone">Analyze a clip that uses this technique and the moment plays here.</p>'; return; }
  for (const u of list) {
    const tile = document.createElement('figure'); tile.className = 'use';
    tile.innerHTML = `<div class="uv"></div><figcaption><span></span><span class="tc">${fmt(u.t || 0)}</span></figcaption>`;
    tile.querySelector('figcaption span').textContent = u.clip;
    strip.append(tile);
    const src = await urlOf(u.key); if (usesFor !== v.id) return;
    if (!src) { tile.classList.add('gone'); tile.querySelector('.uv').textContent = 'Video not kept in this browser'; continue; }
    const vid = Object.assign(document.createElement('video'), { muted: true, playsInline: true, src });
    const end = Math.max(u.end || u.t + 2, (u.t || 0) + 0.8);
    vid.onloadedmetadata = () => { tile.classList.toggle('tall', vid.videoHeight > vid.videoWidth); vid.currentTime = u.t || 0; vid.play().catch(() => {}); };
    vid.ontimeupdate = () => { if (vid.currentTime >= end) vid.currentTime = u.t || 0; };
    tile.querySelector('.uv').append(vid);
  }
}
function closeUses() {
  usesFor = null; if (!$('uses')) return;
  $('uses').hidden = true; $('viewColl').classList.remove('with-uses');
  $('usesStrip').querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
}
