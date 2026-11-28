-- História verzií plánovača.
-- Spustite raz v Supabase: SQL Editor → New query → vložiť → Run.
-- Pred každou zmenou sa uloží predchádzajúci stav (najviac raz za 10 minút). Držia sa 60 dní, vždy aspoň posledných 50.

create table if not exists public.planner_history (
  id bigint generated always as identity primary key,
  planner_id text not null,
  version integer not null,
  data jsonb not null,
  summary text,
  saved_at timestamptz not null default now()
);
create index if not exists planner_history_saved on public.planner_history (planner_id, saved_at desc);

alter table public.planner_history enable row level security;
drop policy if exists "history_select" on public.planner_history;
create policy "history_select" on public.planner_history for select to authenticated using (true);
-- zapisuje len trigger a funkcia planner_restore (security definer), z webu sa do histórie zapisovať nedá

-- krátke zhrnutie stavu do zoznamu verzií
create or replace function public.planner_summary(d jsonb) returns text language sql immutable as $$
  select format('Úlohy %s/%s hotové · Pozvánky %s · Rozpočet %s pol.',
    (select count(*) from jsonb_array_elements(coalesce(d->'tasks', '[]'::jsonb)) t where (t->>'done')::boolean),
    jsonb_array_length(coalesce(d->'tasks', '[]'::jsonb)),
    jsonb_array_length(coalesce(d->'guests', '[]'::jsonb)),
    jsonb_array_length(coalesce(d->'budget', '[]'::jsonb)));
$$;

create or replace function public.planner_snapshot() returns trigger language plpgsql security definer set search_path = public as $$
declare last_at timestamptz;
begin
  select max(saved_at) into last_at from planner_history where planner_id = old.id;
  if last_at is null or last_at < now() - interval '10 minutes' then
    insert into planner_history (planner_id, version, data, summary) values (old.id, old.version, old.data, planner_summary(old.data));
    delete from planner_history h where h.planner_id = old.id and h.saved_at < now() - interval '60 days'
      and h.id not in (select id from planner_history where planner_id = old.id order by saved_at desc limit 50);
  end if;
  return new;
end $$;

drop trigger if exists planner_snapshot on public.planner;
create trigger planner_snapshot before update on public.planner
  for each row when (old.data is distinct from new.data) execute function public.planner_snapshot();

-- obnovenie: súčasný stav sa vždy uloží do histórie, potom sa nahradí zvolenou verziou
create or replace function public.planner_restore(hist_id bigint) returns integer language plpgsql security definer set search_path = public as $$
declare h planner_history; v integer;
begin
  if auth.role() is distinct from 'authenticated' then raise exception 'not allowed'; end if;
  select * into h from planner_history where id = hist_id;
  if not found then raise exception 'version not found'; end if;
  insert into planner_history (planner_id, version, data, summary)
    select id, version, data, 'Pred obnovením · ' || planner_summary(data) from planner where id = h.planner_id;
  update planner set data = h.data, version = version + 1, updated_at = now() where id = h.planner_id returning version into v;
  return v;
end $$;
revoke all on function public.planner_restore(bigint) from public, anon;
grant execute on function public.planner_restore(bigint) to authenticated;
