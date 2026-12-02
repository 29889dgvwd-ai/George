create table public.cityroute_moderators(user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.cityroute_moderators enable row level security;
revoke all on public.cityroute_moderators from anon,authenticated;
grant select on public.cityroute_moderators to authenticated;
create policy own_moderator_role on public.cityroute_moderators for select to authenticated using(user_id=(select auth.uid()));
create policy moderator_delete_news on public.cityroute_news for delete to authenticated using(exists(select 1 from public.cityroute_moderators where user_id=(select auth.uid())));
create or replace function public.cityroute_clean_text(value text) returns boolean language plpgsql immutable set search_path='' as $$
declare plain text; compact text;
begin
 plain:=lower(normalize(value,NFKC));
 plain:=translate(plain,'ё013@','$оiза');
 plain:=replace(plain,'$','е');
 compact:=regexp_replace(plain,'[^a-zа-я]','','g');
 if compact ~ '(хуй|хуя|хуе|пизд|бляд|блять|ебать|ебан|ебуч|ебну|ебал|ебло|заеб|выеб|уеб|долбоеб|наеб|fuck|bitch|motherfucker|pizd|blyat|blyad|khuy|huy|yebat|ebat)' then return false; end if;
 return plain !~ '(^|[^a-zа-я])(сука|суки|сучка|сучки|мудак|мудаки|мудила|говно|гандон|гондон|залупа|шлюха|шлюхи|дерьмо|жопа|пидор|пидорас|пидоры|shit|bullshit|asshole|bastard|cunt|suka|suki|mudak)([^a-zа-я]|$)';
end; $$;