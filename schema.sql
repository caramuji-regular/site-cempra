create extension if not exists pgcrypto;
grant usage on schema public, storage to anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role text not null default 'staff' check (role in ('admin', 'staff')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  species text not null check (species in ('cachorro', 'gato', 'cavalo', 'outro')),
  age text not null default '',
  sex text not null default '',
  size text not null default '',
  vaccinated boolean not null default false,
  status text not null default 'available'
    check (status in ('available', 'in_process', 'adopted', 'treatment', 'archived')),
  description text not null default '',
  photo_url text not null default '' check (photo_url = '' or photo_url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.adoption_requests (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid references public.animals(id) on delete set null,
  applicant_name text not null,
  phone text not null,
  email text not null,
  message text not null,
  status text not null default 'received'
    check (status in ('received', 'reviewing', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donation_type text not null check (donation_type in ('financial', 'material')),
  donor_name text not null default '',
  amount numeric(12,2) check (amount is null or amount >= 0),
  item_description text not null default '',
  received_at date not null default current_date,
  notes text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.veterinarians (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  specialty text not null default '',
  category text not null default '',
  photo_url text not null default '' check (photo_url = '' or photo_url ~ '^https://'),
  phone text not null default '',
  email text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  veterinarian_id uuid references public.veterinarians(id) on delete set null,
  animal_id uuid references public.animals(id) on delete set null,
  title text not null,
  details text not null default '',
  scheduled_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '""'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.page_visits (
  id bigint generated always as identity primary key,
  page_path text not null check (char_length(page_path) <= 200),
  visit_token uuid not null,
  visited_at timestamptz not null default now()
);

create index if not exists animals_status_created_idx on public.animals(status, created_at desc);
create index if not exists adoption_requests_status_created_idx on public.adoption_requests(status, created_at desc);
create index if not exists donations_received_at_idx on public.donations(received_at desc);
create index if not exists appointments_scheduled_at_idx on public.appointments(scheduled_at);
create index if not exists page_visits_visited_at_idx on public.page_visits(visited_at desc);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and active
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and active and role = 'admin'
  );
$$;

create or replace function public.create_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.prevent_last_admin_lockout()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role = 'admin' and old.active and (new.role <> 'admin' or not new.active)
     and not exists (
       select 1 from public.profiles
       where role = 'admin' and active and id <> old.id
     ) then
    raise exception 'O último administrador ativo não pode ser removido ou suspenso.';
  end if;
  return new;
end;
$$;

create or replace function public.set_adoption_status(p_request_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  animal_record_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Acesso não autorizado.';
  end if;
  if p_status not in ('received', 'reviewing', 'approved', 'rejected') then
    raise exception 'Situação de solicitação inválida.';
  end if;
  select animal_id into animal_record_id
  from public.adoption_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception 'Solicitação não encontrada.';
  end if;
  update public.adoption_requests set status = p_status where id = p_request_id;
  if p_status = 'approved' and animal_record_id is not null then
    update public.animals set status = 'adopted', updated_at = now() where id = animal_record_id;
  end if;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_profile_for_auth_user();

drop trigger if exists profiles_prevent_last_admin_lockout on public.profiles;
create trigger profiles_prevent_last_admin_lockout
  before update on public.profiles
  for each row execute procedure public.prevent_last_admin_lockout();

revoke execute on function public.create_profile_for_auth_user() from public, anon, authenticated;
revoke execute on function public.prevent_last_admin_lockout() from public, anon, authenticated;
revoke execute on function public.is_staff() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.set_adoption_status(uuid, text) from public, anon;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.animals enable row level security;
alter table public.adoption_requests enable row level security;
alter table public.donations enable row level security;
alter table public.veterinarians enable row level security;
alter table public.appointments enable row level security;
alter table public.site_settings enable row level security;
alter table public.page_visits enable row level security;

drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_admin());
drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "animals_public_read" on public.animals;
create policy "animals_public_read" on public.animals
  for select to anon, authenticated using (status in ('available', 'in_process'));
drop policy if exists "animals_staff_read" on public.animals;
create policy "animals_staff_read" on public.animals
  for select to authenticated using (public.is_staff());
drop policy if exists "animals_staff_insert" on public.animals;
create policy "animals_staff_insert" on public.animals
  for insert to authenticated with check (public.is_staff());
drop policy if exists "animals_staff_update" on public.animals;
create policy "animals_staff_update" on public.animals
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "animals_staff_delete" on public.animals;
create policy "animals_staff_delete" on public.animals
  for delete to authenticated using (public.is_staff());

drop policy if exists "adoption_requests_public_insert" on public.adoption_requests;
create policy "adoption_requests_public_insert" on public.adoption_requests
  for insert to anon, authenticated with check (
    char_length(applicant_name) between 2 and 160
    and char_length(phone) between 7 and 40
    and char_length(email) between 3 and 254
    and char_length(message) between 5 and 3000
    and status = 'received'
    and exists (
      select 1 from public.animals
      where id = animal_id and status = 'available'
    )
  );
drop policy if exists "adoption_requests_staff_read" on public.adoption_requests;
create policy "adoption_requests_staff_read" on public.adoption_requests
  for select to authenticated using (public.is_staff());
drop policy if exists "adoption_requests_staff_update" on public.adoption_requests;
create policy "adoption_requests_staff_update" on public.adoption_requests
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "adoption_requests_staff_delete" on public.adoption_requests;
create policy "adoption_requests_staff_delete" on public.adoption_requests
  for delete to authenticated using (public.is_staff());

drop policy if exists "donations_staff_all" on public.donations;
create policy "donations_staff_all" on public.donations
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "veterinarians_public_read" on public.veterinarians;
create policy "veterinarians_public_read" on public.veterinarians
  for select to anon, authenticated using (active);
drop policy if exists "veterinarians_staff_read" on public.veterinarians;
create policy "veterinarians_staff_read" on public.veterinarians
  for select to authenticated using (public.is_staff());
drop policy if exists "veterinarians_staff_write" on public.veterinarians;
create policy "veterinarians_staff_write" on public.veterinarians
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "appointments_staff_all" on public.appointments;
create policy "appointments_staff_all" on public.appointments
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

drop policy if exists "settings_public_read_contact" on public.site_settings;
create policy "settings_public_read_contact" on public.site_settings
  for select to anon, authenticated using (key in ('public_phone', 'public_email', 'public_announcement'));
drop policy if exists "settings_admin_all" on public.site_settings;
create policy "settings_admin_all" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "page_visits_public_insert" on public.page_visits;
create policy "page_visits_public_insert" on public.page_visits
  for insert to anon, authenticated with check (
    char_length(page_path) between 1 and 200
    and visited_at between now() - interval '5 minutes' and now() + interval '1 minute'
  );
drop policy if exists "page_visits_staff_read" on public.page_visits;
create policy "page_visits_staff_read" on public.page_visits
  for select to authenticated using (public.is_staff());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('animal-photos', 'animal-photos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "animal_photos_public_read" on storage.objects;
create policy "animal_photos_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'animal-photos');
drop policy if exists "animal_photos_staff_insert" on storage.objects;
create policy "animal_photos_staff_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'animal-photos' and public.is_staff());
drop policy if exists "animal_photos_staff_update" on storage.objects;
create policy "animal_photos_staff_update" on storage.objects
  for update to authenticated using (bucket_id = 'animal-photos' and public.is_staff())
  with check (bucket_id = 'animal-photos' and public.is_staff());
drop policy if exists "animal_photos_staff_delete" on storage.objects;
create policy "animal_photos_staff_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'animal-photos' and public.is_staff());

grant select on public.animals, public.veterinarians, public.site_settings to anon, authenticated;
grant insert, update, delete on public.animals, public.veterinarians to authenticated;
grant select, insert, update, delete on public.adoption_requests to authenticated;
grant insert on public.adoption_requests to anon;
grant select, insert, update, delete on public.donations, public.appointments to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert on public.page_visits to anon, authenticated;
grant update, insert, delete on public.site_settings to authenticated;
grant usage on sequence public.page_visits_id_seq to anon, authenticated;
grant execute on function public.set_adoption_status(uuid, text) to authenticated;
