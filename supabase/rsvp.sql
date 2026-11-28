-- Online odpovede hostí.
-- Spustite raz v Supabase: SQL Editor → New query → vložiť → Run.
-- rsvp_invites: čo hosť uvidí po otvorení svojho odkazu (zverejňuje plánovač).
-- rsvp_answers: odpovede hostí (zapisuje funkcia „rsvp“, plánovač ich prevezme do Hostí).
-- Hostia k tabuľkám priamy prístup nemajú, len cez funkciu a len k svojej pozvánke (náhodný kľúč v odkaze).

create table if not exists public.rsvp_invites (
  token text primary key,
  guest_id text not null unique,
  title text not null,
  people jsonb not null,          -- [{ id, name, kid }]
  deadline date,                  -- do kedy sa dá odpovedať (vrátane)
  couple jsonb,                   -- { nameA, nameB, date, time, ceremony, venue }
  updated_at timestamptz not null default now()
);
create table if not exists public.rsvp_answers (
  token text primary key references public.rsvp_invites (token) on delete cascade,
  guest_id text not null,
  answers jsonb not null,
  at timestamptz not null default now()
);

alter table public.rsvp_invites enable row level security;
alter table public.rsvp_answers enable row level security;
drop policy if exists "rsvp_invites_all" on public.rsvp_invites;
drop policy if exists "rsvp_answers_all" on public.rsvp_answers;
create policy "rsvp_invites_all" on public.rsvp_invites for all to authenticated using (true) with check (true);
create policy "rsvp_answers_all" on public.rsvp_answers for all to authenticated using (true) with check (true);

-- upozornenia na telefón (ak sú nastavené): kedy naposledy prišla správa o odpovediach hostí
alter table if exists public.push_subs add column if not exists last_rsvp_at timestamptz;
