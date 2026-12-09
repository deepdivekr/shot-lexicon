# 샷 사전 (Shot Lexicon)

영상(60초 이하)을 올리면 구간마다 카메라 무브·전환·샷 크기·앵글·구도·조명·모션그래픽의 **이름**을 붙여 주고, 그 이름을 퀴즈로 익히게 하는 브라우저 앱.

- 왼쪽: 영상과 분류별 타임라인. 오른쪽: 기법 구간 카드(그 구간 반복 재생, 뜻, 근거, 복사용 프롬프트, 원본 예시 링크).
- 영상은 브라우저 밖으로 나가지 않는다. 컷·페이드·디졸브는 브라우저가 직접 찾고, 나머지는 사용자가 고른 AI가 장면 이미지(3×2 콘택트시트)를 보고 붙인다.

## AI 연결 3가지
| 방식 | 할 일 | 비용 |
|---|---|---|
| **내 구독 (로컬 브리지, 기본)** | 아래 한 줄 실행 → 터미널의 6자리 코드를 앱에 입력 | Claude Code 또는 Codex 구독 한도 |
| API 키 | Claude·OpenAI·Gemini 키 입력 | 키 주인 종량제 |
| 수동 | 장면 이미지+프롬프트를 ChatGPT·Claude 앱에 붙여넣고 답 JSON을 다시 붙여넣기 | 구독 |

### 로컬 브리지
`claude`(Claude Code) 또는 `codex` CLI가 설치·로그인돼 있어야 한다. Node 18+, 의존성 없음.

```bash
node bridge/shot-lexicon-bridge.mjs --origin https://<앱 주소>
```

- `127.0.0.1:8787`에서만 듣는다. `--origin`으로 허용한 주소와 페어링 코드가 둘 다 맞아야 응답한다.
- 장면 이미지는 임시 폴더에 잠깐 저장했다가 분석이 끝나면 지운다. CLI에는 읽기 도구만 준다(Claude: `--tools Read`, Codex: `--sandbox read-only`).
- Chrome이 "로컬 네트워크 접근"을 물으면 허용한다.

## 로컬 실행
```bash
python3 -m http.server -d app 8765
```

## 사전
`scripts/build-vocab.mjs`가 `vocab-src/`를 합쳐 `app/vocab-data.js`를 만든다. 출처와 라이선스:
- motion-prompt (MIT) — https://github.com/showheyohtaki/motion-prompt
- omniailab-ai-director (MIT) — https://github.com/tomatoparkdao/omniailab-ai-director
- seedance-2-5-video-director (MIT) — https://github.com/liyue-aigc/seedance-2-5-video-director
- core — 이 프로젝트에서 직접 쓴 기본 영화 문법

라이선스 사본은 `vocab-src/LICENSE-*`. 뜻과 한국어 이름은 원문을 옮기지 않고 새로 썼다.
