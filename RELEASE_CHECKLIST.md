# 출시(배포) 전 확인 사항

- [ ] **푸시 웹훅 비밀값 바꾸기**: Supabase → Edge Functions → Secrets의 `HOOK_SECRET`을 새 값으로 바꾸고, Database Webhooks 3개(push_raid_invite / push_raid_start / push_friend)의 `x-hook-secret` 헤더도 같은 값으로 바꾸기 (지금 값은 대화에 노출된 예시 값)
- [ ] 구글 OAuth 브랜딩에 로고 올리고 인증 받기 (supabase.co 주소 대신 앱 이름 표시)
- [ ] 출시용 서명 키(릴리스 키스토어) 만들기 — 지금은 디버그 고정 키
- [ ] 패키지/버전 이름, 개인정보처리방침 최신화 (친구·레이드·푸시 항목 추가)
- [ ] 디버그 버튼·디버그 탭 숨기기

## 출시 전 문구·임시 기능 확인
- [ ] 앱 안에 "출시 후에는 ~ 가능", "출시 버전에서는 ~" 같은 문구가 남아 있지 않은지 확인 (`grep -rn "출시" src/`)
- [ ] 광고 자리(`src/ads.js`)를 실제 AdMob 보상형 광고로 교체 (지금은 5초 안내 화면)
- [ ] 💎 실제 결제(구글 결제) 연결 후, 보석 안내 문구에 구매 방법 추가 여부 결정

## 보안 (출시 직전)
- [ ] **GitHub 저장소 비공개로 전환** (Settings → General → Danger Zone → Change visibility → Private).
      Claude 접근은 GitHub 앱 권한으로 계속 가능. 비공개면 릴리스 APK 링크는 GitHub 로그인한 상태에서만 받아짐.
- [ ] **출시용 서명 키** 새로 만들기 (테스트용 `fixed-debug.keystore`·비밀번호 `android` 는 출시에 쓰지 말 것).
      키 파일·비밀번호는 GitHub Secrets에만. 키 잃어버리면 업데이트 불가 → 따로 안전하게 백업.
- [ ] CI 출시 빌드에서 `VITE_DEBUG_TOOLS` 빼기 → 🛠 디버그 탭(치트 버튼) 숨김.
- [ ] 출시 빌드는 `assembleRelease` + `minifyEnabled true` (안드로이드 코드 축소·난독화), 웹뷰 디버깅 꺼짐 확인.
- [ ] 자바스크립트 난독화 켜기 (vite 빌드에 javascript-obfuscator 같은 플러그인). 오류 추적이 어려워지니 기능 확정 후에.
- [ ] HOOK_SECRET 교체 (Edge Function Secret + 웹훅 3개의 x-hook-secret 헤더).
- [ ] 결제 붙일 때: 구글 플레이 영수증 검증은 **서버 함수(service role)** 에서만 하고 거기서 💎 지급
      (`gem_grant` 는 앱에서 결제 지급을 못 하게 막혀 있음 → iap 전용 서버 함수 새로 만들기).
- [ ] GitHub Secrets의 `KAKAO_REST_KEY` 는 이제 앱 빌드에 안 쓰임 (장소 검색은 Supabase `places` 함수 경유). 지워도 됨.

## 보안 (이미 해둔 것 — 2026-12-04)
- 💎(유료 재화) 잔액은 서버(`wallets`)에만. 앱은 `gem_grant`/`gem_spend` 함수로만 바꿈. 상자·챌린지·환생 지급은 서버가 금액·횟수 검사.
- 프로필은 나·친구·같은 레이드만 보임. 친구 코드 검색은 `find_profile_by_code` 함수로.
- 친구 요청 바꿔치기·레이드 다른 방으로 옮기기·레이드 종류 조작·기여 시간 부풀리기 막음 (`security.sql`).
- push 함수: HOOK_SECRET이 없거나 틀리면 거절.
- 앱 백업(allowBackup) 꺼서 로그인 토큰·저장 데이터를 adb 백업으로 못 빼감.
- 초대 페이지(Firebase Hosting)에 보안 헤더.
