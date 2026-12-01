create function public.cityroute_clean_text(value text) returns boolean language sql immutable set search_path='' as $$ select lower(regexp_replace(value,'[^a-zа-яё]','','gi')) !~ '(хуй|хуя|хуе|пизд|бляд|блять|ебать|ебан|ёбан|fuck|shit|bitch)' $$;
create table public.cityroute_news(id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id) on delete cascade,parent_id uuid references public.cityroute_news(id) on delete cascade,body text not null check(length(trim(body)) between 1 and 3000),photo text check(photo is null or (length(photo)<450000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')),created_at timestamptz not null default now(),check(public.cityroute_clean_text(body)),check(parent_id is null or photo is null));
create index on public.cityroute_news(parent_id,created_at desc);
alter table public.cityroute_news enable row level security;
grant select on public.cityroute_news to anon,authenticated;
grant insert,delete on public.cityroute_news to authenticated;
create policy read_news on public.cityroute_news for select to anon,authenticated using(true);
create policy write_news on public.cityroute_news for insert to authenticated with check(owner_id=(select auth.uid()) and created_at between now()-interval '1 minute' and now()+interval '1 minute');
create policy delete_own_news on public.cityroute_news for delete to authenticated using(owner_id=(select auth.uid()));