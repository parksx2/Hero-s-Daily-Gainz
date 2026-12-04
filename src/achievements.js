// 업적 목록. 업적마다 진행도(현재 값)와 목표, 보상 골드, 칭호가 있음.
// hidden: true 는 얻기 전까지 '???' 로 보이는 숨은 업적 (진행도는 플래그 0/1)
import { RAIDS, SPORTS, EXERCISES, BOSS_DEX, MOB_NAMES, SHOP, MAX_LV } from './data.js';

const allEx = () => Object.entries(EXERCISES).flatMap(([sp, list]) => list.map((n) => `${sp}:${n}`));
export const TOTAL_EX = allEx().length;
const days = (s) => Object.keys(s.days || {}).filter((k) => Object.keys(s.days[k].sp || {}).length).length;
const st = (s, k) => s.stats?.[k] || 0;
const flag = (s, k) => (s.ach?.flags?.[k] ? 1 : 0);
const dexBoss = (s) => Object.keys(s.dex?.bosses || {}).length;
const dexMob = (s) => Object.keys(s.dex?.mobs || {}).filter((k) => MOB_NAMES[k]).length;
const owned = (s, kind) => (s.inv?.owned || []).filter((id) => SHOP.find((x) => x.id === id)?.kind === kind).length;
// 아이템 묶음 (꾸미기만, 물약 제외)
const COS_ALL = SHOP.filter((x) => x.kind !== 'potion');
const isSword = (x) => x.kind === 'weapon' && x.for === 'melee' && /검|카타나|도$|레이피어/.test(x.name);
const isBlunt = (x) => x.kind === 'weapon' && x.for === 'melee' && !isSword(x);
const COS_SWORD = SHOP.filter(isSword), COS_BLUNT = SHOP.filter(isBlunt);
const COS_BOW = SHOP.filter((x) => x.kind === 'weapon' && x.for === 'arrow');
const COS_STAFF = SHOP.filter((x) => x.kind === 'weapon' && x.for === 'magic');
const COS_AURA = SHOP.filter((x) => x.kind === 'aura'), COS_TRAIL = SHOP.filter((x) => x.kind === 'trail');
const COS_HEART = SHOP.filter((x) => x.hearts);
const ownedOf = (s, pred) => (s.inv?.owned || []).filter((id) => { const x = SHOP.find((y) => y.id === id); return x && x.kind !== 'potion' && pred(x); }).length;
const dietKept = (s) => Object.values(s.diet?.log || {}).filter((v) => v === 'kept').length;
// 가장 길게 이어진 '운동한 날' 연속 일수
export function bestDayRun(s) {
  const idx = Object.keys(s.days || {}).filter((k) => Object.keys(s.days[k].sp || {}).length)
    .map((k) => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); }).sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const i of idx) { run = prev != null && i === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = i; }
  return best;
}

// tier별로 같은 계열 업적을 한 번에 만드는 도우미
function ladder(base, name, unit, goals, fn, titles, golds, cat, desc) {
  return goals.map((g, i) => ({ id: `${base}_${g}`, cat, name: `${name} ${i + 1}단계`, desc: desc(g), goal: g, fn, title: titles[i], gold: golds[i], unit }));
}

export const ACH = [
  // ── 꾸준함: 운동한 날 (기간별) ──
  ...ladder('days', '꾸준함', '일', [1, 7, 30, 100, 200, 365, 500, 1000], days,
    ['첫 발걸음', '일주일 용사', '한 달의 기적', '백일장군', '이백일 수련생', '1년의 전설', '오백일 장인', '천일의 신화'],
    [10, 20, 50, 150, 250, 500, 700, 1500], '꾸준함', (g) => `운동한 날 ${g}일`),
  ...ladder('run', '연속 출석', '일', [3, 7, 14, 30, 60], bestDayRun,
    ['작심삼일 극복', '7일 불꽃', '2주 개근', '30일 무쇠', '60일 강철'], [15, 40, 80, 200, 400], '꾸준함', (g) => `${g}일 연속 운동`),
  ...ladder('week', '주간 연속', '주', [1, 4, 12, 26, 52], (s) => s.streak?.best || 0,
    ['약속 지킴이', '한 달 약속', '석 달 약속', '반년 약속', '1년 약속'], [10, 50, 150, 300, 800], '꾸준함', (g) => `주간 목표 ${g}주 연속 달성`),
  // ── 운동량 ──
  ...ladder('sets', '세트', '세트', [1, 100, 500, 1000, 5000], (s) => st(s, 'sets'),
    ['첫 세트', '백 세트', '오백 세트', '천 세트', '세트 기계'], [5, 30, 100, 200, 800], '운동량', (g) => `세트 누적 ${g}개`),
  ...ladder('vol', '총 볼륨', 't', [10, 100, 1000], (s) => Math.floor(st(s, 'volume') / 1000),
    ['10톤 장사', '100톤 거인', '1000톤 아틀라스'], [50, 200, 1000], '운동량', (g) => `들어 올린 무게(무게×횟수) 합계 ${g}톤`),
  ...ladder('km', '달린 거리', 'km', [10, 50, 100, 500, 1000], (s) => Math.floor(st(s, 'runKm')),
    ['10km 러너', '50km 러너', '100km 질주자', '500km 방랑자', '지구 반의 반 바퀴'], [30, 80, 150, 500, 1000], '운동량', (g) => `러닝 누적 ${g}km`),
  ...ladder('swim', '헤엄친 거리', 'km', [1, 10, 100], (s) => Math.floor(st(s, 'swimM') / 1000),
    ['물개', '돌고래', '바다의 왕'], [30, 150, 800], '운동량', (g) => `수영 누적 ${g}km`),
  ...ladder('pr', '최고 기록 경신', '번', [1, 10, 50, 100], (s) => st(s, 'prs'),
    ['한계 돌파', '기록 사냥꾼', '기록 파괴자', '살아있는 기록'], [20, 60, 200, 500], '운동량', (g) => `개인 최고 기록 ${g}번 경신`),
  // ── 보스 · 사냥 ──
  ...ladder('boss', '보스 처치', '마리', [1, 10, 50, 100, 300], (s) => st(s, 'bossClears'),
    ['보스 사냥꾼', '보스 학살자', '보스의 악몽', '보스 킬러', '재앙의 끝'], [30, 100, 300, 600, 1500], '보스·사냥', (g) => `보스 ${g}마리 처치`),
  ...ladder('bossh', '보스와 보낸 시간', '시간', [10, 100], (s) => Math.floor(st(s, 'bossMinutes') / 60),
    ['10시간 전투', '100시간 전쟁'], [100, 600], '보스·사냥', (g) => `보스 도전 누적 ${g}시간`),
  ...ladder('kill', '사냥', '마리', [1000, 10000], (s) => st(s, 'kills'), ['몬스터 청소부', '학살자'], [50, 300], '보스·사냥', (g) => `몬스터 ${g}마리 처치`),
  ...ladder('elite', '엘리트 사냥', '마리', [100, 1000], (s) => st(s, 'eliteKills'), ['엘리트 사냥꾼', '엘리트 킬러'], [50, 300], '보스·사냥', (g) => `엘리트 몬스터 ${g}마리 처치`),
  { id: 'dex_boss_5', cat: '도감', name: '보스 도감 1단계', desc: '보스 5종 처치', goal: 5, fn: dexBoss, title: '보스 수집가', gold: 100, unit: '종' },
  { id: 'dex_boss_all', cat: '도감', name: '보스 도감 완성', desc: `보스 ${BOSS_DEX.length}종 모두 처치`, goal: BOSS_DEX.length, fn: dexBoss, title: '모든 보스의 천적', gold: 1000, unit: '종' },
  { id: 'dex_mob_all', cat: '도감', name: '몬스터 도감 완성', desc: `몬스터 ${Object.keys(MOB_NAMES).length}종 모두 사냥`, goal: Object.keys(MOB_NAMES).length, fn: dexMob, title: '몬스터 박사', gold: 300, unit: '종' },
  // ── 성장 ──
  ...ladder('lv', '레벨', '', [10, 30, 50, 100], (s) => s.lv + (s.rebirths || 0) * MAX_LV, ['견습 모험가', '숙련 모험가', '베테랑', '정점'], [20, 60, 150, 500], '성장', (g) => `레벨 ${g} 도달 (환생 포함 누적)`),
  ...ladder('rb', '환생', '번', [1, 3, 5, 10], (s) => s.rebirths || 0, ['다시 태어난 자', '윤회의 용사', '오환생자', '영원회귀'], [200, 500, 1000, 3000], '성장', (g) => `환생 ${g}번`),
  { id: 'adv3', cat: '성장', name: '최종 전직', desc: '최종 전직 달성', goal: 3, fn: (s) => Math.max(s.tier, s.rebirths ? 3 : 0), title: '전설의 직업', gold: 300, unit: '단계' },
  // ── 생활 ──
  ...ladder('diet', '식단 지킴', '일', [7, 30, 100], dietKept, ['식단 새싹', '식단 장인', '식단의 신'], [30, 120, 400], '생활', (g) => `식단 지킨 날 ${g}일`),
  ...ladder('att', '출석', '번', [10, 100], (s) => st(s, 'attends'), ['출석 도장', '출석 마스터'], [20, 150], '생활', (g) => `장소 출석 ${g}번`),
  { id: 'allsport', cat: '생활', name: '팔방미인', desc: `${Object.keys(SPORTS).length}개 종목을 모두 해보기`, goal: Object.keys(SPORTS).length, fn: (s) => new Set(Object.values(s.days || {}).flatMap((d) => Object.keys(d.sp || {}))).size, title: '팔방미인', gold: 200, unit: '종목' },
  { id: 'hc_link', cat: '생활', name: '연결된 몸', desc: '헬스 커넥트 연결', goal: 1, fn: (s) => (s.hc?.on ? 1 : 0), title: '데이터 전사', gold: 30, unit: '' },
  ...ladder('heart', '유산소 하트', '개', [10, 100, 500], (s) => st(s, 'heartsEarned'), ['심장 박동', '심폐 지구력', '강철 심장'], [20, 100, 400], '생활', (g) => `헬스 커넥트 유산소로 하트 ${g}개 모으기`),
  // ── 수집 ──
  { id: 'buy1', cat: '수집', name: '첫 쇼핑', desc: '상점에서 처음 사기', goal: 1, fn: (s) => st(s, 'bought'), title: '손님', gold: 10, unit: '번' },
  { id: 'pets4', cat: '수집', name: '펫 친구들', desc: '펫 4마리 모으기', goal: 4, fn: (s) => owned(s, 'pet'), title: '펫 집사', gold: 100, unit: '마리' },
  { id: 'pets_all', cat: '수집', name: '동물원장', desc: `펫 ${SHOP.filter((x) => x.kind === 'pet').length}마리 모두 모으기`, goal: SHOP.filter((x) => x.kind === 'pet').length, fn: (s) => owned(s, 'pet'), title: '동물원장', gold: 1000, unit: '마리' },
  { id: 'cos15', cat: '수집', name: '패셔니스타', desc: '외형(무기·오라·발자국) 15개 모으기', goal: 15, fn: (s) => owned(s, 'weapon') + owned(s, 'aura') + owned(s, 'trail'), title: '패셔니스타', gold: 150, unit: '개' },
  { id: 'drop5', cat: '수집', name: '상자 사냥꾼', desc: '보스 상자에서 외형 5개 얻기', goal: 5, fn: (s) => st(s, 'drops'), title: '행운아', gold: 150, unit: '개' },
  // ── 아이템 수집 ──
  ...ladder('coll', '수집광', '개', [10, 30, 60, COS_ALL.length], (s) => ownedOf(s, () => true),
    ['수집 입문', '수집광', '컬렉터', '박물관장'], [50, 150, 400, 2000], '수집', (g) => `꾸미기 아이템 ${g}개 모으기`),
  { id: 'coll_sword', cat: '수집', name: '검성의 무기고', desc: `검 ${COS_SWORD.length}자루 모두 모으기`, goal: COS_SWORD.length, fn: (s) => ownedOf(s, isSword), title: '검 수집가', gold: 600, unit: '자루' },
  { id: 'coll_blunt', cat: '수집', name: '무식하게 세게', desc: `도끼·망치·창 등 ${COS_BLUNT.length}개 모두 모으기`, goal: COS_BLUNT.length, fn: (s) => ownedOf(s, isBlunt), title: '중장비 애호가', gold: 400, unit: '개' },
  { id: 'coll_bow', cat: '수집', name: '명궁의 화살통', desc: `활 ${COS_BOW.length}개 모두 모으기`, goal: COS_BOW.length, fn: (s) => ownedOf(s, (x) => x.kind === 'weapon' && x.for === 'arrow'), title: '명궁', gold: 500, unit: '개' },
  { id: 'coll_staff', cat: '수집', name: '대마법사의 서재', desc: `지팡이·마법서 ${COS_STAFF.length}개 모두 모으기`, goal: COS_STAFF.length, fn: (s) => ownedOf(s, (x) => x.kind === 'weapon' && x.for === 'magic'), title: '대마법사', gold: 500, unit: '개' },
  { id: 'coll_aura', cat: '수집', name: '오라 소믈리에', desc: `오라 ${COS_AURA.length}개 모두 모으기`, goal: COS_AURA.length, fn: (s) => owned(s, 'aura'), title: '빛의 수집가', gold: 1000, unit: '개' },
  { id: 'coll_trail', cat: '수집', name: '발자국 장인', desc: `발자국 ${COS_TRAIL.length}개 모두 모으기`, goal: COS_TRAIL.length, fn: (s) => owned(s, 'trail'), title: '발자취의 전설', gold: 600, unit: '개' },
  { id: 'coll_gem', cat: '수집', name: '보석함', desc: '💎 보석 아이템 5개 모으기', goal: 5, fn: (s) => ownedOf(s, (x) => x.gems), title: '보석 수집가', gold: 300, unit: '개' },
  { id: 'coll_heart', cat: '수집', name: '유산소 컬렉터', desc: `💗 유산소 아이템 ${COS_HEART.length}개 모두 모으기`, goal: COS_HEART.length, fn: (s) => ownedOf(s, (x) => x.hearts), title: '심장이 뛴다', gold: 800, unit: '개' },
  ...ladder('chest', '상자깡', '개', [1, 50, 200], (s) => st(s, 'chests'), ['첫 상자', '상자깡 장인', '상자의 신'], [10, 150, 500], '수집', (g) => `보물상자 ${g}개 열기`),
  { id: 'chest_legend', cat: '수집', name: '전설을 연 자', desc: '전설 상자 열기', goal: 1, fn: (s) => st(s, 'chest_legend'), title: '전설의 손', gold: 300, unit: '개' },
  ...ladder('chal', '득근 챌린지', '번', [1, 5, 20], (s) => st(s, 'ch_success'), ['챌린저', '약속의 용사', '의지의 화신'], [50, 300, 1000], '꾸준함', (g) => `득근 챌린지 ${g}번 성공`),
  { id: 'rich', cat: '수집', name: '부자', desc: '골드 3000 모으기 (한 번에 보유)', goal: 3000, fn: (s) => st(s, 'maxGold'), title: '부자', gold: 0, unit: 'G' },
  // ── 섭렵 (미친 업적) ──
  { id: 'ex_try_all', cat: '섭렵', name: '운동 백과사전', desc: '모든 종목의 모든 운동을 한 번씩 해보기', goal: TOTAL_EX, fn: (s) => allEx().filter((k) => s.exDays?.[k]).length, title: '운동 백과사전', gold: 500, unit: '개' },
  { id: 'ex_master_all', cat: '섭렵', name: '만능 운동왕', desc: '모든 종목의 모든 운동을 각각 30일 이상 하기 (사실상 불가능)', goal: TOTAL_EX, fn: (s) => allEx().filter((k) => (s.exDays?.[k] || 0) >= 30).length, title: '만능 운동왕', gold: 5000, unit: '개', crazy: true },
  { id: 'legend', cat: '섭렵', name: '살아있는 신화', desc: '운동한 날 1000일 + 환생 10번 + 보스 도감 완성', goal: 3, fn: (s) => (days(s) >= 1000) + ((s.rebirths || 0) >= 10) + (dexBoss(s) >= BOSS_DEX.length), title: '살아있는 신화', gold: 10000, unit: '개', crazy: true },

  // ── 경기 (테니스·배드민턴 승패) ──
  ...ladder('win', '승리', '승', [1, 10, 50, 100], (s) => st(s, 'wins'),
    ['첫 승리', '10승 용사', '50승 고수', '100승 챔피언'], [10, 40, 120, 300], '경기', (g) => `경기 ${g}승`),
  ...ladder('wstreak', '연승', '연승', [3, 5, 10], (s) => st(s, 'bestWinStreak'),
    ['3연승', '5연승 질주', '10연승 무적'], [20, 60, 200], '경기', (g) => `${g}연승 (경기 결과 연속 승리)`),
  ...ladder('match', '경기 수', '경기', [10, 50, 200], (s) => st(s, 'matches'),
    ['코트 입문', '코트의 단골', '코트의 주인'], [15, 60, 200], '경기', (g) => `경기 ${g}번`),
  ...ladder('flawless', '무패의 날', '일', [1, 5], (s) => st(s, 'flawlessDays'),
    ['무패 행진', '무패의 전설'], [30, 120], '경기', (g) => `하루 3경기 이상 전승한 날 ${g}일`),
  // ── 친구·레이드 ──
  ...ladder('friend', '친구', '명', [1, 3, 10], (s) => st(s, 'friends'),
    ['첫 친구', '우정의 파티', '인싸 용사'], [10, 30, 100], '레이드', (g) => `친구 ${g}명 맺기`),
  ...ladder('raid', '레이드 토벌', '번', [1, 5, 20], (s) => st(s, 'raidClears'),
    ['레이드 입문', '레이드 베테랑', '레이드 영웅'], [50, 150, 500], '레이드', (g) => `레이드 보스 ${g}번 토벌`),
  ...ladder('mvp', '레이드 MVP', '번', [1, 10], (s) => st(s, 'raidMvp'), ['레이드 MVP', '레이드의 에이스'], [30, 200], '레이드', (g) => `레이드에서 가장 오래 버틴 MVP ${g}번`),
  { id: 'dex_raid_all', cat: '도감', name: '레이드 도감 완성', desc: `레이드 보스 ${RAIDS.length}종 모두 토벌`, goal: RAIDS.length, fn: (s) => Object.keys(s.dex?.raids || {}).length, title: '레이드 정복자', gold: 500, unit: '종' },
  // ── 숙련: 보스마다 5번 / 레이드 보스마다 3번 ──
  ...BOSS_DEX.map((b) => ({ id: `m_${b.id}`, cat: '숙련', name: `${b.name} 숙련`, desc: `「${b.name}」 5번 처치`, goal: 5, fn: (s) => s.dex?.bosses?.[b.id]?.kills || 0, title: `${b.name} 사냥꾼`, gold: 30, unit: '번' })),
  ...RAIDS.map((r) => ({ id: `m_${r.id}`, cat: '숙련', name: `${r.name} 숙련`, desc: `레이드 「${r.name}」 3번 토벌`, goal: 3, fn: (s) => s.dex?.raids?.[r.id]?.kills || 0, title: `${r.name} 토벌대`, gold: 150, unit: '번' })),
  // ── 숨은 업적 ──
  ...[
    ['raid4', '완전체 파티', '4명이 함께 레이드 토벌', '완전체 파티'],
    ['raid120', '용사 중의 용사', '120분 레이드(고대 황룡) 토벌', '황룡 사냥꾼'],
    ['raid_dead', '레이드의 이슬', '레이드에서 쓰러지기', '레이드의 이슬'],
    ['raid_solo', '무모한 용사', '레이드에 혼자 들어가서 쓰러지기', '무모한 용사'],
    ['winless', '오늘은 배우는 날', '하루 3경기 이상 모두 지기', '패배는 성장의 어머니'],
    ['comeback', '역전의 명수', '첫 세트를 지고 경기를 이기기', '역전의 명수'],
    ['deuce', '듀스의 신', '듀스 접전(21점 이후 2점 차, 테니스 7-6) 세트가 있는 경기 기록', '듀스의 신'],
    ['impatient', '성급한 근육', '휴식 1분 이상으로 맞춰두고, 휴식을 다 채우기 전에 3세트 연속 시작', '참을성 제로'],
    ['shopaholic', '쇼핑 중독', '10초 안에 상점을 10번 이상 누르기', '쇼핑 중독자'],
    ['dawn', '새벽의 전사', '새벽 4~6시에 세트 기록', '새벽의 전사'],
    ['owl', '올빼미', '자정~새벽 3시에 세트 기록', '올빼미'],
    ['xmas', '크리스마스의 기적', '12월 25일에 운동', '산타의 근육'],
    ['newyear', '새해 첫 땀', '1월 1일에 운동', '새해 첫 땀'],
    ['friday', '불금 쇠질', '금요일 밤 9시 이후에 세트 기록', '불금의 전사'],
    ['onefocus', '한 우물', '하루에 같은 운동 20세트', '외골수'],
    ['setmachine', '인간 기계', '하루에 50세트', '인간 기계'],
    ['fullmarathon', '하루 풀코스', '하루에 러닝 42km 이상 기록', '마라토너'],
    ['fisher', '낚시왕', '낚싯대를 들고 보스 처치', '강태공'],
    ['phoenix', '불사조', '부활 5번', '불사조'],
    ['fallen', '추락하는 영웅', '쓰러진 채로 레벨이 떨어지기', '추락한 영웅'],
    ['volmax', '볼륨 최대로!', '배경음악과 효과음을 둘 다 최대로 올리기', '볼륨 최대로!'],
    ['fickle', '나도 내 마음을 모르겠어', '10초 안에 볼륨을 10번 바꾸기', '변덕쟁이'],
    ['voidwalker', '공허를 걷는 자', '공허의 회랑에 10번 들어가기', '공허를 걷는 자'],
    ['spender', '탕진잼', '하루에 1000G 이상 쓰기', '큰손'],
    ['miser', '짠돌이', '아무것도 안 사고 골드 1000 모으기', '짠돌이'],
    ['rainbowrun', '무지개 질주', '무지개 발자국을 달고 러닝 보스 처치', '무지개 러너'],
    ['lightning', '번개 세트', '세트 시작 후 3~5초 만에 완료', '번개손'],
    ['weekall', '개근상', '한 주(일~토) 7일 모두 운동', '개근상'],
    ['bossweek', '보스 러시', '7일 연속 보스 처치', '보스 러시'],
    ['pr3', '폭주 기관차', '하루에 최고 기록 3번 경신', '폭주 기관차'],
    ['potion10', '물약 중독', '물약 10개 마시기', '물약 중독'],
  ].map(([k, name, desc, title]) => ({ id: `h_${k}`, flag: k, cat: '숨은 업적', hidden: true, name, desc, goal: 1, fn: (s) => flag(s, k), title, gold: 50, unit: '' })),
];
export const achById = (id) => ACH.find((a) => a.id === id);
export const ACH_CATS = ['꾸준함', '운동량', '경기', '레이드', '보스·사냥', '도감', '숙련', '성장', '생활', '수집', '섭렵', '숨은 업적'];
