# 출시(배포) 전 확인 사항

- [ ] **푸시 웹훅 비밀값 바꾸기**: Supabase → Edge Functions → Secrets의 `HOOK_SECRET`을 새 값으로 바꾸고, Database Webhooks 3개(push_raid_invite / push_raid_start / push_friend)의 `x-hook-secret` 헤더도 같은 값으로 바꾸기 (지금 값은 대화에 노출된 예시 값)
- [ ] 구글 OAuth 브랜딩에 로고 올리고 인증 받기 (supabase.co 주소 대신 앱 이름 표시)
- [ ] 출시용 서명 키(릴리스 키스토어) 만들기 — 지금은 디버그 고정 키
- [ ] 패키지/버전 이름, 개인정보처리방침 최신화 (친구·레이드·푸시 항목 추가)
- [ ] 디버그 버튼·디버그 탭 숨기기
