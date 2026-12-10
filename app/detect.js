// 브라우저 안에서만 도는 로컬 분석: 프레임 샘플링 → 컷·페이드·디졸브 → 샷 → 샷별 콘택트시트.
export const LIMITS = { maxSec: 60, maxBytes: 200 * 1024 * 1024, maxShots: 40, minShot: 0.3, fps: 8 };

const W = 64, H = 36, BINS = 16;

function seek(v, t) {
  return new Promise(res => {
    const done = () => { v.removeEventListener('seeked', done); res(); };
    v.addEventListener('seeked', done);
    v.currentTime = Math.min(t, v.duration - 0.01);
  });
}

function stats(ctx) {
  const d = ctx.getImageData(0, 0, W, H).data;
  const hist = new Float32Array(BINS * 3), gray = new Float32Array(W * H);
  let sum = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    hist[r >> 4]++; hist[BINS + (g >> 4)]++; hist[2 * BINS + (b >> 4)]++;
    const y = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    gray[p] = y; sum += y;
  }
  const n = W * H;
  for (let i = 0; i < hist.length; i++) hist[i] /= n;
  return { hist, gray, luma: sum / n };
}

const histDiff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / 6; }; // 0..1

// 두 프레임 사이 전역 이동량(px, 64px 폭 기준)을 작은 범위에서 직접 찾는다.
function shift(a, b) {
  let best = [0, 0], bestErr = Infinity;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -5; dx <= 5; dx++) {
    let err = 0, n = 0;
    for (let y = 4; y < H - 4; y += 2) for (let x = 6; x < W - 6; x += 2) {
      err += Math.abs(a[y * W + x] - b[(y + dy) * W + (x + dx)]); n++;
    }
    err /= n;
    if (err < bestErr) { bestErr = err; best = [dx, dy]; }
  }
  return best;
}

export async function sample(video, onProgress) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const frames = [], step = 1 / LIMITS.fps;
  for (let t = 0; t < video.duration; t += step) {
    await seek(video, t);
    ctx.drawImage(video, 0, 0, W, H);
    frames.push({ t, ...stats(ctx) });
    onProgress?.(t / video.duration);
  }
  for (let i = 1; i < frames.length; i++) frames[i].d = histDiff(frames[i - 1].hist, frames[i].hist);
  frames[0].d = 0;
  return frames;
}

export function detect(frames, duration) {
  const BLACK = 0.06, DIM = 0.1, CUT = 0.2;
  const events = [];            // 로컬에서 찾은 전환 라벨
  const bounds = new Set();     // 샷 경계 시각
  const n = frames.length, dt = 1 / LIMITS.fps;
  const busy = new Uint8Array(n);  // 페이드·디졸브 안의 프레임은 컷으로 세지 않는다
  const pix = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };

  // 검은 화면 구간: 양 끝이 샷 경계
  for (let i = 0; i < n;) {
    if (frames[i].luma >= BLACK) { i++; continue; }
    let j = i; while (j < n && frames[j].luma < BLACK) j++;
    for (let k = i; k < j; k++) busy[k] = 1;
    if (i > 0) bounds.add(frames[i].t);
    if (j < n) bounds.add(frames[j].t);
    i = j;
  }

  // 페이드: 밝기가 4프레임 넘게 한 방향으로 변하고, 한쪽 끝이 거의 검정
  for (let i = 0; i < n - 1;) {
    const dir = Math.sign(frames[i + 1].luma - frames[i].luma);
    let j = i + 1;
    while (j < n - 1 && Math.sign(frames[j + 1].luma - frames[j].luma) === dir && Math.abs(frames[j + 1].luma - frames[j].luma) > 0.004) j++;
    const a = frames[i], b = frames[j];
    if (j - i >= 4 && dir < 0 && b.luma < DIM && a.luma > b.luma * 2.5) {
      events.push({ id: 'fade-out', start: a.t, end: b.t + dt, conf: 0.9, why: '평균 밝기가 검정 쪽으로 계속 내려감', src: 'local' });
      for (let k = i; k <= j; k++) busy[k] = 1;
      if (j < n - 1) bounds.add(b.t + dt);
    } else if (j - i >= 4 && dir > 0 && a.luma < DIM && b.luma > Math.max(a.luma, 0.02) * 2.5) {
      events.push({ id: 'fade-in', start: a.t, end: b.t + dt, conf: 0.9, why: '검은 화면에서 평균 밝기가 계속 올라옴', src: 'local' });
      for (let k = i; k <= j; k++) busy[k] = 1;
      if (i > 0) bounds.add(a.t);
    }
    i = Math.max(j, i + 1);
  }

  // 디졸브: 변화가 3프레임 넘게 이어지고, 가운데 프레임이 앞뒤 장면의 반반 섞임에 가깝다
  for (let k = 1; k < n; k++) {
    if (busy[k] || frames[k].d <= 0.08) continue;
    let j = k; while (j < n && !busy[j] && frames[j].d > 0.08) j++;
    const A = frames[k - 1], B = frames[j - 1], M = frames[Math.floor((k - 1 + j - 1) / 2)];
    if (j - k >= 3 && B.t - A.t <= 3) {
      const ab = pix(A.gray, B.gray);
      const mix = new Float32Array(A.gray.length).map((_, q) => (A.gray[q] + B.gray[q]) / 2);
      if (ab > 0.08 && pix(M.gray, mix) < ab * 0.35) {
        events.push({ id: 'dissolve', start: A.t, end: B.t, conf: 0.75, why: '가운데 프레임이 앞뒤 장면을 반씩 섞은 모습', src: 'local' });
        for (let q = k; q < j; q++) busy[q] = 1;
        bounds.add(M.t);
      }
    }
    k = j;
  }

  // 하드 컷: 한 프레임에서만 튀는 변화. 색 분포 차이만 보면 비슷한 색의 장면 사이 컷(어두운 홀 → 어두운 얼굴)을 놓치므로
  // 밝기 그림 차이를 더한 점수로 보고, 앞뒤 프레임보다 2.5배 넘게 튀는 곳만 컷으로 친다(빠른 움직임은 앞뒤도 같이 높다).
  const sc = frames.map((f, k) => k ? f.d + pix(frames[k - 1].gray, f.gray) : 0);
  for (let k = 1; k < n; k++) {
    const d = frames[k].d, near = Math.max(sc[k - 1], sc[k + 1] ?? 0);
    if (!busy[k] && !busy[k - 1] && sc[k] > CUT && sc[k] > 2.5 * near) {
      bounds.add(frames[k].t);
      events.push({ id: 'hard-cut', start: frames[k].t - dt / 2, end: frames[k].t + dt / 2, conf: Math.min(0.99, d + 0.4), why: '색 분포가 한 프레임에 크게 바뀜', src: 'local', tick: true });
    }
  }
  // 두 프레임에 걸쳐 일어나는 짧은 전환(빠른 블렌드·휩): 두 프레임 합이 앞뒤보다 크게 튀면 경계로 본다
  for (let k = 1; k < n - 1; k++) {
    if (busy[k] || busy[k + 1] || bounds.has(frames[k].t) || bounds.has(frames[k + 1].t)) continue;
    const two = sc[k] + sc[k + 1], near = Math.max(sc[k - 1], sc[k + 2] ?? 0);
    if (two > CUT && Math.min(sc[k], sc[k + 1]) > two * 0.25 && two > 4 * near) bounds.add(frames[k + 1].t);
  }

  // 샷 만들기
  let cuts = [...bounds].sort((a, b) => a - b).filter(t => t > LIMITS.minShot && t < duration - LIMITS.minShot);
  let edges = [0, ...cuts, duration];
  let shots = edges.slice(1).map((e, k) => ({ start: edges[k], end: e }));
  shots = shots.filter(s => s.end - s.start >= LIMITS.minShot || shots.length === 1);
  while (shots.length > LIMITS.maxShots) {          // 가장 짧은 샷을 옆에 붙임
    let m = 0; shots.forEach((s, k) => { if (s.end - s.start < shots[m].end - shots[m].start) m = k; });
    const o = m > 0 ? m - 1 : m + 1;
    shots[Math.min(m, o)] = { start: shots[Math.min(m, o)].start, end: shots[Math.max(m, o)].end };
    shots.splice(Math.max(m, o), 1);
  }

  // 샷별 움직임 힌트 (평균 이동량, 64px 폭 기준 초당 px)
  shots.forEach((s, k) => {
    s.index = k + 1;
    const fs = frames.filter(f => f.t >= s.start && f.t < s.end && f.luma >= BLACK);
    let sx = 0, sy = 0, m = 0;
    for (let q = 1; q < fs.length; q++) { const [dx, dy] = shift(fs[q - 1].gray, fs[q].gray); sx += dx; sy += dy; m++; }
    s.motion = m ? { dx: +(sx / m * LIMITS.fps).toFixed(1), dy: +(sy / m * LIMITS.fps).toFixed(1) } : { dx: 0, dy: 0 };
  });
  return { shots, events };
}

// 샷 하나 = 3×2 격자 이미지 한 장. 칸마다 시각을 찍는다.
export async function contactSheet(video, shot) {
  const cw = 320, ch = Math.round(320 * video.videoHeight / video.videoWidth) || 180;
  const c = document.createElement('canvas'); c.width = cw * 3; c.height = ch * 2;
  const ctx = c.getContext('2d');
  const len = shot.end - shot.start;
  shot.sheetTimes = [];
  for (let k = 0; k < 6; k++) {
    const t = shot.start + len * (k + 0.5) / 6;
    await seek(video, t);
    const x = (k % 3) * cw, y = Math.floor(k / 3) * ch;
    ctx.drawImage(video, x, y, cw, ch);
    ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(x, y, 74, 22);
    ctx.fillStyle = '#fff'; ctx.font = '14px sans-serif'; ctx.fillText(`${k + 1}  ${t.toFixed(2)}s`, x + 6, y + 16);
    shot.sheetTimes.push(+t.toFixed(2));
  }
  return c.toDataURL('image/jpeg', 0.8);
}
