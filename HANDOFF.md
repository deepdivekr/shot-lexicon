# HANDOFF — 샷 사전

## 지금 (12-10)
- v1 프로토타입 `app/` 완성: 빌드 없는 정적 앱 (`index.html`, `app.js`, `detect.js`, `providers.js`, `vocab.js`, `demo/`).
- 실행: `python3 -m http.server -d app 8765` → http://localhost:8765
- 확인한 것 (헤드리스 Chromium): 데모 로드 → 컷 2·디졸브·페이드 인/아웃 정확히 감지, 카드 10개, 카드 클릭 시 구간 반복, 퀴즈, 수동 모드 붙여넣기(사전에 없는 id는 버림), 콘솔 에러 0.
- 확인 못 한 것: 실제 API 키로 Claude·OpenAI·Gemini 호출 (키 없음). OpenAI·Gemini 기본 모델명은 추정값이라 화면에서 바꿀 수 있게 둠.

## 다음
- 실제 키로 한 번씩 호출해 보기 (Claude는 `output_config.format` + `fallbacks: "default"` 사용).
- 데모 영상을 진짜 카메라 무브(오르빗·돌리 등)가 보이는 자작 클립으로 교체 — 지금은 ffmpeg 합성 패턴.
- Enter 프로젝트로 옮기기: CSP 메타가 Enter 주입 스크립트를 막는지 확인, `proj publish`.
- v1.1 로컬 구독 브리지.
