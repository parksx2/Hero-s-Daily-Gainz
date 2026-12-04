-- 닉네임 규칙 (서버에서 한 번 더): src/nickname.js 와 같은 규칙. 목록을 고치면 둘 다 고칠 것
-- 1) 한글(완성형)·영문·숫자·띄어쓰기 2~10자, 욕설·성적인 말·사칭·예약어 금지
-- 2) 한 번 정해진 닉네임은 못 바꿈 ('용사'·빈 값일 때만 처음 정할 수 있음)
-- 규칙에 어긋나는 값이 들어오면 에러 대신 조용히 무시(이전 이름 유지, 처음이면 '용사')
-- → 레벨 등 다른 값의 동기화는 막지 않음
create or replace function public.nick_ok(n text) returns boolean language plpgsql immutable as $$
declare
  t text := btrim(coalesce(n, ''));
  flat text; ko text; en text; en_leet text; en_only text; w text;
  ban_ko text[] := array['시발', '씨발', '씨바', '씨빨', '시빨', '씨팔', '시팔', '쓰발', '쒸발', '슈발', '십발', '씹', '좆', '좃', '존나', '졸라', '존내', '병신', '븅신', '빙신', '병쉰', '등신', '개새', '개색', '개세끼', '개쉐', '새끼', '새기', '섀끼', '쌔끼', '미친놈', '미친년', '미친새', '지랄', '염병', '옘병', '썅', '쌍년', '쌍놈', '썅년', '개년', '개놈', '니미', '느금', '니애미', '느그애미', '애미', '애비', '에미', '엠창', '앰창', '닥쳐', '꺼져', '뒤져', '뒈져', '뒤질', '디져', '죽어라', '죽여', '호로새', '호로자식', '후레자식', '상놈', '잡놈', '똘추', '찐따', '장애새', '정신병', '한남충', '김치녀', '된장녀', '메갈', '일베', '틀딱', '급식충', '맘충', '흑형', '깜둥', '쪽바리', '짱깨', '섹스', '쎅스', '섹쓰', '보지', '자지', '보짓', '자짓', '젖꼭', '젖탱', '꼴려', '꼴릿', '발기', '사정해', '자위', '딸딸', '딸치', '야동', '야설', '강간', '성폭', '윤간', '몰카', '몸캠', '조건만남', '조건녀', '성매매', '매춘', '창녀', '창놈', '걸레', '빠구리', '떡치', '노콘', '질싸', '입싸', '오나홀', '딜도', '음란', '변태', '항문', '애널', '페니스', '펠라', '관리자', '운영자', '운영진', '운영팀', '개발자', '개발팀', '공식', '어드민', '고객센터', '고객지원', '시스템', '공지사항', '지엠', '마스터관리', '득근중운영'];
  ban_en text[] := array['fuck', 'fuk', 'fck', 'phuck', 'shit', 'bitch', 'btch', 'cunt', 'dick', 'pussy', 'penis', 'vagina', 'boob', 'tits', 'nipple', 'whore', 'slut', 'rapist', 'nigger', 'nigga', 'faggot', 'bastard', 'asshole', 'dumbass', 'jackass', 'motherf', 'wanker', 'twat', 'porn', 'p0rn', 'nude', 'naked', 'horny', 'milf', 'hentai', 'dildo', 'blowjob', 'handjob', 'orgasm', 'cumshot', 'creampie', 'xxx', 'sex', 'sexy', 'pedophile', 'incest', 'retard', 'nazi', 'hitler', 'kkk', 'admin', 'administrator', 'operator', 'official', 'system', 'support', 'staff', 'moderator', 'developer', 'heroesdaily', 'dailygainz'];
  ban_word text[] := array['ass', 'cum', 'fag', 'tit', 'cock', 'rape', 'anal', 'pedo', 'gm', 'dev', 'mod', 'root', 'null', 'undefined', 'nan', 'true', 'false', 'none', 'script', 'select', 'drop', 'delete', 'insert', 'eval'];
begin
  if char_length(t) < 2 or char_length(t) > 10 then return false; end if;
  if t !~ '^[가-힣a-zA-Z0-9 ]+$' or t ~ ' {2,}' or t ~ '^[0-9 ]+$' then return false; end if;
  flat := lower(regexp_replace(t, '[ _]', '', 'g'));
  ko := regexp_replace(flat, '[0-9a-z]', '', 'g');
  en := regexp_replace(flat, '[^0-9a-z]', '', 'g');
  en_leet := translate(en, '01345789', 'oieastbg');
  en_leet := regexp_replace(en_leet, '[0-9]', '', 'g');
  en_only := regexp_replace(en, '[0-9]', '', 'g');
  foreach w in array ban_ko loop
    if position(w in ko) > 0 or position(w in flat) > 0 then return false; end if;
  end loop;
  foreach w in array ban_en loop
    if position(w in en) > 0 or position(w in en_leet) > 0 or position(w in en_only) > 0 then return false; end if;
  end loop;
  if en_leet = any(ban_word) or en_only = any(ban_word) then return false; end if;
  foreach w in array regexp_split_to_array(lower(t), '[^a-z0-9]+') loop
    if w <> '' and (w = any(ban_word) or translate(w, '01345789', 'oieastbg') = any(ban_word)) then return false; end if;
  end loop;
  return true;
end $$;

create or replace function public.profiles_nick_guard() returns trigger language plpgsql as $$
begin
  if current_setting('app.nick_change', true) = '1' then return new; end if; -- 닉네임 변경권(change_nickname)으로 바꾸는 중
  if tg_op = 'UPDATE' and coalesce(old.nickname, '') not in ('', '용사') then
    new.nickname := old.nickname;                      -- 이미 정해짐 → 못 바꿈
  elsif new.nickname is distinct from '용사' and not public.nick_ok(new.nickname) then
    new.nickname := case when tg_op = 'UPDATE' then coalesce(nullif(old.nickname, ''), '용사') else '용사' end;
  end if;
  return new;
end $$;

drop trigger if exists profiles_nick_guard on public.profiles;
create trigger profiles_nick_guard before insert or update of nickname on public.profiles
  for each row execute function public.profiles_nick_guard();

-- 닉네임 변경권: 💎100을 쓰고 닉네임을 바꿈 (차감과 변경이 한 번에, 둘 중 하나만 되는 일 없음)
create or replace function public.change_nickname(p_nick text) returns int
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); cost int := 100; g int; n text := regexp_replace(btrim(coalesce(p_nick, '')), ' {2,}', ' ', 'g');
begin
  if me is null then raise exception 'login required'; end if;
  if not public.nick_ok(n) then raise exception 'bad nickname'; end if;
  if not exists (select 1 from public.profiles where user_id = me) then raise exception 'no profile'; end if;
  insert into public.wallets (user_id) values (me) on conflict do nothing;
  update public.wallets set gems = gems - cost, updated_at = now() where user_id = me and gems >= cost returning gems into g;
  if g is null then raise exception 'insufficient'; end if;
  insert into public.gem_ledger (user_id, delta, reason, ref) values (me, -cost, 'nickname', gen_random_uuid()::text);
  perform set_config('app.nick_change', '1', true);
  update public.profiles set nickname = n, updated_at = now() where user_id = me;
  perform set_config('app.nick_change', '', true);
  return g;
end $$;
revoke all on function public.change_nickname(text) from public, anon;
grant execute on function public.change_nickname(text) to authenticated;
