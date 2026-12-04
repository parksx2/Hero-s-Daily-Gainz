# iOS(아이폰) 버전 만들 때 할 일 (지금은 안드로이드 우선)

앱 화면·게임 로직(미션·목표·레이드·💎 서버 지갑)은 웹 코드라 그대로 씀. 폰 기능과 닿는 부분만:

| 부분 | iOS에서 할 일 | 크기 |
|---|---|---|
| 운동 기록 연동 | 헬스 커넥트 → 애플 건강(HealthKit) 플러그인. health.js를 "증명된 운동 기록" 어댑터로 유지하고 HealthKit 구현만 추가 | 중 |
| 백그라운드 위치 | 같은 플러그인(iOS 지원). Info.plist 위치 권한 문구(항상 허용), 심사 설명 | 소~중 |
| 결제 | 애플 인앱결제 필수. App Store 영수증 검증 서버 함수 추가 → 같은 💎 지급 경로(service role) | 중 |
| 로그인 | 카카오·구글 쓰면 Sign in with Apple 필수 (Supabase Apple provider) | 소 |
| 푸시 | Firebase에 APNs 키 등록, iOS 앱 추가 | 소 |
| 초대 링크 | 유니버설 링크: hosting에 apple-app-site-association | 소 |
| 카카오 공유 | Info.plist URL 스킴, LSApplicationQueriesSchemes | 소 |
| 홈 위젯 | Swift WidgetKit로 새로 (생략 가능) | 대 |
| 광고 | AdMob iOS + ATT(추적 허용) 팝업 | 소 |
| 소리 | 무음 스위치 켜면 웹오디오 무음 (정상, 안내만) | - |

기타: 애플 개발자 계정(연 $99), 맥 또는 GitHub Actions macOS 빌드(비공개 저장소는 분당 10배 차감).

설계 원칙(지금부터 지킬 것)
- 미션·목표의 기록 출처는 "헬스 커넥트"가 아니라 "증명된 운동 기록(health 어댑터)"으로 추상화.
- 결제는 "스토어 영수증 검증 → gem_ledger(reason='iap')" 구조로, 구글/애플이 같은 자리로 들어오게.
