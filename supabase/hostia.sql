-- Svadba pre hostí: miesto, fotoaparát, odkazy, odhalenie, kvíz, pesničky.
-- Spustite raz v Supabase: SQL Editor → New query → vložiť → Run. (Dá sa spustiť aj znova, dáta ostanú.)
--
-- Zámok: tabuľky majú RLS bez pravidiel a odobraté práva, takže sa k nim nedostane hosť ani váš spoločný účet.
-- Číta ich len funkcia „hostia“ a obsah záberov jej databáza vydá až podľa svojich hodín (hostia_obsah).
-- Predpoklad: supabase/schema.sql (tabuľka planner). Riadok „sala“ = rozloženie, „hostia“ = nastavenia tejto časti.

create table if not exists public.hostia_relacie (      -- otvorená stránka v jednom mobile
  id text primary key,                                  -- sha256 náhodného kľúča, samotný kľúč má len mobil
  druh text not null check (druh in ('osobny', 'vstup')),
  pozvanka text,
  osoba text,
  vznik timestamptz not null default now()
);
create table if not exists public.hostia_pokusy (
  id bigint generated always as identity primary key,
  druh text not null, kto text not null, at timestamptz not null default now()
);
create index if not exists hostia_pokusy_i on public.hostia_pokusy (druh, kto, at);
create table if not exists public.hostia_zabery (       -- fotky, textové a hlasové odkazy
  id uuid primary key,                                  -- určí mobil, opakované odoslanie preto nič nezdvojí
  relacia text not null, osoba text not null, meno text not null, stol text, stol_nazov text,
  druh text not null check (druh in ('foto', 'text', 'hlas')),
  pre text not null default 'vsetci' check (pre in ('vsetci', 'nam', 'vyrocie')),
  uloha text, uloha_text text, obsah text, subor text, nahlad text, typ text, velkost integer not null default 0, trvanie integer,
  hotovo boolean not null default false, skryte boolean not null default false, vznik timestamptz not null default now()
);
create index if not exists hostia_zabery_o on public.hostia_zabery (osoba, druh);
create table if not exists public.hostia_odpovede (
  kolo integer not null, otazka text not null, osoba text not null, stol text not null, volba integer not null, body integer not null, at timestamptz not null default now(),
  primary key (kolo, otazka, osoba)
);
create table if not exists public.hostia_pesnicky (
  id uuid primary key, osoba text not null, meno text not null, nazov text not null, hrane boolean not null default false, vznik timestamptz not null default now()
);
create table if not exists public.hostia_stav (id text primary key, data jsonb not null, verzia integer not null default 1);
insert into public.hostia_stav (id, data) values ('main', '{}') on conflict do nothing;

-- Skúšobné sú iba fotky zo skúšobného režimu, lebo pred svadbou sa inak fotiť nedá. Vidno ich len v skúške a dajú sa vymazať.
-- Odkazy, tipy z domu a pesničky sú vždy skutočné, aj keď skúška práve beží.
alter table public.hostia_zabery add column if not exists skuska boolean not null default false;
alter table public.hostia_odpovede add column if not exists skuska boolean not null default false;
alter table public.hostia_pesnicky add column if not exists skuska boolean not null default false;
-- Staršia verzia označovala počas skúšky aj odkazy, tipy a pesničky; vráti ich medzi skutočné.
update public.hostia_zabery set skuska = false where skuska and druh <> 'foto';
update public.hostia_odpovede set skuska = false where skuska and kolo = 0;
update public.hostia_pesnicky set skuska = false where skuska;

do $$ declare t text; begin
  foreach t in array array['hostia_relacie', 'hostia_pokusy', 'hostia_zabery', 'hostia_odpovede', 'hostia_pesnicky', 'hostia_stav'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Súkromné úložisko bez akéhokoľvek pravidla: priama adresa, náhľad ani zoznam súborov nefungujú nikomu okrem funkcie.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('svadba-tajne', 'svadba-tajne', false, 3145728, array['image/jpeg', 'image/webp', 'audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Časy podľa hodín databázy a slovenského času. Bez dátumu svadby je odhalenie prázdne = zamknuté.
-- Vlastný termín platí, len ak nie je pred dňom svadby. Skorší je možný iba v skúšobnom režime a ten sa v deň svadby sám vypne.
create or replace function public.hostia_casy() returns table (teraz timestamptz, svadba timestamptz, kontrola timestamptz, odhalenie timestamptz, vyrocie timestamptz, skuska boolean)
language plpgsql stable security definer set search_path = public as $$
declare d date; vlastne timestamptz; h jsonb; s text;
begin
  teraz := now();
  select data->'settings'->>'date' into s from planner where id = 'main';
  begin if s ~ '^\d{4}-\d{2}-\d{2}$' then d := s::date; end if; exception when others then d := null; end;
  select data into h from planner where id = 'hostia';
  svadba := d::timestamp at time zone 'Europe/Bratislava';
  skuska := coalesce((h->>'skuska') = 'true', false) and (svadba is null or teraz < svadba);
  s := h->>'odhalenie';
  begin if s ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' then vlastne := s::timestamp at time zone 'Europe/Bratislava'; end if; exception when others then vlastne := null; end;
  odhalenie := case when vlastne is not null and (skuska or vlastne >= svadba) then vlastne else (d + 1 + time '12:00') at time zone 'Europe/Bratislava' end;
  kontrola := odhalenie - interval '2 hours';
  vyrocie := ((d + interval '1 year')::timestamp) at time zone 'Europe/Bratislava';
  return next;
end $$;

-- Jediná cesta k obsahu. „galeria“ = hostia po odhalení, „kontrola“ = vy dvaja od 10:00, „vyrocie“ = časová kapsula.
-- V skúške vydá iba skúšobné fotky, naostro iba skutočné veci.
create or replace function public.hostia_obsah(ucel text) returns setof public.hostia_zabery
language sql stable security definer set search_path = public as $$
  select z.* from hostia_zabery z, hostia_casy() c where z.hotovo and z.skuska = c.skuska and (
    (ucel = 'galeria' and c.teraz >= c.odhalenie and z.pre = 'vsetci' and not z.skryte) or
    (ucel = 'kontrola' and c.teraz >= c.kontrola and z.pre in ('vsetci', 'nam')) or
    (ucel = 'vyrocie' and c.teraz >= c.vyrocie and z.pre = 'vyrocie'))
  order by z.vznik, z.id;
$$;

-- Pridanie záberu alebo odkazu. Zámok na osobu zabráni prekročeniu počtu pri súbežnom odosielaní.
create or replace function public.hostia_pridaj(z jsonb, najviac integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n integer; e hostia_zabery; sk boolean := z->>'druh' = 'foto' and coalesce((z->>'skuska')::boolean, false);
begin
  perform pg_advisory_xact_lock(hashtext('hostia:' || (z->>'osoba')));
  select * into e from hostia_zabery where id = (z->>'id')::uuid;
  if found then
    if e.relacia <> z->>'relacia' then return jsonb_build_object('chyba', 'id'); end if;
    return jsonb_build_object('ok', true, 'hotovo', e.hotovo, 'subor', e.subor, 'nahlad', e.nahlad);
  end if;
  select count(*) into n from hostia_zabery where osoba = z->>'osoba' and (druh = 'foto') = (z->>'druh' = 'foto') and skuska = sk;
  if n >= najviac then return jsonb_build_object('chyba', 'plno'); end if;
  insert into hostia_zabery (id, relacia, osoba, meno, stol, stol_nazov, druh, pre, uloha, uloha_text, obsah, subor, nahlad, typ, velkost, trvanie, skuska, hotovo, vznik)
    values ((z->>'id')::uuid, z->>'relacia', z->>'osoba', z->>'meno', z->>'stol', z->>'stol_nazov', z->>'druh', z->>'pre', z->>'uloha', z->>'uloha_text', z->>'obsah', z->>'subor', z->>'nahlad', z->>'typ', coalesce((z->>'velkost')::integer, 0), (z->>'trvanie')::integer, sk, z->>'druh' = 'text', now() - make_interval(secs => least(greatest(coalesce((z->>'vek')::integer, 0), 0), 129600)));  -- čas odfotenia, aj keď sa záber odoslal neskôr
  return jsonb_build_object('ok', true, 'hotovo', z->>'druh' = 'text', 'subor', z->>'subor', 'nahlad', z->>'nahlad');
end $$;

-- Obmedzenie pokusov; true = ešte sa smie.
create or replace function public.hostia_limit(d text, k text, minuty integer, najviac integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  select count(*) into n from hostia_pokusy where druh = d and kto = k and at > now() - make_interval(mins => minuty);
  if n >= najviac then return false; end if;
  insert into hostia_pokusy (druh, kto) values (d, k);
  if random() < 0.01 then delete from hostia_pokusy where at < now() - interval '1 day'; end if;
  return true;
end $$;

-- Body stola = priemer jeho hráčov (hráč = kto odpovedal aspoň raz v tomto kole).
create or replace function public.hostia_poradie(k integer) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('stol', stol, 'body', b, 'hraci', h) order by b desc, h desc, stol), '[]') from (
    select stol, round(sum(body)::numeric / count(distinct osoba), 1) b, count(distinct osoba) h from hostia_odpovede where kolo = k group by stol) x;
$$;

-- Všetko, čo funkcia potrebuje na začiatku požiadavky, jedným dopytom. Žiadny obsah záberov tu nie je.
-- Fotky a splnené úlohy ráta len z práve platného režimu, obsadené miesto (velkost) zo všetkého.
create or replace function public.hostia_kontext(r text) returns jsonb
language sql stable security definer set search_path = public as $$
  with rel as (select * from hostia_relacie where id = r), c as (select * from hostia_casy()), st as (select data from hostia_stav where id = 'main'), k as (select coalesce((select (data->'kviz'->>'kolo')::integer from st), 1) kolo, (select data->'kviz'->>'id' from st) ot)
  select jsonb_build_object(
    'rel', (select to_jsonb(rel) from rel),
    'verzie', (select jsonb_object_agg(id, version) from planner where id in ('main', 'sala', 'hostia')),
    'casy', (select to_jsonb(c) from c),
    'oddelene', true,  -- skúška je oddelená od skutočných vecí; staršej databáze stránka mazanie ani skúšobné odhalenie nedovolí
    'stav', (select data from st),
    'pocty', (select jsonb_build_object('foto', count(*) filter (where druh = 'foto' and skuska = (select skuska from c)), 'odkazy', count(*) filter (where druh <> 'foto'), 'kapsula', count(*) filter (where pre = 'vyrocie'), 'velkost', coalesce(sum(velkost), 0)) from hostia_zabery where hotovo),
    'moje', (select jsonb_build_object('foto', count(*) filter (where druh = 'foto' and skuska = (select skuska from c)), 'odkazy', count(*) filter (where druh <> 'foto'), 'ulohy', coalesce(jsonb_agg(uloha) filter (where uloha is not null and skuska = (select skuska from c)), '[]')) from hostia_zabery where osoba = (select osoba from rel))
      || jsonb_build_object('tipy', (select coalesce(jsonb_object_agg(otazka, volba), '{}') from hostia_odpovede where kolo = 0 and osoba = (select osoba from rel)), 'pesnicky', (select count(*) from hostia_pesnicky where osoba = (select osoba from rel))),
    'poradie', hostia_poradie((select kolo from k)),
    'hlasov', (select count(*) from hostia_odpovede where kolo = (select kolo from k) and otazka = (select ot from k)),
    'volba', (select volba from hostia_odpovede where kolo = (select kolo from k) and otazka = (select ot from k) and osoba = (select osoba from rel)));
$$;

-- Tipy z domu (kolo 0): { osoba: { otázka: voľba } }.
create or replace function public.hostia_tipy() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(osoba, t), '{}') from (select osoba, jsonb_object_agg(otazka, volba) t from hostia_odpovede where kolo = 0 group by osoba) x;
$$;

-- Prehľad pre vás dvoch: kto otvoril stránku, koľko poslal odkazov a či tipoval. Žiadny obsah.
create or replace function public.hostia_prehlad() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(osoba, jsonb_build_object('o', o, 'z', z, 't', t)), '{}') from (
    select osoba, bool_or(o) o, sum(z) z, bool_or(t) t from (
      select osoba, true o, 0 z, false t from hostia_relacie where osoba is not null
      union all select osoba, true, 1, false from hostia_zabery where hotovo and druh <> 'foto'
      union all select osoba, true, 0, true from hostia_odpovede where kolo = 0) a group by osoba) b;
$$;

-- Zmena stavu kvízu a svetelnej vlny; prejde, len ak ho medzitým nezmenil niekto iný.
create or replace function public.hostia_stav_zmen(stary jsonb, novy jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
begin update hostia_stav set data = novy, verzia = verzia + 1 where id = 'main' and data = stary; return found; end $$;

do $$ declare f text; begin
  foreach f in array array['hostia_casy()', 'hostia_obsah(text)', 'hostia_pridaj(jsonb, integer)', 'hostia_limit(text, text, integer, integer)', 'hostia_poradie(integer)', 'hostia_tipy()', 'hostia_prehlad()', 'hostia_kontext(text)', 'hostia_stav_zmen(jsonb, jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
