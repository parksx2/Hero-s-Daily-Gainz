# 득근 퀘스트 (1차 버전)

운동하면 도트 캐릭터가 자라는 안드로이드 앱. 웹 기술(Vite) + Capacitor로 만들어서 나중에 iOS(하이브리드)로도 그대로 확장 가능.

## 실행
```bash
npm install
npm run dev            # 브라우저에서 미리보기 (휴대폰도 같은 와이파이면 접속 가능)
```

## 폰에 설치 (Android Studio 없이)
main 브랜치에 코드가 올라가면 GitHub Actions가 자동으로 APK를 빌드해요.
1. 저장소의 **Releases → "최신 테스트 빌드"** 에서 `dukgeun-quest-debug.apk` 다운로드 (폰 브라우저로 바로 가능)
2. 설치 시 "출처를 알 수 없는 앱 허용"
- 빌드 진행 상황: 저장소의 **Actions** 탭
- 수동 재빌드: Actions → "Android APK 빌드" → Run workflow

## 안드로이드 APK 만들기 (직접 빌드)
1. Android Studio 설치
2. `npm run android:sync` (웹 빌드 → android 폴더로 복사)
3. `npm run android:open` → Android Studio에서 ▶ Run (실기기 USB 연결) 또는 Build > Build APK
- 위치 권한(ACCESS_FINE/COARSE_LOCATION)은 이미 AndroidManifest에 들어 있음
- 패키지명: `capacitor.config.json`의 `appId` (현재 com.example.fitquest → 출시 전 변경)

## 폴더 구조
- `src/data.js` — **밸런스 숫자 전부 여기** (경험치, 보상, 전직 레벨, 체력 감소, 운동 종목, 직업/무기, 몬스터)
- `src/store.js` — 저장, 레벨업, 미션/목표 처리, 체력·사망·부활 규칙
- `src/field.js` — 자동사냥 필드(캔버스)
- `src/game.js` — 메인 화면(HUD, 미션/목표/캐릭터/설정 탭)
- `src/onboarding.js` — 첫 실행(운동 선택 → 내 운동량 → 목표 → 장소 → 캐릭터)
- `src/placePicker.js`, `src/geo.js` — 무료 지도(OpenStreetMap), 장소 검색, GPS 출석 판정
- `src/assets/` — 이미지·글꼴

## 현재 규칙 (data.js에서 변경)
| 항목 | 값 |
|---|---|
| 장소 출석 (GPS 150m + 오차 보정) | +10XP, +5G, 체력 +10 |
| 평소 운동 완료 (양심 버튼) | +40XP, +10G, 체력 +30 |
| 목표 달성 (양심 버튼) | +100XP (=40×2.5), +50G, 체력 +50 |
| 몬스터 처치 / 보스 | +1XP / +3XP |
| 레벨업 필요 XP | 20 + 6L + 0.25L² (Lv1→2: 26, Lv19→20: 224, Lv99→100: 3,064) |
| 전직 | Lv20 1차, Lv60 2차, Lv100 최종 |
| 목표 잠금 | 새 목표 설정 후 7일간 변경·달성 불가 |
| 체력 감소 | 유예일(= ⌈7 ÷ 주간 총 운동 횟수⌉ + 1) 넘게 운동 기록 없으면 하루 -20 |
| 사망 | 체력 0 → 경험치 획득 불가(골드는 획득), 100G로 부활(체력 50) |

## 이미지 교체 방법
`src/data.js`의 `CLASSES`에서 `body`(몸 스프라이트 이름)와 `weapons`(단계별 무기)만 바꾸면 됨.
단계별로 몸 자체가 다른 에셋을 구하면 `body`를 배열로 바꾸고 `field.js`/`atlas.js`의 `heroCanvas`에서 `body[tier]`를 쓰도록 수정.

## 나중에 할 것 (메모)
- 친구/파트너 최대 4명 초대 (파티)
- 단계별 외형이 완전히 다른 캐릭터 에셋으로 교체
- 데이터 클라우드 백업 (지금은 기기 내 저장)
