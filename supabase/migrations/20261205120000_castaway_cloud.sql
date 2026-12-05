-- Castaway Isle Track 8 cloud schema. All objects are namespaced and additive.
-- Cloud saves and analytics require an authenticated Supabase user; no service-role key is used in the browser.

create table if not exists public.castaway_cloud_saves (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 1572864),
  updated_at timestamptz not null default now()
);

alter table public.castaway_cloud_saves enable row level security;
revoke all on public.castaway_cloud_saves from public, anon, authenticated;
grant select (user_id, payload, updated_at), insert (user_id, payload, updated_at), update (payload, updated_at)
  on public.castaway_cloud_saves to authenticated;

drop policy if exists castaway_cloud_saves_select_own on public.castaway_cloud_saves;
create policy castaway_cloud_saves_select_own on public.castaway_cloud_saves
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists castaway_cloud_saves_insert_own on public.castaway_cloud_saves;
create policy castaway_cloud_saves_insert_own on public.castaway_cloud_saves
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists castaway_cloud_saves_update_own on public.castaway_cloud_saves;
create policy castaway_cloud_saves_update_own on public.castaway_cloud_saves
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.castaway_touch_cloud_save()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.castaway_touch_cloud_save() from public, anon, authenticated;

drop trigger if exists castaway_cloud_save_touch on public.castaway_cloud_saves;
create trigger castaway_cloud_save_touch
  before update on public.castaway_cloud_saves
  for each row execute function public.castaway_touch_cloud_save();

create table if not exists public.castaway_scores (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  days integer not null check (days between 1 and 36500),
  landmarks integer not null check (landmarks between 0 and 8),
  ending text not null check (ending in ('signal', 'voyage', 'death', 'exploring')),
  created_at timestamptz not null default now()
);

create index if not exists castaway_scores_leaderboard_idx
  on public.castaway_scores (days desc, landmarks desc, created_at asc);
create index if not exists castaway_scores_player_recent_idx
  on public.castaway_scores (player_id, created_at desc);
alter table public.castaway_scores enable row level security;
revoke all on public.castaway_scores from public, anon, authenticated;
grant select (display_name, days, landmarks, ending, created_at) on public.castaway_scores to anon, authenticated;
drop policy if exists castaway_scores_public_select on public.castaway_scores;
create policy castaway_scores_public_select on public.castaway_scores
  for select to anon, authenticated using (true);

create or replace view public.castaway_public_scores with (security_invoker = true) as
  select display_name, days, landmarks, ending, created_at
  from public.castaway_scores;
grant select on public.castaway_public_scores to anon, authenticated;

create or replace function public.castaway_submit_score(
  p_days integer,
  p_landmarks integer,
  p_ending text,
  p_display_name text default 'Castaway'
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_player_id uuid := auth.uid();
  v_display_name text;
  v_score_id uuid;
begin
  if v_player_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;
  if p_days is null or p_days < 1 or p_days > 36500 then
    raise exception 'Survival days are outside the allowed range.' using errcode = '22023';
  end if;
  if p_landmarks is null or p_landmarks < 0 or p_landmarks > 8 then
    raise exception 'Landmark count is outside the allowed range.' using errcode = '22023';
  end if;
  if p_ending is null or p_ending not in ('signal', 'voyage', 'death', 'exploring') then
    raise exception 'Unknown ending.' using errcode = '22023';
  end if;

  v_display_name := regexp_replace(coalesce(p_display_name, 'Castaway'), '[^[:alnum:] _-]', '', 'g');
  v_display_name := left(coalesce(nullif(btrim(v_display_name), ''), 'Castaway'), 24);
  perform pg_advisory_xact_lock(hashtextextended(v_player_id::text, 0));
  if exists (
    select 1 from public.castaway_scores
    where player_id = v_player_id and created_at > now() - interval '15 seconds'
  ) then
    raise exception 'Please wait before submitting another score.' using errcode = 'P0001';
  end if;

  insert into public.castaway_scores (player_id, display_name, days, landmarks, ending)
  values (v_player_id, v_display_name, p_days, p_landmarks, p_ending)
  returning id into v_score_id;
  return v_score_id;
end;
$$;
revoke all on function public.castaway_submit_score(integer, integer, text, text) from public, anon;
grant execute on function public.castaway_submit_score(integer, integer, text, text) to authenticated;

create table if not exists public.castaway_analytics_events (
  player_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null check (char_length(event_id) between 1 and 140),
  event_name text not null check (char_length(event_name) between 1 and 40),
  event_at timestamptz not null,
  session_id text,
  received_at timestamptz not null default now(),
  primary key (player_id, event_id)
);
create index if not exists castaway_analytics_received_idx
  on public.castaway_analytics_events (received_at desc);
alter table public.castaway_analytics_events enable row level security;
revoke all on public.castaway_analytics_events from public, anon, authenticated;

create or replace function public.castaway_log_events(p_events jsonb)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_player_id uuid := auth.uid();
  v_event jsonb;
  v_event_id text;
  v_event_name text;
  v_event_at_ms bigint;
  v_event_at timestamptz;
  v_session_id text;
  v_rows integer;
  v_inserted integer := 0;
begin
  if v_player_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'Event batch must be an array.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_events) > 25 then
    raise exception 'Event batch must contain at most 25 events.' using errcode = '22023';
  end if;

  for v_event in select value from jsonb_array_elements(p_events) loop
    v_event_id := left(coalesce(v_event->>'id', ''), 140);
    v_event_name := left(coalesce(v_event->>'name', ''), 40);
    if v_event_id = '' or v_event_name not in (
      'session_start', 'session_end', 'retention_d1_return', 'retention_d7_return', 'retention_d30_return',
      'gather', 'first_gather', 'craft', 'first_craft', 'fire_lit', 'first_fire',
      'landmark_discovered', 'first_landmark', 'mystery_clue_found', 'first_clue',
      'settler_met', 'shelter_built', 'first_night_survived', 'day_reached', 'ending_reached',
      'mission_completed', 'achievement_unlocked', 'funnel_completed'
    ) then
      raise exception 'Event is missing an ID or is not in the allow-list.' using errcode = '22023';
    end if;
    if coalesce(v_event->>'at', '') !~ '^[0-9]{13}$' then
      raise exception 'Event timestamp is invalid.' using errcode = '22023';
    end if;
    v_event_at_ms := (v_event->>'at')::bigint;
    v_event_at := to_timestamp(v_event_at_ms::double precision / 1000.0);
    if v_event_at < now() - interval '90 days' or v_event_at > now() + interval '5 minutes' then
      raise exception 'Event timestamp is outside the accepted window.' using errcode = '22023';
    end if;
    v_session_id := nullif(left(coalesce(v_event->>'sessionId', ''), 100), '');

    insert into public.castaway_analytics_events (player_id, event_id, event_name, event_at, session_id)
    values (v_player_id, v_event_id, v_event_name, v_event_at, v_session_id)
    on conflict (player_id, event_id) do nothing;
    get diagnostics v_rows = row_count;
    v_inserted := v_inserted + v_rows;
  end loop;

  return v_inserted;
end;
$$;
revoke all on function public.castaway_log_events(jsonb) from public, anon;
grant execute on function public.castaway_log_events(jsonb) to authenticated;

-- Let a signed-in player clear Castaway rows without deleting their Supabase login.
create or replace function public.castaway_delete_my_cloud_data()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_player_id uuid := auth.uid();
  v_rows integer;
  v_deleted integer := 0;
begin
  if v_player_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  delete from public.castaway_cloud_saves where user_id = v_player_id;
  get diagnostics v_rows = row_count;
  v_deleted := v_deleted + v_rows;
  delete from public.castaway_scores where player_id = v_player_id;
  get diagnostics v_rows = row_count;
  v_deleted := v_deleted + v_rows;
  delete from public.castaway_analytics_events where player_id = v_player_id;
  get diagnostics v_rows = row_count;
  v_deleted := v_deleted + v_rows;
  return v_deleted;
end;
$$;
revoke all on function public.castaway_delete_my_cloud_data() from public, anon;
grant execute on function public.castaway_delete_my_cloud_data() to authenticated;
