# Enter 지시문: 중복 용어 62개 삭제 + 이미지 정리 (12-16)

`docs/ENTER_OCTEN.md`의 1·2단계를 아직 안 붙였다면 그것부터 붙인 뒤 이 지시문을 붙인다(최신 main의 images.json·sources.json을 다시 복사하게 되어 있다).

```
GitHub 레포 deepdivekr/shot-lexicon(main)의 examples/removed.json을 읽어 주세요.

1) removed_terms에 있는 용어 62개를 사전 데이터에서 지워 주세요(카드·검색·퀴즈·카테고리 개수 모두에서).
   - merged_into가 있는 53개는 같은 기법이거나 거의 같은 기법입니다. 지운 용어의 영어·한글 이름을 남는 용어(merged_into)의 "다른 이름" 한 줄로 붙여, 검색하면 남는 용어가 나오게 해 주세요.
   - merged_into가 null인 9개는 필름 스톡 정리입니다. 그냥 지웁니다.
   - 지운 용어로 들어오는 주소(링크)는 남는 용어로, 필름 스톡은 색(color) 목록으로 보내 주세요.
2) examples/images.json과 examples/image/ 폴더를 main의 최신본으로 다시 복사해 주세요(이전 212장 → 138장). removed_images에 있는 73장은 프로젝트에서 지우고, 그 용어는 원래 코드 데모로 돌아갑니다. single-accent-color는 새 이미지가 들어왔습니다.
3) examples/examples.json(영상 예시)도 최신본으로 바꿔 주세요. removed_videos에 있는 16개 용어는 영상 예시를 지웁니다. 같은 클립이 여러 용어에 중복으로 걸려 있던 것을 가장 잘 맞는 용어 하나에만 남겼습니다. 이제 한 용어에는 예시가 하나(영상 또는 이미지)만 있습니다.
4) examples/sources.json도 최신본으로 다시 복사해 주세요.
5) 확인: 전체 용어 수(726 → 664), 예시 종류별 개수(video / image / demo)를 알려 주세요. 영상 23, 이미지 138, 둘 다 있는 용어 0이 나와야 합니다.
```
