// Collection: every term is a plate on a rotating ring (three.js). Collected plates are lit and
// carry a frame from the learner's own video; locked plates are frosted and show only their number.
import * as THREE from './vendor/three.module.min.js';
import { VOCAB, CATS, LANES, LANE_KEYS, SRC } from './vocab.js';
import * as PG from './progress.js';

const $ = id => document.getElementById(id);
const NO = Object.fromEntries(VOCAB.map((v, i) => [v.id, i + 1]));
const pad = n => String(n).padStart(3, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LANE_COLOR = ['#2fa595', '#c4913c', '#4479c4', '#6b9a6f', '#b8664c'];

let R, scene, camera, ring, plates = [], raf = 0, ctx = null, built = false;
let lane = 0, angle = 0, target = 0, vel = 0, dragging = false, lastX = 0, moved = 0, focus = 0;
let pics = {};
const W = 1.0, H = 0.7, PER_ROW = 56;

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
  // floor: a soft pool of light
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
      if (hit) goTo(plates.findIndex(p => p.mesh === hit.object));
    } else { target += vel * 8; snap(); }
  });
  addEventListener('resize', size);
  addEventListener('keydown', e => { if (!ctx) return; if (e.key === 'ArrowRight') goTo(focus + 1); if (e.key === 'ArrowLeft') goTo(focus - 1); });
  $('rPrev').onclick = () => goTo(focus - 1); $('rNext').onclick = () => goTo(focus + 1);
  built = true;
}

function size() {
  if (!R) return;
  const c = $('ring'), w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
  R.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}

// ---- plate faces drawn on canvas ----
function face(v, got, img) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 224;
  const g = c.getContext('2d'), col = LANE_COLOR[CATS[v.cat].lane];
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  if (got) {
    rr(0, 0, 320, 224, 18); g.fillStyle = '#1b1f21'; g.fill();
    if (img) { g.save(); rr(12, 58, 296, 154, 10); g.clip(); g.drawImage(img, 12, 58, 296, 166); g.restore(); }
    else { const gr = g.createLinearGradient(0, 58, 0, 212); gr.addColorStop(0, col); gr.addColorStop(1, '#101314'); rr(12, 58, 296, 154, 10); g.fillStyle = gr; g.fill(); }
    g.fillStyle = '#ece8df'; g.font = '600 30px Geist, system-ui, sans-serif'; g.textBaseline = 'top';
    let name = v.en; while (g.measureText(name).width > 290 && name.length > 4) name = name.slice(0, -2);
    if (name !== v.en) name += '…';
    g.fillText(name, 14, 14);
    g.strokeStyle = 'rgba(242,169,59,.85)'; g.lineWidth = 4; rr(2, 2, 316, 220, 17); g.stroke();
  } else {
    rr(0, 0, 320, 224, 18); g.fillStyle = 'rgba(52,58,62,.55)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; rr(2, 2, 316, 220, 16); g.stroke();
    g.fillStyle = 'rgba(236,232,223,.42)'; g.font = '500 52px Geist Mono, ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(pad(NO[v.id]), 160, 112);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function laneTerms(li) { return VOCAB.filter(v => CATS[v.cat].lane === li); }

function build() {
  for (const p of plates) { ring.remove(p.mesh); p.mesh.material.forEach?.(m => m.map?.dispose()); p.mesh.geometry.dispose(); }
  plates = [];
  const list = laneTerms(lane);
  // collected first so the front of the ring is lit, then the rest in lexicon order
  list.sort((a, b) => PG.isCollected(b.id) - PG.isCollected(a.id) || NO[a.id] - NO[b.id]);
  const rows = Math.ceil(list.length / PER_ROW), per = Math.ceil(list.length / rows);
  const radius = Math.max(4.2, per * (W + 0.14) / (2 * Math.PI));
  const geo = new THREE.BoxGeometry(W, H, 0.035);
  list.forEach((v, i) => {
    const row = Math.floor(i / per), k = i % per, a = -k / per * Math.PI * 2;
    const got = PG.isCollected(v.id);
    const edge = new THREE.MeshStandardMaterial({ color: got ? 0x6b4a1c : 0x23292c, roughness: .5, metalness: .3 });
    const front = new THREE.MeshStandardMaterial({ map: face(v, got, null), transparent: !got, roughness: got ? .45 : .9, metalness: 0,
      emissive: got ? 0x2a1a06 : 0x000000 });
    const mesh = new THREE.Mesh(geo, [edge, edge, edge, edge, front, edge]);
    const y = row * (H + 0.18);
    mesh.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
    mesh.rotation.y = a;
    ring.add(mesh);
    const p = { v, got, mesh, a, row, k, per };
    plates.push(p);
    if (got && pics[v.id]) { const img = new Image(); img.onload = () => { front.map.dispose(); front.map = face(v, true, img); front.needsUpdate = true; }; img.src = pics[v.id]; }
  });
  ring.position.y = 0.1;
  const dist = radius + 4.6 + rows * 0.4;
  camera.position.set(0, 1.25 + rows * 0.25, dist); camera.lookAt(0, 0.1, radius * 0.35);
  focus = 0; angle = target = 0; vel = 0;
  tabs(); progress(); detail();
}

function goTo(i) {
  if (!plates.length) return;
  const per = plates[0].per;
  i = ((i % plates.length) + plates.length) % plates.length;
  const p = plates[i];
  // rotate so this plate faces the camera, the short way round
  let want = -p.a, d = want - target;
  d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  target += d; focus = i; vel = 0;
  detail();
  void per;
}
function snap() {
  if (!plates.length) return;
  const per = plates[0].per, step = Math.PI * 2 / per;
  target = Math.round(target / step) * step;
  let k = Math.round(-target / step) % per; k = (k + per) % per;
  const row = plates[focus]?.row || 0;
  const idx = plates.findIndex(p => p.k === k && p.row === row);
  if (idx >= 0 && idx !== focus) { focus = idx; detail(); }
}

function loop() {
  raf = requestAnimationFrame(loop);
  if (!dragging) { angle += (target - angle) * 0.09; if (Math.abs(target - angle) < 0.0005) target += 0.0006; }
  else angle += (target - angle) * 0.5;
  ring.rotation.y = angle;
  plates.forEach((p, i) => {
    const s = i === focus ? 1.0 : 1;   // the focused plate is shown large in HTML; keep its slot quiet
    p.mesh.scale.setScalar(s);
    const lift = i === focus ? 0.12 : 0;
    p.mesh.position.y += ((p.row * (H + 0.18) + lift) - p.mesh.position.y) * 0.15;
  });
  R.render(scene, camera);
}

function tabs() {
  $('ctabs').innerHTML = LANES.map((n, i) => `<button class="${i === lane ? 'on' : ''}" data-i="${i}">${n}</button>`).join('');
  $('ctabs').querySelectorAll('button').forEach(b => b.onclick = () => { lane = +b.dataset.i; build(); });
}
function progress() {
  const list = laneTerms(lane), n = list.filter(v => PG.isCollected(v.id)).length;
  $('cMeter').style.width = `${100 * n / list.length}%`;
  $('cMeter').style.background = `linear-gradient(90deg, ${LANE_COLOR[lane]}, var(--amber-2))`;
  $('cText').textContent = `${LANES[lane]}: ${n} of ${list.length} collected`;
  const all = PG.collectedCount();
  $('collTotal').textContent = `${all} of ${VOCAB.length} collected · level ${PG.level()}`;
  $('collSub').textContent = all ? 'Every plate you own was learned from one of your clips.' : 'Learn a term in a clip or win it in a quiz to light up its plate.';
}

let swapT;
function detail() {
  const p = plates[focus]; if (!p) return;
  const el = $('plate'), v = p.v, got = PG.isCollected(v.id);
  el.classList.add('swap');
  clearTimeout(swapT);
  swapT = setTimeout(() => {
    el.className = 'plate' + (got ? '' : ' locked');
    el.style.setProperty('--c', `var(--${LANE_KEYS[lane]})`);
    const inClip = ctx?.clip?.labels.find(l => l.id === v.id && !l.tick);
    el.innerHTML = `<span class="no tc">No. ${pad(NO[v.id])} / ${VOCAB.length}</span><span class="tag">${got ? 'Collected' : 'Locked'}</span>
      <h2>${got ? esc(v.en) : esc(v.en)}</h2>
      <div class="pic">${got && pics[v.id] ? `<img alt="">` : inClip ? '<video muted playsinline autoplay loop></video>' :
        `<div class="lockfog"><b>${got ? 'Collected' : 'Not collected yet'}</b><span>${got ? 'Open a clip that uses it to see it again.' : 'Find it in one of your clips, then learn it or win it in a quiz.'}</span></div>`}</div>
      <p>${esc(v.me || v.m)}</p>
      <div class="acts"><span class="chip" style="--c:${LANE_COLOR[lane]}">${esc(CATS[v.cat].en)}</span>
        ${inClip ? '<button class="key sm amber" id="plStudy">Study it in your clip</button>' : ''}
        ${SRC[v.src] ? `<a class="key sm ghost" target="_blank" rel="noopener" href="${esc(SRC[v.src].url(v.mp))}">${v.src === 'mp' ? 'Animated example' : 'Source'}</a>` : ''}</div>`;
    const img = el.querySelector('img'); if (img) img.src = pics[v.id];
    const vid = el.querySelector('video');
    if (vid) {
      vid.src = ctx.clip.src; vid.currentTime = inClip.start;
      vid.ontimeupdate = () => { if (vid.currentTime >= inClip.end) vid.currentTime = inClip.start; };
      vid.play().catch(() => {});
    }
    el.querySelector('#plStudy')?.addEventListener('click', () => ctx.onStudy(v.id));
    el.classList.remove('swap');
  }, 180);
}

export async function open(c) {
  ctx = c;
  if (!built) setup();
  pics = await PG.loadPlates();
  size(); build();
  cancelAnimationFrame(raf); loop();
}
export function close() { ctx = null; cancelAnimationFrame(raf); }
