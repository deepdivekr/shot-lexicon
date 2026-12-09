// 용어 사전. 데이터는 vocab-data.js(자동 생성, scripts/build-vocab.mjs).
// 출처: core(이 프로젝트), mp(motion-prompt, MIT), omni(omniailab-ai-director, MIT), seedance(seedance-2-5-video-director, MIT)
import { DATA } from './vocab-data.js';

export const LANES = ['카메라 무브', '전환·편집', '샷 크기·앵글·구도', '렌즈·조명·색·스타일', '모션그래픽·효과'];
export const CATS = {
  cam:   { ko: '카메라 무브', lane: 0 },
  tr:    { ko: '전환·편집',  lane: 1 },
  size:  { ko: '샷 크기',    lane: 2 },
  angle: { ko: '앵글',       lane: 2 },
  comp:  { ko: '구도',       lane: 2 },
  stage: { ko: '연출·동선',  lane: 2 },
  lens:  { ko: '렌즈',       lane: 3 },
  light: { ko: '조명',       lane: 3 },
  color: { ko: '색·룩',      lane: 3 },
  style: { ko: '스타일',     lane: 3 },
  mg:    { ko: '모션그래픽',  lane: 4 },
  fx:    { ko: '효과',       lane: 4 },
  web:   { ko: '웹·UI 모션', lane: 4 },
};
export const SRC = {
  core: null,
  mp: { name: 'motion-prompt', url: id => `https://showheyohtaki.github.io/motion-prompt/#${Number(id)}` },
  omni: { name: 'omniailab-ai-director', url: () => 'https://github.com/tomatoparkdao/omniailab-ai-director' },
  seedance: { name: 'seedance-2-5-video-director', url: () => 'https://github.com/liyue-aigc/seedance-2-5-video-director' },
};
export const VOCAB = DATA;
export const BY_ID = Object.fromEntries(VOCAB.map(v => [v.id, v]));
