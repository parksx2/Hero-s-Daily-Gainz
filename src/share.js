// 레이드 초대 보내기: 카카오톡 공유 / 다른 앱으로 공유 / 링크 복사
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { getKeys, INVITE_PAGE, INVITE_IMAGE } from './config.js';

// 카카오 JavaScript SDK (카카오톡 공유). 카카오 로그인 여부와 상관없이 폰에 카카오톡만 있으면 돼요
const SDK = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.2/kakao.min.js';
const SRI = 'sha384-zt/G7/KfaRQ9dT/QIkS0ujMtzouJqzuSJcXVQu50x0rl/+mD1dc70AeOejVbMD9E';
let loading = null;
function loadKakao() {
  if (window.Kakao?.Share) return Promise.resolve(window.Kakao);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SDK; s.integrity = SRI; s.crossOrigin = 'anonymous';
    s.onload = () => resolve(window.Kakao);
    s.onerror = () => { loading = null; reject(new Error('카카오 SDK를 불러오지 못했어요 (인터넷 연결 확인)')); };
    document.head.append(s);
  });
  return loading;
}

export const inviteLink = (raid) => `${INVITE_PAGE}?r=${raid.id}&t=${raid.invite_token}`;
const inviteText = (raid, name, host) => `⚔ ${host || '친구'}님이 「${name}」 레이드(${raid.minutes}분 · ${raid.need}명)에 초대했어요! 함께 무찔러요`;

export async function shareKakao(raid, name, host) {
  const key = getKeys().kakaoJsKey;
  if (!key) throw new Error('카카오 JavaScript 키가 없어요');
  const Kakao = await loadKakao();
  if (!Kakao.isInitialized()) Kakao.init(key);
  const url = inviteLink(raid);
  await Kakao.Share.sendDefault({
    objectType: 'feed',
    content: {
      title: `⚔ 레이드 초대장 · ${name}`,
      description: `${host || '친구'}님이 함께할 용사를 찾고 있어요! ${raid.minutes}분 · ${raid.need}명`,
      imageUrl: INVITE_IMAGE,
      link: { mobileWebUrl: url, webUrl: url },
    },
    buttons: [{ title: '레이드 참가하기', link: { mobileWebUrl: url, webUrl: url } }],
  });
}

export async function shareOther(raid, name, host) {
  const url = inviteLink(raid);
  const text = inviteText(raid, name, host);
  if (Capacitor.isNativePlatform()) return Share.share({ title: '레이드 초대장', text, url, dialogTitle: '레이드 초대 보내기' });
  if (navigator.share) return navigator.share({ title: '레이드 초대장', text, url });
  return copyLink(raid, name, host);
}

export async function copyLink(raid, name, host) {
  const text = `${inviteText(raid, name, host)}\n${inviteLink(raid)}`;
  await navigator.clipboard.writeText(text);
}
