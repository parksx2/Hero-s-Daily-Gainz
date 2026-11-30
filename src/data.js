// ─────────────────────────────────────────────────────────────
//  게임 밸런스 & 콘텐츠 데이터 (숫자는 여기서만 조정하면 됨)
// ─────────────────────────────────────────────────────────────

export const REWARD = {
  attend: { xp: 10, gold: 5, hp: 10 },       // 장소 GPS 출석
  workout: { xp: 40, gold: 10, hp: 30 },     // 평소 운동량 수행 (기준 미션)
  goalMultiplier: 2.5,                        // 목표 달성 = 기준 미션 × 2.5
  goalGold: 50,
  goalHp: 50,
  killGold: 1,                                // 몬스터 처치 골드 (XP는 killXp() 참고)
};

// ── 사냥 (운동이 주가 되도록 사냥 경험치는 하루 한도) ─────────
export const HUNT_XP_DAILY_CAP = 20;   // 하루 사냥으로 얻을 수 있는 최대 XP (= 평소 운동의 절반)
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
  goldPerMin: 1,
  hp: 30,
  outsideAlertSec: 60,                  // 이 시간 이상 장소를 벗어나 있으면 알림
  remindEveryMin: 10,                   // 이탈 상태가 계속되면 반복 알림 간격
};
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
export function xpToNext(lv) {
  return Math.round(20 + 6 * lv + 0.25 * lv * lv);
}

// 주간 운동 빈도 → 체력이 줄기 시작하기까지 유예일
export function graceDays(totalFreq) {
  const f = Math.max(1, Math.min(7, totalFreq));
  return Math.ceil(7 / f) + 1;
}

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
    name: '전사', body: 'knight', attack: 'melee', range: 14, atkInterval: 0.55, dmg: 1, skill: '회전베기',
    desc: '튼튼한 근접 딜러. 묵직하게 베어 넘긴다.',
    titles: ['견습 전사', '기사', '성기사', '검성'],
    weapons: ['weapon_rusty_sword', 'weapon_regular_sword', 'weapon_knight_sword', 'weapon_lavish_sword'],
  },
  archer: {
    name: '궁수', body: 'elf', attack: 'arrow', range: 70, atkInterval: 0.7, dmg: 1, skill: '삼연사',
    desc: '멀리서 화살을 쏜다. 다가오기 전에 끝낸다.',
    titles: ['견습 궁수', '레인저', '저격수', '신궁'],
    weapons: ['weapon_bow', 'weapon_bow', 'weapon_bow_2', 'weapon_bow_2'],
  },
  mage: {
    name: '마법사', body: 'wizzard', attack: 'magic', range: 60, atkInterval: 0.8, dmg: 1.4, skill: '화염 폭발',
    desc: '마법 구체로 한 방에 크게. 느리지만 강하다.',
    titles: ['견습 마법사', '위저드', '아크메이지', '대마도사'],
    weapons: ['weapon_green_magic_staff', 'weapon_green_magic_staff', 'weapon_red_magic_staff', 'weapon_red_magic_staff'],
  },
  rogue: {
    name: '도적', body: 'lizard', attack: 'melee', range: 12, atkInterval: 0.35, dmg: 0.7, skill: '그림자 연격',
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


// ── 운동 종목별 세부 운동 (기본 화면 드롭다운) ──────────────────
export const EXERCISES = {
  gym: ['벤치프레스', '스쿼트', '데드리프트', '오버헤드프레스', '바벨로우', '풀업', '랫풀다운', '레그프레스', '덤벨프레스', '덤벨컬', '런지', '플랭크', '유산소'],
  swim: ['자유형', '배영', '평영', '접영', '킥판', '인터벌'],
  run: ['조깅', '인터벌', '템포런', '언덕 달리기', 'LSD(장거리)'],
  tennis: ['랠리', '서브 연습', '발리', '게임'],
  badminton: ['랠리', '스매시 연습', '하이클리어', '게임'],
};

// ── 세트 기록 입력 항목 (종목별 / 운동별) ────────────────────────
// k: 저장 키, unit: 단위, step: 증감 단위, def: 처음 값
const F_WEIGHT = { k: 'w', unit: 'kg', step: 2.5, def: 20 };
const F_REPS = { k: 'r', unit: '회', step: 1, def: 10 };
export const SET_FIELDS = {
  gym: [F_WEIGHT, F_REPS],
  swim: [{ k: 'd', unit: 'm', step: 25, def: 50 }],
  run: [{ k: 'd', unit: 'km', step: 0.5, def: 1 }],
  tennis: [{ k: 'm', unit: '분', step: 5, def: 10 }],
  badminton: [{ k: 'm', unit: '분', step: 5, def: 10 }],
};
export const EX_FIELDS = { // 특정 운동만 다른 입력
  '플랭크': [{ k: 's', unit: '초', step: 10, def: 60 }],
  '유산소': [{ k: 'm', unit: '분', step: 5, def: 20 }],
  '풀업': [{ k: 'w', unit: 'kg(추가)', step: 2.5, def: 0 }, F_REPS],
};
export function fieldsFor(sport, ex) { return EX_FIELDS[ex] || SET_FIELDS[sport] || [F_REPS]; }
export function fmtSet(sport, ex, v) {
  return fieldsFor(sport, ex).map((f) => `${v[f.k] ?? 0}${f.unit}`).join(' × ');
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
