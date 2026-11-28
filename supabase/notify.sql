-- Upozornenia na telefón: zariadenia s odberom a hodinové spúšťanie funkcie „notify“.
-- Pred spustením: Database → Extensions → zapnite pg_cron a pg_net.
-- Potom: SQL Editor → New query → vložiť → nahradiť CRON_SECRET (dole) hodnotou zo súboru notifikacie-tajne.txt → Run.

create table if not exists public.push_subs (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  who text not null check (who in ('A', 'B')),   -- A = ženích, B = nevesta
  tz text,                                       -- časové pásmo zariadenia (napr. Europe/Bratislava)
  hour integer not null default 8,               -- hodina ranných upozornení (miestny čas)
  prefs jsonb not null default '{"weekly": true, "pay": true, "changes": true}',
  last_daily date,                               -- kedy naposledy prebehli ranné upozornenia
  last_change_at bigint,                         -- posledná nahlásená zmena od partnera (ms)
  last_change_sent timestamptz,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "push_subs_all" on public.push_subs;
create policy "push_subs_all" on public.push_subs for all to authenticated using (true) with check (true);

-- každú celú hodinu (funkcia sama zistí, kde je práve 8:00)
select cron.unschedule(jobid) from cron.job where jobname = 'svadba-notify';
select cron.schedule('svadba-notify', '0 * * * *', $$
  select net.http_post(
    url := 'https://bswmloudqumjfngdapmm.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'CRON_SECRET'),
    body := '{"mode": "cron"}'::jsonb
  );
$$);
