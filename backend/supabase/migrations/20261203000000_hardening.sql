-- ───────── 보안·성능 점검 반영 ─────────
-- 1) RLS 정책의 auth.uid() → (select auth.uid()) : 행마다 다시 부르지 않고 한 번만 계산
-- 2) rooms 전체 조회 정책 삭제 : 지금은 누구나 최근 24시간 방 코드 목록을 볼 수 있었음
-- 3) players / rooms / game_sessions 직접 추가 정책 삭제 → 검증·횟수 제한이 있는 함수 2개로만 기록
--    (방 기록 = 플레이어 + 방을 한 트랜잭션으로)
-- 4) 카카오 가입 시 profiles 자동 생성 트리거
-- 5) 내부용 함수 실행 권한 정리

-- ── 1. 정책 다시 만들기 ──
drop policy if exists "own profile read" on profiles;
create policy "own profile read" on profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "own profile insert" on profiles;
create policy "own profile insert" on profiles for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "own profile update" on profiles;
create policy "own profile update" on profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "own history read" on game_history;
create policy "own history read" on game_history for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own history insert" on game_history;
create policy "own history insert" on game_history for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "own history delete" on game_history;
create policy "own history delete" on game_history for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "own blocks read" on blocks;
create policy "own blocks read" on blocks for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own blocks insert" on blocks;
create policy "own blocks insert" on blocks for insert to authenticated
  with check (user_id = (select auth.uid()) and (select count(*) from blocks b where b.user_id = (select auth.uid())) < 500);
drop policy if exists "own blocks delete" on blocks;
create policy "own blocks delete" on blocks for delete to authenticated using (user_id = (select auth.uid()));

-- ── 2·3. 방/판 기록은 함수로만 ──
drop policy if exists "read recent rooms" on rooms;
drop policy if exists "insert rooms" on rooms;
drop policy if exists "insert players" on players;
drop policy if exists "insert sessions" on game_sessions;
create index if not exists players_created_idx on players (created_at);
create index if not exists rooms_created_idx on rooms (created_at);

-- IP별 호출 기록 (횟수 제한용, 3일 뒤 삭제). 클라이언트 접근 불가
create table if not exists rate_log (
  id bigint generated always as identity primary key,
  ip text not null,
  kind text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_log_idx on rate_log (ip, kind, created_at desc);
alter table rate_log enable row level security;

-- 횟수 제한 확인 + 기록. 넘으면 false
create or replace function rate_ok(p_kind text, p_limit int) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_ip text := request_ip();
begin
  if v_ip is null then return true; end if;
  if (select count(*) from rate_log where ip = v_ip and kind = p_kind and created_at > now() - interval '1 hour') >= p_limit then return false; end if;
  insert into rate_log (ip, kind) values (v_ip, p_kind);
  return true;
end $$;

-- 방 만들기 기록: 플레이어 + 방을 한 번에 (IP당 시간당 60개)
create or replace function log_room(p_code text, p_host uuid, p_nickname text, p_avatar text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_code is null or p_code !~ '^[A-Z0-9]{6}$' or p_host is null then return false; end if;
  if p_nickname is null or char_length(trim(p_nickname)) not between 1 and 10 then return false; end if;
  if p_avatar is null or char_length(p_avatar) > 20 then p_avatar := 'rabbit'; end if;
  if not rate_ok('room', 60) then return false; end if;
  insert into players (id, nickname, avatar_id) values (p_host, trim(p_nickname), p_avatar) on conflict (id) do nothing;
  insert into rooms (room_code, host_id, status, expires_at) values (p_code, p_host, 'WAITING', now() + interval '6 hours');
  return true;
end $$;

-- 판 결과 기록 (IP당 시간당 120개, 같은 판은 한 번만)
-- 무승부면 승자 없음 → 기본값 null (생성된 TS 타입에서 선택 인자로 보이게)
create or replace function log_session(p_code text, p_session uuid, p_game text, p_winner uuid default null, p_result jsonb default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_room uuid;
begin
  if p_session is null or p_code is null or p_code !~ '^[A-Z0-9]{6}$' then return false; end if;
  if p_game is null or p_game not in ('apple','halli','draw','rush','block','spot','word','quiz','bomb','memory','pairs','merge','suika','omok','balance') then return false; end if;
  if p_result is not null and pg_column_size(p_result) >= 8192 then p_result := null; end if;
  if not rate_ok('session', 120) then return false; end if;
  select id into v_room from rooms where room_code = p_code and created_at > now() - interval '1 day' order by created_at desc limit 1;
  insert into game_sessions (id, room_id, game_type, status, end_at, winner_id, result)
  values (p_session, v_room, p_game, 'ENDED', now(), p_winner, p_result)
  on conflict (id) do nothing;
  return true;
end $$;

-- ── 4. 카카오로 가입하면 profiles 자동 생성 (익명 로그인은 제외) ──
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  if coalesce(new.is_anonymous, false) then return new; end if;
  v_name := left(trim(coalesce(new.raw_user_meta_data->>'nickname', new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', '')), 10);
  if v_name is null or v_name = '' then v_name := '모모팡친구'; end if;
  insert into profiles (id, nickname) values (new.id, v_name) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ── 5. 실행 권한 ──
-- Supabase는 public 스키마 함수에 anon/authenticated 실행 권한을 기본으로 줘서, public만 막으면 부족해요
revoke all on function request_ip() from public, anon, authenticated;
revoke all on function rate_ok(text, int) from public, anon, authenticated;
revoke all on function game_history_guard() from public, anon, authenticated;
revoke all on function handle_new_user() from public, anon, authenticated;
revoke all on function log_room(text, uuid, text, text) from public;
grant execute on function log_room(text, uuid, text, text) to anon, authenticated;
revoke all on function log_session(text, uuid, text, uuid, jsonb) from public;
grant execute on function log_session(text, uuid, text, uuid, jsonb) to anon, authenticated;
-- 예전 마이그레이션에서 anon까지 막지 않았던 것들 다시 확인
revoke all on function report_player(uuid, uuid, text, text, text, text, text) from public;
revoke all on function match_restricted_until(uuid) from public;
revoke all on function top_players(uuid, int) from public;
revoke all on function record_game(uuid, text, text, boolean, text, text) from public;

-- ── 정리 작업에 rate_log 추가 ──
create or replace function public.cleanup_old_data() returns void language sql security definer set search_path = public as $$
  delete from rooms where created_at < now() - interval '30 days';
  delete from players p where p.created_at < now() - interval '30 days' and not exists (select 1 from rooms r where r.host_id = p.id);
  delete from player_stats where user_id is null and updated_at < now() - interval '365 days';
  delete from reports where status <> 'open' and created_at < now() - interval '365 days';
  delete from record_log where created_at < now() - interval '3 days';
  delete from session_wins where created_at < now() - interval '3 days';
  delete from rate_log where created_at < now() - interval '3 days';
$$;
revoke all on function public.cleanup_old_data() from public, anon, authenticated;
