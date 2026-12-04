// 닉네임 검사: 한 번 정하면 못 바꿈 → 처음 정할 때 꼼꼼히 거른다
// - 한글(완성형)·영문·숫자·띄어쓰기만 (자모 단독·이모지·특수문자·보이지 않는 문자 금지 → 화면·코드 깨짐 방지)
// - 욕설·성적인 말(한글/영어, 띄어쓰기·숫자 섞어 우회한 것 포함), 운영자 사칭, 코드 예약어 금지
// 서버(supabase/nickname.sql)도 같은 규칙으로 한 번 더 막음 — 목록을 고치면 둘 다 고칠 것
export const NICK_MIN = 2, NICK_MAX = 10;
export const NICK_CHANGE_GEMS = 100; // 닉네임 변경권 가격 (서버 supabase/nickname.sql 의 값과 같게)

// 붙여 쓴 형태(띄어쓰기·숫자·밑줄 제거)에 포함되면 금지
const BAN_KO = [
  // 욕설
  '시발', '씨발', '씨바', '씨빨', '시빨', '씨팔', '시팔', '쓰발', '쒸발', '슈발', '십발', '씹', '좆', '좃', '존나', '졸라', '존내',
  '병신', '븅신', '빙신', '병쉰', '등신', '개새', '개색', '개세끼', '개쉐', '새끼', '새기', '섀끼', '쌔끼', '미친놈', '미친년', '미친새',
  '지랄', '염병', '옘병', '썅', '쌍년', '쌍놈', '썅년', '개년', '개놈', '니미', '느금', '니애미', '느그애미', '애미', '애비', '에미', '엠창', '앰창',
  '닥쳐', '꺼져', '뒤져', '뒈져', '뒤질', '디져', '죽어라', '죽여', '호로새', '호로자식', '후레자식', '상놈', '잡놈', '똘추', '찐따', '장애새', '정신병',
  // 혐오·비하
  '한남충', '김치녀', '된장녀', '메갈', '일베', '틀딱', '급식충', '맘충', '흑형', '깜둥', '쪽바리', '짱깨',
  // 성적인 말
  '섹스', '쎅스', '섹쓰', '보지', '자지', '보짓', '자짓', '젖꼭', '젖탱', '꼴려', '꼴릿', '발기', '사정해', '자위', '딸딸', '딸치',
  '야동', '야설', '강간', '성폭', '윤간', '몰카', '몸캠', '조건만남', '조건녀', '성매매', '매춘', '창녀', '창놈', '걸레', '빠구리', '떡치', '노콘', '질싸', '입싸',
  '오나홀', '딜도', '음란', '변태', '항문', '애널', '페니스', '펠라',
  // 운영자·공식 사칭
  '관리자', '운영자', '운영진', '운영팀', '개발자', '개발팀', '공식', '어드민', '고객센터', '고객지원', '시스템', '공지사항', '지엠', '마스터관리', '득근중운영',
];
const BAN_EN = [
  'fuck', 'fuk', 'fck', 'phuck', 'shit', 'bitch', 'btch', 'cunt', 'dick', 'pussy', 'penis', 'vagina', 'boob', 'tits', 'nipple',
  'whore', 'slut', 'rapist', 'nigger', 'nigga', 'faggot', 'bastard', 'asshole', 'dumbass', 'jackass', 'motherf', 'wanker', 'twat',
  'porn', 'p0rn', 'nude', 'naked', 'horny', 'milf', 'hentai', 'dildo', 'blowjob', 'handjob', 'orgasm', 'cumshot', 'creampie', 'xxx', 'sex', 'sexy',
  'pedophile', 'incest', 'retard', 'nazi', 'hitler', 'kkk',
  // 사칭
  'admin', 'administrator', 'operator', 'official', 'system', 'support', 'staff', 'moderator', 'developer', 'heroesdaily', 'dailygainz',
];
// 짧아서 다른 단어에 섞이기 쉬운 것: 닉네임의 영어 낱말(띄어쓰기로 나뉜 조각) 하나가 이것과 '똑같을' 때만 금지
const BAN_EN_WORD = ['ass', 'cum', 'fag', 'tit', 'cock', 'rape', 'anal', 'pedo', 'gm', 'dev', 'mod', 'root', 'null', 'undefined', 'nan', 'true', 'false', 'none', 'script', 'select', 'drop', 'delete', 'insert', 'eval'];

// 숫자로 바꿔 쓴 영어 되돌리기 (f4ck, s3x, sh1t …)
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };
const squash = (s) => s.toLowerCase().replace(/[\s_]/g, '');

// 문제 없으면 null, 있으면 사용자에게 보여줄 이유
export function nickError(raw) {
  const nick = String(raw ?? '');
  const t = nick.trim();
  const n = Array.from(t).length;
  if (!t) return '닉네임을 적어주세요';
  if (n < NICK_MIN) return `닉네임은 ${NICK_MIN}자 이상이어야 해요`;
  if (n > NICK_MAX) return `닉네임은 ${NICK_MAX}자까지예요`;
  if (!/^[가-힣a-zA-Z0-9 ]+$/.test(t)) return '한글·영어·숫자·띄어쓰기만 쓸 수 있어요 (자음·모음만, 특수문자, 이모지는 안 돼요)';
  if (/ {2,}/.test(t)) return '띄어쓰기는 한 칸씩만 쓸 수 있어요';
  if (/^[0-9 ]+$/.test(t)) return '숫자만으로는 만들 수 없어요';
  const flat = squash(t);
  const ko = flat.replace(/[0-9a-z]/g, '');                         // 한글만 이어 붙인 것 (시1발, 시 발 → 시발)
  const en = flat.replace(/[^0-9a-z]/g, '');                        // 영어·숫자만
  const enLeet = en.replace(/[0-9]/g, (d) => LEET[d] || '');        // 숫자 → 글자
  const enOnly = en.replace(/[0-9]/g, '');
  if (BAN_KO.some((w) => ko.includes(w) || flat.includes(w))) return '쓸 수 없는 말이 들어 있어요';
  if (BAN_EN.some((w) => en.includes(w) || enLeet.includes(w) || enOnly.includes(w))) return '쓸 수 없는 말이 들어 있어요';
  const words = t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).flatMap((w) => [w, w.replace(/[0-9]/g, (d) => LEET[d] || '')]);
  if (words.some((w) => BAN_EN_WORD.includes(w)) || BAN_EN_WORD.includes(enLeet) || BAN_EN_WORD.includes(enOnly)) return '쓸 수 없는 말이 들어 있어요';
  return null;
}
export const cleanNick = (s) => String(s ?? '').trim().replace(/ {2,}/g, ' ');
