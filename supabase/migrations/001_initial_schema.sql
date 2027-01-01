-- =========================================================================
-- THCS Bình Thắng — Complete Supabase PostgreSQL Schema & Hardened RLS
-- Run this in Supabase Dashboard → SQL Editor → New Query → Run
-- =========================================================================

create extension if not exists "pgcrypto";

-- Helper: auto-update updated_at column
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Helper: normalize usernames safely (lowercase letters, numbers, underscore, dot)
create or replace function public.normalize_username(raw text)
returns text
language sql
immutable
set search_path = public
as $$
  select lower(regexp_replace(trim(coalesce(raw, '')), '[^a-zA-Z0-9._-]', '', 'g'));
$$;

-- =========================================================================
-- 1. PROFILES (private user info + role protection + XP/streak stats)
--    NO passwords are ever stored here — Supabase Auth handles passwords.
-- =========================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Học viên tiếng Nhật' check (char_length(full_name) between 1 and 80),
  username text unique check (username is null or (username ~ '^[a-z0-9._-]{3,30}$')),
  email text not null default '' check (char_length(email) <= 255),
  avatar_url text not null default '' check (char_length(avatar_url) <= 500),
  grade smallint check (grade is null or grade between 6 and 9),
  role text not null default 'student' check (role in ('student', 'admin')),
  xp integer not null default 0 check (xp >= 0 and xp <= 10000000),
  level integer not null default 1 check (level >= 1 and level <= 1000),
  streak_days integer not null default 0 check (streak_days >= 0 and streak_days <= 10000),
  longest_streak integer not null default 0 check (longest_streak >= 0 and longest_streak <= 10000),
  last_study_date text check (last_study_date is null or char_length(last_study_date) <= 12),
  daily_word_goal integer not null default 15 check (daily_word_goal between 1 and 200),
  daily_xp_goal integer not null default 100 check (daily_xp_goal between 10 and 2000),
  legacy_firebase_uid text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_username on public.profiles (lower(username));
create index if not exists idx_profiles_grade on public.profiles (grade);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper: check if current authenticated user is admin (reads profiles.role)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Security trigger: block ordinary users from escalating their own role or changing email arbitrarily
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow SQL Editor / service_role (where auth.uid() is null) to manage roles freely
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      -- Prevent self-assigning admin on insert unless email matches verified admin
      if new.role = 'admin' and not (
        coalesce((auth.jwt() ->> 'email_verified')::boolean, false)
        and lower(coalesce(auth.jwt() ->> 'email', '')) = 'tnthienbao230715@gmail.com'
      ) then
        new.role = 'student';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.role is distinct from old.role and not public.is_admin() then
        raise exception 'Không có quyền thay đổi vai trò tài khoản.';
      end if;
      if new.id is distinct from old.id then
        raise exception 'Không thể thay đổi ID tài khoản.';
      end if;
      -- Keep profiles.email aligned with Supabase Auth; block arbitrary tampering by clients
      if new.email is distinct from old.email
         and lower(coalesce(new.email, '')) <> lower(coalesce(auth.jwt() ->> 'email', '')) then
        new.email = old.email;
      end if;
      if new.legacy_firebase_uid is distinct from old.legacy_firebase_uid then
        new.legacy_firebase_uid = old.legacy_firebase_uid;
      end if;
      if new.created_at is distinct from old.created_at then
        new.created_at = old.created_at;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_fields on public.profiles;
create trigger trg_protect_profile_fields
  before insert or update on public.profiles
  for each row execute function public.protect_profile_privileged_fields();

-- Auto-create profile row when a new auth.users account is created (Email/Password OR Google OAuth)
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  raw_username text;
  safe_username text;
  raw_avatar text;
  assigned_role text := 'student';
  candidate_grade smallint := null;
begin
  raw_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Học viên THCS Bình Thắng'
  );
  raw_name := left(raw_name, 80);

  raw_username := public.normalize_username(new.raw_user_meta_data ->> 'username');
  if char_length(raw_username) >= 3 and char_length(raw_username) <= 30 then
    -- Ensure uniqueness cleanly if colliding (e.g. Google signup fallback)
    if exists (select 1 from public.profiles where lower(username) = raw_username) then
      safe_username := left(raw_username, 22) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
    else
      safe_username := raw_username;
    end if;
  else
    safe_username := null;
  end if;

  raw_avatar := left(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture', ''), 500);

  if lower(coalesce(new.email, '')) = 'tnthienbao230715@gmail.com'
     and new.email_confirmed_at is not null then
    assigned_role := 'admin';
  end if;

  if (new.raw_user_meta_data ->> 'grade') ~ '^[6-9]$' then
    candidate_grade := (new.raw_user_meta_data ->> 'grade')::smallint;
  end if;

  insert into public.profiles (
    id, full_name, username, email, avatar_url, grade, role
  ) values (
    new.id, raw_name, safe_username, coalesce(new.email, ''), raw_avatar, candidate_grade, assigned_role
  )
  on conflict (id) do update set
    email = case when excluded.email <> '' then excluded.email else public.profiles.email end,
    avatar_url = case
      when public.profiles.avatar_url = '' and excluded.avatar_url <> '' then excluded.avatar_url
      else public.profiles.avatar_url
    end,
    grade = coalesce(public.profiles.grade, excluded.grade),
    role = case
      when lower(excluded.email) = 'tnthienbao230715@gmail.com' and new.email_confirmed_at is not null then 'admin'
      else public.profiles.role
    end,
    updated_at = now();

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Keep profiles.email and verified admin role synced when auth.users email/confirmation updates
create or replace function public.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set
    email = coalesce(new.email, email),
    role = case
      when lower(coalesce(new.email, '')) = 'tnthienbao230715@gmail.com'
           and new.email_confirmed_at is not null then 'admin'
      else role
    end,
    updated_at = now()
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email, email_confirmed_at on auth.users
  for each row execute function public.handle_auth_user_updated();

-- Lock down RPC execution of trigger functions (never callable directly by browser clients)
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;
revoke execute on function public.handle_auth_user_updated() from public, anon, authenticated;
revoke execute on function public.protect_profile_privileged_fields() from public, anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- =========================================================================
-- 2. AUTH RATE LIMITING (used strictly by Edge Functions with service_role)
-- =========================================================================
create table if not exists public.auth_rate_limits (
  key text primary key,
  attempts integer not null default 0,
  first_attempt_at timestamptz not null default now(),
  locked_until timestamptz
);

-- =========================================================================
-- 3. USER SETTINGS & FULL PLATFORM STATE (cross-device sync)
-- =========================================================================
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  theme_preset text not null default 'sakura',
  language text not null default 'vi',
  target_jlpt text not null default 'N5' check (target_jlpt in ('N5', 'N4', 'N3', 'N2', 'N1')),
  notifications_enabled boolean not null default true,
  platform_state jsonb not null default '{}'::jsonb,
  client_updated_at bigint not null default 0,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_settings_updated_at on public.user_settings;
create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- =========================================================================
-- 4. LEARNING PROGRESS (THCS lessons per grade 6–9)
-- =========================================================================
create table if not exists public.learning_progress (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  grade smallint check (grade is null or grade between 6 and 9),
  lesson_id text not null,
  completed boolean not null default false,
  score integer not null default 0 check (score >= 0 and score <= 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists idx_learning_progress_user on public.learning_progress (user_id);

-- =========================================================================
-- 5. VOCABULARY PROGRESS
-- =========================================================================
create table if not exists public.vocabulary_progress (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  vocabulary_id text not null,
  learned boolean not null default false,
  favorite boolean not null default false,
  review_count integer not null default 0 check (review_count >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  last_reviewed_at timestamptz,
  client_updated_at bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, vocabulary_id)
);

create index if not exists idx_vocab_progress_user on public.vocabulary_progress (user_id);

-- =========================================================================
-- 6. QUIZ HISTORY
-- =========================================================================
create table if not exists public.quiz_history (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id text not null default '',
  deck_id text not null default 'all',
  title text not null default 'Bài kiểm tra',
  difficulty text not null default 'basic' check (difficulty in ('basic', 'intermediate', 'advanced')),
  total_questions integer not null default 1 check (total_questions >= 1),
  score integer not null default 0 check (score >= 0 and score <= 100),
  correct_answers integer not null default 0 check (correct_answers >= 0),
  wrong_answers integer not null default 0 check (wrong_answers >= 0),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  time_limit_minutes integer not null default 0 check (time_limit_minutes >= 0),
  wrong_items jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now()
);

create index if not exists idx_quiz_history_user_time on public.quiz_history (user_id, completed_at desc);

-- =========================================================================
-- 7. KANJI PROGRESS
-- =========================================================================
create table if not exists public.kanji_progress (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  kanji_id text not null,
  mastered boolean not null default false,
  bookmarked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kanji_id)
);

create index if not exists idx_kanji_progress_user on public.kanji_progress (user_id);

-- =========================================================================
-- 8. GRAMMAR PROGRESS
-- =========================================================================
create table if not exists public.grammar_progress (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  grammar_id text not null,
  completed boolean not null default false,
  bookmarked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, grammar_id)
);

create index if not exists idx_grammar_progress_user on public.grammar_progress (user_id);

-- =========================================================================
-- 9. ACHIEVEMENTS
-- =========================================================================
create table if not exists public.achievements (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create index if not exists idx_achievements_user on public.achievements (user_id);

-- =========================================================================
-- 10. ACTIVITY EVENTS (idempotent XP ledger per user)
-- =========================================================================
create table if not exists public.activity_events (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  dedupe_key text not null,
  type text not null check (type in ('vocab_master', 'vocab_review', 'practice', 'quiz', 'import', 'daily_goal')),
  title text not null,
  xp_earned integer not null default 0 check (xp_earned >= 0 and xp_earned <= 500),
  date_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create index if not exists idx_activity_user_time on public.activity_events (user_id, created_at desc);

-- =========================================================================
-- 11. PUBLIC SHARED CATALOG (read by everyone, written ONLY by admin)
-- =========================================================================
create table if not exists public.public_decks (
  id text primary key,
  created_by uuid references auth.users(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 300),
  source_file_name text not null default '' check (char_length(source_file_name) <= 160),
  vocab_count integer not null default 0 check (vocab_count >= 0),
  grammar_count integer not null default 0 check (grammar_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.public_vocab (
  id text primary key,
  created_by uuid references auth.users(id) on delete set null,
  deck_id text not null references public.public_decks(id) on delete cascade,
  kanji text not null default '',
  hiragana text not null default '',
  romaji text not null default '',
  meaning text not null default '',
  note text not null default '',
  category text not null default '',
  raw_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_public_vocab_deck on public.public_vocab (deck_id, raw_index);

create table if not exists public.public_grammar (
  id text primary key,
  created_by uuid references auth.users(id) on delete set null,
  deck_id text not null references public.public_decks(id) on delete cascade,
  sheet_name text not null default '',
  title text not null default '',
  category text not null default 'Ngữ pháp',
  headers jsonb not null default '[]'::jsonb,
  rows_serialized jsonb not null default '[]'::jsonb,
  notes jsonb not null default '[]'::jsonb,
  raw_index integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_public_grammar_deck on public.public_grammar (deck_id, raw_index);

-- =========================================================================
-- 12. PUBLIC LEADERBOARD (ZERO PII — owner updates own stats, admin moderates)
-- =========================================================================
create table if not exists public.leaderboard (
  id uuid primary key references auth.users(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text not null default '' check (char_length(avatar_url) <= 500),
  grade smallint check (grade is null or grade between 6 and 9),
  xp integer not null default 0 check (xp >= 0 and xp <= 10000000),
  level integer not null default 1 check (level >= 1 and level <= 1000),
  streak_days integer not null default 0 check (streak_days >= 0 and streak_days <= 10000),
  mastered_count integer not null default 0 check (mastered_count >= 0 and mastered_count <= 50000),
  is_hidden boolean not null default false,
  is_admin_managed boolean not null default false,
  note text not null default '' check (char_length(note) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_leaderboard_updated_at on public.leaderboard;
create trigger trg_leaderboard_updated_at
  before update on public.leaderboard
  for each row execute function public.set_updated_at();

-- Prevent admin from modifying member stats/name/avatar & prevent member from changing moderation flags
create or replace function public.protect_leaderboard_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'UPDATE' then
      -- Never allow mutating primary key, owner_id, or creation timestamp
      new.id = old.id;
      new.owner_id = old.owner_id;
      new.created_at = old.created_at;

      if public.is_admin() and auth.uid() <> old.owner_id then
        -- Admin moderation only: cannot alter XP, mastered, streak, name, avatar, grade
        new.display_name = old.display_name;
        new.avatar_url = old.avatar_url;
        new.grade = old.grade;
        new.xp = old.xp;
        new.level = old.level;
        new.streak_days = old.streak_days;
        new.mastered_count = old.mastered_count;
      elsif auth.uid() = old.owner_id and not public.is_admin() then
        -- Owner cannot bypass moderation
        new.is_hidden = old.is_hidden;
        new.is_admin_managed = old.is_admin_managed;
        new.note = old.note;
      end if;
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.protect_leaderboard_fields() from public, anon, authenticated;

drop trigger if exists trg_protect_leaderboard_fields on public.leaderboard;
create trigger trg_protect_leaderboard_fields
  before update on public.leaderboard
  for each row execute function public.protect_leaderboard_fields();

-- =========================================================================
-- 13. ROW LEVEL SECURITY (RLS) — STRICT DEFAULT DENY
-- =========================================================================
alter table public.profiles enable row level security;
alter table public.auth_rate_limits enable row level security;
alter table public.user_settings enable row level security;
alter table public.learning_progress enable row level security;
alter table public.vocabulary_progress enable row level security;
alter table public.quiz_history enable row level security;
alter table public.kanji_progress enable row level security;
alter table public.grammar_progress enable row level security;
alter table public.achievements enable row level security;
alter table public.activity_events enable row level security;
alter table public.public_decks enable row level security;
alter table public.public_vocab enable row level security;
alter table public.public_grammar enable row level security;
alter table public.leaderboard enable row level security;

-- profiles: strictly owner-only authenticated (zero exposure of private emails/usernames to other users or anon)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id and role = 'student');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id)
  with check (auth.uid() = id);

-- auth_rate_limits: NO direct client access (service_role Edge Functions only)
revoke all on public.auth_rate_limits from anon, authenticated;

-- user_settings
drop policy if exists "user_settings_owner_all" on public.user_settings;
create policy "user_settings_owner_all" on public.user_settings
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- learning_progress
drop policy if exists "learning_progress_owner_all" on public.learning_progress;
create policy "learning_progress_owner_all" on public.learning_progress
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- vocabulary_progress
drop policy if exists "vocabulary_progress_owner_all" on public.vocabulary_progress;
create policy "vocabulary_progress_owner_all" on public.vocabulary_progress
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- quiz_history
drop policy if exists "quiz_history_owner_all" on public.quiz_history;
create policy "quiz_history_owner_all" on public.quiz_history
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- kanji_progress
drop policy if exists "kanji_progress_owner_all" on public.kanji_progress;
create policy "kanji_progress_owner_all" on public.kanji_progress
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- grammar_progress
drop policy if exists "grammar_progress_owner_all" on public.grammar_progress;
create policy "grammar_progress_owner_all" on public.grammar_progress
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- achievements
drop policy if exists "achievements_owner_all" on public.achievements;
create policy "achievements_owner_all" on public.achievements
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- activity_events
drop policy if exists "activity_events_owner_all" on public.activity_events;
create policy "activity_events_owner_all" on public.activity_events
  for all to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- public_decks / public_vocab / public_grammar: public read, admin-only write
drop policy if exists "public_decks_read_all" on public.public_decks;
create policy "public_decks_read_all" on public.public_decks for select using (true);
drop policy if exists "public_decks_admin_write" on public.public_decks;
create policy "public_decks_admin_write" on public.public_decks
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public_vocab_read_all" on public.public_vocab;
create policy "public_vocab_read_all" on public.public_vocab for select using (true);
drop policy if exists "public_vocab_admin_write" on public.public_vocab;
create policy "public_vocab_admin_write" on public.public_vocab
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public_grammar_read_all" on public.public_grammar;
create policy "public_grammar_read_all" on public.public_grammar for select using (true);
drop policy if exists "public_grammar_admin_write" on public.public_grammar;
create policy "public_grammar_admin_write" on public.public_grammar
  for all using (public.is_admin()) with check (public.is_admin());

-- leaderboard: public read (non-hidden or admin/owner), owner writes own stats, admin moderates/deletes
drop policy if exists "leaderboard_read" on public.leaderboard;
create policy "leaderboard_read" on public.leaderboard
  for select using (not is_hidden or public.is_admin() or auth.uid() = owner_id);

drop policy if exists "leaderboard_insert_own" on public.leaderboard;
create policy "leaderboard_insert_own" on public.leaderboard
  for insert with check (auth.uid() = id and auth.uid() = owner_id and is_hidden = false and is_admin_managed = false and note = '');

drop policy if exists "leaderboard_update_own_or_admin" on public.leaderboard;
create policy "leaderboard_update_own_or_admin" on public.leaderboard
  for update using (auth.uid() = owner_id or public.is_admin())
  with check (auth.uid() = owner_id or public.is_admin());

drop policy if exists "leaderboard_delete_admin" on public.leaderboard;
create policy "leaderboard_delete_admin" on public.leaderboard
  for delete using (public.is_admin());

-- =========================================================================
-- 14. SUPABASE STORAGE BUCKET FOR AVATARS (<= 2MB, images only)
-- =========================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars_owner_upload" on storage.objects;
create policy "avatars_owner_upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_update" on storage.objects;
create policy "avatars_owner_update" on storage.objects
  for update to authenticated using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_delete" on storage.objects;
create policy "avatars_owner_delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- =========================================================================
-- 15. REALTIME PUBLICATION (enable multi-device live sync)
-- =========================================================================
do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.user_settings;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.vocabulary_progress;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.quiz_history;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.activity_events;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.learning_progress;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.kanji_progress;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.grammar_progress;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.achievements;
exception when duplicate_object then null;
end $$;

-- Immediately refresh PostgREST schema cache so API routes find all tables without delay
notify pgrst, 'reload schema';
