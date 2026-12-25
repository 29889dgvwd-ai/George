-- Private walk invitations. PostgREST only sees the authenticated invoker below.
create schema cityroute_meets;
revoke all on schema cityroute_meets from public, anon, authenticated;
grant usage on schema cityroute_meets to authenticated;
create table cityroute_meets.walk (
 id uuid primary key default gen_random_uuid(),
 host uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 80),
 meeting text not null check(length(btrim(meeting)) between 1 and 160),
 starts timestamptz not null,
 route text check(length(route)<=3000 and route ~ '^https://yandex[.]ru/maps/[?]'),
 cancelled boolean not null default false,
 created timestamptz not null default now()
);
create index walk_by_host on cityroute_meets.walk(host,starts);
create table cityroute_meets.guest (
 walk_id uuid not null references cityroute_meets.walk(id) on delete cascade,
 person uuid not null references auth.users(id) on delete cascade,
 reply text not null default 'waiting' check(reply in ('waiting','yes','maybe','no')),
 attended boolean,
 primary key(walk_id,person)
);
create index guest_by_person on cityroute_meets.guest(person);
alter table cityroute_meets.walk enable row level security;
alter table cityroute_meets.guest enable row level security;
revoke all on all tables in schema cityroute_meets from public,anon,authenticated;

create function cityroute_meets.run(cmd text, args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 me uuid := auth.uid();
 wid uuid := (args->>'walk')::uuid;
 item cityroute_meets.walk%rowtype;
 ids uuid[];
 result jsonb;
begin
 if me is null then raise exception 'sign_in'; end if;
 if cmd='list' then
  -- Guests see only their own RSVP, never another person's attendance history.
  select coalesce(jsonb_agg(jsonb_build_object(
   'id',w.id,'host',w.host,'title',w.title,'meeting',w.meeting,'starts',w.starts,
   'route',w.route,'cancelled',w.cancelled,'past',w.starts<=now(),
   'going',(select count(*) from cityroute_meets.guest g where g.walk_id=w.id and g.reply='yes'),
   'members',(select jsonb_agg(jsonb_build_object('id',g.person,'reply',g.reply,
     'attended',case when me=w.host then g.attended end) order by g.person)
     from cityroute_meets.guest g where g.walk_id=w.id and (w.host=me or g.person=me))
  ) order by w.starts),'[]'::jsonb) into result
  from cityroute_meets.walk w
  where w.host=me or exists(select from cityroute_meets.guest g where g.walk_id=w.id and g.person=me);
  return result;
 elsif cmd='create' then
  if not exists(select from public.cityroute_public_profiles where user_id=me) then raise exception 'profile_required'; end if;
  if coalesce(jsonb_array_length(args->'guests'),0) not between 1 and 12 then raise exception 'guests_required'; end if;
  select array_agg(distinct p.user_id) into ids
  from jsonb_array_elements_text(args->'guests') as u(name)
  join public.cityroute_public_profiles p on lower(p.username)=lower(trim(u.name)) and p.user_id<>me;
  if coalesce(cardinality(ids),0)<>jsonb_array_length(args->'guests') then raise exception 'unknown_guest'; end if;
  if (args->>'starts')::timestamptz<=now() or (args->>'starts')::timestamptz>now()+interval '1 year' then raise exception 'invalid_time'; end if;
  perform pg_advisory_xact_lock(hashtext(me::text));
  if (select count(*) from cityroute_meets.walk where host=me and created>now()-interval '1 day')>=20 then raise exception 'daily_limit'; end if;
  insert into cityroute_meets.walk(host,title,meeting,starts,route)
   values(me,trim(args->>'title'),trim(args->>'meeting'),(args->>'starts')::timestamptz,args->>'route') returning id into wid;
  insert into cityroute_meets.guest(walk_id,person) select wid,unnest(ids);
  return to_jsonb(wid);
 end if;
 select * into item from cityroute_meets.walk where id=wid and (host=me or exists(
  select from cityroute_meets.guest g where g.walk_id=wid and g.person=me)) for update;
 if not found or item.cancelled then raise exception 'walk_unavailable'; end if;
 if cmd='reply' and item.starts>now() then
  update cityroute_meets.guest set reply=args->>'reply'
    where walk_id=wid and person=me and args->>'reply' in ('yes','no','maybe');
 elsif cmd='cancel' and item.host=me and item.starts>now() then
  update cityroute_meets.walk set cancelled=true where id=wid;
 elsif cmd='attendance' and item.host=me and item.starts<=now() then
  update cityroute_meets.guest set attended=(args->>'attended')::boolean
    where walk_id=wid and person=(args->>'person')::uuid and reply='yes';
 else raise exception 'action_denied';
 end if;
 if not found then raise exception 'action_denied'; end if;
 return to_jsonb(wid);
end $$;
revoke all on function cityroute_meets.run(text,jsonb) from public,anon,authenticated;
grant execute on function cityroute_meets.run(text,jsonb) to authenticated;
create function public.cityroute_meetups(cmd text,args jsonb default '{}'::jsonb)
 returns jsonb language sql security invoker set search_path='' as $$
 select cityroute_meets.run(cmd,args);
$$;
revoke all on function public.cityroute_meetups(text,jsonb) from public,anon,authenticated;
grant execute on function public.cityroute_meetups(text,jsonb) to authenticated;
