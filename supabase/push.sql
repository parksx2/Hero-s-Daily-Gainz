-- 용사는 오늘도 득근 중: 푸시 알림 토큰 + 실시간(레이드·친구)
-- SQL Editor에 전체 붙여넣고 Run

-- 1) 기기별 푸시 토큰 (본인 것만 쓰고 지움, 보내는 건 서버 함수가 함)
create table if not exists public.push_tokens (
  token      text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  platform   text not null default 'android',
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.push_tokens to authenticated;
alter table public.push_tokens enable row level security;
drop policy if exists "pt_own" on public.push_tokens;
create policy "pt_own" on public.push_tokens for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 2) 실시간: 파티원 상태·초대·친구 요청이 바뀌면 앱에 바로 전달
do $$
begin
  begin alter publication supabase_realtime add table public.raid_members; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.raids; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.friendships; exception when duplicate_object then null; end;
end $$;
