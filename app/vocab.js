// 용어 사전. 데이터는 vocab-data.js(자동 생성, scripts/build-vocab.mjs).
// 출처: core(이 프로젝트), mp(motion-prompt, MIT), omni(omniailab-ai-director, MIT), seedance(seedance-2-5-video-director, MIT)
import { DATA } from './vocab-data.js';

// 2026-12-10 owner: film & drama techniques and motion design (motion graphics, UI motion, style) are two separate worlds.
// The learner picks one per clip; the AI only chooses from that world, and the five lanes are named for it.
// Camera moves and transitions belong to both.
export const DOMAINS = {
  cinema: { en: 'Film & drama', lanes: ['Camera', 'Transitions', 'Framing', 'Look', 'Effects'] },
  motion: { en: 'Motion design', lanes: ['Camera', 'Transitions', 'Motion graphics', 'UI motion', 'Style'] },
};
const MOTION_CATS = ['mg', 'web', 'style'], SHARED_CATS = ['cam', 'tr'];
export const inDomain = (cat, d) => SHARED_CATS.includes(cat) || (d === 'motion') === MOTION_CATS.includes(cat);
// 2026-12-10: the two fixed answer slots hold one scale each — how big the subject is, and how high the camera is.
// Shot types that are not a size (two-shot, reaction shot…) and viewpoints that are not a height (OTS, back, profile…)
// stay in the dictionary as ordinary labels. CUES are the visual test the AI uses to choose within a slot.
export const SLOTS = {
  size: ['ews', 'ws', 'fs', 'ms', 'mcu', 'cu', 'ecu', 'insert'],
  angle: ['eye-level', 'high-angle', 'low-angle', 'birds-eye', 'worms-eye', 'ground-level-shot', 'hip-level-shot'],
};
export const slotOf = id => Object.keys(SLOTS).find(k => SLOTS[k].includes(id));
export const CUES = {
  ews: 'people are tiny, under about a quarter of the frame height; the place is the subject',
  ws: 'the whole body is visible with plenty of space around it; the body is well under the frame height',
  fs: 'the whole body, head to feet, fills most of the frame height',
  ms: 'the body is cut between the knees and the waist',
  mcu: 'the body is cut at the chest or upper arms',
  cu: 'head and shoulders; the face fills much of the frame',
  ecu: 'only part of a face (eyes, mouth) fills the frame',
  insert: 'an object or hands shown as a detail; no face is the subject',
  'eye-level': 'the camera is about at the subject\'s eye height and looks level',
  'high-angle': 'the camera is above the subject and looks down at a slant',
  'low-angle': 'the camera is below the subject and looks up at a slant',
  'birds-eye': 'the camera looks straight down from directly above',
  'worms-eye': 'the camera looks almost straight up from the ground',
  'ground-level-shot': 'the lens sits near the ground and looks level across it',
  'hip-level-shot': 'the camera is at hip height and looks level',
};
// techniques only the sound track shows; the AI sees still frames, so it is never asked for them
export const AUDIO_ONLY = ['j-cut', 'l-cut'];
// 2026-12-10 owner: names coined by one source collection that no film or design text uses, so a model can only guess
// at them from the name. They stay in the dictionary for learning; the AI is not offered them. No model chose any of
// them in the four-model varkas film runs (the style and motion graphics ones were not offered there).
export const AI_SKIP = [
  // transitions and edits
  'pov-glance-object-reaction', 'letter-counter-portal', 'letterform-to-graphic', 'three-shot-action-cut',
  'wide-close-wide-cut', 'wright-quick-cut-montage', 'line-carry-transition', 'motion-relay-transition',
  'prism-refraction-transition', 'mechanical-aperture-transition', 'live-to-drawn-transition',
  'panel-expand-transition', 'grid-flash-mosaic',
  // camera
  'impossible-camera-move', 'cursor-zoom-tour', 'surface-skim', 'perspective-screen-glide', 'roll-to-level', 'tilt-to-top-down',
  // composition and staging
  'halo-framing', 'maximalist-pattern-frame', 'one-vs-many-fight', 'pass-through-strike', 'wall-kick-off', 'skid-stop',
  'surround-formation', 'back-to-back-stance', 'circular-grappling-choreography', 'foreground-background-swap', 'rising-into-frame',
  // effects
  'local-inversion-windows', 'smear-multiples', 'ingredient-orbit',
  // style
  'static-mad', 'dossier-classified', 'retro-space-archive', 'palace-glamour', 'tech-particle', 'acid-graphic',
  'hand-drawn-variety-title', 'dark-pop-glitch', 'hybrid-3d-painted',
  // motion graphics
  'type-scale-ladder', 'split-line-type-assembly', '3d-type-corridor', 'echo-clones', 'flyline-arc', 'glow-orbs', 'red-string-connection',
];
export const LANES = DOMAINS.cinema.lanes;
export const LANE_KEYS = ['cam', 'tr', 'frame', 'look', 'mg'];
export const CATS = {
  cam:   { ko: '카메라 무브', en: 'Camera move', lane: 0 },
  tr:    { ko: '전환·편집', en: 'Transition',  lane: 1 },
  size:  { ko: '샷 크기', en: 'Shot size',    lane: 2 },
  angle: { ko: '앵글', en: 'Angle',       lane: 2 },
  comp:  { ko: '구도', en: 'Composition',       lane: 2 },
  stage: { ko: '연출·동선', en: 'Staging',  lane: 2 },
  lens:  { ko: '렌즈', en: 'Lens',       lane: 3 },
  light: { ko: '조명', en: 'Lighting',       lane: 3 },
  color: { ko: '색·룩', en: 'Color',      lane: 3 },
  style: { ko: '스타일', en: 'Style',     lane: 4 },
  mg:    { ko: '모션그래픽', en: 'Motion graphics',  lane: 2 },
  fx:    { ko: '효과', en: 'Effect',       lane: 4 },
  web:   { ko: '웹·UI 모션', en: 'UI motion', lane: 3 },
};
export const SRC = {
  core: null,
  mp: { name: 'motion-prompt', url: id => `https://showheyohtaki.github.io/motion-prompt/#${Number(id)}` },
  omni: { name: 'omniailab-ai-director', url: () => 'https://github.com/tomatoparkdao/omniailab-ai-director' },
  seedance: { name: 'seedance-2-5-video-director', url: () => 'https://github.com/liyue-aigc/seedance-2-5-video-director' },
};
export const VOCAB = DATA;
export const BY_ID = Object.fromEntries(VOCAB.map(v => [v.id, v]));
