-- 용사는 오늘도 득근 중: 보안 강화 + 💎(유료 재화) 서버 관리
-- Supabase → SQL Editor → New query에 전체를 붙여넣고 Run. 여러 번 실행해도 안전해요.
-- (schema.sql · social.sql · push.sql · invite.sql 을 먼저 실행한 상태여야 해요)

-- ═══════════════════════════════════════════════════════════════
-- 1) 💎 지갑: 잔액은 서버만 바꿀 수 있음 (앱은 읽기만, 변경은 아래 함수로만)
-- ═══════════════════════════════════════════════════════════════
create table if not exists public.wallets (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  gems       int  not null default 0 check (gems >= 0),
  updated_at timestamptz not null default now()
);
-- 모든 💎 변동 기록 (같은 상자·같은 구매가 두 번 처리되지 않게 ref로 막음)
create table if not exists public.gem_ledger (
  id         bigserial primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  delta      int  not null,
  reason     text not null,   -- chest | challenge | rebirth | shop | advance | iap | admin
  ref        text not null,   -- 상자 id, 챌린지 id, 아이템 id 등
  created_at timestamptz not null default now(),
  unique (user_id, reason, ref)
);
create index if not exists gem_ledger_user_time on public.gem_ledger (user_id, created_at desc);

alter table public.wallets enable row level security;
alter table public.gem_ledger enable row level security;
revoke all on public.wallets from anon, authenticated;
revoke all on public.gem_ledger from anon, authenticated;
grant select on public.wallets to authenticated;
grant select on public.gem_ledger to authenticated;
drop policy if exists "wallet_read_own" on public.wallets;
drop policy if exists "ledger_read_own" on public.gem_ledger;
create policy "wallet_read_own" on public.wallets for select to authenticated using ((select auth.uid()) = user_id);
create policy "ledger_read_own" on public.gem_ledger for select to authenticated using ((select auth.uid()) = user_id);

-- 잔액 조회 (지갑이 없으면 0으로 만들어 줌)
create or replace function public.gem_balance() returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g int;
begin
  if me is null then raise exception 'login required'; end if;
  insert into public.wallets (user_id) values (me) on conflict do nothing;
  select gems into g from public.wallets where user_id = me;
  return g;
end $$;

-- 💎 받기: 이유별로 서버가 금액·횟수를 검사 (앱을 조작해도 정해진 한도 이상은 못 받음)
create or replace function public.gem_grant(p_reason text, p_ref text, p_amount int) returns int
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  n int; g int;
begin
  if me is null then raise exception 'login required'; end if;
  if p_ref is null or length(p_ref) = 0 or length(p_ref) > 80 then raise exception 'bad ref'; end if;
  -- 이미 처리한 보상이면 그대로 잔액만 돌려줌 (네트워크 재시도 안전)
  if exists (select 1 from public.gem_ledger where user_id = me and reason = p_reason and ref = p_ref) then
    return public.gem_balance();
  end if;
  if p_reason = 'chest' then
    -- 상자: 황금 2개 · 전설 8개, 하루 최대 6번 (일일 상자 3 + 챌린지 보상 상자)
    if p_amount not in (2, 8) then raise exception 'bad amount'; end if;
    select count(*) into n from public.gem_ledger where user_id = me and reason = 'chest' and created_at > now() - interval '1 day';
    if n >= 6 then raise exception 'limit'; end if;
  elsif p_reason = 'challenge' then
    -- 챌린지 성공: 최대 500개, 7일에 한 번 (가장 짧은 챌린지가 1주)
    if p_amount < 1 or p_amount > 500 then raise exception 'bad amount'; end if;
    if exists (select 1 from public.gem_ledger where user_id = me and reason = 'challenge' and created_at > now() - interval '6 days') then raise exception 'limit'; end if;
  elsif p_reason = 'rebirth' then
    -- 환생: 회차마다 100 → 150 → … 최대 300, 서버가 회차를 셈. 7일에 한 번
    select count(*) into n from public.gem_ledger where user_id = me and reason = 'rebirth';
    if p_amount <> least(300, 100 + 50 * n) then raise exception 'bad amount'; end if;
    if exists (select 1 from public.gem_ledger where user_id = me and reason = 'rebirth' and created_at > now() - interval '7 days') then raise exception 'limit'; end if;
  else
    raise exception 'bad reason'; -- 결제(iap)·관리자 지급은 서버 함수(service role)로만
  end if;
  insert into public.wallets (user_id) values (me) on conflict do nothing;
  insert into public.gem_ledger (user_id, delta, reason, ref) values (me, p_amount, p_reason, p_ref);
  update public.wallets set gems = gems + p_amount, updated_at = now() where user_id = me returning gems into g;
  return g;
end $$;

-- 💎 쓰기: 잔액이 모자라면 실패. 같은 ref로 두 번 쓰면 한 번만 빠짐
create or replace function public.gem_spend(p_reason text, p_ref text, p_amount int) returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g int;
begin
  if me is null then raise exception 'login required'; end if;
  if p_reason not in ('shop', 'advance') then raise exception 'bad reason'; end if;
  if p_amount < 1 or p_amount > 100000 then raise exception 'bad amount'; end if;
  if p_ref is null or length(p_ref) = 0 or length(p_ref) > 80 then raise exception 'bad ref'; end if;
  if exists (select 1 from public.gem_ledger where user_id = me and reason = p_reason and ref = p_ref) then
    return public.gem_balance();
  end if;
  insert into public.wallets (user_id) values (me) on conflict do nothing;
  update public.wallets set gems = gems - p_amount, updated_at = now() where user_id = me and gems >= p_amount returning gems into g;
  if g is null then raise exception 'insufficient'; end if;
  insert into public.gem_ledger (user_id, delta, reason, ref) values (me, -p_amount, p_reason, p_ref);
  return g;
end $$;

revoke all on function public.gem_balance() from public, anon;
revoke all on function public.gem_grant(text, text, int) from public, anon;
revoke all on function public.gem_spend(text, text, int) from public, anon;
grant execute on function public.gem_balance() to authenticated;
grant execute on function public.gem_grant(text, text, int) to authenticated;
grant execute on function public.gem_spend(text, text, int) to authenticated;

-- ═══════════════════════════════════════════════════════════════
-- 2) 프로필: 아무나 전체 목록을 못 보게 (나 · 친구(요청 포함) · 같은 레이드만)
--    친구 코드 검색은 아래 함수로만 (코드를 정확히 알아야 1명 나옴)
-- ═══════════════════════════════════════════════════════════════
create or replace function public.can_see_profile(p uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select p = (select auth.uid())
    or exists (select 1 from public.friendships f where (f.requester = (select auth.uid()) and f.addressee = p) or (f.addressee = (select auth.uid()) and f.requester = p))
    or exists (select 1 from public.raid_members a join public.raid_members b on a.raid_id = b.raid_id where a.user_id = (select auth.uid()) and b.user_id = p)
    or exists (select 1 from public.raids r join public.raid_members b on b.raid_id = r.id where r.host = p and b.user_id = (select auth.uid()));
$$;
grant execute on function public.can_see_profile(uuid) to authenticated;
drop policy if exists "profiles_read" on public.profiles;
create policy "profiles_read" on public.profiles for select to authenticated using (public.can_see_profile(user_id));

create or replace function public.find_profile_by_code(p_code text) returns table (user_id uuid, code text, nickname text, lv int, cls text, tier int)
language sql security definer stable set search_path = '' as $$
  select p.user_id, p.code, p.nickname, p.lv, p.cls, p.tier from public.profiles p where p.code = upper(trim(p_code)) limit 1;
$$;
revoke all on function public.find_profile_by_code(text) from public, anon;
grant execute on function public.find_profile_by_code(text) to authenticated;
-- 프로필은 닉네임·레벨·직업만 고칠 수 있음 (친구 코드·주인 바꾸기 금지)
do $$ begin
  alter table public.profiles add constraint profiles_nick_len check (char_length(nickname) <= 20) not valid;
exception when duplicate_object then null; end $$;
revoke update on public.profiles from authenticated;
grant update (nickname, lv, cls, tier, updated_at) on public.profiles to authenticated;

-- ═══════════════════════════════════════════════════════════════
-- 3) 친구: 받은 사람은 '상태'만 바꿀 수 있음 (요청자를 다른 사람으로 바꿔치기 금지)
-- ═══════════════════════════════════════════════════════════════
revoke update on public.friendships from authenticated;
grant update (status) on public.friendships to authenticated;
do $$ begin
  alter table public.friendships add constraint fr_status_ok check (status in ('pending', 'accepted')) not valid;
exception when duplicate_object then null; end $$;

-- ═══════════════════════════════════════════════════════════════
-- 4) 레이드: 정해진 4가지만 만들 수 있고, 방장은 상태·시작 시각만 바꿈
-- ═══════════════════════════════════════════════════════════════
do $$ begin
  alter table public.raids add constraint raids_kind_ok check (
    (boss, minutes, need) in (('raid30', 30, 2), ('raid60', 60, 2), ('raid90', 90, 3), ('raid120', 120, 4))) not valid;
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.raids add constraint raids_status_ok check (status in ('recruit', 'active', 'won', 'lost', 'canceled')) not valid;
exception when duplicate_object then null; end $$;
revoke update on public.raids from authenticated;
grant update (status, start_at) on public.raids to authenticated;

-- 참가자: 상태·기여 시간만 바꿀 수 있음 (다른 레이드로 옮기기 금지)
revoke update on public.raid_members from authenticated;
grant update (status, credited_ms, updated_at) on public.raid_members to authenticated;
do $$ begin
  alter table public.raid_members add constraint rm_status_ok check (status in ('invited', 'accepted', 'declined', 'in', 'left', 'dead', 'done')) not valid;
exception when duplicate_object then null; end $$;

-- 방장은 '나'와 '친구'만 초대할 수 있음 (모르는 사람 초대 스팸 금지)
create or replace function public.is_friend(p uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = (select auth.uid()) and f.addressee = p) or (f.addressee = (select auth.uid()) and f.requester = p)));
$$;
grant execute on function public.is_friend(uuid) to authenticated;
drop policy if exists "rm_insert" on public.raid_members;
create policy "rm_insert" on public.raid_members for insert to authenticated with check (
  public.is_raid_host(raid_id) and (user_id = (select auth.uid()) or (public.is_friend(user_id) and status = 'invited')));

-- 기여 시간 검사: 본인만 올릴 수 있고, 레이드 시작 후 흐른 시간·레이드 길이를 넘을 수 없음
create or replace function public.rm_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.raids; cap bigint;
begin
  if new.credited_ms is distinct from old.credited_ms then
    if (select auth.uid()) is distinct from old.user_id then raise exception 'not yours'; end if;
    select * into r from public.raids where id = old.raid_id;
    if r.start_at is null then raise exception 'not started'; end if;
    cap := least(r.minutes::bigint * 60000, (extract(epoch from (now() - r.start_at)) * 1000)::bigint + 20000);
    if new.credited_ms < 0 or new.credited_ms > cap then new.credited_ms := greatest(0, least(new.credited_ms, cap)); end if;
  end if;
  return new;
end $$;
drop trigger if exists rm_guard on public.raid_members;
create trigger rm_guard before update on public.raid_members for each row execute function public.rm_guard();

-- ═══════════════════════════════════════════════════════════════
-- 5) 테스트용: 내 계정에 💎 넣기 (SQL Editor에서만 실행 가능, 앱에선 못 부름)
--    아래 주석을 풀고 이메일·개수를 바꿔서 실행하세요.
-- ═══════════════════════════════════════════════════════════════
-- insert into public.wallets (user_id, gems)
--   select id, 500 from auth.users where email = 'me@example.com'
--   on conflict (user_id) do update set gems = public.wallets.gems + 500, updated_at = now();
