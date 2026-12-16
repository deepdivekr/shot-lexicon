# Enter 지시문 — Octen 검색으로 찾은 예시 이미지와 출처 (12-16)

Octen Web Search로 726개 용어의 뜻을 하나씩 확인했고, Octen Image Search로 자유 이용 이미지(Wikimedia Commons, Unsplash, Pexels, Pixabay)를 찾아 눈으로 골랐습니다. 이 지시문은 그 결과를 Enter 프로젝트에 넣는 단계입니다.

- 파일 원본: GitHub `deepdivekr/shot-lexicon`(main)
  - `examples/image/<용어 id>.jpg` — 예시 이미지
  - `examples/images.json` — 이미지마다 `src, w, h, look, credit, license, source`
  - `examples/sources.json` — 용어마다 뜻을 확인한 출처 `{url, title}`
- 다시 만드는 법: `scripts/octen/`(README는 HANDOFF "12-16 Octen" 절)

## 1단계 — 이미지 예시 넣기

```
GitHub 레포 deepdivekr/shot-lexicon(main)의 examples/image/ 폴더 전체와 examples/images.json을 프로젝트의 public/examples/img/ 와 데이터 폴더로 복사해 주세요(외부에서 실시간으로 불러오지 않습니다).

images.json 형식: { "<용어 id>": { "kind": "image", "src": "examples/image/<id>.jpg", "w": 960, "h": 640, "look": "...", "credit": "...", "license": "...", "source": "<원본 페이지 URL>" } }

- 지금 예시 데이터에 kind "image"를 더해 주세요. 경로는 복사한 위치에 맞춰 바꿉니다.
- 예시 순서: 영상(video)이 있으면 영상이 먼저, 그다음 이미지, 그다음 코드 데모. 영상과 이미지가 둘 다 있는 용어는 넘겨 보기로 둘 다 보여 줍니다.
- 카드 썸네일: 영상이 없고 이미지가 있는 용어는 이 이미지를 썸네일로 씁니다(지금의 반복 동작 그림 대신).
- 상세 화면: 이미지 아래에 look 한 줄, 그 아래 작은 글씨로 credit과 "Source" 링크(source URL, 새 탭). 라이선스 문구를 지우거나 줄이지 마세요. CC BY / CC BY-SA 이미지는 이 표기가 사용 조건입니다.
- 사이트 하단 Credits에 "Example images: Wikimedia Commons, Unsplash, Pexels, Pixabay contributors (licences shown per image). Found with Octen Image Search." 한 줄을 넣어 주세요.
- 이미지 파일을 자르거나 색을 바꾸지 말고 object-fit: contain 으로 보여 주세요(도해가 잘리면 뜻이 안 보입니다).
```

## 2단계 — 뜻의 출처 링크

```
examples/sources.json을 데이터 폴더로 복사해 주세요. 형식: { "<용어 id>": { "url": "...", "title": "..." } }
- 용어 상세 화면의 뜻 아래에 "Checked against: <title>" 링크를 작은 글씨로 둡니다(새 탭).
- 출처가 없는 용어는 아무것도 표시하지 않습니다.
```

## 3단계 — 확인

```
- 예시가 있는 용어 수를 video / image / demo / 없음으로 나눠 숫자로 알려 주세요.
- 이미지 3개(도해 하나, 사진 하나, CC BY-SA 하나)의 상세 화면 스크린샷을 주세요.
```
