-- Úložisko príloh (fotky a PDF pri úlohách, rozpočte, ponukách a poznámkach).
-- Spustite raz v Supabase: SQL Editor → New query → vložiť → Run.
-- Súkromný bucket „prilohy“: súbory vidí a mení len prihlásený spoločný účet (po zadaní kódu).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prilohy', 'prilohy', false, 20971520, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "prilohy_select" on storage.objects;
drop policy if exists "prilohy_insert" on storage.objects;
drop policy if exists "prilohy_delete" on storage.objects;
create policy "prilohy_select" on storage.objects for select to authenticated using (bucket_id = 'prilohy');
create policy "prilohy_insert" on storage.objects for insert to authenticated with check (bucket_id = 'prilohy');
create policy "prilohy_delete" on storage.objects for delete to authenticated using (bucket_id = 'prilohy');
