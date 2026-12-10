#!/usr/bin/env node
// 샷 사전 로컬 브리지: 웹앱이 내 PC의 claude / codex CLI(내 구독)로 장면 이미지를 분석하게 한다.
// 실행: node shot-lexicon-bridge.mjs [--port 8787] [--origin https://xxxx.prod.enter.pro]
// 의존성 없음. 127.0.0.1에서만 듣고, 허용된 주소 + 페어링 코드가 있어야 응답한다.
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomInt } from 'node:crypto';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const PORT = +opt('--port', 8787);
const ORIGINS = new Set(['http://localhost:8765', 'http://127.0.0.1:8765',
  ...args.flatMap((a, i) => a === '--origin' ? [args[i + 1]] : [])]);
const CODE = opt('--code', '') || String(randomInt(100000, 1000000));
const TIMEOUT_MS = 10 * 60 * 1000;
const MAX_BODY = 40 * 1024 * 1024;

const has = bin => { try { execFileSync('which', [bin], { stdio: 'ignore' }); return true; } catch { return false; } };
const ENGINES = { claude: has('claude'), codex: has('codex') };

function run(cmd, argv, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, argv, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { err += d; });
    const t = setTimeout(() => { p.kill('SIGTERM'); reject(new Error('시간 초과 (10분)')); }, TIMEOUT_MS);
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', code => { clearTimeout(t); code === 0 ? resolve(out) : reject(new Error(`${cmd} 종료 코드 ${code}: ${err.slice(-400)}`)); });
  });
}

async function analyze({ engine, model, prompt, images }) {
  if (!ENGINES[engine]) throw new Error(`${engine} CLI가 이 PC에 없어요`);
  const dir = mkdtempSync(join(tmpdir(), 'shot-lexicon-'));
  try {
    const files = images.map((img, i) => {
      const f = join(dir, img.name || `shot${String(i + 1).padStart(2, '0')}.jpg`);
      if (!/^shot\d{2,3}\.jpg$/.test(img.name || 'shot01.jpg')) throw new Error('이미지 이름이 이상해요');
      writeFileSync(f, Buffer.from(String(img.data).split(',').pop(), 'base64'));
      return f;
    });
    const note = `\n\nThe images are these files in the current folder: ${images.map(i => i.name).join(', ')}. Look at every one. Reply with the JSON only.`;
    if (engine === 'claude') {
      const argv = ['-p', prompt + note + ' Use the Read tool to view each image file.',
        '--output-format', 'json', '--tools', 'Read', '--allowedTools', 'Read',
        '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
        '--setting-sources', 'project', '--no-session-persistence'];
      if (model) argv.push('--model', model);
      const out = JSON.parse(await run('claude', argv, dir));
      if (out.is_error) throw new Error(String(out.result).slice(0, 400));
      return out.result;
    }
    const last = join(dir, 'last.txt');
    const argv = ['exec', '--skip-git-repo-check', '--ephemeral', '--sandbox', 'read-only', '-o', last];
    for (const f of files) argv.push('-i', f);
    if (model) argv.push('-m', model);
    argv.push('--', prompt + note);   // -i는 여러 값을 받으므로 프롬프트 앞에 -- 를 둔다
    await run('codex', argv, dir);
    return readFileSync(last, 'utf8');
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const server = http.createServer((req, res) => {
  if (req.method !== 'OPTIONS') console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url} · ${req.headers.origin || '주소 없음'}${req.headers['x-pair-code'] === CODE ? '' : ' · 코드 불일치'}`);
  const origin = req.headers.origin;
  const allowed = origin && ORIGINS.has(origin);
  const send = (code, body) => {
    const h = { 'Content-Type': 'application/json', Vary: 'Origin' };
    if (allowed) Object.assign(h, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type, X-Pair-Code',
      'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Private-Network': 'true' });
    res.writeHead(code, h); res.end(body == null ? '' : JSON.stringify(body));
  };
  if (!allowed) return send(403, { error: `허용되지 않은 주소: ${origin}. 브리지를 --origin ${origin} 로 다시 실행하세요.` });
  if (req.method === 'OPTIONS') return send(204);
  if (req.headers['x-pair-code'] !== CODE) return send(401, { error: '페어링 코드가 달라요. 브리지 터미널에 뜬 6자리를 넣으세요.' });
  if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, engines: ENGINES });
  if (req.method === 'POST' && req.url === '/analyze') {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > MAX_BODY) req.destroy(); else chunks.push(c); });
    req.on('end', async () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString());
        if (!['claude', 'codex'].includes(body.engine) || typeof body.prompt !== 'string' || !Array.isArray(body.images) || body.images.length > 20) throw new Error('요청 형식이 달라요');
        const t0 = Date.now();
        const text = await analyze(body);
        console.log(`[${new Date().toLocaleTimeString()}] ${body.engine} · 이미지 ${body.images.length}장 · ${((Date.now() - t0) / 1000).toFixed(0)}초`);
        send(200, { text });
      } catch (e) { console.log('실패:', e.message); send(500, { error: e.message }); }
    });
    return;
  }
  send(404, { error: 'not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`샷 사전 브리지 — http://127.0.0.1:${PORT}`);
  console.log(`페어링 코드: ${CODE}   (웹앱의 "코드" 칸에 넣으세요)`);
  console.log(`쓸 수 있는 CLI: ${Object.entries(ENGINES).filter(([, v]) => v).map(([k]) => k).join(', ') || '없음 — claude 또는 codex를 먼저 설치·로그인하세요'}`);
  console.log(`허용 주소: ${[...ORIGINS].join(', ')}`);
});
