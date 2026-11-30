# 크레딧 / 라이선스

| 항목 | 작가 | 라이선스 | 출처 |
|---|---|---|---|
| 캐릭터·몬스터·무기·던전 타일 (src/assets/0x72) | 0x72 (Robert) | CC0 1.0 (출처 표기 불필요, 상업 이용 가능) | https://0x72.itch.io/dungeontileset-ii |
| 실외 맵 타일·소품, 배경음악 10곡 (src/assets/na, src/assets/music) | Pixel-boy & AAA — Ninja Adventure | CC0 1.0 | https://pixel-boy.itch.io/ninja-adventure-asset-pack · https://github.com/pixel-boy/NinjaAdventure |
| 보스 18종 (src/assets/bosses), 펫 16종 (src/assets/pets), 추가 무기 외형 (src/assets/weapons, 0x72 무기 재배색 포함), 도트 알림음 (res/raw/dot_alert.wav, src/assets/sfx) | Pixel-boy & AAA — Ninja Adventure | CC0 1.0 | https://pixel-boy.itch.io/ninja-adventure-asset-pack |
| 이끼 동굴·용암 지대 타일 (src/assets/cave, Ninja Adventure 타일을 동굴 색으로 재배색) | Pixel-boy & AAA — Ninja Adventure | CC0 1.0 | https://pixel-boy.itch.io/ninja-adventure-asset-pack |
| 동굴 맵 타일 — 얼음 동굴·공허의 회랑 (src/assets/dcss) | Dungeon Crawl Stone Soup tile artists (crawl/tiles, Oct-5-2010 release) | CC0 1.0 | https://github.com/crawl/tiles |
| 도트 한글 글꼴 Galmuri (src/assets/fonts) | 이민서 (quiple) | SIL OFL 1.1 (글꼴 단독 판매만 금지) | https://github.com/quiple/galmuri |
| 지도 | OpenStreetMap contributors | ODbL (지도 위 출처 표기 필수, 자동 표시됨) | https://www.openstreetmap.org/copyright |
| 지도 라이브러리 Leaflet | Volodymyr Agafonkin | BSD-2 | https://leafletjs.com |

※ 출시 규모가 커지면 OSM 공식 타일 서버 대신 상용 타일(MapTiler, Stadia 등)이나 카카오/네이버 지도로 바꾸는 걸 권장 (OSM 타일 사용 정책).

효과음은 외부 파일 없이 Web Audio로 직접 합성 (src/audio.js). 알림음 android/app/src/main/res/raw/pixel_beep.wav 도 코드로 생성.
