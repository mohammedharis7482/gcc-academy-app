-- GCC Football Academy: Academy Session video storage (Phase 5, decisions D9 and D10).
-- Private bucket: files are streamed through short-lived signed URLs, never public links.
-- Paths are "<academy id>/<file>", so access follows the academy.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', false, 262144000, array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- Anyone signed in to the academy can stream its videos (needed to create a signed URL).
create policy videos_read on storage.objects for select to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = private.my_academy()::text);

-- Only the office uploads, replaces or removes videos (decision D9).
create policy videos_office_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'videos' and private.is_office() and (storage.foldername(name))[1] = private.my_academy()::text);
create policy videos_office_update on storage.objects for update to authenticated
  using (bucket_id = 'videos' and private.is_office() and (storage.foldername(name))[1] = private.my_academy()::text);
create policy videos_office_delete on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and private.is_office() and (storage.foldername(name))[1] = private.my_academy()::text);
