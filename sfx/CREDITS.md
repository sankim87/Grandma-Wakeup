# 효과음 출처와 라이선스

게임에 넣은 녹음 파일의 출처를 파일마다 적어요. 새 파일을 넣으면 이 표에 한 줄을 더해요.

| 폴더·파일 | 출처 | 작가 | 라이선스 | 바꾼 점 |
| :--- | :--- | :--- | :--- | :--- |
| `kenney/*.mp3` (69개) | [Impact Sounds 1.0](https://kenney.nl/assets/impact-sounds) | Kenney (www.kenney.nl) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 원본 ogg 130개 중 23종 × 변형 3개를 골라 모노 64 kbps mp3로 바꿨어요 |

- `kenney/License.txt`는 원본 묶음의 라이선스 파일을 그대로 옮긴 거예요.
- CC0는 출처 표시 의무가 없어요. 그래도 고마움을 담아 적어 둬요.
- 받은 경로: 원본 묶음을 그대로 옮겨 둔 공개 저장소 `series-ai/jam-ready-assets`의 `kenney-impact-sounds/audio/Audio/`예요. 라이선스 파일 내용이 kenney.nl 원본과 같아요(제작일 2019-12-19).

## 재질과 녹음 짝

재질마다 약·중·강 세 단계 녹음을 써요. 충돌 속도가 1.6 m/s보다 느리면 약, 3.6 m/s보다 느리면 중, 그보다 빠르면 강이에요.

| 재질 | 쓰는 소품 | 약 | 중 | 강 |
| :--- | :--- | :--- | :--- | :--- |
| 흙 마당 | 바닥 | footstep_grass | impactSoft_medium | impactSoft_heavy |
| 돌 | 댓돌, 돌담 | footstep_concrete | impactMining | impactMining |
| 나무 | 평상, 장작, 감나무, 호족반 | impactWood_light | impactWood_medium | impactWood_heavy |
| 고무 | 고무신 | impactSoft_medium | impactPunch_medium | impactPunch_heavy |
| 고무 다라이 | 다라이 | impactGeneric_light | impactPunch_medium | impactPunch_heavy |
| 양은 | 도시락 | impactTin_medium | impactTin_medium | impactMetal_light |
| 놋쇠 | 놋주발 | impactBell_heavy (높게) | impactBell_heavy | impactBell_heavy |
| 옹기 | 장독 | impactPlate_light | impactPlate_medium | impactPlate_heavy |
| 쇠 | 선풍기, 확성기, 뻥튀기 | impactMetal_light | impactMetal_medium | impactMetal_heavy |
| 플라스틱 | 밥솥 | impactGeneric_light | impactPlank_medium | impactPlank_medium |
| 천 | 몸빼 | footstep_carpet | footstep_carpet | impactSoft_medium |
| 유리·사기 | 깨질 때 | impactGlass_medium | impactGlass_heavy | impactGlass_heavy |
