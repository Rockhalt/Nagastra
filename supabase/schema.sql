-- Nagastra Database Schema (Supabase / PostgreSQL)
-- Matches the Nagastra platform workflow:
--   1. Public emergency access, hospital ASV status, snake awareness, sightings, rescue requests
--   2. Hospital self-update portal (staff login -> daily reminder -> ASV availability + Staff ID + timestamp)
--   3. Admin-verified updates (DHO/Civil Surgeon lists, phone calls to low-connectivity hospitals)
--   4. Automated 24-hour "Verification Overdue" rule

create extension if not exists "pgcrypto";

-- 1. Enum types
do $$ begin
  create type asv_status as enum ('available', 'unavailable', 'verification_overdue', 'not_reported');
exception when duplicate_object then null; end $$;

do $$ begin
  create type verification_source as enum ('hospital_self_update', 'admin_verified', 'dho_nhm_list', 'state_drug_store');
exception when duplicate_object then null; end $$;

do $$ begin
  create type facility_type as enum ('civil_hospital', 'district_hospital', 'sub_district_hospital', 'phc', 'rural_hospital', 'private_hospital', 'medical_college', 'clinic');
exception when duplicate_object then null; end $$;
alter type facility_type add value if not exists 'clinic';

do $$ begin
  create type rescue_status as enum ('pending', 'accepted', 'declined', 'en_route', 'completed', 'cancelled');
exception when duplicate_object then null; end $$;

-- 2. ASV Categories (e.g., Polyvalent ASV, Monovalent/Specialized, Pediatric Dosing Ready, Ventilator Support)
create table if not exists public.asv_categories (
  id text primary key,
  name_en text not null,
  name_mr text not null,
  name_hi text not null,
  description_en text not null default '',
  covers_species text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 3. Hospitals
create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  district text not null,
  taluka text not null default '',
  address text not null,
  facility_type facility_type not null default 'district_hospital',
  phone text not null,
  emergency_phone text,
  latitude double precision not null,
  longitude double precision not null,
  treats_snakebite boolean not null default true,
  is_verified boolean not null default false,
  on_government_list boolean not null default true,
  has_icu_ventilator boolean not null default false,
  asv_status asv_status not null default 'not_reported',
  vials_in_stock integer,
  last_confirmed_at timestamptz,
  last_confirmed_by text,
  verification_source verification_source not null default 'admin_verified',
  update_model text not null default 'admin_verified' check (update_model in ('self_update', 'admin_verified')),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Per-hospital ASV Category Stock
create table if not exists public.hospital_asv_stock (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals(id) on delete cascade,
  category_id text not null references public.asv_categories(id) on delete cascade,
  status asv_status not null default 'not_reported',
  vials_count integer,
  updated_by_staff_id text,
  verification_source verification_source not null default 'admin_verified',
  confirmed_at timestamptz not null default now(),
  unique (hospital_id, category_id)
);

-- 5. Hospital Staff Accounts (linked to hospital self-update model)
create table if not exists public.hospital_staff (
  id uuid primary key default gen_random_uuid(),
  staff_code text unique not null,
  full_name text not null,
  role text not null default 'Medical Officer',
  phone text not null,
  hospital_id uuid not null references public.hospitals(id) on delete cascade,
  pin_hash text not null,
  daily_reminder_enabled boolean not null default true,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Immutable ASV Update Audit History
create table if not exists public.asv_update_history (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.hospitals(id) on delete cascade,
  category_id text references public.asv_categories(id) on delete set null,
  previous_status asv_status,
  new_status asv_status not null,
  vials_count integer,
  updated_by_id text not null,
  updated_by_name text not null,
  verification_source verification_source not null,
  notes text default '',
  created_at timestamptz not null default now()
);

-- 7. Registered Snake Rescuers
create table if not exists public.rescuers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  district text not null,
  taluka text not null default '',
  latitude double precision not null,
  longitude double precision not null,
  certification_id text default '',
  is_verified boolean not null default false,
  is_available boolean not null default true,
  completed_rescues integer not null default 0,
  created_at timestamptz not null default now()
);

-- 8. Citizen / Normal User Profiles (optional login; emergency access stays public)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text unique not null,
  email text,
  district text not null default 'Pune',
  emergency_contact_name text default '',
  emergency_contact_phone text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Rescue Requests (with rescuer accept/decline loop tracking)
create table if not exists public.rescue_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.user_profiles(id) on delete set null,
  caller_name text not null,
  caller_phone text not null,
  district text not null,
  location_label text not null,
  latitude double precision not null,
  longitude double precision not null,
  description text default '',
  assigned_rescuer_id uuid references public.rescuers(id) on delete set null,
  attempted_rescuer_ids uuid[] not null default '{}',
  status rescue_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Snake Sighting Reports
create table if not exists public.snake_sightings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.user_profiles(id) on delete set null,
  species_hint text default 'Unknown / Unsure',
  district text not null,
  location_label text not null,
  latitude double precision,
  longitude double precision,
  habitat text default '',
  notes text default '',
  photo_url text,
  sighted_at timestamptz not null default now(),
  reported_at timestamptz not null default now()
);

-- 10. Emergency Bite Reports (logged when user taps SOS / logs bite incident)
create table if not exists public.emergency_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.user_profiles(id) on delete set null,
  district text default '',
  latitude double precision,
  longitude double precision,
  bite_timestamp timestamptz not null default now(),
  called_112 boolean not null default false,
  selected_hospital_id uuid references public.hospitals(id) on delete set null,
  notes text default '',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- 11. Automatic 24-hour "Verification Overdue" helper function
-- Schedule via Supabase pg_cron every 30 min:
--   select cron.schedule('mark-overdue-asv', '*/30 * * * *', $$select public.mark_overdue_asv_hospitals()$$);
create or replace function public.mark_overdue_asv_hospitals()
returns integer
language plpgsql
security definer
as $$
declare
  affected integer;
begin
  update public.hospitals
  set asv_status = 'verification_overdue',
      updated_at = now()
  where asv_status in ('available', 'unavailable')
    and (last_confirmed_at is null or last_confirmed_at < now() - interval '24 hours');

  get diagnostics affected = row_count;
  return affected;
end;
$$;

-- 12. Row Level Security (enable & add baseline read policies)
alter table public.asv_categories enable row level security;
alter table public.hospitals enable row level security;
alter table public.hospital_asv_stock enable row level security;
alter table public.rescuers enable row level security;
alter table public.snake_sightings enable row level security;
alter table public.rescue_requests enable row level security;
alter table public.emergency_reports enable row level security;
alter table public.asv_update_history enable row level security;
alter table public.hospital_staff enable row level security;
alter table public.user_profiles enable row level security;

create policy "Users manage own profile" on public.user_profiles for all using (auth.uid() = id) with check (auth.uid() = id);

-- 13. Auto-create user_profiles row AND populate auth.users.phone on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public, auth
as $$
declare
  raw_digits text;
  norm_phone text;
  clean_email text;
begin
  raw_digits := regexp_replace(coalesce(new.raw_user_meta_data->>'phone', ''), '\D', '', 'g');
  clean_email := coalesce(
    nullif(trim(new.raw_user_meta_data->>'email'), ''),
    case when new.email like '%@users.nagastra.app' then null else new.email end
  );

  -- Mirror the mobile number into auth.users.phone so it appears in Authentication -> Users
  if length(raw_digits) >= 10 and (new.phone is null or new.phone = '') then
    norm_phone := case when length(raw_digits) = 10 then '91' || raw_digits else raw_digits end;
    if not exists (select 1 from auth.users where phone = norm_phone and id <> new.id) then
      update auth.users
      set phone = norm_phone,
          phone_confirmed_at = coalesce(phone_confirmed_at, now())
      where id = new.id;
    end if;
  end if;

  insert into public.user_profiles (
    id,
    full_name,
    phone,
    email,
    district,
    emergency_contact_name,
    emergency_contact_phone
  )
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Nagastra User'),
    coalesce(nullif(raw_digits, ''), split_part(new.email, '@', 1)),
    clean_email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'district'), ''), 'Pune'),
    coalesce(trim(new.raw_user_meta_data->>'emergency_contact_name'), ''),
    coalesce(trim(new.raw_user_meta_data->>'emergency_contact_phone'), '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = coalesce(excluded.email, public.user_profiles.email),
    phone = excluded.phone,
    district = excluded.district,
    emergency_contact_name = excluded.emergency_contact_name,
    emergency_contact_phone = excluded.emergency_contact_phone,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create policy "Public read ASV categories" on public.asv_categories for select using (true);
create policy "Public read hospitals" on public.hospitals for select using (true);
create policy "Public read hospital ASV stock" on public.hospital_asv_stock for select using (true);
create policy "Public read verified rescuers" on public.rescuers for select using (is_verified = true);
create policy "Public read sightings" on public.snake_sightings for select using (true);
create policy "Public insert sightings" on public.snake_sightings for insert with check (true);
create policy "Public insert rescue requests" on public.rescue_requests for insert with check (true);
create policy "Public insert emergency reports" on public.emergency_reports for insert with check (true);
create policy "Public read update history" on public.asv_update_history for select using (true);
