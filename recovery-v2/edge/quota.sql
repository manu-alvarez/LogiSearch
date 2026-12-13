-- Dedicated counters only; no existing tables or access policies are changed.
create schema if not exists logisearch_limits;
create table if not exists logisearch_limits.calls (
  day date not null, kind text not null, who text not null, calls integer not null check (calls >= 0),
  primary key (day,kind,who)
);
alter table logisearch_limits.calls enable row level security;
revoke all on schema logisearch_limits from public, anon, authenticated;
revoke all on table logisearch_limits.calls from public, anon, authenticated;
create or replace function public.logisearch_v2_reserve(p_user uuid,p_kind text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare today date := (pg_catalog.now() at time zone 'UTC')::date;
  g int; u int; gu int; uu int;
begin
  if p_user is null or p_kind is null or p_kind not in ('generate','search','image') then return false; end if;
  gu := case p_kind when 'search' then 30 when 'image' then 4 else 35 end;
  uu := case p_kind when 'search' then 12 when 'image' then 2 else 18 end;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('logisearch-v2:'||today::text||':'||p_kind,0));
  select calls into g from logisearch_limits.calls where day=today and kind=p_kind and who='global';
  select calls into u from logisearch_limits.calls where day=today and kind=p_kind and who=p_user::text;
  if coalesce(g,0)>=gu or coalesce(u,0)>=uu then return false; end if;
  insert into logisearch_limits.calls as existing (day,kind,who,calls)
    values (today,p_kind,'global',1),(today,p_kind,p_user::text,1)
    on conflict (day,kind,who) do update set calls=existing.calls+1;
  return true;
end;
$$;
revoke all on function public.logisearch_v2_reserve(uuid,text) from public, anon, authenticated;
grant execute on function public.logisearch_v2_reserve(uuid,text) to service_role;
