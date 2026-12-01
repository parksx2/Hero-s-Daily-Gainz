-- 용사는 오늘도 득근 중: 클라우드 저장 테이블
-- Supabase 대시보드 → SQL Editor → New query 에 전체를 붙여넣고 Run

-- 1) 계정마다 저장 데이터 한 줄 (게임 전체 상태 JSON)
create table if not exists public.saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,              -- 게임 저장 데이터 전체
  rev        bigint      not null default 1,    -- 저장할 때마다 +1 (다른 폰 기록 덮어쓰기 방지)
  summary    jsonb,                             -- 미리보기용 (닉네임·레벨·세트 수 등)
  device     text,                              -- 마지막으로 저장한 기기
  updated_at timestamptz not null default now()
);

-- 1-1) 로그인한 사용자에게 표 사용 권한 (없으면 'permission denied for table saves')
grant select, insert, update, delete on public.saves to authenticated;

-- 2) 보안: 로그인한 본인 줄만 읽고 쓸 수 있음 (다른 사람 데이터는 안 보임)
alter table public.saves enable row level security;

drop policy if exists "saves_select_own" on public.saves;
drop policy if exists "saves_insert_own" on public.saves;
drop policy if exists "saves_update_own" on public.saves;
drop policy if exists "saves_delete_own" on public.saves;
create policy "saves_select_own" on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "saves_insert_own" on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saves_update_own" on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "saves_delete_own" on public.saves for delete to authenticated using ((select auth.uid()) = user_id);

-- 3) 앱 안에서 '계정 삭제' (본인 계정만 지움, 저장 데이터도 같이 삭제됨)
create or replace function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
