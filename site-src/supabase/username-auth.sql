create table public.cityroute_auth_limits(key text primary key, window_start timestamptz not null, attempts integer not null);
alter table public.cityroute_auth_limits enable row level security;
revoke all on public.cityroute_auth_limits from public,anon,authenticated;
grant all on public.cityroute_auth_limits to service_role;
create function public.cityroute_auth_allow(bucket text, maximum integer, seconds integer) returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
delete from public.cityroute_auth_limits where window_start<now()-interval '2 days';
insert into public.cityroute_auth_limits as t values(bucket,now(),1)
on conflict(key) do update set attempts=case when t.window_start<now()-make_interval(secs=>seconds) then 1 else t.attempts+1 end,
window_start=case when t.window_start<now()-make_interval(secs=>seconds) then now() else t.window_start end returning attempts into n;
return n<=maximum;
end;$$;
revoke all on function public.cityroute_auth_allow(text,integer,integer) from public,anon,authenticated;
grant execute on function public.cityroute_auth_allow(text,integer,integer) to service_role;