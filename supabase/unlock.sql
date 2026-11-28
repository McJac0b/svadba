-- Počítadlo pokusov o odomknutie pre funkciu „unlock“.
-- Spustite raz v Supabase: SQL Editor → New query → vložiť → Run.
-- RLS je zapnuté bez pravidiel: z webu sa k tabuľke nedostane nikto, iba funkcia (service role).

create table if not exists public.unlock_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  ok boolean not null,
  at timestamptz not null default now()
);
create index if not exists unlock_attempts_at on public.unlock_attempts (at);
alter table public.unlock_attempts enable row level security;
