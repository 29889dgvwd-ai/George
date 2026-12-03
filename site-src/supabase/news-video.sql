begin;
alter table public.cityroute_news add column video_path text;
alter table public.cityroute_news add constraint cityroute_news_video_owner check (
 video_path is null or (parent_id is null and photo is null and
 video_path ~ ('^' || owner_id::text || '/[0-9a-f-]{36}\.(mp4|mov|webm)$'))
);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('cityroute-videos','cityroute-videos',true,20971520,array['video/mp4','video/quicktime','video/webm']);
create policy cityroute_video_insert on storage.objects for insert to authenticated
with check (bucket_id='cityroute-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy cityroute_video_select on storage.objects for select to authenticated
using (bucket_id='cityroute-videos' and ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select 1 from public.cityroute_moderators where user_id=(select auth.uid()))));
create policy cityroute_video_delete on storage.objects for delete to authenticated
using (bucket_id='cityroute-videos' and ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select 1 from public.cityroute_moderators where user_id=(select auth.uid()))));
commit;
