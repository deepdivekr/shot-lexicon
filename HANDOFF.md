# HANDOFF — 샷 사전

## 지금 (12-10)
- v1 프로토타입 `app/` 완성: 빌드 없는 정적 앱 (`index.html`, `app.js`, `detect.js`, `providers.js`, `vocab.js`, `demo/`).
- 실행: `python3 -m http.server -d app 8765` → http://localhost:8765
- 확인한 것 (헤드리스 Chromium): 데모 로드 → 컷 2·디졸브·페이드 인/아웃 정확히 감지, 카드 10개, 카드 클릭 시 구간 반복, 퀴즈, 수동 모드 붙여넣기(사전에 없는 id는 버림), 콘솔 에러 0.
- 확인 못 한 것: 실제 API 키로 Claude·OpenAI·Gemini 호출 (키 없음). OpenAI·Gemini 기본 모델명은 추정값이라 화면에서 바꿀 수 있게 둠.

## 12-10 오후 (주인 정정 반영)
- 로컬 브리지 `bridge/shot-lexicon-bridge.mjs` 추가, 앱 기본 연결로. Claude Code(sonnet 13초)·Codex(24초)로 데모 4샷 실제 분석 확인.
- 사전 65 → 695개: core 65 + motion-prompt 231(한국어 이름 새로 씀) + omniailab·seedance 399. `node scripts/build-vocab.mjs`로 재생성.
- AI 후보에서 앱이 직접 찾는 전환(컷·페이드·디졸브)의 동의어는 뺌.
- 미확인: API 키 3사 실제 호출. 큰 영상(40샷)에서 브리지 소요 시간.

- 디자인 다시 잡음(taste-skill 시스템 차용): 무채색 바탕, Plex Sans KR, 편집기식 타임라인(빨간 재생 헤드), 빈 화면 업로드 안내, 모바일 정리. 스크린샷 `screenshot.png`·`screenshot-mobile.png`.

- 12-10 디자인 퇴짜 → Codex 시안 3종 `design/comps/`(A 다크 그레이딩 스위트, B 라이트 필름스쿨 워크북, C 컬렉션 도감). 주인 선택 대기. 선택 후 영어 UI로 구현.

## 다음
- 실제 키로 한 번씩 호출해 보기 (Claude는 `output_config.format` + `fallbacks: "default"` 사용).
- 데모 영상을 진짜 카메라 무브(오르빗·돌리 등)가 보이는 자작 클립으로 교체 — 지금은 ffmpeg 합성 패턴.
- Enter 프로젝트로 옮기기: CSP 메타가 Enter 주입 스크립트를 막는지 확인, `proj publish`.
- v1.1 로컬 구독 브리지.

## 2026-12-10 — English studio + live reveal + quiz overlay + 3D collection (implemented)
- `app/app.js` rewritten for the new English markup: as the video plays, timeline bars pop in at their start and grow to their end (`.pop`/`.growing`, spark label); overlapping terms in one lane stack into sub-rows. Cards enter as they're revealed. "Reveal as it plays" off = show all.
- Quiz (`Quiz me`): your clip loops the segment, 4 options pop in over the viewer, 20 s ring, right answer = collect. Keys 1–4.
- `app/collection.js`: three.js ring per lane tab; collected plates lit with a frame from your clip (IndexedDB), locked plates show their number. Drag/arrows/click to focus.
- Demo: `demo.json` now carries authored `cuts` (local detection misses the 4.5 s / 12.2 s cuts on this dark clip — detect.js thresholds still to tune).
- Test: scratchpad `pw/v2.mjs` (headless, no console errors). Known: Playwright's native click on "Mark as learned" right after selecting a card can miss (smooth scroll); JS click works.
- Next: Enter deploy, bridge on GitHub, detect.js tuning.

## 2026-12-10 실제 분석 품질 검증 (진행 중)
- varkas(60s)를 실제 브리지(Claude Code, 코드 453149)로 분석 중. 스크립트: 세션 scratchpad `pw/real.mjs`, 결과: scratchpad `real/`(shotNN.jpg 시트, prompt*.txt, reply-*.json, cache.json, run.log).
- 다시 돌리기: 브리지 `node bridge/shot-lexicon-bridge.mjs --code 453149` + `python3 -m http.server -d app 8765 --bind 127.0.0.1` 후 `node real.mjs`.

## 모델 비교 (12-10, varkas 32샷, 브리지와 같은 호출)
- 실제 분석 2차는 Opus 5.5였다(브리지가 `--setting-sources project`라 개인 설정의 Sonnet이 안 먹음).
- 샷 크기 Opus와 일치: Fable 24/32, Sonnet 22/32, Haiku 13/32. 앵글: 28 / 30 / 20.
- 어긋난 곳은 Fable·Sonnet은 대부분 경계(FS↔MS, EWS↔WS)였다. Haiku는 명백한 오답(붓는 장면 Insert를 MS로, OTS 홀을 MS로)이 있고 기법을 샷당 2.2개만 붙였다(Opus 4.4).
- CLI가 보고한 API 환산 금액(영상 1개, Claude Code 기본 지시문 포함): Fable $2.05, Sonnet $0.49, Haiku $0.04.
- 결론: 공개용 기본은 Sonnet. 결과 파일: scratchpad cmp/ (임시).
- 보강(같은 날): 크기 칸은 크기 8개, 앵글 칸은 카메라 높이 7개만 남기고 판단 기준 문장을 붙였다(투샷·OTS·뒷모습 등은 일반 기법으로). 출처 레포 고유 용어에는 한 줄 뜻을 붙였다. J컷·L컷은 AI에 묻지 않는다.
  - 모델 간 크기 일치: Opus–Sonnet 22→25, Sonnet–Haiku 14→23, Opus–Haiku 13→19 (32샷 중).
  - 남은 오답: 무릎에서 잘린 사람을 FS로 보는 경우(#9 Sonnet·Haiku). 지시문이 길어져 Sonnet 영상 1개 $0.49→$0.64.

## 12-10 밤 — 설계서, AI 후보 정리
- `docs/SPEC.md`: 최신판 설계서(구조·사전·감지·지시문·브리지·화면·저장·실측·남은 일·Enter 단계 지시).
- 출처 레포가 지어낸 이름 49개(`AI_SKIP`)를 AI 후보에서 뺌. 사전·컬렉션에는 남음. 지시문 34.0k→30.1k자. 실제 모델 재실행은 안 함.
- `vocab-src/en-meanings.json`(빌드 입력) 커밋.
- GitHub 공개 리포: https://github.com/deepdivekr/shot-lexicon (main). 주인이 빈 리포를 만들고 푸시. 이후 커밋은 주인이 말할 때 푸시.

## 12-12 예시 채우기 (우리가 만들어 Enter로 넘김)
- 12-15 주인: "깃헙에 올린 것 중에 미완성 테이크라서 버린 것들이 잔뜩 … 최종버전 기준으로 깔끔한 컷만 다시" → 예시는 **완성본에 실제로 들어간 구간만** 쓴다.
  - 완성본: VARKAS `edit/varkas_v71_60s_nowm.mp4`(구간은 cuts.json timeline trim 그대로), 관우 트레일러 업로드본 v15, 수엄칠군 `video_s1/씬1_관_최종_1204.mp4`, 경계의 이방인 `S01/final/S01.mp4`·`S02/final/SHOT_2_1.mp4`.
  - `scripts/examples/finals.py`가 테이크 파일들을 완성본과 프레임 대조(상관 0.9 넘는 초)해 쓰인 구간을 `used.json`에 적는다. `cut.py`는 그 구간 밖이면 멈춘다.
  - 클립은 2초, 완성본이 더 짧게 썼으면 그 길이(최소 1초). 가로 폭 640 / 세로 360x640.
- 결과 39개 `examples/video/<용어id>.mp4` + `examples/examples.json`(Enter 형식) + `examples/review.html`.
- 다시 만들기(리포 루트에서, 영상 폴더 기본값 ../studio/deliverables, ../Sino/영국): `python3 scripts/examples/finals.py /tmp/used.json` → `python3 scripts/examples/match.py <vocab.json> /tmp/used.json /tmp/hits.json`(후보) → 눈으로 확인 후 `scripts/examples/picks.json`([테이크, 설명, 시작 초, 길이]) → `python3 scripts/examples/cut.py /tmp/used.json`.
- 완성본 기준으로 뺀 것: whip-pan·natural-wipe(그 순간을 완성본이 건너뜀), hit-stop(완성본 1-4c는 멈춤 없는 take02), follow·fs·rising-into-frame(1-4c2·1-4c3·1-1은 완성본에 없음), eye-level(1-5i는 완성본에서 잘라 냄), shallow-dof(물 테이크 미사용), birds-eye·mcu(완성본 컷에서 화면이 맞지 않음). 예전에 화면과 달라 뺀 것: chiaroscuro(삼국), crane, firelight-flicker, flickering-light, top-lighting, blowing-dust, motion-blur, zoom-in/out.
- 남은 빈 용어 425개(모션 갈래 mp 231개 제외): 감독 스타일 74·필름 스톡 18은 글 카드(12-12 주인), 코드 데모 대상 333개.

## 12-15 도메인
- shotguide.pickdive.app: Cloudflare(pickdive.app)에 CNAME `shotguide` → `8ecc7fa8db0549eb961947d4d3b1b011.pages.dev`, DNS only(Enter 안내대로 프록시 끔). 전파 확인(1.1.1.1·8.8.8.8). Enter 도메인 설정 ⋯ → Refresh로 확인해야 연결·HTTPS 인증서가 붙는다(확인 전에는 403).

## 12-16 Octen 검색으로 예시·출처 채우기
- 주인: "octen.ai의 웹서치 및 이미지 서치를 적극적으로 활용해서 빼곡하게 … 이미 채워져있는 샘플도 틀렸는지 확인" (Octen 파트너십 캠페인, X 포스트 초안 마감 12-16 13:00 CET).
- 용어 목록은 배포 사이트 JS에서 뽑은 726개(`scripts/octen/terms.json`; 로컬 vocab-data.js는 695개라 다름).
- 웹 검색 726개: 뜻이 틀린 용어 0, 확인 불가 151(감독 스타일·장면 레시피처럼 웹 정의가 없는 것 위주) → `examples/def-check.json`. 출처 572개 → `examples/sources.json`.
- 이미지 검색: 정지 화면 갈래 478개 → 1차(용어 이름) 136개 선택, 2차(뜻 문장으로 검색) 82개 선택 → 라이선스 확인 후 212장 `examples/image/`, `examples/images.json`(credit·license·source). 필름 스톡 3장은 규칙대로 뺐다. 갤러리 `examples/images.html`.
- 집계: 영상 39 + 이미지만 198 = 실제 예시 237개, 나머지 489개는 데모/글(카메라 무브·전환·모션그래픽 움직임·감독 스타일·장면).
- 사이트 반영: Enter 코드는 이 리포가 아니다. 머지 후 `docs/ENTER_OCTEN.md` 지시문을 Enter 채팅에 붙여 넣어야 들어간다.
- 다시 돌리기(리포 루트, 키는 `~/.config/octen/key`, 원본 응답은 gitignore된 `octen-raw/`):
  `python3 scripts/octen/octen.py web` → `octen.py img <ids>` → `octen.py img2 <ids>` → (후보판 검토, `octen-raw/review/picks*_*.json`) → `python3 scripts/octen/finalize.py`
- Commons는 연속 요청에 429를 준다. finalize는 4초 간격·1개씩, 이미 받은 것은 건너뛴다.

## 12-16 중복 용어·이상한 이미지 정리
- 중복 용어 A(22개, 남는 짝으로 합침)+필름 스톡 C(9개) 삭제 목록: `examples/removed.json`. B(31개, 비슷한 짝)는 주인 보류.
- 이미지 212 → 161장: 도해·그래프·용어와 안 맞는 사진 47장 + 지운 용어 이미지 제거, spot-color 이미지는 single-accent-color로 옮김.
- Enter 반영: `docs/ENTER_PRUNE.md` 지시문 붙여넣기 필요(726 → 695 용어, 영상 39·이미지만 148).

- 12-16 추가: 한 용어에 예시 하나. 여러 용어에 걸린 같은 영상 클립은 제일 맞는 용어 하나에만(39→25), 영상·이미지 둘 다 있던 용어는 하나만 남김(이미지 155장). 목록 `examples/removed.json`의 removed_videos.
- 12-16 추가2: B(비슷한 짝 31개)도 삭제 → 용어 664. 약한 이미지 14장 더 제거 → 영상 23·이미지 138.
