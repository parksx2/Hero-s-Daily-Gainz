-- 레이드 초대 링크 (카카오톡·다른 앱으로 보내는 초대)
-- Supabase → SQL Editor에 붙여넣고 Run. 여러 번 실행해도 안전해요.

-- 레이드마다 비밀 토큰: 링크를 아는 사람만 참가할 수 있게
alter table public.raids add column if not exists invite_token uuid not null default gen_random_uuid();

-- 링크로 들어온 사람이 참가 전에 볼 정보 (아직 멤버가 아니라 표를 직접 못 읽어서 함수로)
create or replace function public.raid_invite_info(p_raid uuid, p_token uuid) returns json
language sql security definer stable set search_path = '' as $$
  select json_build_object(
    'id', r.id, 'boss', r.boss, 'minutes', r.minutes, 'need', r.need, 'status', r.status, 'start_at', r.start_at, 'host', r.host,
    'host_name', (select p.nickname from public.profiles p where p.user_id = r.host),
    'count', (select count(*) from public.raid_members m where m.raid_id = r.id and m.status in ('accepted', 'in', 'left', 'dead', 'done')))
  from public.raids r where r.id = p_raid and r.invite_token = p_token;
$$;

-- 링크로 참가: 레이드 멤버가 되고, 방장과 자동으로 친구가 됨 (최대 4명)
create or replace function public.join_raid_by_link(p_raid uuid, p_token uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r public.raids;
  n int;
  cur text;
begin
  if me is null then raise exception 'login required'; end if;
  select * into r from public.raids where id = p_raid and invite_token = p_token;
  if not found then raise exception 'invalid invite'; end if;
  if r.status not in ('recruit', 'active') then raise exception 'raid closed'; end if;
  if r.status = 'active' and r.start_at + make_interval(mins => r.minutes) < now() then raise exception 'raid ended'; end if;
  -- 레이드는 한 번에 하나만: 다른 진행 중인 레이드에 방장이거나 참가 중이면 거절
  if exists (
    select 1 from public.raids x
    where x.id <> p_raid and x.status in ('recruit', 'active')
      and (x.start_at is null or x.start_at + make_interval(mins => x.minutes) > now())
      and (x.host = me or exists (select 1 from public.raid_members m where m.raid_id = x.id and m.user_id = me and m.status in ('accepted', 'in', 'left')))
  ) then raise exception 'busy'; end if;
  select status into cur from public.raid_members where raid_id = p_raid and user_id = me;
  if cur is null or cur in ('invited', 'declined') then
    select count(*) into n from public.raid_members where raid_id = p_raid and status in ('accepted', 'in', 'left', 'dead', 'done');
    if n >= 4 then raise exception 'raid full'; end if;
  end if;
  insert into public.raid_members (raid_id, user_id, status) values (p_raid, me, 'accepted')
  on conflict (raid_id, user_id) do update
    set status = case when public.raid_members.status in ('invited', 'declined') then 'accepted' else public.raid_members.status end,
        updated_at = now();
  if me <> r.host then
    update public.friendships set status = 'accepted'
      where (requester = me and addressee = r.host) or (requester = r.host and addressee = me);
    if not found then
      insert into public.friendships (requester, addressee, status) values (me, r.host, 'accepted') on conflict do nothing;
    end if;
  end if;
  return 'ok';
end $$;

grant execute on function public.raid_invite_info(uuid, uuid) to authenticated;
grant execute on function public.join_raid_by_link(uuid, uuid) to authenticated;
