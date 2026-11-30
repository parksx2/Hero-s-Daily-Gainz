// ─────────────────────────────────────────────────────────────
//  게임 밸런스 & 콘텐츠 데이터 (숫자는 여기서만 조정하면 됨)
// ─────────────────────────────────────────────────────────────

export const REWARD = {
  attend: { xp: 10, gold: 5, hp: 10 },       // 장소 GPS 출석
  workout: { xp: 40, gold: 10, hp: 30 },     // 평소 운동량 수행 (기준 미션)
  goalMultiplier: 2.5,                        // 목표 달성 = 기준 미션 × 2.5
  goalGold: 50,
  goalHp: 50,
  kill: { xp: 1, gold: 1 },                   // 몬스터 처치 (아주 소량)
  bossKill: { xp: 3, gold: 5 },
};
export const GOAL_XP = Math.round(REWARD.workout.xp * REWARD.goalMultiplier); // 100

export const GOAL_LOCK_DAYS = 7;       // 목표 설정 후 변경/달성 불가 기간
export const ATTEND_RADIUS_M = 150;    // 출석 인정 반경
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
    name: '헬스', icon: 'weapon_big_hammer', place: true, placeLabel: '헬스장',
    osm: ['leisure=fitness_centre', 'leisure=sports_centre'],
    workoutText: '평소 루틴대로 운동 완료',
    metrics: [
      { id: 'bench', name: '벤치프레스', unit: 'kg', step: 2.5, def: 40 },
      { id: 'squat', name: '스쿼트', unit: 'kg', step: 2.5, def: 50 },
      { id: 'dead', name: '데드리프트', unit: 'kg', step: 2.5, def: 60 },
    ],
  },
  swim: {
    name: '수영', icon: 'flask_big_blue', place: true, placeLabel: '수영장',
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
    name: '테니스', icon: 'weapon_mace', place: true, placeLabel: '테니스장',
    osm: ['sport=tennis'],
    workoutText: '평소만큼 테니스 완료',
    metrics: [
      { id: 'rally', name: '연속 랠리', unit: '회', step: 1, def: 10 },
    ],
  },
  badminton: {
    name: '배드민턴', icon: 'weapon_arrow', place: true, placeLabel: '배드민턴장',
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
    name: '전사', body: 'knight', attack: 'melee', range: 14, atkInterval: 0.55, dmg: 1,
    desc: '튼튼한 근접 딜러. 묵직하게 베어 넘긴다.',
    titles: ['견습 전사', '기사', '성기사', '검성'],
    weapons: ['weapon_rusty_sword', 'weapon_regular_sword', 'weapon_knight_sword', 'weapon_lavish_sword'],
  },
  archer: {
    name: '궁수', body: 'elf', attack: 'arrow', range: 70, atkInterval: 0.7, dmg: 1,
    desc: '멀리서 화살을 쏜다. 다가오기 전에 끝낸다.',
    titles: ['견습 궁수', '레인저', '저격수', '신궁'],
    weapons: ['weapon_bow', 'weapon_bow', 'weapon_bow_2', 'weapon_bow_2'],
  },
  mage: {
    name: '마법사', body: 'wizzard', attack: 'magic', range: 60, atkInterval: 0.8, dmg: 1.4,
    desc: '마법 구체로 한 방에 크게. 느리지만 강하다.',
    titles: ['견습 마법사', '위저드', '아크메이지', '대마도사'],
    weapons: ['weapon_green_magic_staff', 'weapon_green_magic_staff', 'weapon_red_magic_staff', 'weapon_red_magic_staff'],
  },
  rogue: {
    name: '도적', body: 'lizard', attack: 'melee', range: 12, atkInterval: 0.35, dmg: 0.7,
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

// ── 몬스터 (레벨 구간별 등장) ─────────────────────────────────
export const MONSTER_BANDS = [
  { minLv: 1, mobs: ['tiny_zombie', 'goblin', 'imp', 'skelet', 'tiny_slug'], boss: 'slug', hp: 3 },
  { minLv: 20, mobs: ['orc_warrior', 'masked_orc', 'orc_shaman', 'chort', 'muddy', 'swampy'], boss: 'big_zombie', hp: 4 },
  { minLv: 60, mobs: ['wogol', 'zombie', 'ice_zombie', 'necromancer', 'chort'], boss: 'ogre', hp: 5 },
  { minLv: 100, mobs: ['necromancer', 'ice_zombie', 'masked_orc', 'wogol'], boss: 'big_demon', hp: 6 },
];
export function bandForLevel(lv) {
  let b = MONSTER_BANDS[0];
  for (const x of MONSTER_BANDS) if (lv >= x.minLv) b = x;
  return b;
}
