# Shot Lexicon — 제품 설계서 (2026-12-10, 커밋 8297f47 기준)

이 문서 하나로 최신판을 그대로 다시 만들거나 옮길 수 있게 쓴다. AI 지시문 원문과 고정 목록은 부록에 그대로 붙였다. 사전 데이터(695개)·three.js·아이콘·데모 영상은 글로 옮길 수 없는 파일이라 리포에서 그대로 가져간다(11절). 중간에 버린 방향은 "다시 하지 말 것"에만 남기고 본문은 지금 상태만 적는다.
**코드가 정답이다.** 이 문서와 코드가 다르면 코드(`app/`, `bridge/`)를 따르고 이 문서를 고친다.

---

## 1. 무엇을 만드나

- 한 줄: 60초 이하 영상을 올리면 장면마다 쓰인 촬영·편집·연출 기법의 **이름**을 붙여 주고, 그 이름을 퀴즈와 컬렉션으로 **익히게** 하는 브라우저 앱.
- 쓰는 사람: 영상 만드는 사람, AI 영상 프롬프트를 쓰는 사람, 영화 문법을 배우는 사람. 영어권 기준(UI는 영어).
- 화면이 보여야 하는 세 축: **학습**(장면을 보며 이름과 뜻을 본다), **습득**(퀴즈로 맞힌다), **성취**(컬렉션이 내 영상 장면으로 채워진다).
- 공개처: Enter Pro (Quality Builder 프로그램, 템플릿 리믹스 보상).

## 2. 바꾸지 않는 결정

| 결정 | 이유 |
|---|---|
| 서버·DB·계정 없음. 정적 파일만 | 영상이 브라우저 밖으로 나가지 않는다. Enter 호스팅만으로 돈다 |
| 컷·페이드·디졸브·검은 화면은 브라우저가 직접 찾는다 | 공짜이고 빠르며 AI보다 정확하다 |
| 나머지 기법만 AI가 붙인다. AI는 사용자 것(구독 브리지·API 키·수동) | Enter 크레딧이나 주인 키를 방문자 분석에 쓰지 않는다 |
| AI는 사전 id 중에서만 고른다. 사전 밖 id는 버린다 | 이름이 학습 대상이므로 매번 같은 이름이어야 한다 |
| 샷 크기·앵글은 샷마다 한 칸씩 고정 답 | "미디엄이면서 와이드" 같은 모순을 막는다 |
| UI는 영어, 문서는 한국어 | 공개 대상이 영어권 |
| 진행 기록은 브라우저 저장만 | 계정·공유 기능은 넣지 않는다(주인 결정) |
| 두 갈래: Film & drama / Motion design. 업로드 때 고른다 | 갈래마다 AI 후보·타임라인 줄·컬렉션 칸이 다르다 |

### 다시 하지 말 것 (이미 해 보고 버린 것)
- 라이트 테마, 마케팅 랜딩식 구성, 공유·네트워킹 기능, 보라색 레인.
- 65개짜리 손수 만든 사전 → 출처 레포에서 뽑은 695개로 간다.
- 분석 버튼을 Connect AI 안에 두기 → 영상 아래 transport 줄에 둔다.
- 샷 크기 칸에 투샷·OTS·뒷모습을 섞기 → 크기 8개, 앵글 7개만. 나머지는 일반 라벨.
- 이미지 만들기를 다 끝낸 뒤 분석 시작 → 이미지 만들기와 분석을 겹친다.
- 출처 레포 용어를 통째로 AI 후보에서 빼기 → AI가 고른 기법의 절반 이상이 그 묶음에서 나온다. 이름이 지어낸 것인 49개만 뺀다(5.4).

## 3. 제약과 금지

- 영상 60초 이하(넘으면 앞 60초만), 200MB 이하, 샷 40개 이하, 최소 샷 0.3초.
- 키·개인 이름·개인 경로·채널명을 코드나 데모에 넣지 않는다.
- 라이선스 미확인 사전(Melies, scene.p10node)의 글·영상은 복사하지 않는다. 링크만 건다.
- 데모 영상은 주인 것만 쓴다(`app/demo/demo.mp4`: 주인의 AI 예고편 VARKAS 워터마크 없는 판, 앞 60초, 960px, 4.4MB). `demo.json`의 컷 31개와 라벨 202개는 Opus 분석 한 번의 결과이고 사람이 검수하지 않았다.
- 빌드 도구 없음. ES 모듈을 그대로 서빙한다. 외부 런타임 의존은 three.js(로컬 vendor), Geist 폰트(Google Fonts), Anthropic SDK(esm.sh, API 키 모드에서만 동적 import)뿐이다.

## 4. 파일 구조

| 파일 | 줄 | 역할 |
|---|---|---|
| `app/index.html` | 125 | 마크업 전부와 CSP 메타 |
| `app/style.css` | 412 | 디자인 토큰과 화면 |
| `app/app.js` | 699 | 상태, 업로드, 연결, 분석 흐름, 타임라인, 카드, 퀴즈, 내보내기, 라우팅 |
| `app/detect.js` | 170 | 프레임 샘플링, 전환 감지, 샷 나누기, 움직임 힌트, 콘택트시트 |
| `app/providers.js` | 202 | 지시문, 응답 스키마, 브리지·API 3사·수동 어댑터 |
| `app/vocab.js` | 87 | 카테고리, 갈래, 고정 칸, 판단 기준, AI 제외 목록, 출처 |
| `app/vocab-data.js` | 자동 | 사전 695개 (`scripts/build-vocab.mjs`가 만든다. 직접 고치지 않는다) |
| `app/progress.js` | 96 | 수집·학습·퀴즈·연속 일수(localStorage), 장면 그림·영상(IndexedDB) |
| `app/collection.js` | 292 | three.js 회전 링 컬렉션 |
| `app/demo/` | | 데모 영상과 미리 적은 라벨 `demo.json` |
| `app/icons/` | | Lucide 아이콘 SVG(로컬 파일) |
| `app/vendor/three.module.min.js` | | three.js (MIT) |
| `bridge/shot-lexicon-bridge.mjs` | 104 | 로컬 브리지 (Node 18+, 의존성 없음) |
| `scripts/build-vocab.mjs` | 29 | 사전 합치기 |
| `vocab-src/` | | 사전 원본과 라이선스 사본 |

## 5. 사전

### 5.1 항목 모양
```json
{"id":"static","cat":"cam","ko":"고정 샷","en":"Locked-off shot","m":"한국어 뜻","p":"locked-off static camera, no movement","src":"core","me":"The camera stays completely still.","mp":"(motion-prompt 번호, mp만)"}
```
- `en` 화면 이름, `me` 영어 뜻(화면 표시), `m` 한국어 뜻, `p` AI 영상 프롬프트에 붙여 쓸 문구(카드에서 복사).
- `src`: `core` 이 프로젝트 65개, `mp` motion-prompt 231개, `omni` omniailab-ai-director 388개, `seedance` 11개. 모두 MIT. 라이선스 사본 `vocab-src/LICENSE-*`.

### 5.2 만드는 법
`node scripts/build-vocab.mjs` → `app/vocab-data.js`.
- 입력: `vocab-src/core.json`, `motion-prompt-ko.json`, `extracted.json`, `en-meanings.json`(id → 영어 뜻).
- 영어 이름을 정규화해 같으면 core → mp → extracted 순으로 앞의 것만 남긴다.

### 5.3 카테고리와 화면 줄
13개 카테고리를 5개 레인으로 묶는다. 갈래마다 레인 이름이 다르다.

| cat | 이름 | 레인 | 갈래 |
|---|---|---|---|
| cam | Camera move | 0 | 둘 다 |
| tr | Transition | 1 | 둘 다 |
| size, angle, comp, stage | Shot size / Angle / Composition / Staging | 2 | Film |
| lens, light, color | Lens / Lighting / Color | 3 | Film |
| fx | Effect | 4 | Film |
| style | Style | 4 | Motion |
| mg | Motion graphics | 2 | Motion |
| web | UI motion | 3 | Motion |

- 레인 이름: Film `Camera, Transitions, Framing, Look, Effects` / Motion `Camera, Transitions, Motion graphics, UI motion, Style`.
- 레인 색: `--cam #2fa595`, `--tr #c4913c`, `--frame #4479c4`, `--look #6b9a6f`, `--mg #b8664c`.

### 5.4 AI에게 주는 후보
사전 695개 중 아래를 빼고 현재 갈래에 속한 것만 준다. 정의는 `app/vocab.js`, 거르는 곳은 `providers.js`의 `BASE`.
- `LOCAL_TR` hard-cut, fade-in, fade-out, dissolve, 그리고 영어 이름에 dissolve·fade·hard cut·straight cut이 든 전환. 앱이 직접 찾는다.
- `AUDIO_ONLY` j-cut, l-cut. 정지 프레임으로는 보이지 않는다.
- `AI_SKIP` 49개. 출처 레포 한 곳에서만 지어 쓴 이름이라 모델이 이름만 보고 추측하게 되는 것들이다(예: letter-counter-portal, wright-quick-cut-montage, pov-glance-object-reaction). varkas Film 비교에서 네 모델 모두 한 번도 고르지 않았다(style·mg 쪽 16개는 그 실험에서 후보가 아니었다). 사전과 컬렉션에는 그대로 남는다.
- 결과: 지시문 길이 Film 34.0k → 30.1k자, Motion 30.7k → 26.5k자.

### 5.5 고정 칸과 판단 기준 (Film 갈래만)
- `size` 8개: ews, ws, fs, ms, mcu, cu, ecu, insert.
- `angle` 7개: eye-level, high-angle, low-angle, birds-eye, worms-eye, ground-level-shot, hip-level-shot.
- 각 id에 눈으로 판단하는 기준 한 줄(`CUES`)을 붙인다. 예: ms "the body is cut between the knees and the waist".
- 투샷·OTS·뒷모습·프로필 같은 시점·샷 유형은 일반 라벨로 둔다.
- `me`(뜻) 붙이기: core·mp 용어는 이름만, 출처 레포 용어는 `id (English name: meaning)`.

## 6. 분석 흐름

### 6.1 올리기 (`app.js load`)
1. 파일 크기 검사 → `<video>`에 blob URL. 메타데이터 실패면 "MP4 with H.264 works best".
2. 로딩 막(`#loading`)을 띄우고 재생을 막는다. 컷을 다 찾은 뒤에야 재생된다(타임라인이 첫 프레임부터 드러나야 하므로).
3. 숨은 두 번째 `<video>`로 샘플링 → 감지 → 샷 목록.
4. 같은 파일(이름+크기, 갈래별)의 지난 AI 답이 localStorage에 있으면 복원한다.
5. 미리보기 프레임을 만든 뒤 로딩 막을 걷는다.

### 6.2 샘플링과 감지 (`detect.js`)
- 8fps, 64×36으로 줄여 프레임마다 RGB 16구간 히스토그램, 밝기 그림, 평균 밝기를 잰다.
- **검은 화면**: 평균 밝기 < 0.06 구간. 양 끝이 샷 경계.
- **페이드**: 밝기가 4프레임 넘게 한 방향으로 변하고 한쪽 끝이 < 0.1, 반대쪽이 2.5배 넘음.
- **디졸브**: 변화(히스토그램 차 > 0.08)가 3프레임 넘게 이어지고 3초 이내, 가운데 프레임이 앞뒤 장면 평균과 가깝다(차이 < 앞뒤 차이의 35%).
- **하드 컷**: 점수 = 히스토그램 차 + 밝기 그림 차. 점수 > 0.2이고 앞뒤 프레임 점수보다 2.5배 넘게 튀는 곳. 빠른 움직임은 앞뒤도 같이 높아서 걸러진다.
- **두 프레임 전환**: 연속 두 프레임 점수 합 > 0.2, 둘 다 합의 25% 넘음, 앞뒤보다 4배 넘음 → 경계만 추가.
- 샷: 경계로 자르고 0.3초 미만은 버린다. 40개가 넘으면 가장 짧은 샷을 이웃에 붙인다.
- 움직임 힌트: 샷 안 연속 프레임의 전역 이동(dx ±5, dy ±3 탐색)을 평균해 초당 px로. 지시문에 넣어 팬·트럭·틸트를 구분하게 한다.
- 실측: varkas(60초) 컷 24/24. 알려진 놓침 1곳(43.2초 부근, #27이 두 샷을 합침).

### 6.3 장면 이미지 (콘택트시트)
- 샷 하나 = 3×2 격자 JPEG 한 장(칸 폭 320px, 품질 0.8). 샷을 6등분한 각 구간 가운데 시각을 찍고, 칸 왼쪽 위에 `번호  시각s`를 적는다.
- 분석을 누를 때 만들기 시작한다(`startSheets`). 순서대로 만들며 샷마다 `sheetReady` 약속을 푼다.

### 6.4 AI에 보내기
- **브리지**: 샷 6개씩 한 요청, **동시 3요청**. 각 요청은 자기 샷들의 이미지가 생기는 대로 출발한다(`prepare: sheetsFor`).
- **API 키**: 샷 하나씩 한 요청, 동시 3, 실패 시 1.5초·3초 뒤 두 번 더. 보내기 전에 요청 수와 과금 주체를 `confirm`으로 묻는다.
- **수동**: 이미지 내려받기 + 지시문 복사 → 사용자가 ChatGPT·Claude 앱에 올리고 JSON을 붙여넣는다.

### 6.5 지시문 (원문은 `providers.js`의 `shotPrompt`, `manualPrompt`)
구성 순서:
1. `You label film technique in one shot of a video.` (Motion이면 motion design technique)
2. 콘택트시트 설명과 각 칸 시각, 샷 번호와 구간, 움직임 힌트.
3. Film: `"size"` 설명 + 8개 기준, `"angle"` 설명 + 7개 기준, "시점과 샷 유형은 label이다" 한 줄. 그 뒤 `Other ids, for "labels" only:` + 카테고리별 id 목록.
4. 규칙: size·angle은 샷 전체에 하나씩, labels에 넣지 않는다 / 프레임에 분명히 보일 때만, 가장 구체적인 id, 각자 start·end / tr은 샷 맨 앞의 match-cut·jump-cut·whip·wipe·flash만 / conf 0~1, why는 영어 한 문장 / 프레임에서 안 보이는 움직임은 추측하지 않고 정지면 static.
- 브리지·수동은 여러 샷을 한 번에 묻는 `manualPrompt`를 쓰고 `{"shots":[{"shot":1,"size":…,"angle":…,"labels":[…]}]}`로 받는다.

### 6.6 응답 처리
- 응답 텍스트에서 첫 `{ … }`를 잘라 파싱한다. 스키마 없는 모델(OpenAI·Gemini·CLI)에도 같은 경로.
- `flatten`: size·angle 칸을 라벨로 펴고, labels 안에 섞인 size·angle id는 버린다.
- `addLabels`: 사전 밖·갈래 밖 id 버림. 시간을 샷 안으로 자른다. size·angle은 샷 전체 구간으로 고정하고 샷당 하나만(conf 높은 쪽) 남긴다.
- 결과는 `sl-res:<이름>:<크기>[:motion]` 키로 localStorage에 저장한다.

## 7. AI 연결

### 7.1 로컬 브리지 (기본)
사용자 PC에서 `node bridge/shot-lexicon-bridge.mjs --origin https://<앱 주소>`를 실행하면 6자리 페어링 코드가 나온다. 앱의 Connect AI에 그 코드를 넣는다.

| 항목 | 값 |
|---|---|
| 주소 | `127.0.0.1:8787`에서만 듣는다 |
| 허용 출처 | 기본 `http://localhost:8765`, `http://127.0.0.1:8765` + `--origin`으로 준 주소들. 그 밖은 403 |
| 인증 | 헤더 `X-Pair-Code`. 다르면 401 |
| CORS | 허용 출처에만 `Access-Control-Allow-Origin`, `Allow-Headers: Content-Type, X-Pair-Code`, `Allow-Private-Network: true` |
| `GET /health` | `{ok, engines:{claude:bool, codex:bool}}` |
| `POST /analyze` | `{engine:'claude'|'codex', model?, prompt, images:[{name:'shotNN.jpg', data:dataURL}]}` (20장·40MB 이하) → `{text}` |
| 시간 제한 | 요청당 10분 |

- 이미지는 임시 폴더에 쓰고 끝나면 지운다. 파일 이름은 `shot\d{2,3}.jpg`만 허용.
- Claude Code 호출: `claude -p <prompt> --output-format json --tools Read --allowedTools Read --strict-mcp-config --mcp-config '{"mcpServers":{}}' --setting-sources project --no-session-persistence [--model X]`
  - `--setting-sources project`라 사용자 설정의 모델이 안 먹는다. **모델을 안 주면 Opus가 돈다.** 공개 기본값은 Sonnet으로 둘 것(9절).
- Codex 호출: `codex exec --skip-git-repo-check --ephemeral --sandbox read-only -o last.txt -i <각 이미지> [-m X] -- <prompt>`
- 브리지 터미널 문구는 한국어, 앱이 보여 주는 오류는 영어로 바꿔 보여 준다.

### 7.2 API 키
| 회사 | 기본 모델 | 호출 |
|---|---|---|
| Anthropic | claude-opus-5-5 | 브라우저 SDK(esm.sh), `output_config.format` json_schema, `effort: 'low'`, `fallbacks: 'default'` |
| OpenAI | gpt-5.1 | chat/completions, `response_format: json_object` |
| Gemini | gemini-2.5-flash | generateContent, `responseMimeType: application/json` |
- 키는 sessionStorage, "Remember"를 켜면 localStorage. 서버로 가지 않는다.
- 실제 키 호출은 아직 한 번도 확인하지 못했다(10절).

### 7.3 수동
`dialog#manual`: 이미지 내려받기 → 지시문 복사 → JSON 붙여넣기 → Apply. 20장 넘으면 나눠 보내라고 안내한다.

## 8. 화면

### 8.1 디자인 토큰 (`style.css :root`)
- 컨셉: 밤의 컬러 그레이딩 스위트. 무대(배경) → 패널(올라온 판) → 살아 있는 요소(막대·카드·퀴즈)가 앞으로 튀어나오는 3단 깊이.
- 바탕 `#0b0d0e`, 판 `#121516 / #181c1e / #20262a / #2a3136`, 글자 `#ece8df`, 흐린 글자 `#8e9390`.
- 강조 앰버 `#f2a93b`("해냈다"는 순간에만), 정답 `#46c08a`, 오답 `#e0604f`.
- 글꼴 Geist / Geist Mono(시간·숫자). 반경 6·10·14px. 버튼은 눌리는 물리 키(`.key`, `.key.amber`, `.key.ghost`, `.key.icon`, `.key.sm`).
- 영상 색을 해치지 않도록 바탕은 무채색에 가깝게.

### 8.2 Study (`#study`)
- **위 막대**: 로고, Study / Collection, `n / 695 collected` 미터, 연속 일수, 레벨, Connect AI 버튼(연결되면 "Claude Code connected"). Connect AI는 연결만 한다.
- **왼쪽 열**
  - 클립 제목 + 길이·샷 수 + 갈래 전환(Film & drama | Motion design).
  - Viewer: 영상, 큰 타임코드, 업로드 안내(드롭, 갈래 선택, "Try the demo clip"), 로딩 막, 퀴즈 겹침.
  - Transport: 반복, 이전 샷, 재생, 다음 샷, 시간 / Upload, Quiz me, **Analyze with AI**(클립이 준비되면 나타남. 연결 전이면 누를 때 Connect 팝오버를 연다).
  - 타임라인: 레인 5줄. 재생 헤드가 닿으면 막대가 튀어나와 끝까지 자란다("Reveal as it plays" 끄면 전부 표시). 한 레인에 겹치면 아래 줄로 쌓는다. 컷은 눈금. Export shot list(마크다운 표).
  - RGB parade(실시간) / Your lexicon(이 클립에서 배운 것).
- **오른쪽 열 — Techniques in this clip**: All / New / Learned 탭. 카드 = 미리보기(마우스 올리면 그 구간 반복), 이름, 카테고리, auto·unsure 표시, 뜻, 구간. 열면 AI 근거, 프롬프트 문구 복사, Mark as learned, Loop it, 원본 예시 링크(mp는 애니메이션 예시). 재생 중인 기법의 카드를 따라간다.
- 분석 중에는 목록 위에 진행 상자(제목·한 줄·경과 시간·미터).
- 새 기법이 컬렉션에 들어가면 토스트 "+n added to your collection".

### 8.3 Quiz me (영상 위 겹침)
- 이 클립에서 이름 붙은 기법 중 최대 8문제, 아직 못 배운 것부터.
- 그 구간을 반복 재생하고 레인별 질문(예 "What is the camera doing?")과 4지선다(같은 카테고리, 부족하면 같은 레인)를 띄운다. 20초 링, 키 1–4.
- 정답이면 "Learned"로 기록, 연속 정답 표시. 오답·시간 초과면 정답과 뜻을 보여 준다.
- 끝: 점수, 새로 배운 수, Quiz again / Open collection / Back to study.

### 8.4 Collection (`#collection`)
- three.js 회전 링(드래그·화살표·클릭). My collection(내 영상에서 찾은 기법, 내 영상 한 프레임이 그림) / All terms(695개, 가진 것은 밝게, 나머지는 번호만 흐리게). 레인 탭.
- 판을 누르면 그 기법을 쓴 내 클립 구간들이 띠로 나와 반복 재생된다. 비었으면 "Analyze a clip"으로 안내.

### 8.5 저장
| 곳 | 키 | 내용 |
|---|---|---|
| localStorage | `sl-progress` (+`:v2`) | collected, learned, uses, quiz, days, studied |
| localStorage | `sl-cfg`, `sl-key`, `sl-domain` | 연결 설정, 키(Remember일 때), 갈래 |
| localStorage | `sl-res:*` | 클립별 AI 답 |
| IndexedDB `shot-lexicon` | `plates`, `clips` | 기법별 그림, 분석한 클립 원본(예시 재생용) |
- 레벨 = 1 + ⌊(수집 + 2×학습) / 10⌋. 연속 일수는 오늘 또는 어제까지 이어진 날 수.

## 9. 실측 수치 (varkas 60초, 32샷)

| 항목 | 값 |
|---|---|
| 분석 시간(브리지, Opus) | 실측 122초(겹치기 전) → 겹치기·동시 3 적용 후 모의 실험 약 70초. 실제 CLI로는 미확인 |
| 모델 간 크기 일치(보강 후) | Opus–Sonnet 25/32, Sonnet–Haiku 23/32, Opus–Haiku 19/32 |
| 모델 간 앵글 일치 | Opus–Sonnet 29/32, Opus–Haiku 27/32 |
| 영상 1개 API 환산(보강 전 / 후) | Sonnet $0.49 / $0.64, Fable $2.05, Haiku $0.04. AI_SKIP 이후 지시문이 12% 줄어 Sonnet 약 $0.6 추정 |
| 샷당 기법 수 | Opus 4.4, Sonnet 4.6, Haiku 2.2 |

- 위 일치는 **두 모델이 같은 답을 낸 수**이지 정답률이 아니다. 정답표가 없어 실제 적중률은 모른다. 눈으로 본 오답: 무릎에서 잘린 사람을 FS로 본 경우(Sonnet·Haiku).
- 권장 기본 모델: **Sonnet** (Haiku는 명백한 오답과 적은 라벨, Fable·Opus는 비용).

## 10. 남은 일과 미확인

| 항목 | 상태 |
|---|---|
| 브리지 기본 모델을 Sonnet으로 | 안 함. 지금은 모델 칸이 비면 Opus |
| 실제 CLI로 70초 확인 | 안 함(구독 한도 사용, 주인 확인 필요) |
| 정답표 32샷으로 적중률 측정 | 안 함 |
| 43.2초 부근 컷 놓침 | 안 고침 |
| API 키 3사 실제 호출 | 안 함 |
| 비개발자용 온보딩(AI 선택 → OS 선택 → 설치 명령 → 설치 확인) | 설계만. Claude·Codex는 가능, agy(Gemini)·Grok은 미확인 |
| 브리지 배포처(GitHub 공개 리포) | 공개 리포 github.com/deepdivekr/shot-lexicon (12-10, main) |
| Enter에서 CSP 메타가 Enter 주입 스크립트를 막는지 | 미확인 |
| Enter가 빌드 없는 정적 폴더(ES 모듈 그대로)를 서빙하는지, 1.7MB 영상·676KB three.js를 올릴 수 있는지 | 미확인 |
| GitHub에서 가져온 코드를 Enter에서 조립한 것도 "Enter에서 만든 것"으로 인정되는지 | Henry·Iris에게 물을 것 |
| 자동 테스트 | 리포에 없음(세션 임시 폴더의 Playwright 스크립트로만 돌렸다) |

## 11. Enter로 옮기기

Enter 에이전트는 클라우드 샌드박스에서 돌아 사용자 PC에 닿지 못한다. 그래도 문제없다: 브리지는 **방문자 브라우저**가 자기 PC의 127.0.0.1로 부르는 것이고, Enter 서버는 정적 파일만 준다.

1. 이 리포를 GitHub에 올린다(브리지도 같은 리포 `bridge/`에 둔다).
2. Enter에서 정적 사이트 프로젝트를 만들고 GitHub 커넥터로 가져온다. `app/`이 사이트 루트다.
3. 공개하면 `<프로젝트ID>.prod.enter.pro`가 생긴다. 커스텀 도메인은 `domain add` → CNAME → `domain refresh`.
4. 공개 주소(와 커스텀 도메인)를 README의 브리지 실행 예시 `--origin`에 적는다.
5. 공개 뒤 확인: 콘솔 CSP 오류, Geist 폰트, 데모 영상 재생, 컬렉션 three.js, 브리지 연결(Chrome이 로컬 네트워크 접근을 물으면 허용).

### Enter 에이전트에 단계별로 줄 지시
**전제: 이 리포가 GitHub에 있어야 한다**(공개/비공개는 주인이 정한다. 비공개면 Enter 화면에서 GitHub 연동을 주인이 직접 연결). 한 번에 다 시키지 않는다. 단계마다 미리보기로 확인하고 다음으로 간다. 이 과정이 그대로 Enter 빌드 기록이 된다.
모든 단계 앞에 붙일 공통 문장: "빌드 도구 없이 ES 모듈 정적 파일로 만든다. 리포의 해당 파일을 기준으로 하고, 거기 있는 값·문구·임계값을 바꾸지 마. UI 글자는 영어."

1. **뼈대와 디자인**: "리포 `app/index.html`, `app/style.css`, `app/icons/`를 기준으로 화면 뼈대를 만들어 줘. 위 막대, 왼쪽(Viewer·Transport·타임라인·RGB parade·Your lexicon), 오른쪽(Techniques in this clip), Collection 화면, 수동 분석 dialog. CSP 메타도 그대로."
2. **업로드와 컷 찾기**: "`app/detect.js`를 그대로 가져와 업로드(드롭·파일·데모 버튼) → 로딩 막 → 샘플링 → 샷 나누기를 연결해 줘. 60초·200MB·40샷 제한. 데모는 `app/demo/demo.mp4`, `demo.json`."
3. **타임라인과 재생**: "`app/app.js`의 timeline·playback 부분처럼, 재생 헤드가 닿으면 막대가 튀어나와 자라고, 한 레인에서 겹치면 아래 줄로 쌓이고, 컷은 눈금으로. 이전/다음 샷, 구간 반복, 스페이스 재생."
4. **사전과 두 갈래**: "`app/vocab.js`와 `app/vocab-data.js`를 그대로 가져와 카드 목록(All/New/Learned), 카드 펼침(근거·프롬프트 복사·Mark as learned·Loop it·출처 링크), Film & drama / Motion design 전환을 만들어 줘."
5. **AI 연결**: "`app/providers.js`를 그대로 가져와 Connect AI 팝오버(브리지 코드·API 키·수동)와 영상 아래 Analyze 버튼, 분석 진행 상자를 연결해 줘. 이미지 만들기와 분석을 겹치는 `startSheets`/`sheetsFor` 흐름을 지켜. AI 호출에 Enter 크레딧을 쓰지 마."
6. **학습 기록과 퀴즈**: "`app/progress.js`를 가져와 수집·학습·연속 일수·레벨을 위 막대에 보여 주고, Quiz me(영상 위 4지선다, 20초, 키 1–4)를 `app.js` 퀴즈 부분대로 만들어 줘."
7. **3D 컬렉션**: "`app/collection.js`와 `app/vendor/three.module.min.js`로 #collection 회전 링을 만들어 줘. My collection / All terms, 레인 탭, 판을 누르면 그 기법을 쓴 내 클립 구간 띠."
8. **공개와 도메인**: "공개하고 콘솔 오류를 전부 알려 줘. CSP에 막힌 것이 Enter 자체 스크립트면 그 출처만 더해 줘. README 맨 위에 공개 주소와 `node bridge/shot-lexicon-bridge.mjs --origin <공개 주소>`를 적어 줘." 그다음 커스텀 도메인.

단계가 끝날 때마다 12절 검사 중 해당 항목을 미리보기에서 확인한다. Enter 결과가 리포 코드와 다르게 움직이면 리포 파일을 다시 붙여 넣으라고 지시한다.

## 12. 내보내기 전 검사

- `python3 -m http.server -d app 8765` → 데모: 업로드 → 컷 감지 → 카드 → 카드 클릭 시 구간 반복 → Quiz me → Collection 링. 콘솔 오류 0.
- 브리지: 코드 연결 → Analyze → 진행 상자 숫자가 오르고 카드가 늘어난다.
- 세로 영상: 미리보기·판·카드가 세로 모양을 유지한다.
- 화면 폭 390px에서 겹침 없음.
- 공개본에 키·이름·개인 경로가 없는지 `grep`.

---

## 부록 A. 고정 목록 원문 (`app/vocab.js`)

```js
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
```

## 부록 B. AI 지시문 원문 (`app/providers.js`)

`vocabText()`는 후보 id를 카테고리별로 `[cat: Name]\nid (English name); id (English name: meaning); ...` 형태로 늘어놓는다.

```js
const KNOWN = ['core', 'mp'];
const entry = v => KNOWN.includes(v.src) || !v.me ? `${v.id} (${v.en})` : `${v.id} (${v.en}: ${v.me.replace(/\.$/, '')})`;
function vocabText() {
  const by = {};
  ALLOWED.filter(v => !slotOf(v.id)).forEach(v => (by[v.cat] ??= []).push(entry(v)));
  return Object.entries(by).map(([c, l]) => `[${c}: ${CATS[c].en}]\n` + l.join('; ')).join('\n\n');
}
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
export function manualPrompt(shots, d = 'cinema') {
  useDomain(d);
  const head = `You label ${WHAT(d)}. I attached ${shots.length} contact-sheet images named shot01.jpg, shot02.jpg, ... Each is a 3x2 grid of 6 frames from one shot in time order, with frame times printed in each cell.

${idBlock(d)}

For every shot ${cine(d) ? 'fill "size" and "angle" with exactly one id each for the whole shot; never put a size or angle id in "labels". Add other ids' : 'add ids'} (${OTHER(d)}) to "labels" only when clearly visible — prefer the most specific id, each with start/end seconds read from the frame times. conf 0..1, why = one short English sentence.
Return only JSON: {"shots":[{"shot":1,${formatOf(d).slice(1)}]}

Shots:`;
  return head + '\n' + shots.map(s => `shot${String(s.index).padStart(2, '0')}.jpg = shot ${s.index}, ${s.start.toFixed(2)}s–${s.end.toFixed(2)}s, frame times ${s.sheetTimes.join(', ')}, motion dx=${s.motion.dx} dy=${s.motion.dy}`).join('\n');
}
```
