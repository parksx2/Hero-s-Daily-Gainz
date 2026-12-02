// 외부 서비스 키. 비워두면 무료 OpenStreetMap을 사용합니다.
// 앱 안 설정 > 디버그 화면에서 입력한 키가 있으면 그 값이 우선합니다.
//
// 카카오 키 발급: https://developers.kakao.com → 내 애플리케이션 → 앱 생성
//  - REST API 키: 장소 검색(헬스장/수영장 이름·주변 검색)에 사용
//  - JavaScript 키: 카카오 지도 표시에 사용
//    → 앱 키 > JavaScript 키 > JavaScript SDK 도메인에 https://localhost 등록 (안드로이드 앱 내부 주소)
//  - 카카오맵 API 사용 설정(활성화) 필요
// 키는 코드에 적지 않고 빌드할 때 환경변수(GitHub Actions Secrets)로 주입합니다.
//   KAKAO_REST_KEY → VITE_KAKAO_REST_KEY, KAKAO_JS_KEY → VITE_KAKAO_JS_KEY
export const CONFIG = {
  kakaoRestKey: import.meta.env.VITE_KAKAO_REST_KEY || '',
  kakaoJsKey: import.meta.env.VITE_KAKAO_JS_KEY || '',
};

export function getKeys() {
  let local = {};
  try { local = JSON.parse(localStorage.getItem('fitquest.keys') || '{}'); } catch {}
  return {
    kakaoRestKey: local.kakaoRestKey || CONFIG.kakaoRestKey,
    kakaoJsKey: local.kakaoJsKey || CONFIG.kakaoJsKey,
  };
}
export function setKeys(k) {
  try { localStorage.setItem('fitquest.keys', JSON.stringify(k)); } catch {}
}

// 레이드 초대 링크가 여는 웹 페이지 (GitHub Pages의 docs/raid.html)
export const INVITE_PAGE = 'https://parksx2.github.io/Hero-s-Daily-Gainz/raid.html';
export const INVITE_IMAGE = 'https://parksx2.github.io/Hero-s-Daily-Gainz/logo.png';
