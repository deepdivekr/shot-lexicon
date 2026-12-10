// AI 연결. 키는 사용자 브라우저에서 각 회사 API로 직접 간다. 이 앱의 서버는 없다.
import { VOCAB, inDomain } from './vocab.js';

export const PROVIDERS = {
  bridge:    { label: 'My subscription (local bridge)', model: '' },
  anthropic: { label: 'Claude API key', model: 'claude-opus-5-5' },
  openai:    { label: 'OpenAI API key', model: 'gpt-5.1' },
  gemini:    { label: 'Gemini API key', model: 'gemini-2.5-flash' },
  manual:    { label: 'Manual (paste into a chat app)', model: '' },
};

import { CATS, SLOTS, slotOf, CUES, AUDIO_ONLY, AI_SKIP } from './vocab.js';
const AI_CATS = Object.keys(CATS);
const LOCAL_TR = ['hard-cut', 'fade-in', 'fade-out', 'dissolve'];   // 앱이 직접 찾으므로 AI에 묻지 않는다
// 앱이 직접 찾는 전환(컷·페이드·디졸브)과 같은 뜻의 다른 이름도 AI 후보에서 뺀다
const LOCAL_LIKE = /\b(dissolve|fade|hard cut|straight cut)\b/i;
const BASE = VOCAB.filter(v => AI_CATS.includes(v.cat) && !LOCAL_TR.includes(v.id) && !AUDIO_ONLY.includes(v.id) && !AI_SKIP.includes(v.id) && !(v.cat === 'tr' && LOCAL_LIKE.test(v.en)));

// shot size and angle each get one fixed answer slot (SLOTS), so a shot can never be both medium and wide
let ALLOWED = BASE.filter(v => inDomain(v.cat, 'cinema'));
const useDomain = d => { ALLOWED = BASE.filter(v => inDomain(v.cat, d)); };
const idsOf = slot => SLOTS[slot];
const listOf = slot => SLOTS[slot].map(id => `- ${id}: ${CUES[id]}`).join('\n');
// names the model may not know (coined by the source collections) carry their one-line meaning
const KNOWN = ['core', 'mp'];
const entry = v => KNOWN.includes(v.src) || !v.me ? `${v.id} (${v.en})` : `${v.id} (${v.en}: ${v.me.replace(/\.$/, '')})`;
function vocabText() {
  const by = {};
  ALLOWED.filter(v => !slotOf(v.id)).forEach(v => (by[v.cat] ??= []).push(entry(v)));
  return Object.entries(by).map(([c, l]) => `[${c}: ${CATS[c].en}]\n` + l.join('; ')).join('\n\n');
}

const pick = cat => ({ type: 'object', additionalProperties: false, required: ['id', 'conf', 'why'],
  properties: { id: { type: 'string', enum: idsOf(cat) }, conf: { type: 'number' }, why: { type: 'string' } } });
const CINEMA_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['size', 'angle', 'labels'],
  properties: { size: pick('size'), angle: pick('angle'), labels: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['id', 'start', 'end', 'conf', 'why'],
    properties: {
      id: { type: 'string' },
      start: { type: 'number' }, end: { type: 'number' },
      conf: { type: 'number' }, why: { type: 'string' },
    } } } },
};

const cine = d => d !== 'motion';
const schemaOf = d => cine(d) ? CINEMA_SCHEMA
  : { type: 'object', additionalProperties: false, required: ['labels'], properties: { labels: CINEMA_SCHEMA.properties.labels } };
const FORMAT_M = '{"labels":[{"id":"kinetic-type","start":0,"end":3.2,"conf":0.8,"why":"..."}]}';
const formatOf = d => cine(d) ? FORMAT : FORMAT_M;
const WHAT = d => cine(d) ? 'film technique' : 'motion design technique';
const OTHER = d => cine(d) ? 'camera moves, composition, staging, lens, lighting, color/look, effects' : 'camera moves, motion graphics, UI motion, visual style';
// the id lists for this world: cinema has fixed size/angle slots, motion design has labels only
const idBlock = d => cine(d) ? `${slotsText()}\n\nOther ids, for "labels" only:\n${vocabText()}` : `Use only these ids, in "labels":\n${vocabText()}`;

export function shotPrompt(shot, d = 'cinema') {
  useDomain(d);
  return `You label ${WHAT(d)} in one shot of a video.
The image is a 3x2 contact sheet of 6 frames from this shot in time order (left to right, top to bottom). Each cell shows its frame number and time in seconds: ${shot.sheetTimes.join(', ')}.
Shot ${shot.index}: ${shot.start.toFixed(2)}s to ${shot.end.toFixed(2)}s.
Measured global image motion (positive dx = content moves right, positive dy = content moves down, px per second at 64 px width): dx=${shot.motion.dx}, dy=${shot.motion.dy}. Use it to tell pan/truck/tilt apart; it cannot see zoom or orbit.

${idBlock(d)}

Rules:
${cine(d) ? '- "size" and "angle" each hold exactly one id for the whole shot. Never put a size or angle id in "labels".\n' : ''}- Add ids (${OTHER(d)}) only when the frames clearly show them. Prefer the most specific id. Give each its own start/end inside the shot, read from the frame times.
- tr only for match-cut, jump-cut, whip-transition, wipe or flash at the very start of this shot.
- conf is 0 to 1. why is one short English sentence naming what in the frames shows it.
- Never guess motion you cannot see across frames; if nothing moves, use static.`;
}

const FORMAT = '{"size":{"id":"ms","conf":0.8,"why":"..."},"angle":{"id":"eye-level","conf":0.8,"why":"..."},"labels":[{"id":"dolly-in","start":0,"end":3.2,"conf":0.8,"why":"..."}]}';
function slotsText() {
  return `"size" — how big the main subject is (the person or thing the shot is about). Judge the framing that holds longest; if it changes steadily, judge the middle frames. Pick exactly one:\n${listOf('size')}\n\n"angle" — how high the camera is relative to the subject. Pick exactly one:\n${listOf('angle')}\nWhere the camera looks from (over a shoulder, from behind, from the side) and shot types such as two-shot are labels, not size or angle.`;
}
// one shot's answer → flat label list: the size and angle slots, then the rest with any stray size/angle dropped
function flatten(o) {
  if (!o.size && !o.angle) return o.labels ?? [];   // older answers saved before the slots existed
  const slot = s => s && slotOf(s.id) ? [{ id: s.id, conf: s.conf, why: s.why }] : [];
  return [...slot(o.size), ...slot(o.angle), ...(o.labels ?? []).filter(l => !slotOf(l.id))];
}
function parseLabels(text) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('No JSON found in the reply');
  return flatten(JSON.parse(m[0]));
}

let anthropicMod;
async function callAnthropic({ key, model, domain }, img, text) {
  anthropicMod ??= await import('https://esm.sh/@anthropic-ai/sdk');
  const client = new anthropicMod.default({ apiKey: key, dangerouslyAllowBrowser: true });
  const res = await client.beta.messages.create({
    model, max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: schemaOf(domain) } },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: img.split(',')[1] } },
      { type: 'text', text },
    ] }],
  });
  if (res.stop_reason === 'refusal') throw new Error('The model declined to analyze this shot');
  return parseLabels(res.content.filter(b => b.type === 'text').map(b => b.text).join(''));
}

async function callOpenAI({ key, model, domain }, img, text) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [
      { type: 'text', text: text + '\nReturn only JSON: ' + formatOf(domain) },
      { type: 'image_url', image_url: { url: img } },
    ] }] }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return parseLabels((await r.json()).choices[0].message.content);
}

async function callGemini({ key, model, domain }, img, text) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: img.split(',')[1] } },
        { text: text + '\nReturn only JSON: ' + formatOf(domain) }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return parseLabels((await r.json()).candidates[0].content.parts.map(p => p.text).join(''));
}

const CALL = { anthropic: callAnthropic, openai: callOpenAI, gemini: callGemini };

// 샷마다 요청 하나. 동시에 3개, 실패하면 2번 더.
export async function analyzeShots(cfg, shots, onShot) {
  const queue = [...shots];
  const worker = async () => {
    while (queue.length) {
      const s = queue.shift();
      let err;
      await cfg.prepare?.([s]);
      for (let a = 0; a < 3; a++) {
        try { onShot(s, await CALL[cfg.provider](cfg, s.sheet, shotPrompt(s, cfg.domain))); err = null; break; }
        catch (e) { err = e; await new Promise(r => setTimeout(r, 1500 * (a + 1))); }
      }
      if (err) onShot(s, null, err);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

// 수동 모드: 시트 여러 장 + 프롬프트 하나 → 사용자가 구독 앱에 붙여넣고 JSON을 돌려받음
export function manualPrompt(shots, d = 'cinema') {
  useDomain(d);
  const head = `You label ${WHAT(d)}. I attached ${shots.length} contact-sheet images named shot01.jpg, shot02.jpg, ... Each is a 3x2 grid of 6 frames from one shot in time order, with frame times printed in each cell.

${idBlock(d)}

For every shot ${cine(d) ? 'fill "size" and "angle" with exactly one id each for the whole shot; never put a size or angle id in "labels". Add other ids' : 'add ids'} (${OTHER(d)}) to "labels" only when clearly visible — prefer the most specific id, each with start/end seconds read from the frame times. conf 0..1, why = one short English sentence.
Return only JSON: {"shots":[{"shot":1,${formatOf(d).slice(1)}]}

Shots:`;
  return head + '\n' + shots.map(s => `shot${String(s.index).padStart(2, '0')}.jpg = shot ${s.index}, ${s.start.toFixed(2)}s–${s.end.toFixed(2)}s, frame times ${s.sheetTimes.join(', ')}, motion dx=${s.motion.dx} dy=${s.motion.dy}`).join('\n');
}

export function parseManual(text) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('No JSON found in the pasted text');
  const j = JSON.parse(m[0]);
  if (!Array.isArray(j.shots)) throw new Error('The JSON has no "shots" list');
  return j.shots.map(s => ({ shot: s.shot ?? s.index, labels: flatten(s) }));
}

// 로컬 브리지: 내 PC의 claude / codex CLI가 분석한다(내 구독 한도 사용). 샷 6개씩 한 번에 보낸다.
export const BRIDGE_URL = 'http://127.0.0.1:8787';
export async function bridgeHealth(code) {
  const r = await fetch(`${BRIDGE_URL}/health`, { headers: { 'X-Pair-Code': code } });
  const j = await r.json(); if (!r.ok) throw new Error(bridgeError(r.status, j.error)); return j;
}
// the bridge talks to its terminal in Korean; the page speaks English
const bridgeError = (status, msg) => status === 401 ? "That code doesn't match. Type the 6-digit code the bridge printed."
  : status === 403 ? `The bridge doesn't allow this page yet. Restart it with --origin ${location.origin}`
  : msg || `Bridge error ${status}`;
export async function analyzeBridge(cfg, shots, onBatch, size = 6) {
  const batches = []; for (let i = 0; i < shots.length; i += size) batches.push(shots.slice(i, i + size));
  const worker = async () => {
    while (batches.length) {
      const b = batches.shift();
      try {
        await cfg.prepare?.(b);
        const r = await fetch(`${BRIDGE_URL}/analyze`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pair-Code': cfg.key },
          body: JSON.stringify({ engine: cfg.engine, model: cfg.model || undefined, prompt: manualPrompt(b, cfg.domain),
            images: b.map(s => ({ name: `shot${String(s.index).padStart(2, '0')}.jpg`, data: s.sheet })) }),
        });
        const j = await r.json(); if (!r.ok) throw new Error(bridgeError(r.status, j.error));
        onBatch(b, parseManual(j.text));
      } catch (e) { onBatch(b, null, e); }
    }
  };
  await Promise.all([worker(), worker(), worker()]);   // three batches at once: images arrive faster than one or two CLIs can answer
}
