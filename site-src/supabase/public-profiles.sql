create table public.cityroute_public_profiles(user_id uuid primary key references auth.users(id) on delete cascade,username text not null check(length(username) between 2 and 32 and username=trim(username) and username ~ '^[[:alnum:]_. -]+$' and public.cityroute_clean_text(username)),avatar text check(avatar is null or (length(avatar)<160000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')));
create unique index cityroute_public_username on public.cityroute_public_profiles(lower(username));
alter table public.cityroute_public_profiles enable row level security;
grant select on public.cityroute_public_profiles to anon,authenticated;
grant insert,update on public.cityroute_public_profiles to authenticated;
create policy public_profile_read on public.cityroute_public_profiles for select to anon,authenticated using(true);
create policy own_profile_insert on public.cityroute_public_profiles for insert to authenticated with check(user_id=(select auth.uid()));
create policy own_profile_update on public.cityroute_public_profiles for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));