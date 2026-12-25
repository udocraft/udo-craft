-- "Allow public uploads to attachments" let anyone holding the public anon key (it ships in the
-- site's JavaScript) put any file into the public attachments bucket: free file hosting for
-- strangers. Every upload in the apps goes through a server route with the service role, which
-- ignores storage policies, so nothing in the code needs this policy. Public reads stay.
--
-- Rollback:
--   create policy "Allow public uploads to attachments" on storage.objects
--     as permissive for insert to public with check (bucket_id = 'attachments'::text);

drop policy if exists "Allow public uploads to attachments" on storage.objects;
