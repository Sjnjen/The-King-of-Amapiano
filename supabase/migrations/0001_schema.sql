create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create table public.roles (key text primary key, description text not null);
insert into public.roles values
 ('owner','Complete control'),('administrator','Manage the platform'),('editor','Manage content'),
 ('moderator','Review submissions and users'),('finance_manager','Payments and refunds'),
 ('artist','Artist account'),('listener','Default account');

create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 display_name text, avatar_url text,
 role text not null default 'listener' references public.roles(key),
 suspended boolean not null default false,
 created_at timestamptz not null default now());

create table public.artists (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid references public.profiles(id) on delete set null,
 slug text not null unique, name text not null, bio text, photo_url text,
 verified boolean not null default false, theme_color text,
 created_at timestamptz not null default now());
create table public.artist_social_links (
 id uuid primary key default gen_random_uuid(),
 artist_id uuid not null references public.artists(id) on delete cascade,
 platform text not null, url text not null, unique (artist_id, platform));
create table public.albums (
 id uuid primary key default gen_random_uuid(),
 artist_id uuid not null references public.artists(id) on delete cascade,
 slug text not null unique, title text not null,
 kind text not null default 'album' check (kind in ('album','ep','single')),
 artwork_url text, release_date date, published boolean not null default false,
 created_at timestamptz not null default now());
create table public.songs (
 id uuid primary key default gen_random_uuid(),
 artist_id uuid not null references public.artists(id) on delete cascade,
 album_id uuid references public.albums(id) on delete set null,
 slug text not null unique, title text not null, genre text, duration_seconds int check (duration_seconds > 0),
 artwork_url text, source text not null check (source in ('youtube','audio')),
 youtube_id text, audio_path text, published boolean not null default false,
 created_at timestamptz not null default now(),
 check ((source='youtube' and youtube_id is not null) or (source='audio' and audio_path is not null)));
create table public.album_tracks (
 album_id uuid references public.albums(id) on delete cascade,
 song_id uuid references public.songs(id) on delete cascade,
 position int not null, primary key (album_id, song_id));
create table public.playlists (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 title text not null, description text, is_public boolean not null default false,
 is_official boolean not null default false, created_at timestamptz not null default now());
create table public.playlist_tracks (
 playlist_id uuid references public.playlists(id) on delete cascade,
 song_id uuid references public.songs(id) on delete cascade,
 position int not null, primary key (playlist_id, song_id));
create table public.videos (
 id uuid primary key default gen_random_uuid(),
 artist_id uuid references public.artists(id) on delete set null,
 title text not null, youtube_id text not null,
 kind text not null default 'music_video' check (kind in ('music_video','interview','behind_the_scenes','dj_performance')),
 published boolean not null default false, created_at timestamptz not null default now());
create table public.user_favorites (
 user_id uuid references public.profiles(id) on delete cascade,
 song_id uuid references public.songs(id) on delete cascade,
 created_at timestamptz not null default now(), primary key (user_id, song_id));
create table public.followed_artists (
 user_id uuid references public.profiles(id) on delete cascade,
 artist_id uuid references public.artists(id) on delete cascade,
 created_at timestamptz not null default now(), primary key (user_id, artist_id));
create table public.listening_history (
 id bigint generated always as identity primary key,
 user_id uuid not null references public.profiles(id) on delete cascade,
 song_id uuid not null references public.songs(id) on delete cascade,
 played_at timestamptz not null default now());

create table public.promotion_packages (
 id uuid primary key default gen_random_uuid(),
 name text not null, description text, price_cents int not null check (price_cents >= 0),
 currency text not null default 'ZAR', features jsonb not null default '[]',
 duration_days int, deliverables jsonb not null default '[]',
 active boolean not null default false, created_at timestamptz not null default now());
create table public.music_submissions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 package_id uuid references public.promotion_packages(id),
 artist_name text not null, email text not null, phone text, song_title text not null,
 genre text, description text, audio_path text, audio_url text, cover_path text,
 youtube_url text, links jsonb not null default '{}',
 rights_confirmed boolean not null check (rights_confirmed),
 status text not null default 'submitted' check (status in
  ('draft','submitted','awaiting_payment','paid','under_review','approved','scheduled','in_promotion','completed','rejected')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.promotion_orders (
 id uuid primary key default gen_random_uuid(),
 submission_id uuid not null references public.music_submissions(id) on delete cascade,
 user_id uuid not null references public.profiles(id),
 package_id uuid not null references public.promotion_packages(id),
 amount_cents int not null, currency text not null,
 status text not null default 'pending' check (status in ('pending','paid','failed','refund_pending','refunded')),
 created_at timestamptz not null default now());
create table public.payments (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.promotion_orders(id) on delete cascade,
 reference text not null unique, amount_cents int not null, currency text not null,
 status text not null default 'pending' check (status in ('pending','success','failed','refunded')),
 paystack_transaction_id bigint, paid_at timestamptz, raw jsonb,
 created_at timestamptz not null default now());
create table public.payment_webhook_events (
 id uuid primary key default gen_random_uuid(),
 event_key text not null unique, event_type text not null, payload jsonb not null,
 processed_at timestamptz, created_at timestamptz not null default now());
create table public.promotion_status_history (
 id bigint generated always as identity primary key,
 submission_id uuid not null references public.music_submissions(id) on delete cascade,
 from_status text, to_status text not null,
 changed_by uuid references public.profiles(id), note text,
 created_at timestamptz not null default now());

create table public.article_categories (
 id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null);
create table public.articles (
 id uuid primary key default gen_random_uuid(),
 category_id uuid references public.article_categories(id) on delete set null,
 author_id uuid references public.profiles(id) on delete set null,
 slug text not null unique, title text not null, excerpt text, body text not null default '',
 image_url text, seo_title text, seo_description text,
 status text not null default 'draft' check (status in ('draft','scheduled','published')),
 publish_at timestamptz, created_at timestamptz not null default now());
create table public.events (
 id uuid primary key default gen_random_uuid(),
 title text not null, image_url text, venue text, location text,
 starts_at timestamptz not null, description text, ticket_url text, organizer text,
 featured_artist_ids jsonb not null default '[]', published boolean not null default false,
 created_at timestamptz not null default now());
create table public.bookings (
 id uuid primary key default gen_random_uuid(),
 artist_id uuid references public.artists(id) on delete set null,
 name text not null, email text not null, message text not null,
 event_date date, status text not null default 'new' check (status in ('new','read','replied','closed')),
 created_at timestamptz not null default now());
create table public.notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 title text not null, body text, read boolean not null default false,
 created_at timestamptz not null default now());
create table public.admin_activity_logs (
 id bigint generated always as identity primary key,
 actor_id uuid references public.profiles(id), action text not null,
 target_type text, target_id text, detail jsonb, created_at timestamptz not null default now());

create index on public.songs (published, created_at desc);
create index on public.songs (artist_id);
create index on public.songs using gin (title gin_trgm_ops);
create index on public.artists using gin (name gin_trgm_ops);
create index on public.listening_history (user_id, played_at desc);
create index on public.music_submissions (user_id, created_at desc);
create index on public.music_submissions (status);
create index on public.promotion_orders (user_id);
create index on public.promotion_status_history (submission_id, created_at);
create index on public.articles (status, publish_at);
create index on public.events (starts_at) where published;
create index on public.notifications (user_id, read);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
 insert into public.profiles (id, display_name) values (new.id, split_part(new.email,'@',1));
 return new; -- role is always 'listener'; never taken from user metadata
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
create trigger submissions_touch before update on public.music_submissions for each row execute function public.touch_updated_at();

create or replace function public.record_status_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
 if tg_op = 'INSERT' then
  insert into public.promotion_status_history (submission_id, to_status, changed_by) values (new.id, new.status, auth.uid());
 elsif new.status is distinct from old.status then
  insert into public.promotion_status_history (submission_id, from_status, to_status, changed_by) values (new.id, old.status, new.status, auth.uid());
 end if;
 return new;
end $$;
create trigger submissions_history after insert or update on public.music_submissions for each row execute function public.record_status_change();
