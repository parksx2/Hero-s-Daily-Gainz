// ─────────────────────────────────────────────────────────────
//  게임 밸런스 & 콘텐츠 데이터 (숫자는 여기서만 조정하면 됨)
// ─────────────────────────────────────────────────────────────

export const REWARD = {
  attend: { xp: 10, gold: 5, hp: 10 },       // 장소 GPS 출석
  workout: { xp: 40, gold: 10, hp: 30 },     // 평소 운동량 수행 (기준 미션)
  goalMultiplier: 2.5,                        // 목표 달성 = 기준 미션 × 2.5
  goalGold: 50,
  goalHp: 50,
  eliteGold: 3,                               // 엘리트 몬스터 처치 골드
  mobGoldChance: 0.05,                        // 일반 몬스터는 5% 확률로만 1골드 (XP는 killXp() 참고)
};

// ── 사냥: 몬스터는 골드만, 경험치는 '오늘의 사냥 임무'(N마리 → 보상 받기)로 ─────────
export const HUNT_MISSION = { kills: 20, xp: 20 }; // 하루 한 번 (= 평소 운동의 절반)
export function killXp(lv, elite) {    // 레벨이 오를수록 강한 몬스터 → 처치 XP 소폭 증가
  const base = 1 + Math.floor(lv / 15); // Lv1~14:1, 15~29:2, 30~44:3 … Lv100:7
  return elite ? base * 3 : base;
}
export function monsterHp(lv, elite) { // 몬스터 체력: 레벨에 비례
  const hp = Math.round(4 + lv * 0.9);
  return elite ? hp * 4 : hp;
}
export function heroDamage(lv, tier, classMult) { // 캐릭터 공격력: 레벨·전직에 비례 (보통 3~4대에 처치)
  return (1.3 + lv * 0.27) * classMult * (1 + tier * 0.25);
}
export const MAP_CHANGE_METERS = 250;  // 이만큼 이동하면 다음 맵
export const MAP_CHANGE_KILLS = 25;    // 또는 이만큼 처치하면 다음 맵
export const SKILL_EVERY = 5;          // 5번 공격마다 스킬 발동

// ── 보스 도전 (운동 시간 타이머) ─────────────────────────────
export const BOSS = {
  durations: [30, 45, 60, 90, 120],     // 선택 가능한 시간(분)
  minMinutes: 10,                       // 최소 인정 시간
  xpPerMin: 1,                          // 장소 안에서 보낸 1분당 XP
  clearBonus: 0.5,                      // 설정 시간의 90% 이상 채우면 +50% (보스 처치)
  goldMax: 100,                         // 보스 골드: 120분 = 100G, 시간에 비례 (최대 100G)
  goldFullMin: 120,
  hp: 30,
  outsideAlertSec: 60,                  // 이 시간 이상 장소를 벗어나 있으면 알림
  autoLeaveMin: 5,                      // 장소를 이만큼 계속 벗어나 있으면 자동 정산
  autoIdleMin: 10,                      // 러닝: 이만큼 안 움직이면 자동 정산
  remindEveryMin: 10,                   // 이탈 상태가 계속되면 반복 알림 간격
  // 러닝처럼 장소가 없는 종목: 시간 또는 거리 목표로 보스와 싸움
  moveDurations: [20, 30, 45, 60, 90],  // 시간 목표(분)
  moveKm: [3, 5, 7, 10, 21],            // 거리 목표(km)
  maxKmh: 25,                           // 이보다 빠른 구간은 차·자전거로 보고 거리에서 뺌
  stopKmh: 1.5,                         // 이보다 느리면 멈춘 걸로 봄
  pauseGraceSec: 180,                   // 신호 대기 등 3분까지 멈춘 건 시간에 포함
  maxAccM: 35,                          // 정확도가 이보다 나쁜 위치는 거리 계산에서 뺌
};
export const bossGold = (min) => Math.min(BOSS.goldMax, Math.round((min * BOSS.goldMax) / BOSS.goldFullMin));
export const GOAL_XP = Math.round(REWARD.workout.xp * REWARD.goalMultiplier); // 100

export const GOAL_LOCK_DAYS = 7;       // 목표 설정 후 변경/달성 불가 기간
export const ATTEND_RADIUS_M = 50;     // 출석·보스 인정 반경
export const GPS_TOLERANCE_M = 20;    // GPS 오차 보정 (최대 이만큼 더 허용)
export const HP_MAX = 100;
export const HP_DECAY_PER_DAY = 20;    // 유예 기간이 지난 뒤 하루마다 감소
export const REVIVE_COST = 100;        // 부활 비용(골드)
export const REVIVE_HP = 50;
export const START_GOLD = 50;

export const JOB_LEVELS = [1, 20, 60, 100]; // 기본, 1차, 2차, 최종 전직

// 레벨 L → L+1 에 필요한 경험치 (레벨이 오를수록 증가)
// 기준: 주 4회 · 1시간 운동(+매일 접속)이면 Lv.20 ≈ 2.5주, Lv.60 ≈ 4.5달, Lv.100 ≈ 1년
export function xpToNext(lv) {
  return Math.round(30 + 8.5 * lv);
}

// ── 전직 비용: 골드 + 💗(유산소) + 💎(보석) ──
// 단계마다 구성이 달라요: 1차는 골드 위주, 2차는 💗 비중↑, 최종은 💎 비중↑
export const JOB_COST = [null,
  { gold: 1000, hearts: 10, gems: 10 },
  { gold: 5000, hearts: 60, gems: 60 },
  { gold: 15000, hearts: 200, gems: 200 },
];
// 직업마다 비율이 달라요: 전사는 골드, 궁수는 💗, 마법사는 💎를 더 많이 (도적은 고르게)
export const JOB_COST_RATIO = {
  warrior: { gold: 1.3, hearts: 0.8, gems: 0.9 },
  archer: { gold: 0.9, hearts: 1.5, gems: 0.8 },
  mage: { gold: 0.9, hearts: 0.8, gems: 1.4 },
  rogue: { gold: 1.1, hearts: 1.0, gems: 1.0 },
};
export function jobCost(cls, tier) {
  const b = JOB_COST[tier]; if (!b) return null;
  const r = JOB_COST_RATIO[cls] || JOB_COST_RATIO.rogue;
  const round = (v, step) => Math.round(v / step) * step;
  return { gold: round(b.gold * r.gold, 50), hearts: Math.max(1, Math.round(b.hearts * r.hearts)), gems: Math.max(1, Math.round(b.gems * r.gems)) };
}

// 주간 운동 빈도 → 체력이 줄기 시작하기까지 유예일
export function graceDays(totalFreq) {
  const f = Math.max(1, Math.min(7, totalFreq));
  return Math.ceil(7 / f) + 1;
}

// ── 오늘 미션(헬스 외 운동): 하루 운동 시간 목표 · 타이머 기록 보상 비율 ──
export const DAILY_MIN = { swim: 30, run: 20, tennis: 40, badminton: 40 };
export const dailyMinFor = (sport) => DAILY_MIN[sport] || 30;
export const TIMER_FACTOR = 0.2; // 시작/끝 타이머만으로 채우면 보상 20% (헬스 커넥트·GPS·장소 출석은 100%)

// ── 운동 종목 ────────────────────────────────────────────────
// place: GPS 출석이 있는 종목. osm: 주변 장소 검색용 OpenStreetMap 태그
export const SPORTS = {
  gym: {
    name: '헬스', icon: 'weapon_big_hammer', place: true, placeLabel: '헬스장', kakaoQuery: '헬스장',
    osm: ['leisure=fitness_centre', 'leisure=sports_centre'],
    workoutText: '평소 루틴대로 운동 완료',
    metrics: [
      { id: 'bench', name: '벤치프레스', unit: 'kg', step: 2.5, def: 40 },
      { id: 'squat', name: '스쿼트', unit: 'kg', step: 2.5, def: 50 },
      { id: 'dead', name: '데드리프트', unit: 'kg', step: 2.5, def: 60 },
    ],
  },
  swim: {
    name: '수영', icon: 'flask_big_blue', place: true, placeLabel: '수영장', kakaoQuery: '수영장',
    osm: ['leisure=swimming_pool', 'sport=swimming'],
    workoutText: '평소만큼 수영 완료',
    metrics: [
      { id: 'laps', name: '쉬지 않고 바퀴 수(50m 기준)', unit: '바퀴', step: 1, def: 2 },
    ],
  },
  run: {
    name: '러닝', icon: 'weapon_spear', place: false,
    workoutText: '평소만큼 달리기 완료',
    metrics: [
      { id: 'dist', name: '쉬지 않고 달린 거리', unit: 'km', step: 0.5, def: 3 },
    ],
  },
  tennis: {
    name: '테니스', icon: 'weapon_mace', place: true, placeLabel: '테니스장', kakaoQuery: '테니스장',
    osm: ['sport=tennis'],
    workoutText: '평소만큼 테니스 완료',
    metrics: [
      { id: 'rally', name: '연속 랠리', unit: '회', step: 1, def: 10 },
    ],
  },
  badminton: {
    name: '배드민턴', icon: 'weapon_arrow', place: true, placeLabel: '배드민턴장', kakaoQuery: '배드민턴장',
    osm: ['sport=badminton'],
    workoutText: '평소만큼 배드민턴 완료',
    metrics: [
      { id: 'rally', name: '연속 랠리', unit: '회', step: 1, def: 15 },
    ],
  },
};

// ── 직업 ────────────────────────────────────────────────────
// 캐릭터·무기 이미지는 모두 0x72 "16x16 DungeonTileset II"(CC0, 같은 작가)
// 단계별 외형 = 무기 교체 + 오라 색. assets 교체 시 body/weapons만 바꾸면 됨.
export const CLASSES = {
  warrior: {
    name: '전사', body: 'knight', attack: 'melee', range: 14, atkInterval: 0.55, dmg: 1, skill: '회전베기', skills: ['회전베기', '대지 가르기', '돌진 베기', '성검 낙하'],
    desc: '튼튼한 근접 딜러. 묵직하게 베어 넘긴다.',
    titles: ['견습 전사', '기사', '성기사', '검성'],
    weapons: ['weapon_rusty_sword', 'weapon_regular_sword', 'weapon_knight_sword', 'weapon_lavish_sword'],
  },
  archer: {
    name: '궁수', body: 'elf', attack: 'arrow', range: 70, atkInterval: 0.7, dmg: 1, skill: '삼연사', skills: ['삼연사', '관통 화살', '화살비', '폭풍 화살'],
    desc: '멀리서 화살을 쏜다. 다가오기 전에 끝낸다.',
    titles: ['견습 궁수', '레인저', '저격수', '신궁'],
    weapons: ['weapon_bow', 'weapon_bow', 'weapon_bow_2', 'weapon_bow_2'],
  },
  mage: {
    name: '마법사', body: 'wizzard', attack: 'magic', range: 60, atkInterval: 0.8, dmg: 1.4, skill: '화염 폭발', skills: ['화염 폭발', '얼음 창', '연쇄 번개', '메테오'],
    desc: '마법 구체로 한 방에 크게. 느리지만 강하다.',
    titles: ['견습 마법사', '위저드', '아크메이지', '대마도사'],
    weapons: ['weapon_green_magic_staff', 'weapon_green_magic_staff', 'weapon_red_magic_staff', 'weapon_red_magic_staff'],
  },
  rogue: {
    name: '도적', body: 'lizard', attack: 'melee', range: 12, atkInterval: 0.35, dmg: 0.7, skill: '그림자 연격', skills: ['그림자 연격', '독 단검', '분신술', '그림자 폭풍'],
    desc: '빠른 연속 베기. 눈 깜짝할 새 끝난다.',
    titles: ['견습 도적', '어쌔신', '섀도우', '그림자 군주'],
    weapons: ['weapon_knife', 'weapon_machete', 'weapon_katana', 'weapon_duel_sword'],
  },
};
export const TIER_AURA = [null, '#6abe30', '#5fa8ff', '#f7c548'];

export function tierForLevel(lv) {
  let t = 0;
  JOB_LEVELS.forEach((l, i) => { if (lv >= l) t = i; });
  return t;
}

// ── 몬스터 (레벨 구간별 등장 — 레벨이 오를수록 강한 종류) ──────
export const MONSTER_BANDS = [
  { minLv: 1, mobs: ['tiny_zombie', 'goblin', 'tiny_slug', 'imp'], elite: 'slug', boss: 'big_zombie' },
  { minLv: 10, mobs: ['goblin', 'imp', 'skelet', 'muddy'], elite: 'masked_orc', boss: 'big_zombie' },
  { minLv: 20, mobs: ['orc_warrior', 'masked_orc', 'orc_shaman', 'swampy'], elite: 'chort', boss: 'ogre' },
  { minLv: 40, mobs: ['chort', 'wogol', 'orc_shaman', 'zombie'], elite: 'necromancer', boss: 'ogre' },
  { minLv: 60, mobs: ['wogol', 'zombie', 'ice_zombie', 'necromancer'], elite: 'ogre', boss: 'big_demon' },
  { minLv: 80, mobs: ['necromancer', 'ice_zombie', 'chort', 'masked_orc'], elite: 'big_zombie', boss: 'big_demon' },
  { minLv: 100, mobs: ['necromancer', 'ice_zombie', 'wogol', 'chort'], elite: 'big_demon', boss: 'big_demon' },
];
export function bandForLevel(lv) {
  let b = MONSTER_BANDS[0];
  for (const x of MONSTER_BANDS) if (lv >= x.minLv) b = x;
  return b;
}

// ── 맵 ──────────────────────────────────────────────────────
// dungeon: 0x72 던전 타일(색 보정) / outdoor: Ninja Adventure(CC0) 실외 타일
// floors(실외): tileset_floor.png 의 [x, y] 격자 좌표, light: 밝은 맵(타이머 글자 검정)
export const MAPS = [
  { name: '초원', kind: 'outdoor', light: true, bgm: 'field', bg: '#8cbf4a', floors: [[0, 12], [0, 12], [0, 12], [0, 12], [1, 12], [2, 12], [3, 12], [4, 12]], props: ['bush1', 'bush2', 'tuft', 'tuft2', 'rock_s', 'stump', 'tree_small', 'leaves'], edge: ['tree_big', 'tree_b2'] },
  { name: '지하 감옥', kind: 'dungeon', light: false, bgm: 'dungeon', filter: 'none', floors: [1, 1, 1, 2, 3, 4, 5, 6, 7, 8], props: ['crate', 'skull', 'column'], bg: '#25131a' },
  { name: '사막', kind: 'outdoor', light: true, bgm: 'desert', bg: '#e9a35a', floors: [[0, 5], [0, 5], [0, 5], [1, 5], [2, 5], [3, 5], [4, 5]], props: ['rock_s', 'rock_m', 'rocks2', 'boulder', 'stump'], edge: ['boulder', 'rocks2'], propFilter: 'sepia(0.35) saturate(1.2)' },
  { name: '이끼 동굴', kind: 'cave', tile: 16, prefix: 'cv_', light: false, bgm: 'cave', bg: '#26321f', floors: ['moss_f0', 'moss_f0', 'moss_f0', 'moss_f0', 'moss_f1', 'moss_f2', 'moss_f3', 'moss_f4'], walls: ['moss_w1', 'moss_w1', 'moss_w1', 'moss_w0', 'moss_w2'], wallBase: ['moss_b1', 'moss_b1', 'moss_b1', 'moss_b0', 'moss_b2'], decals: ['cv_moss_pool', 'cv_moss_stream', 'cv_moss_stream'], props: ['cv_moss_p0', 'cv_moss_p1', 'cv_moss_p2', 'cv_moss_p3', 'cv_moss_p4', 'cv_moss_p5', 'cv_moss_p6', 'cv_moss_p7', 'cv_moss_rock', 'cv_moss_skull'] },
  { name: '설원', kind: 'outdoor', light: true, bgm: 'snow', bg: '#eeeaf4', floors: [[0, 19], [0, 19], [0, 19], [1, 19], [2, 19], [3, 19], [4, 19]], props: ['rock_s', 'rock_m', 'stump', 'tree_small', 'rocks2'], edge: ['tree_big', 'tree_b2'], propFilter: 'saturate(0.25) brightness(1.25) hue-rotate(160deg)' },
  { name: '얼음 동굴', kind: 'cave', light: true, bgm: 'ice', bg: '#0f1a26', floors: ['ice0', 'ice0', 'ice1', 'ice2', 'ice3'], walls: ['marble_wall1', 'marble_wall1', 'marble_wall5', 'marble_wall6', 'crystal_wall00', 'crystal_wall01'], props: ['column', 'skull'], propFilter: 'saturate(0.3) brightness(1.2) hue-rotate(170deg)' },
  { name: '늪지대', kind: 'outdoor', light: false, bgm: 'swamp', bg: '#7a5a43', floors: [[11, 19], [11, 19], [12, 19], [13, 19], [14, 19], [15, 19]], props: ['bush1', 'tuft', 'tuft2', 'log', 'stump', 'leaves'], edge: ['tree_b2', 'tree_big'], propFilter: 'saturate(0.8) brightness(0.8) hue-rotate(20deg)' },
  { name: '용암 지대', kind: 'cave', tile: 16, decalRate: 0.85, glow: 'rgba(90,20,0,0.45)', prefix: 'cv_', light: false, bgm: 'lava', bg: '#2a1f22', floors: ['lava_f0', 'lava_f0', 'lava_f0', 'lava_f0', 'lava_f1', 'lava_f2', 'lava_f3', 'lava_f4'], walls: ['lava_w1', 'lava_w1', 'lava_w1', 'lava_w0', 'lava_w2'], wallBase: ['lava_b1', 'lava_b1', 'lava_b1', 'lava_b0', 'lava_b2'], decals: ['cv_lava_pool', 'cv_lava_stream', 'cv_lava_stream', 'cv_lava_puddle', 'cv_lava_puddle'], props: ['cv_lava_skull', 'cv_lava_bone', 'cv_lava_rock', 'cv_lava_ember', 'cv_lava_ember2'] },
  { name: '공허의 회랑', kind: 'cave', light: false, bgm: 'void', bg: '#0b0716', floors: ['marble_floor1', 'marble_floor2', 'marble_floor3', 'marble_floor4', 'marble_floor5', 'marble_floor6', 'marble_floor1', 'marble_floor2', 'crystal_floor2', 'crystal_floor4'], walls: ['zot_blue0', 'zot_blue1', 'zot_blue2', 'zot_blue3', 'zot_blue0', 'zot_blue2', 'stone_black_marked0', 'stone_black_marked4'], props: ['column', 'hole'], propFilter: 'hue-rotate(235deg) saturate(1.2) brightness(0.8)' },
];


// ── 헬스 부위별 운동 (지금 하는 운동 고르기) ─────────────────────
// 이름은 예전 기록과 맞추려고 기존 이름(덤벨프레스·덤벨컬 등)은 그대로 둠. 화면에선 가나다순 정렬
const hanFirst = (s) => (/^[가-힣]/.test(s) ? 0 : 1); // 한글 이름 먼저(ㄱ~ㅎ), 영문으로 시작하는 이름은 뒤로
const ko = (a, b) => hanFirst(a) - hanFirst(b) || a.localeCompare(b, 'ko');
export const GYM_PARTS = {
  가슴: ['벤치프레스', '인클라인 벤치프레스', '디클라인 벤치프레스', '덤벨프레스', '인클라인 덤벨프레스', '디클라인 덤벨프레스',
    '덤벨 플라이', '인클라인 덤벨 플라이', '덤벨 풀오버', '케이블 크로스오버', '케이블 플라이', '로우 케이블 플라이', '펙덱 플라이',
    '체스트 프레스 머신', '인클라인 체스트 프레스 머신', '스미스 벤치프레스', '스미스 인클라인 프레스', '딥스', '푸시업', '인클라인 푸시업',
    '디클라인 푸시업', '와이드 푸시업', '다이아몬드 푸시업', '플로어 프레스', '스벤드 프레스', '랜드마인 프레스'],
  등: ['데드리프트', '바벨로우', '펜들레이 로우', '원암 덤벨 로우', '덤벨 로우', '시티드 케이블 로우', '랫풀다운', '클로즈그립 랫풀다운',
    '언더그립 랫풀다운', '풀업', '친업', '어시스트 풀업', '티바 로우', '머신 로우', '스트레이트 암 풀다운', '백 익스텐션',
    '랙 풀', '인버티드 로우', '케이블 풀오버', '원암 케이블 로우', '하이 로우 머신', '체스트 서포티드 로우', '굿모닝'],
  어깨: ['오버헤드프레스', '덤벨 숄더프레스', '아놀드 프레스', '머신 숄더프레스', '스미스 숄더프레스', '비하인드 넥 프레스',
    '사이드 레터럴 레이즈', '케이블 레터럴 레이즈', '머신 레터럴 레이즈', '프론트 레이즈', '벤트오버 레터럴 레이즈', '리버스 펙덱 플라이',
    '페이스 풀', '업라이트 로우', '바벨 슈러그', '덤벨 슈러그', '랜드마인 숄더프레스', '파이크 푸시업', '핸드스탠드 푸시업', 'Y 레이즈'],
  하체: ['스쿼트', '프론트 스쿼트', '고블릿 스쿼트', '스미스 스쿼트', '핵 스쿼트', '브이 스쿼트', '펜듈럼 스쿼트', '레그프레스', '런지',
    '워킹 런지', '리버스 런지', '불가리안 스플릿 스쿼트', '레그 익스텐션', '라잉 레그 컬', '시티드 레그 컬', '루마니안 데드리프트',
    '스티프 레그 데드리프트', '스모 데드리프트', '힙 쓰러스트', '글루트 브릿지', '힙 어브덕션', '힙 어덕션', '케이블 킥백', '카프 레이즈',
    '시티드 카프 레이즈', '스텝업', '박스 점프', '점프 스쿼트', '맨몸 스쿼트', '월싯', '노르딕 컬', '벨트 스쿼트'],
  팔: ['바벨 컬', '덤벨컬', 'EZ바 컬', '해머 컬', '프리처 컬', '인클라인 덤벨 컬', '컨센트레이션 컬', '케이블 컬', '리버스 컬', '머신 컬',
    '스파이더 컬', '케이블 푸시다운', '로프 푸시다운', '오버헤드 트라이셉스 익스텐션', '라잉 트라이셉스 익스텐션', '클로즈그립 벤치프레스',
    '덤벨 킥백', '벤치 딥스', '머신 딥스', '리스트 컬', '리버스 리스트 컬'],
  복근: ['크런치', '싯업', '리버스 크런치', '바이시클 크런치', '케이블 크런치', '레그 레이즈', '행잉 레그 레이즈', '플랭크', '사이드 플랭크',
    '러시안 트위스트', '앱 롤아웃', '마운틴 클라이머', '데드버그', '할로우 홀드', 'V업', '토즈 투 바', '버드독', '우드찹', '힐 터치'],
  유산소: ['러닝머신', '인클라인 워킹', '천국의 계단', '스텝퍼', '실내 사이클', '에어바이크', '일립티컬', '로잉머신', '줄넘기', '버피',
    '인터벌(HIIT)', '계단 오르기', '유산소'],
};
GYM_PARTS.기타 = ['케틀벨 스윙', '파머스 워크', '클린', '스내치', '클린 앤 저크', '터키시 겟업', '배틀로프', '슬레드 푸시', '월볼', '스트레칭', '폼롤러'];
for (const k of Object.keys(GYM_PARTS)) GYM_PARTS[k] = [...new Set(GYM_PARTS[k])].sort(ko);
export const GYM_PART_LIST = ['가슴', '등', '어깨', '하체', '팔', '복근', '유산소', '기타'];

// ── 종목별 분류 (운동 고르기·기록·주간 리포트) ── 마지막은 늘 '기타'
export const EX_GROUPS = {
  gym: GYM_PARTS,
  swim: {
    영법: ['자유형', '배영', '평영', '접영', '개인혼영'],
    드릴: ['킥판', '캐치업 드릴', '한팔 접영', '돌핀킥', '사이드킥', '스컬링', '풀부이', '잠영', '입영'],
    '턴·스타트': ['플립턴(퀵턴)', '사이드턴(오픈턴)', '스타트 다이브'],
    장비: ['오리발(롱핀)', '숏핀', '패들'],
    훈련: ['인터벌', '장거리 수영', '웜업', '쿨다운'],
    기타: [],
  },
  run: {
    지속주: ['조깅', '템포런', '빌드업런', '리커버리런', 'LSD(장거리)'],
    '인터벌·스피드': ['인터벌', '파틀렉', '스프린트', '트랙 400m 반복', '언덕 달리기', '계단 오르기'],
    대회: ['5K', '10K', '하프마라톤', '마라톤'],
    '걷기·산': ['걷기', '파워워킹', '등산', '트레일 러닝'],
    기타: ['러닝 드릴'],
  },
  tennis: {
    경기: ['게임', '단식 경기', '복식 경기'],
    기술: ['포핸드', '백핸드', '발리', '스매시', '로브', '드롭샷', '슬라이스', '탑스핀', '서브 연습', '리턴 연습'],
    연습: ['랠리', '레슨', '벽치기', '볼머신 연습', '풋워크'],
    기타: [],
  },
  badminton: {
    경기: ['게임', '단식 경기', '복식 경기'],
    기술: ['스매시 연습', '점프 스매시', '하이클리어', '언더클리어', '푸시', '드롭', '헤어핀', '드라이브', '네트 킬', '서브 연습'],
    연습: ['랠리', '수비 연습', '풋워크', '레슨', '멀티 셔틀 연습'],
    기타: [],
  },
};
for (const sp of Object.keys(EX_GROUPS)) for (const g of Object.keys(EX_GROUPS[sp])) EX_GROUPS[sp][g] = [...new Set(EX_GROUPS[sp][g])].sort(ko);
export const groupList = (sport) => Object.keys(EX_GROUPS[sport] || { 기타: [] });

// 직접 추가한 운동: customEx['종목@분류'] = [이름…]. 저장 데이터는 store.js가 연결해줌
let customOf = () => ({});
export function bindCustomEx(fn) { customOf = fn; }
const customList = (sport, g) => customOf()[`${sport}@${g}`] || [];
// 분류별 목록 (기본 + 직접 추가)
export function exGroups(sport) {
  const out = {};
  for (const g of groupList(sport)) out[g] = [...(EX_GROUPS[sport]?.[g] || []), ...customList(sport, g).filter((n) => !(EX_GROUPS[sport]?.[g] || []).includes(n))];
  return out;
}
export const allExOf = (sport) => [...new Set(Object.values(exGroups(sport)).flat())];
export function groupOf(sport, name) {
  for (const g of groupList(sport)) if ((EX_GROUPS[sport]?.[g] || []).includes(name) || customList(sport, g).includes(name)) return g;
  return '기타';
}
export function gymPartOf(name) { const g = groupOf('gym', name); return allExOf('gym').includes(name) ? g : null; }
export function addCustomEx(store, sport, group, name) {
  const key = `${sport}@${group}`;
  // 다른 분류에 있던 같은 이름은 옮김
  for (const k of Object.keys(store)) if (k.startsWith(`${sport}@`) && k !== key) store[k] = store[k].filter((n) => n !== name);
  store[key] = [...new Set([...(store[key] || []), name])];
}
export const isCustomEx = (sport, name) => !EXERCISES[sport]?.includes(name) && groupList(sport).some((g) => customList(sport, g).includes(name));
export function removeCustomEx(store, sport, name) {
  for (const k of Object.keys(store)) if (k.startsWith(`${sport}@`)) store[k] = store[k].filter((n) => n !== name);
}
// 승패가 있는 종목 (운동 후 경기 결과를 남김)
export const MATCH_SPORTS = ['tennis', 'badminton'];
export const isCardioEx = (sport, name) => sport === 'gym' && (GYM_PARTS.유산소.includes(name) || customList('gym', '유산소').includes(name));

// ── 운동 종목별 세부 운동 (업적용 기본 목록. 직접 추가한 운동은 allExOf) ──
export const EXERCISES = Object.fromEntries(Object.keys(EX_GROUPS).map((sp) => [sp, [...new Set(Object.values(EX_GROUPS[sp]).flat())].sort(ko)]));

// ── 세트 기록 입력 항목 (종목별 / 운동별) ────────────────────────
// k: 저장 키, unit: 단위, step: 증감 단위, def: 처음 값
const F_WEIGHT = { k: 'w', unit: 'kg', step: 2.5, def: 20 };
const F_REPS = { k: 'r', unit: '회', step: 1, def: 10 };
export const SET_FIELDS = {
  gym: [F_WEIGHT, F_REPS],
  swim: [{ k: 'd', unit: 'm', step: 25, def: 50 }],
  run: [{ k: 'd', unit: 'km', step: 0.5, def: 1 }],
  tennis: [{ k: 'n', unit: '회', step: 5, def: 20 }],
  badminton: [{ k: 'n', unit: '회', step: 5, def: 20 }],
};
const F_SEC = { k: 's', unit: '초', step: 10, def: 60 };
const F_MIN = { k: 'm', unit: '분', step: 5, def: 20 };
const F_ADD = { k: 'w', unit: 'kg(추가)', step: 2.5, def: 0 };
export const EX_FIELDS = { // 특정 운동만 다른 입력
  '게임': [{ k: 'n', unit: '게임', step: 1, def: 1 }],
  '서브 연습': [{ k: 'n', unit: '개', step: 5, def: 20 }],
  '스매시 연습': [{ k: 'n', unit: '개', step: 5, def: 20 }],
  '단식 경기': [{ k: 'n', unit: '게임', step: 1, def: 1 }],
  '복식 경기': [{ k: 'n', unit: '게임', step: 1, def: 1 }],
  '점프 스매시': [{ k: 'n', unit: '개', step: 5, def: 20 }],
  '플립턴(퀵턴)': [{ k: 'n', unit: '회', step: 5, def: 10 }],
  '사이드턴(오픈턴)': [{ k: 'n', unit: '회', step: 5, def: 10 }],
  '스타트 다이브': [{ k: 'n', unit: '회', step: 1, def: 5 }],
};
// 헬스: 버티기(초) / 맨몸(회) / 맨몸+추가 무게 / 유산소(분)
for (const n of ['플랭크', '사이드 플랭크', '할로우 홀드', '월싯']) EX_FIELDS[n] = [F_SEC];
for (const n of ['풀업', '친업', '딥스']) EX_FIELDS[n] = [F_ADD, F_REPS];
for (const n of ['푸시업', '인클라인 푸시업', '디클라인 푸시업', '와이드 푸시업', '다이아몬드 푸시업', '인버티드 로우', '파이크 푸시업', '핸드스탠드 푸시업',
  '맨몸 스쿼트', '점프 스쿼트', '박스 점프', '노르딕 컬', '글루트 브릿지', '어시스트 풀업', '벤치 딥스', '크런치', '싯업', '리버스 크런치', '바이시클 크런치',
  '레그 레이즈', '행잉 레그 레이즈', '러시안 트위스트', '앱 롤아웃', '마운틴 클라이머', '데드버그', 'V업', '토즈 투 바', '버드독', '힐 터치', '백 익스텐션']) EX_FIELDS[n] = [F_REPS];
for (const n of [...GYM_PARTS.유산소, '스트레칭', '폼롤러']) EX_FIELDS[n] = [F_MIN];
for (const n of ['배틀로프', '파머스 워크']) EX_FIELDS[n] = n === '배틀로프' ? [F_SEC] : [F_WEIGHT, F_SEC];
export function fieldsFor(sport, ex) { return EX_FIELDS[ex] || (isCardioEx(sport, ex) ? [F_MIN] : null) || SET_FIELDS[sport] || [F_REPS]; }
const LEGACY_UNITS = { m: '분', s: '초', d: '', w: 'kg', r: '회', n: '회' };
export function fmtSet(sport, ex, v) {
  if (v?.tag) return '했어요'; // 운동 후 '오늘 한 것'으로 고른 항목 (수치 없음)
  const fs = fieldsFor(sport, ex);
  // 예전에 다른 단위로 기록한 세트(예: 테니스 '분')는 그 값 그대로 보여줌
  if (!fs.some((f) => v[f.k] != null)) return Object.entries(v).map(([k, x]) => `${x}${LEGACY_UNITS[k] ?? ''}`).join(' × ') || '-';
  return fs.map((f) => `${v[f.k] ?? 0}${f.unit}`).join(' × ');
}

// ── 몸 / 비만 / 식단 ────────────────────────────────────────
// BMI: 대한비만학회 기준 23~24.9 비만 전단계, 25 이상 비만
// 체지방률: 흔히 쓰는 참고 기준 남 25% · 여 30% 이상 비만 (의학적 진단 아님)
export const BODY = {
  bmiPre: 23, bmiObese: 25,
  fatObese: { m: 25, f: 30 },
  spread: 1.2,                 // 비만 상태일 때 캐릭터 가로 배율
  goalWeeks: [4, 8, 12, 16, 24],
};
export const DIET = { xp: 15, gold: 5, hour: 20, minute: 0 };

export function bodyEval(b) {
  if (!b?.height || !b?.weight) return null;
  const bmi = b.weight / ((b.height / 100) ** 2);
  const bmiClass = bmi < 18.5 ? '저체중' : bmi < BODY.bmiPre ? '정상' : bmi < BODY.bmiObese ? '비만 전단계' : bmi < 30 ? '1단계 비만' : bmi < 35 ? '2단계 비만' : '3단계 비만';
  const fatPct = b.fatPct ?? (b.fatKg != null ? (b.fatKg / b.weight) * 100 : null);
  let obese, basis;
  if (fatPct != null) {
    basis = '체지방률';
    obese = fatPct >= BODY.fatObese[b.sex || 'm'];
  } else {
    basis = 'BMI';
    obese = bmi >= BODY.bmiObese;
  }
  return { bmi: Math.round(bmi * 10) / 10, bmiClass, fatPct: fatPct != null ? Math.round(fatPct * 10) / 10 : null, basis, obese, muscle: b.muscle ?? null };
}

// ── 레벨 상한 · 환생 ────────────────────────────────────────
export const MAX_LV = 100;
// 환생 보상 골드: 1000 + 환생 횟수마다 500 추가
export const rebirthGold = (n) => 1000 + 500 * n; // n = 이번이 몇 번째 환생인지 (0부터)
export const rebirthGems = (n) => Math.min(300, 100 + 50 * n); // 환생 보석: 100 → 150 → … 최대 300

// ── 상점 ──────────────────────────────────────────────────
// kind: weapon(무기 외형) / aura(오라 색) / trail(이동 효과) / pet(같이 싸우는 펫) / potion(소모품)
// 무기·오라·이동 효과는 꾸미기 전용(능력치 변화 없음). 펫은 사냥을 도와주지만 사냥 경험치 하루 한도는 그대로.
export const SHOP = [
  { id: 'potion_s', kind: 'potion', name: '회복 물약', price: 40, hp: 30, icon: 'flask_red', desc: '체력 +30 (쓰러졌을 땐 못 써요)' },
  { id: 'potion_l', kind: 'potion', name: '큰 회복 물약', price: 100, hp: 100, icon: 'flask_big_red', desc: '체력 가득' },

  { id: 'pet_cat', kind: 'pet', pet: 'cat', name: '고양이', price: 300, atk: 'dash', desc: '몬스터에게 달려들어 할퀴어요' },
  { id: 'pet_dog', kind: 'pet', pet: 'dog', name: '강아지', price: 300, atk: 'dash', desc: '몬스터에게 달려들어 물어요' },
  { id: 'pet_frog', kind: 'pet', pet: 'frog', name: '개구리', price: 400, atk: 'dash', desc: '폴짝 뛰어올라 몸통 박치기' },
  { id: 'pet_lion', kind: 'pet', pet: 'lion', name: '아기 사자', price: 600, atk: 'dash', power: 1.3, desc: '더 세게 덤벼요' },
  { id: 'pet_bat', kind: 'pet', pet: 'bat', name: '푸른 박쥐', price: 700, atk: 'shot', shot: '#8fd3ff', fly: true, desc: '날아다니며 음파를 쏴요' },
  { id: 'pet_flam', kind: 'pet', pet: 'flam', name: '불꽃 정령', price: 900, atk: 'shot', shot: '#ff8a3d', fly: true, desc: '작은 불덩이를 던져요' },
  { id: 'pet_panda', kind: 'pet', pet: 'ghost', name: '꼬마 유령', price: 1000, atk: 'shot', shot: '#bfefff', fly: true, power: 1.6, desc: '둥둥 떠다니며 묵직한 영혼탄을 쏴요' },
  { id: 'pet_dragon', kind: 'pet', pet: 'dragon', name: '아기 용', price: 2000, atk: 'shot', shot: '#ffd23d', power: 1.8, desc: '불을 뿜는 전설의 펫' },

  { id: 'aura_red', kind: 'aura', aura: 'red', name: '진홍 오라', price: 500, desc: '오라 색을 붉게 (1차 전직 후 보여요)' },
  { id: 'aura_purple', kind: 'aura', aura: 'purple', name: '보라 오라', price: 500, desc: '오라 색을 보라로' },
  { id: 'aura_pink', kind: 'aura', aura: 'pink', name: '분홍 오라', price: 500, desc: '오라 색을 분홍으로' },
  { id: 'aura_white', kind: 'aura', aura: 'white', name: '순백 오라', price: 800, desc: '오라 색을 하얗게' },
  { id: 'aura_black', kind: 'aura', aura: 'black', name: '심연 오라', price: 1200, desc: '어둠의 오라' },

  { id: 'trail_star', kind: 'trail', trail: 'star', name: '별가루 발자국', price: 250, desc: '달릴 때 반짝이는 별이 떨어져요' },
  { id: 'trail_heart', kind: 'trail', trail: 'heart', name: '하트 발자국', price: 250, desc: '달릴 때 하트가 퐁퐁' },
  { id: 'trail_fire', kind: 'trail', trail: 'fire', name: '불꽃 발자국', price: 400, desc: '지나간 자리에 불씨가 남아요' },
  { id: 'trail_rainbow', kind: 'trail', trail: 'rainbow', name: '무지개 발자국', price: 700, desc: '일곱 빛깔 꼬리' },

  { id: 'w_katana', kind: 'weapon', weapon: 'weapon_katana', name: '카타나', price: 300, for: 'melee' },
  { id: 'w_axe', kind: 'weapon', weapon: 'weapon_double_axe', name: '양날 도끼', price: 300, for: 'melee' },
  { id: 'w_anime', kind: 'weapon', weapon: 'weapon_anime_sword', name: '거대한 대검', price: 600, for: 'melee' },
  { id: 'w_saw', kind: 'weapon', weapon: 'weapon_saw_sword', name: '톱날검', price: 600, for: 'melee' },
  { id: 'w_lavish', kind: 'weapon', weapon: 'weapon_lavish_sword', name: '화려한 검', price: 1000, for: 'melee' },
  { id: 'w_golden', kind: 'weapon', weapon: 'weapon_golden_sword', name: '황금 검', price: 1500, for: 'melee' },
  { id: 'w_bow2', kind: 'weapon', weapon: 'weapon_bow_2', name: '장궁', price: 500, for: 'arrow' },
  { id: 'w_staff_r', kind: 'weapon', weapon: 'weapon_red_magic_staff', name: '붉은 지팡이', price: 500, for: 'magic' },
  { id: 'w_staff_g', kind: 'weapon', weapon: 'weapon_green_magic_staff', name: '초록 지팡이', price: 500, for: 'magic' },
  { id: 'w_na_sword', kind: 'weapon', weapon: 'wx_na_sword', name: '닌자 검', price: 200, for: 'melee' },
  { id: 'w_na_bigsword', kind: 'weapon', weapon: 'wx_na_bigsword', name: '넓적 검', price: 250, for: 'melee' },
  { id: 'w_na_ninjaku', kind: 'weapon', weapon: 'wx_na_ninjaku', name: '닌자도', price: 300, for: 'melee' },
  { id: 'w_na_sai', kind: 'weapon', weapon: 'wx_na_sai', name: '사이', price: 300, for: 'melee' },
  { id: 'w_na_rapier', kind: 'weapon', weapon: 'wx_na_rapier', name: '레이피어', price: 400, for: 'melee' },
  { id: 'w_na_axe', kind: 'weapon', weapon: 'wx_na_axe', name: '전투 도끼', price: 350, for: 'melee' },
  { id: 'w_na_lance', kind: 'weapon', weapon: 'wx_na_lance', name: '장창', price: 350, for: 'melee' },
  { id: 'w_na_lance2', kind: 'weapon', weapon: 'wx_na_lance2', name: '붉은 장창', price: 450, for: 'melee' },
  { id: 'w_na_fork', kind: 'weapon', weapon: 'wx_na_fork', name: '삼지창', price: 400, for: 'melee' },
  { id: 'w_na_hammer', kind: 'weapon', weapon: 'wx_na_hammer', name: '나무 망치', price: 200, for: 'melee' },
  { id: 'w_na_club', kind: 'weapon', weapon: 'wx_na_club', name: '몽둥이', price: 150, for: 'melee' },
  { id: 'w_na_bone', kind: 'weapon', weapon: 'wx_na_bone', name: '뼈다귀', price: 150, for: 'melee' },
  { id: 'w_na_pickaxe', kind: 'weapon', weapon: 'wx_na_pickaxe', name: '곡괭이', price: 200, for: 'melee' },
  { id: 'w_na_rod', kind: 'weapon', weapon: 'wx_na_rod', name: '낚싯대', price: 100, for: 'melee', desc: '재미로 드는 무기' },
  { id: 'w_frost_sword', kind: 'weapon', weapon: 'wx_frost_sword', name: '서리 검', price: 900, for: 'melee', desc: '얼음빛 칼날' },
  { id: 'w_flame_sword', kind: 'weapon', weapon: 'wx_flame_sword', name: '화염 검', price: 900, for: 'melee', desc: '불타는 칼날' },
  { id: 'w_venom_sword', kind: 'weapon', weapon: 'wx_venom_sword', name: '맹독 검', price: 900, for: 'melee', desc: '독이 흐르는 칼날' },
  { id: 'w_shadow_sword', kind: 'weapon', weapon: 'wx_shadow_sword', name: '그림자 검', price: 1200, for: 'melee', desc: '어둠을 머금은 칼날' },
  { id: 'w_frost_katana', kind: 'weapon', weapon: 'wx_frost_katana', name: '서리 카타나', price: 1000, for: 'melee' },
  { id: 'w_blood_katana', kind: 'weapon', weapon: 'wx_blood_katana', name: '핏빛 카타나', price: 1000, for: 'melee' },
  { id: 'w_na_bow', kind: 'weapon', weapon: 'wx_na_bow', name: '사냥꾼 활', price: 300, for: 'arrow' },
  { id: 'w_na_bow2', kind: 'weapon', weapon: 'wx_na_bow2', name: '곡궁', price: 400, for: 'arrow' },
  { id: 'w_frost_bow', kind: 'weapon', weapon: 'wx_frost_bow', name: '서리 활', price: 900, for: 'arrow' },
  { id: 'w_flame_bow', kind: 'weapon', weapon: 'wx_flame_bow', name: '화염 활', price: 900, for: 'arrow' },
  { id: 'w_shadow_bow', kind: 'weapon', weapon: 'wx_shadow_bow', name: '그림자 활', price: 1200, for: 'arrow' },
  { id: 'w_na_wand', kind: 'weapon', weapon: 'wx_na_wand', name: '요정 지팡이', price: 300, for: 'magic' },
  { id: 'w_na_stick', kind: 'weapon', weapon: 'wx_na_stick', name: '나무 막대', price: 150, for: 'magic' },
  { id: 'w_na_book', kind: 'weapon', weapon: 'wx_na_book', name: '마법서', price: 500, for: 'magic', desc: '책을 들고 주문을 외워요' },
  { id: 'w_frost_staff', kind: 'weapon', weapon: 'wx_frost_staff', name: '서리 지팡이', price: 900, for: 'magic' },
  { id: 'w_arcane_staff', kind: 'weapon', weapon: 'wx_arcane_staff', name: '비전 지팡이', price: 900, for: 'magic' },
  { id: 'w_gold_staff', kind: 'weapon', weapon: 'wx_gold_staff', name: '황금 지팡이', price: 1500, for: 'magic' },
];
export const SHOP_TABS = [['pet', '펫'], ['weapon', '무기 외형'], ['aura', '오라 색'], ['trail', '발자국'], ['potion', '물약']];
// 보스 상자에서만 나오는 외형 (drop) / 헬스 커넥트 유산소 하트로만 사는 외형 (hearts)
SHOP.push(
  { id: 'd_pet_cat_black', kind: 'pet', pet: 'cat_black', name: '검은 늑대고양이', drop: true, atk: 'dash', power: 1.2, desc: '보스 상자 전용' },
  { id: 'd_pet_cat_cyclop', kind: 'pet', pet: 'cat_cyclop', name: '외눈 고양이', drop: true, atk: 'dash', desc: '보스 상자 전용' },
  { id: 'd_pet_dog2', kind: 'pet', pet: 'dog2', name: '솜사탕 강아지', drop: true, atk: 'dash', desc: '보스 상자 전용' },
  { id: 'd_pet_racoon', kind: 'pet', pet: 'racoon', name: '꼬마 너구리', drop: true, atk: 'dash', power: 1.3, desc: '보스 상자 전용' },
  { id: 'd_w_crystal', kind: 'weapon', weapon: 'wx_crystal_sword', name: '수정 검', drop: true, for: 'melee', desc: '보스 상자 전용' },
  { id: 'd_w_sakura', kind: 'weapon', weapon: 'wx_sakura_katana', name: '벚꽃 카타나', drop: true, for: 'melee', desc: '보스 상자 전용' },
  { id: 'd_w_thunder', kind: 'weapon', weapon: 'wx_thunder_bow', name: '뇌전 활', drop: true, for: 'arrow', desc: '보스 상자 전용' },
  { id: 'd_w_void', kind: 'weapon', weapon: 'wx_void_staff', name: '공허의 지팡이', drop: true, for: 'magic', desc: '보스 상자 전용' },
  { id: 'd_aura_emerald', kind: 'aura', aura: 'emerald', name: '에메랄드 오라', drop: true, desc: '보스 상자 전용' },
  { id: 'd_aura_sunset', kind: 'aura', aura: 'sunset', name: '노을 오라', drop: true, desc: '보스 상자 전용' },
  { id: 'd_aura_ocean', kind: 'aura', aura: 'ocean', name: '심해 오라', drop: true, desc: '보스 상자 전용' },
  // 레이드 첫 토벌 전용 (상점·보스 상자에서는 안 나옴)
  { id: 'r_aura_infernal', kind: 'aura', aura: 'infernal', name: '해골왕 오라', drop: true, raid: 'raid30', desc: '레이드 「거대 해골」 첫 토벌 전용' },
  { id: 'r_aura_kraken', kind: 'aura', aura: 'kraken', name: '폭군 오라', drop: true, raid: 'raid60', desc: '레이드 「폭군 티라노」 첫 토벌 전용' },
  { id: 'r_aura_shogun', kind: 'aura', aura: 'shogun', name: '거인의 오라', drop: true, raid: 'raid90', desc: '레이드 「외눈 거인 키클롭스」 첫 토벌 전용' },
  { id: 'r_aura_golden', kind: 'aura', aura: 'golden', name: '황룡 오라', drop: true, raid: 'raid120', desc: '레이드 「고대 황룡」 첫 토벌 전용' },
  { id: 'd_trail_bubble', kind: 'trail', trail: 'bubble', name: '물방울 발자국', drop: true, desc: '보스 상자 전용' },
  { id: 'd_trail_sakura', kind: 'trail', trail: 'sakura', name: '벚꽃잎 발자국', drop: true, desc: '보스 상자 전용' },
  { id: 'd_trail_sparkle', kind: 'trail', trail: 'sparkle', name: '반짝이 발자국', drop: true, desc: '보스 상자 전용' },

  { id: 'h_pet_hamster', kind: 'pet', pet: 'hamster', name: '쳇바퀴 햄스터', hearts: 30, atk: 'dash', desc: '쉬지 않고 달려요' },
  { id: 'h_pet_dog_yellow', kind: 'pet', pet: 'dog_yellow', name: '러닝 메이트 시바', hearts: 60, atk: 'dash', power: 1.3, desc: '같이 달리는 친구' },
  { id: 'h_pet_hyena', kind: 'pet', pet: 'hyena', name: '질주 하이에나', hearts: 100, atk: 'dash', power: 1.5, desc: '' },
  { id: 'h_pet_boar', kind: 'pet', pet: 'boar', name: '돌진 멧돼지', hearts: 150, atk: 'dash', power: 1.8, desc: '묵직한 돌진' },
  { id: 'h_trail_speed', kind: 'trail', trail: 'speed', name: '스피드 라인', hearts: 20, desc: '바람을 가르는 선' },
  { id: 'h_trail_comet', kind: 'trail', trail: 'comet', name: '혜성 꼬리', hearts: 50, desc: '' },
  { id: 'h_aura_neon', kind: 'aura', aura: 'neon', name: '네온 오라', hearts: 40, desc: '' },
  { id: 'h_aura_sunrise', kind: 'aura', aura: 'sunrise', name: '일출 오라', hearts: 80, desc: '' },
  { id: 'h_w_comet', kind: 'weapon', weapon: 'wx_comet_sword', name: '혜성 검', hearts: 60, for: 'melee', desc: '' },
  { id: 'h_w_wind', kind: 'weapon', weapon: 'wx_wind_bow', name: '바람의 활', hearts: 60, for: 'arrow', desc: '' },
  { id: 'h_w_sunrise', kind: 'weapon', weapon: 'wx_sunrise_staff', name: '여명의 지팡이', hearts: 60, for: 'magic', desc: '' },
  // 💎 보석 전용 (챌린지 보상·상자로 모으거나, 출시 후 구매)
  { id: 'g_aura_galaxy', kind: 'aura', aura: 'galaxy', name: '은하수 오라', gems: 60, desc: '밤하늘 빛' },
  { id: 'g_aura_aurora', kind: 'aura', aura: 'aurora', name: '오로라 오라', gems: 80, desc: '초록과 보라가 일렁여요' },
  { id: 'g_aura_diamond', kind: 'aura', aura: 'diamond', name: '다이아몬드 오라', gems: 120, desc: '차갑게 빛나는 결정' },
  { id: 'g_aura_phoenix', kind: 'aura', aura: 'phoenix', name: '불사조 오라', gems: 150, desc: '황금빛 불꽃' },
  { id: 'g_aura_rosegold', kind: 'aura', aura: 'rosegold', name: '로즈골드 오라', gems: 100, desc: '' },
  { id: 'g_trail_galaxy', kind: 'trail', trail: 'galaxy', name: '은하수 발자국', gems: 40, desc: '별빛이 흩날려요' },
  { id: 'g_trail_coin', kind: 'trail', trail: 'coin', name: '황금 동전 발자국', gems: 50, desc: '지나간 자리에 동전이 튀어요' },
  { id: 'g_trail_bolt', kind: 'trail', trail: 'bolt', name: '번개 발자국', gems: 60, desc: '찌릿찌릿' },
  { id: 'g_trail_snow', kind: 'trail', trail: 'snow', name: '눈송이 발자국', gems: 40, desc: '사락사락 눈이 내려요' },
);
// ── 상점 재배치: 골드는 기본 꾸미기만, 화려한 건 💎 보석 / 💗 유산소로 ──
const MOVE_GEMS = {
  pet_bat: 45, pet_flam: 60, pet_panda: 70, pet_dragon: 140,
  aura_white: 55, aura_black: 80,
  trail_fire: 25, trail_rainbow: 45,
  w_lavish: 65, w_golden: 100, w_frost_sword: 60, w_flame_sword: 60, w_venom_sword: 60, w_shadow_sword: 80,
  w_frost_katana: 65, w_blood_katana: 65, w_frost_bow: 60, w_flame_bow: 60, w_shadow_bow: 80,
  w_frost_staff: 60, w_arcane_staff: 60, w_gold_staff: 100,
};
const MOVE_HEARTS = { pet_lion: 50 };
for (const it of SHOP) {
  if (MOVE_GEMS[it.id]) { delete it.price; it.gems = MOVE_GEMS[it.id];  }
  if (MOVE_HEARTS[it.id]) { delete it.price; it.hearts = MOVE_HEARTS[it.id];  }
}
SHOP.push(
  // 💎 보석 전용 펫
  { id: 'g_pet_axolot', kind: 'pet', pet: 'axolot', name: '아홀로틀', gems: 60, atk: 'dash', power: 1.3, desc: '말랑말랑 박치기' },
  { id: 'g_pet_butterfly', kind: 'pet', pet: 'butterfly', name: '나비 요정', gems: 50, atk: 'shot', shot: '#ff9ef2', fly: true, desc: '꽃가루를 날려요' },
  { id: 'g_pet_owl', kind: 'pet', pet: 'owl', name: '현자 부엉이', gems: 70, atk: 'shot', shot: '#c8fff0', fly: true, power: 1.4, desc: '지혜의 깃털' },
  { id: 'g_pet_flam2', kind: 'pet', pet: 'flam2', name: '푸른 불꽃 정령', gems: 80, atk: 'shot', shot: '#7ff0ff', fly: true, power: 1.5, desc: '차가운 불꽃' },
  { id: 'g_pet_panda', kind: 'pet', pet: 'panda', name: '쿵푸 판다', gems: 90, atk: 'dash', power: 1.6, desc: '대나무 수련 완료' },
  { id: 'g_pet_spirit2', kind: 'pet', pet: 'spirit2', name: '보라 망령', gems: 90, atk: 'shot', shot: '#d6a8ff', fly: true, power: 1.6, desc: '' },
  { id: 'g_pet_gold_racoon', kind: 'pet', pet: 'gold_racoon', name: '황금 너구리', gems: 120, atk: 'dash', power: 1.7, desc: '반짝반짝 행운' },
  { id: 'g_pet_dragon_gold', kind: 'pet', pet: 'dragon_gold', name: '황금 용', gems: 200, atk: 'shot', shot: '#fff27a', power: 2.0, desc: '전설 중의 전설' },
  // 💗 유산소 전용 펫
  { id: 'h_pet_pig', kind: 'pet', pet: 'pig', name: '뛰는 꿀꿀이', hearts: 25, atk: 'dash', desc: '다이어트 중' },
  { id: 'h_pet_monkey', kind: 'pet', pet: 'monkey', name: '날쌘 원숭이', hearts: 40, atk: 'dash', power: 1.2, desc: '' },
  { id: 'h_pet_parrot', kind: 'pet', pet: 'parrot', name: '응원 앵무새', hearts: 70, atk: 'shot', shot: '#ff6b3d', fly: true, power: 1.3, desc: '"힘내! 힘내!"' },
);
// 아이템 설명 (재밌게)
const FLAVOR = {
 "pet_cat": "미야아-오옹!! 발톱 공격 개시",
 "pet_dog": "멍! 산책보다 사냥이 좋은 주인 바라기",
 "pet_frog": "개굴! 점프력 하나는 국가대표",
 "pet_lion": "언젠가 초원의 왕이 될 몸. 지금은 우유 먹는 중",
 "pet_bat": "초음파 탐지 완료. 밤의 수호자 지망생",
 "pet_flam": "꺼지지 않는 열정. 꺼지면 큰일 남",
 "pet_panda": "부우~ 놀랐지? 안 놀랐어? …미안",
 "pet_dragon": "드라카리스는 아직 연습 중",
 "d_pet_cat_black": "밤의 사냥꾼. 낮에는 그냥 졸려요",
 "d_pet_cat_cyclop": "눈은 하나지만 너만 보고 있어",
 "d_pet_dog2": "보기만 해도 혈당 상승",
 "d_pet_racoon": "쓰레기통 말고 몬스터를 털어요",
 "h_pet_hamster": "쳇바퀴 3시간째. 유산소의 화신",
 "h_pet_dog_yellow": "\"산책 가자\"는 눈빛 공격",
 "h_pet_hyena": "킥킥킥, 네 것도 내 것",
 "h_pet_boar": "브레이크 없음. 직진만 있을 뿐",
 "h_pet_pig": "다이어트 중",
 "h_pet_monkey": "우끼끼! 바나나는 운동 끝나고",
 "h_pet_parrot": "\"힘내! 힘내!\" 무한 반복 응원단장",
 "g_pet_axolot": "웃는 얼굴로 박치기하는 평화주의자",
 "g_pet_butterfly": "나비처럼 날아서 벌처럼 쏜다",
 "g_pet_owl": "부엉부엉… 이번 주 하체 했니?",
 "g_pet_flam2": "푸른 불꽃이 더 뜨겁다는 건 과학",
 "g_pet_panda": "쿵푸의 시작은 대나무 한 그릇",
 "g_pet_spirit2": "저주는 아니고… 응원이에요 (아마도)",
 "g_pet_gold_racoon": "복을 부르는 황금 너구리. 대박 기원",
 "g_pet_dragon_gold": "용의 기운을 받아라! 전설 중의 전설",
 "aura_red": "핏빛으로 물들다",
 "aura_purple": "보랏빛 향기가 피어오른다",
 "aura_pink": "흩날려라, 천본앵",
 "aura_white": "눈보다 하얀 순백의 결의",
 "aura_black": "심연을 들여다보면 심연도 너를 본다",
 "d_aura_emerald": "에메랄드 성에서 새어 나온 빛",
 "d_aura_sunset": "노을 진 하늘 아래, 오늘 운동 끝",
 "d_aura_ocean": "크라켄의 비늘에서 건져 올린 심해의 빛",
 "h_aura_neon": "사이버 헬스장의 네온사인",
 "h_aura_sunrise": "새벽 러닝의 보상, 떠오르는 해",
 "g_aura_galaxy": "은하를 두른 자",
 "g_aura_aurora": "북극의 밤, 하늘이 춤춘다",
 "g_aura_diamond": "다이아몬드는 부서지지 않는다",
 "g_aura_phoenix": "재 속에서 다시 날아오른다",
 "g_aura_rosegold": "핑크도 골드도 포기 못 해",
 "trail_star": "걸을 때마다 별가루가 떨어지는 사람",
 "trail_heart": "두근두근, 한 걸음에 하트 하나",
 "trail_fire": "내 발자국은 불타오르네 (화상 주의)",
 "trail_rainbow": "무지개 너머로 달려가자",
 "d_trail_bubble": "뽀글뽀글, 물속에서 막 나온 발",
 "d_trail_sakura": "벚꽃 엔딩은 아직 멀었다",
 "d_trail_sparkle": "반짝반짝 작은 발",
 "h_trail_speed": "빛보다 빠르게 (기분만)",
 "h_trail_comet": "혜성처럼 등장한 러닝 신인",
 "g_trail_galaxy": "은하철도 타고 출근하는 길",
 "g_trail_coin": "띠링! 걸을 때마다 코인 획득",
 "g_trail_bolt": "천둥의 신도 울고 갈 스텝",
 "g_trail_snow": "사락사락, 발밑에 겨울이 내린다",
 "w_katana": "사무라이의 혼이 깃든 외날 검",
 "w_axe": "드워프가 제작한 양날 도끼",
 "w_anime": "웬만한 사람은 한 손으로 들기 어려운 거대한 대검",
 "w_saw": "톱니가 달린 무자비한 칼날",
 "w_lavish": "보석으로 치장한 귀족의 검. 실전용은 아님",
 "w_golden": "왕의 보물고에서 꺼낸 황금 검",
 "w_bow2": "엘프 궁수의 장궁. 백 보 밖도 꿰뚫는다",
 "w_staff_r": "화염 마법 입문자의 첫 지팡이",
 "w_staff_g": "숲의 정령이 깃든 지팡이",
 "w_na_sword": "그림자 속에서 빛나는 닌자의 검",
 "w_na_bigsword": "칼등으로 때려도 아파요",
 "w_na_ninjaku": "짧고 날렵한 닌자의 도",
 "w_na_sai": "하수구 사는 거북이 닌자도 애용하는 쌍차",
 "w_na_rapier": "쾌검, 보이지 않는",
 "w_na_axe": "바이킹의 전투 도끼",
 "w_na_lance": "기사단 돌격용 장창",
 "w_na_lance2": "붉게 물든 장창",
 "w_na_fork": "바다의 왕이 쓰던 삼지창 (인 척하는 것)",
 "w_na_hammer": "뚝딱뚝딱, 목수의 망치",
 "w_na_club": "원시인의 첫 무기",
 "w_na_bone": "강아지가 노리고 있어요",
 "w_na_pickaxe": "다이아몬드를 찾아 오늘도 판다",
 "w_na_rod": "오늘의 월척은 몬스터",
 "w_frost_sword": "얼음 왕국의 서리 칼날",
 "w_flame_sword": "꺼지지 않는 불꽃의 검",
 "w_venom_sword": "스치기만 해도 독에 걸린다",
 "w_shadow_sword": "어둠을 머금은 칼날",
 "w_frost_katana": "베인 자리에 서리꽃이 핀다",
 "w_blood_katana": "피를 마시는 요도",
 "w_na_bow": "숲의 사냥꾼이 쓰던 활",
 "w_na_bow2": "초원을 달리던 유목민의 곡궁",
 "w_frost_bow": "얼음 화살이 시위를 떠난다",
 "w_flame_bow": "불화살 장전 완료",
 "w_shadow_bow": "그림자처럼 소리 없는 화살",
 "w_na_wand": "요정이 잠깐 빌려준 반짝 지팡이",
 "w_na_stick": "마법 학교 신입생의 나무 막대",
 "w_na_book": "주문이 빼곡한 마법서. 시험 범위 아님",
 "w_frost_staff": "얼음 마녀의 지팡이",
 "w_arcane_staff": "비전 마법의 정수",
 "w_gold_staff": "대현자의 황금 지팡이",
 "d_w_crystal": "수정으로 벼려낸 투명한 검",
 "d_w_sakura": "칼날이 지나간 자리에 벚꽃이 흩날린다",
 "d_w_thunder": "시위를 당기면 번개가 친다",
 "d_w_void": "공허를 들여다보는 지팡이",
 "h_w_comet": "혜성의 꼬리를 벼려 만든 검",
 "h_w_wind": "바람을 가르는 활",
 "h_w_sunrise": "새벽빛을 담은 지팡이",
 "r_aura_infernal": "거대 해골을 산산조각 낸 자의 증표",
 "r_aura_kraken": "폭군 티라노를 굴복시킨 자의 증표",
 "r_aura_shogun": "키클롭스의 외눈을 감기게 한 자의 증표",
 "r_aura_golden": "고대 황룡을 쓰러뜨린 자만 두를 수 있는 빛"
};
for (const it of SHOP) if (FLAVOR[it.id]) it.desc = FLAVOR[it.id];
const RAID_ITEM_NAME = {"r_aura_infernal": {"name": "해골왕 오라", "aura": "jade"}, "r_aura_kraken": {"name": "폭군 오라", "aura": "infernal"}, "r_aura_shogun": {"name": "거인의 오라", "aura": "kraken"}, "r_aura_golden": {"name": "황룡 오라", "aura": "golden"}};
for (const it of SHOP) if (RAID_ITEM_NAME[it.id]) Object.assign(it, RAID_ITEM_NAME[it.id]);
// 레벨이 올라가야 열리는 상점 물건 (새 보상이 계속 열리게)
export const SHOP_UNLOCK = {
  pet_lion: 15, pet_bat: 20, pet_flam: 30, pet_panda: 40, pet_dragon: 60,
  w_golden: 40, w_lavish: 30, w_shadow_sword: 60, w_shadow_bow: 60, w_gold_staff: 60, w_frost_sword: 25, w_flame_sword: 25, w_venom_sword: 35,
  aura_white: 30, aura_black: 50, trail_rainbow: 25, trail_fire: 10,
};
export const DROP_POOL = SHOP.filter((x) => x.drop && !x.raid).map((x) => x.id);

export const shopItem = (id) => SHOP.find((x) => x.id === id);

// ── 보스: 운동 종목 × 도전 시간(거리)마다 다른 보스 ─────────────────
// tier 0: ~30분(~3km) / 1: ~60분(~5km) / 2: ~90분(~10km) / 3: 그 이상
// src: 'na' = Ninja Adventure 보스(nb_<id>), '72' = 0x72 큰 몬스터(2배로 그림)
export const BOSS_DEX = [
  { id: 'ogre', name: '오우거', src: '72', sport: 'gym', tier: 0 },
  { id: 'cyclop', name: '붉은 외눈 악마', src: 'na', sport: 'gym', tier: 1 },
  { id: 'samurai_r', name: '적색 거대 무사', src: 'na', sport: 'gym', tier: 2 },
  { id: 'big_demon', name: '대악마', src: '72', sport: 'gym', tier: 3 },
  { id: 'racoon', name: '분노한 너구리', src: 'na', sport: 'run', tier: 0 },
  { id: 'tengu_b', name: '푸른 텐구', src: 'na', sport: 'run', tier: 1 },
  { id: 'bamboo', name: '식인 대나무', src: 'na', sport: 'run', tier: 2 },
  { id: 'racoon_g', name: '황금 너구리', src: 'na', sport: 'run', tier: 3 },
  { id: 'slime', name: '심해 슬라임', src: 'na', sport: 'swim', tier: 0 },
  { id: 'frog', name: '거대 두꺼비', src: 'na', sport: 'swim', tier: 1 },
  { id: 'squid_g', name: '녹색 크라켄', src: 'na', sport: 'swim', tier: 2 },
  { id: 'squid_r', name: '붉은 크라켄', src: 'na', sport: 'swim', tier: 3 },
  { id: 'flam', name: '업화의 정령', src: 'na', sport: 'tennis', tier: 0 },
  { id: 'cyclop2', name: '초록 외눈 악마', src: 'na', sport: 'tennis', tier: 1 },
  { id: 'tengu_r', name: '붉은 텐구', src: 'na', sport: 'tennis', tier: 2 },
  { id: 'samurai_b', name: '청색 거대 무사', src: 'na', sport: 'tennis', tier: 3 },
  { id: 'slime2', name: '늪 슬라임', src: 'na', sport: 'badminton', tier: 0 },
  { id: 'spirit', name: '서리 혼령', src: 'na', sport: 'badminton', tier: 1 },
  { id: 'bamboo2', name: '불꽃 대나무', src: 'na', sport: 'badminton', tier: 2 },
  { id: 'frog2', name: '독두꺼비 왕', src: 'na', sport: 'badminton', tier: 3 },
];
export const BOSS_TIER_NAMES = ['30분 이하', '60분 이하', '90분 이하', '90분 초과'];
export function bossTierFor(goal) {
  if (goal.type === 'dist') return goal.km <= 3 ? 0 : goal.km <= 5 ? 1 : goal.km <= 10 ? 2 : 3;
  const m = goal.min;
  return m <= 30 ? 0 : m <= 60 ? 1 : m <= 90 ? 2 : 3;
}
export function bossFor(sport, goal) {
  const t = bossTierFor(goal);
  return BOSS_DEX.find((b) => b.sport === sport && b.tier === t) || BOSS_DEX[t];
}
export const bossInfo = (id) => BOSS_DEX.find((b) => b.id === id) || (RAIDS.some((r) => r.boss === id) ? { id, name: RAIDS.find((r) => r.boss === id).name, src: 'na', raid: true } : null);
export const BOSS_FIRST_GOLD = 100; // 보스를 처음 쓰러뜨리면 추가 골드 + 상자 확정
export const BOSS_DROP_CHANCE = 0.25; // 그 뒤로는 처치할 때마다 25% 확률로 상자 외형

// ── 몬스터 도감 이름 ─────────────────────────────────────────
export const MOB_NAMES = {
  tiny_zombie: '꼬마 좀비', goblin: '고블린', tiny_slug: '꼬마 민달팽이', imp: '임프', skelet: '해골병사', muddy: '진흙 덩어리',
  orc_warrior: '오크 전사', masked_orc: '가면 오크', orc_shaman: '오크 주술사', swampy: '늪 괴물', chort: '초르트', wogol: '워골',
  zombie: '좀비', ice_zombie: '얼음 좀비', necromancer: '강령술사', slug: '민달팽이', ogre: '오우거', big_zombie: '거대 좀비', big_demon: '대악마',
};

// ── 주간 연속 기록 ───────────────────────────────────────────
// 종목마다 정한 '주 N회'를 모두 채우면 그 주 성공 → 골드. 4주 연속마다 보호막 1개 (실패한 주를 한 번 막아줌)
export const STREAK = { baseGold: 30, perWeekGold: 5, maxGold: 60, shieldEvery: 4, maxShields: 3 };
export const streakGold = (weeks) => Math.min(STREAK.maxGold, STREAK.baseGold + STREAK.perWeekGold * Math.max(0, weeks - 1));
// 개인 최고 기록
export const PR = { gold: 10, dailyCap: 3 };
// 헬스 커넥트 유산소 → 💗 하트 (유산소 전용 상점 화폐)
export const HEART = { perTenMin: 1, perKm: 1, perWorkoutMax: 30, stepsPer: 2000, stepsDailyMax: 5 }; // 유산소 10분당 1 + 1km당 1 (기록 하나에 최대 30), 걸음 2000보당 1 (하루 최대 5)

// ── 레이드: 여럿이 함께 잡는 보스 (혼자서는 반드시 실패) ──
// hp = 필요 인원 × 시간 × 0.85 (사람·분). 참가자 운동 시간이 그대로 데미지
// 들어가 있는 동안 보스가 계속 공격 → 내 체력이 줄어요. 정원이 다 차면 70 정도만 깎이고, 인원이 적을수록 빨리 깎여요
export const RAIDS = [
  { id: 'raid30', min: 30, need: 2, boss: 'raid_skull', scale: 0.75, name: '거대 해골', desc: '두 사람이면 충분! 레이드 입문용' },
  { id: 'raid60', min: 60, need: 2, boss: 'raid_trex', scale: 0.75, name: '폭군 티라노', desc: '둘이서 한 시간 버텨야 해요' },
  { id: 'raid90', min: 90, need: 3, boss: 'raid_cyclope', scale: 0.8, name: '외눈 거인 키클롭스', desc: '세 명이 90분, 방심하면 쓰러져요' },
  { id: 'raid120', min: 120, need: 4, boss: 'dragon_y', scale: 0.6, name: '고대 황룡', desc: '네 명 풀파티로 두 시간. 최종 보스' },
];
export const RAID_MAX = 4;
export const raidById = (id) => RAIDS.find((r) => r.id === id);
export const raidItemFor = (id) => SHOP.find((x) => x.raid === id);
export const RAID_MVP_BONUS = 0.5; // MVP(가장 오래 버틴 사람)는 골드 +50%
export const raidHp = (r) => Math.round(r.need * r.min * 0.85); // 사람·분
export const raidDrainPerMin = (r, inCount) => (70 / r.min) * (r.need / Math.max(1, inCount)); // 내 체력 감소 / 분
export function raidReward(r) { return { xp: Math.round(r.min * BOSS.xpPerMin * 2.5), gold: Math.round(r.min * 1.5) + 30, hearts: r.need }; }
