-- 용사는 오늘도 득근 중: 친구 · 레이드
-- Supabase 대시보드 → SQL Editor → New query 에 전체를 붙여넣고 Run

-- 1) 프로필: 친구 코드로 찾을 수 있는 공개 정보 (닉네임·레벨·직업만)
create table if not exists public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  code       text unique not null,          -- 친구 코드 (예: HDG7K3Q2A)
  nickname   text not null default '',
  lv         int  not null default 1,
  cls        text,
  tier       int  not null default 0,
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
alter table public.profiles enable row level security;
drop policy if exists "profiles_read" on public.profiles;
drop policy if exists "profiles_write_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_read" on public.profiles for select to authenticated using (true);
create policy "profiles_write_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 2) 친구: 요청한 사람 → 받은 사람, 받은 사람이 수락하면 accepted
create table if not exists public.friendships (
  requester  uuid not null references auth.users (id) on delete cascade,
  addressee  uuid not null references auth.users (id) on delete cascade,
  status     text not null default 'pending',   -- pending | accepted
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
grant select, insert, update, delete on public.friendships to authenticated;
alter table public.friendships enable row level security;
drop policy if exists "fr_read" on public.friendships;
drop policy if exists "fr_insert" on public.friendships;
drop policy if exists "fr_accept" on public.friendships;
drop policy if exists "fr_delete" on public.friendships;
create policy "fr_read" on public.friendships for select to authenticated using ((select auth.uid()) in (requester, addressee));
create policy "fr_insert" on public.friendships for insert to authenticated with check ((select auth.uid()) = requester and status = 'pending');
create policy "fr_accept" on public.friendships for update to authenticated using ((select auth.uid()) = addressee) with check ((select auth.uid()) = addressee);
create policy "fr_delete" on public.friendships for delete to authenticated using ((select auth.uid()) in (requester, addressee));

-- 3) 레이드: 방장이 만들고 친구를 초대, 참가자는 자기 줄만 고침
create table if not exists public.raids (
  id         uuid primary key default gen_random_uuid(),
  host       uuid not null references auth.users (id) on delete cascade,
  boss       text not null,
  minutes    int  not null,
  need       int  not null,
  status     text not null default 'recruit',   -- recruit | active | won | lost | canceled
  start_at   timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.raid_members (
  raid_id     uuid not null references public.raids (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'invited',  -- invited | accepted | declined | in | left | dead | done
  credited_ms bigint not null default 0,         -- 레이드 보스에게 넣은 운동 시간
  updated_at  timestamptz not null default now(),
  primary key (raid_id, user_id)
);
grant select, insert, update, delete on public.raids to authenticated;
grant select, insert, update, delete on public.raid_members to authenticated;
alter table public.raids enable row level security;
alter table public.raid_members enable row level security;

-- 내가 방장이거나 참가자인 레이드인지 (정책끼리 서로 부르며 무한 반복되지 않게 따로 함수로)
create or replace function public.in_raid(r uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.raids x where x.id = r and x.host = (select auth.uid()))
      or exists (select 1 from public.raid_members m where m.raid_id = r and m.user_id = (select auth.uid()));
$$;
create or replace function public.is_raid_host(r uuid) returns boolean
language sql security definer stable set search_path = '' as $$
  select exists (select 1 from public.raids x where x.id = r and x.host = (select auth.uid()));
$$;
grant execute on function public.in_raid(uuid) to authenticated;
grant execute on function public.is_raid_host(uuid) to authenticated;

drop policy if exists "raids_read" on public.raids;
drop policy if exists "raids_insert" on public.raids;
drop policy if exists "raids_update" on public.raids;
drop policy if exists "raids_delete" on public.raids;
create policy "raids_read" on public.raids for select to authenticated using ((select auth.uid()) = host or public.in_raid(id));
create policy "raids_insert" on public.raids for insert to authenticated with check ((select auth.uid()) = host);
create policy "raids_update" on public.raids for update to authenticated using ((select auth.uid()) = host);
create policy "raids_delete" on public.raids for delete to authenticated using ((select auth.uid()) = host);

drop policy if exists "rm_read" on public.raid_members;
drop policy if exists "rm_insert" on public.raid_members;
drop policy if exists "rm_update" on public.raid_members;
drop policy if exists "rm_delete" on public.raid_members;
create policy "rm_read" on public.raid_members for select to authenticated using (public.in_raid(raid_id));
create policy "rm_insert" on public.raid_members for insert to authenticated with check (public.is_raid_host(raid_id));
create policy "rm_update" on public.raid_members for update to authenticated using ((select auth.uid()) = user_id or public.is_raid_host(raid_id));
create policy "rm_delete" on public.raid_members for delete to authenticated using (public.is_raid_host(raid_id));
