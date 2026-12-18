-- =====================================================================
-- HADENT – Plany leczenia: baza danych (Supabase / PostgreSQL)
-- Uruchom raz w Supabase: SQL Editor → New query → wklej całość → Run.
-- Role: opiekun (widzi tylko swoich pacjentów), koordynator (widzi wszystkich,
-- zarządza zespołem), lekarz (widzi wszystkich, tworzy plany).
-- =====================================================================

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  role       text not null default 'opiekun' check (role in ('opiekun','koordynator','lekarz')),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('bio','proto')),
  patient     text not null default '',
  opiekun_id  uuid references public.profiles(id) on delete set null,
  data        jsonb,
  done        int  not null default 0,
  total       int  not null default 0,
  next_step   text,
  status      text not null default 'aktywny' check (status in ('aktywny','zakonczony')),
  created_by  uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles(id) on delete set null
);
create index if not exists plans_opiekun_idx on public.plans(opiekun_id);

-- rola zalogowanej osoby (security definer: działa mimo RLS na profiles)
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;
create or replace function public.sees_all() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('koordynator','lekarz'), false)
$$;

-- znacznik czasu i autor zmiany ustawiane przez bazę
create or replace function public.plans_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  -- opiekun nie może przepisać pacjenta na kogoś innego
  if tg_op = 'UPDATE' and not public.sees_all() and new.opiekun_id is distinct from old.opiekun_id then
    raise exception 'Tylko koordynator może zmienić opiekuna pacjenta';
  end if;
  return new;
end $$;
drop trigger if exists plans_touch on public.plans;
create trigger plans_touch before insert or update on public.plans
  for each row execute function public.plans_touch();

-- profil zakładany automatycznie dla każdego nowego użytkownika (domyślnie: opiekun)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- zasady dostępu (Row Level Security) ----------
alter table public.profiles enable row level security;
alter table public.plans    enable row level security;

drop policy if exists profiles_read  on public.profiles;
drop policy if exists profiles_admin on public.profiles;
create policy profiles_read  on public.profiles for select to authenticated using (public.my_role() is not null);
create policy profiles_admin on public.profiles for update to authenticated
  using (public.my_role() = 'koordynator') with check (public.my_role() = 'koordynator');

drop policy if exists plans_read   on public.plans;
drop policy if exists plans_insert on public.plans;
drop policy if exists plans_update on public.plans;
drop policy if exists plans_delete on public.plans;
create policy plans_read   on public.plans for select to authenticated
  using (public.sees_all() or (public.my_role() is not null and opiekun_id = auth.uid()));
create policy plans_insert on public.plans for insert to authenticated
  with check (public.sees_all() or (public.my_role() is not null and opiekun_id = auth.uid()));
create policy plans_update on public.plans for update to authenticated
  using (public.sees_all() or (public.my_role() is not null and opiekun_id = auth.uid()))
  with check (public.sees_all() or (public.my_role() is not null and opiekun_id = auth.uid()));
create policy plans_delete on public.plans for delete to authenticated
  using (public.my_role() = 'koordynator');

-- ---------- PIERWSZY KOORDYNATOR ----------
-- Po założeniu konta koordynatora (Authentication → Users → Add user) uruchom,
-- wpisując jego adres e-mail:
-- update public.profiles set role = 'koordynator', full_name = 'Imię Nazwisko'
--   where id = (select id from auth.users where email = 'koordynator@hadent.pl');
