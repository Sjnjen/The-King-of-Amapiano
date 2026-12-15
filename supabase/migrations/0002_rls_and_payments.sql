-- Role helpers (security definer so policies cannot be bypassed by reading profiles directly)
create or replace function public.has_role(variadic keys text[]) returns boolean language sql stable security definer set search_path = public as $$
 select coalesce((select role = any(keys) from public.profiles where id = auth.uid() and not suspended), false) $$;
create or replace function public.is_staff() returns boolean language sql stable as $$ select public.has_role('owner','administrator','editor','moderator','finance_manager') $$;

-- Stop users promoting themselves. auth.uid() is null for the service role and the SQL editor,
-- which is how the first owner is created (see README).
create or replace function public.guard_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
 if auth.uid() is null then return new; end if;
 if new.role is distinct from old.role then
  if not public.has_role('owner','administrator') then raise exception 'Not allowed to change roles'; end if;
  if (new.role in ('owner','administrator') or old.role in ('owner','administrator')) and not public.has_role('owner') then
   raise exception 'Only the owner can change owner or administrator roles'; end if;
 end if;
 if new.suspended is distinct from old.suspended and not public.has_role('owner','administrator','moderator') then
  raise exception 'Not allowed to suspend accounts'; end if;
 return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile();

-- Atomic, idempotent payment settlement. Only the service role may call it.
create or replace function public.settle_payment(p_reference text, p_amount int, p_currency text, p_tx bigint, p_raw jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare pay public.payments; ord public.promotion_orders;
begin
 select * into pay from public.payments where reference = p_reference for update;
 if not found then return 'unknown_reference'; end if;
 if pay.status = 'success' then return 'already_settled'; end if;
 if pay.amount_cents <> p_amount or pay.currency <> p_currency then
  update public.payments set status = 'failed', raw = p_raw where id = pay.id;
  return 'amount_mismatch';
 end if;
 update public.payments set status = 'success', paid_at = now(), paystack_transaction_id = p_tx, raw = p_raw where id = pay.id;
 update public.promotion_orders set status = 'paid' where id = pay.order_id returning * into ord;
 update public.music_submissions set status = 'paid' where id = ord.submission_id and status in ('submitted','awaiting_payment');
 insert into public.notifications (user_id, title, body) values (ord.user_id, 'Payment received', 'Your promotion payment was verified.');
 return 'settled';
end $$;
revoke all on function public.settle_payment from public, anon, authenticated;
grant execute on function public.settle_payment to service_role;

do $$ declare t text; begin
 foreach t in array array['roles','profiles','artists','artist_social_links','albums','songs','album_tracks','playlists','playlist_tracks','videos',
  'user_favorites','followed_artists','listening_history','promotion_packages','music_submissions','promotion_orders','payments',
  'payment_webhook_events','promotion_status_history','article_categories','articles','events','bookings','notifications','admin_activity_logs']
 loop execute format('alter table public.%I enable row level security', t); end loop; end $$;

-- payment_webhook_events: no policies on purpose, only the service role can touch it.
create policy roles_read on public.roles for select to authenticated using (true);

create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.has_role('owner','administrator','moderator'));

-- Public catalogue: anyone reads published rows, editors write.
create policy artists_read on public.artists for select using (true);
create policy artists_write on public.artists for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy artists_self on public.artists for update using (owner_id = auth.uid()) with check (owner_id = auth.uid() and verified = (select verified from public.artists a where a.id = artists.id));
create policy social_read on public.artist_social_links for select using (true);
create policy social_write on public.artist_social_links for all using (public.has_role('owner','administrator','editor') or exists (select 1 from public.artists a where a.id = artist_id and a.owner_id = auth.uid()))
 with check (public.has_role('owner','administrator','editor') or exists (select 1 from public.artists a where a.id = artist_id and a.owner_id = auth.uid()));
create policy albums_read on public.albums for select using (published or public.has_role('owner','administrator','editor'));
create policy albums_write on public.albums for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy songs_read on public.songs for select using (published or public.has_role('owner','administrator','editor'));
create policy songs_write on public.songs for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy album_tracks_read on public.album_tracks for select using (true);
create policy album_tracks_write on public.album_tracks for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy videos_read on public.videos for select using (published or public.has_role('owner','administrator','editor'));
create policy videos_write on public.videos for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy cats_read on public.article_categories for select using (true);
create policy cats_write on public.article_categories for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy articles_read on public.articles for select using ((status = 'published' and (publish_at is null or publish_at <= now())) or public.has_role('owner','administrator','editor'));
create policy articles_write on public.articles for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy events_read on public.events for select using (published or public.has_role('owner','administrator','editor'));
create policy events_write on public.events for all using (public.has_role('owner','administrator','editor')) with check (public.has_role('owner','administrator','editor'));
create policy packages_read on public.promotion_packages for select using (active or public.has_role('owner','administrator','finance_manager'));
create policy packages_write on public.promotion_packages for all using (public.has_role('owner','administrator')) with check (public.has_role('owner','administrator'));

-- Personal data
create policy fav_own on public.user_favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy follow_own on public.followed_artists for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy history_own on public.listening_history for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy playlists_read on public.playlists for select using (is_public or owner_id = auth.uid() or public.has_role('owner','administrator'));
create policy playlists_write on public.playlists for all using (owner_id = auth.uid() or public.has_role('owner','administrator'))
 with check ((owner_id = auth.uid() and not is_official) or public.has_role('owner','administrator'));
create policy ptracks_read on public.playlist_tracks for select using (exists (select 1 from public.playlists p where p.id = playlist_id and (p.is_public or p.owner_id = auth.uid())));
create policy ptracks_write on public.playlist_tracks for all using (exists (select 1 from public.playlists p where p.id = playlist_id and (p.owner_id = auth.uid() or public.has_role('owner','administrator'))))
 with check (exists (select 1 from public.playlists p where p.id = playlist_id and (p.owner_id = auth.uid() or public.has_role('owner','administrator'))));
create policy notif_read on public.notifications for select using (user_id = auth.uid());
create policy notif_mark on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_send on public.notifications for insert with check (public.is_staff());

-- Submissions: owners create and read their own; staff review and change status. Orders and payments are written by the server only.
create policy subs_read on public.music_submissions for select using (user_id = auth.uid() or public.has_role('owner','administrator','moderator','finance_manager'));
create policy subs_insert on public.music_submissions for insert with check (user_id = auth.uid() and status in ('draft','submitted'));
create policy subs_owner_edit on public.music_submissions for update using (user_id = auth.uid() and status = 'draft') with check (user_id = auth.uid() and status in ('draft','submitted'));
create policy subs_staff on public.music_submissions for update using (public.has_role('owner','administrator','moderator')) with check (public.has_role('owner','administrator','moderator'));
create policy orders_read on public.promotion_orders for select using (user_id = auth.uid() or public.has_role('owner','administrator','finance_manager'));
create policy orders_finance on public.promotion_orders for update using (public.has_role('owner','administrator','finance_manager')) with check (public.has_role('owner','administrator','finance_manager'));
create policy payments_read on public.payments for select using (public.has_role('owner','administrator','finance_manager') or exists (select 1 from public.promotion_orders o where o.id = order_id and o.user_id = auth.uid()));
create policy history_read on public.promotion_status_history for select using (public.has_role('owner','administrator','moderator','finance_manager') or exists (select 1 from public.music_submissions s where s.id = submission_id and s.user_id = auth.uid()));
create policy bookings_insert on public.bookings for insert with check (length(message) between 5 and 4000 and status = 'new');
create policy bookings_staff on public.bookings for select using (public.is_staff());
create policy bookings_update on public.bookings for update using (public.is_staff()) with check (public.is_staff());
create policy logs_read on public.admin_activity_logs for select using (public.has_role('owner','administrator'));

-- Storage: private bucket for submissions (own folder only), public bucket for artwork. Limits enforced by the bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('submissions','submissions',false,52428800,array['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','image/jpeg','image/png','image/webp']),
 ('artwork','artwork',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy submissions_upload on storage.objects for insert to authenticated with check (bucket_id = 'submissions' and (storage.foldername(name))[1] = auth.uid()::text);
create policy submissions_read on storage.objects for select to authenticated using (bucket_id = 'submissions' and ((storage.foldername(name))[1] = auth.uid()::text or public.has_role('owner','administrator','moderator')));
create policy artwork_write on storage.objects for insert to authenticated with check (bucket_id = 'artwork' and public.has_role('owner','administrator','editor'));
