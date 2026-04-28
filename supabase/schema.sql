-- Together Budget Supabase schema
-- Run this in the Supabase SQL editor for a fresh project.

create extension if not exists "pgcrypto";

create type budget_type as enum ('personal', 'household', 'project');
create type member_role as enum ('viewer', 'editor', 'admin');
create type member_status as enum ('pending', 'active', 'revoked');
create type transaction_type as enum ('income', 'expense', 'transfer', 'savings', 'project cost');
create type recurring_cadence as enum ('weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly');
create type project_status as enum ('Not started', 'Quoted', 'Approved', 'In progress', 'Paid', 'Complete');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  type budget_type not null,
  period text not null default 'monthly',
  estimated_budget numeric(12,2) not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budget_members (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  invited_email text not null,
  role member_role not null default 'viewer',
  status member_status not null default 'pending',
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (budget_id, invited_email)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  name text not null,
  type text not null default 'expense',
  monthly_limit numeric(12,2) not null default 0,
  color text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  date date not null,
  description text not null,
  amount numeric(12,2) not null check (amount >= 0),
  type transaction_type not null,
  paid_by uuid references public.profiles(id) on delete set null,
  paid_by_name text,
  notes text,
  attachment_url text,
  is_recurring boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recurring_items (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  amount numeric(12,2) not null check (amount >= 0),
  cadence recurring_cadence not null,
  next_due date not null,
  notes text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  name text not null,
  target_amount numeric(12,2) not null check (target_amount >= 0),
  current_amount numeric(12,2) not null default 0 check (current_amount >= 0),
  due_date date,
  notes text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  name text not null,
  contact text,
  phone text,
  website text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.project_items (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  description text not null,
  estimated_cost numeric(12,2) not null default 0,
  actual_cost numeric(12,2) not null default 0,
  paid_amount numeric(12,2) not null default 0,
  due_date date,
  status project_status not null default 'Not started',
  notes text,
  attachment_url text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  entity_table text,
  entity_id uuid,
  body text not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets(id) on delete cascade,
  entity_table text,
  entity_id uuid,
  label text,
  url text not null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_budget_member(target_budget_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.budgets b
    where b.id = target_budget_id
      and b.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.budget_members bm
    where bm.budget_id = target_budget_id
      and bm.user_id = auth.uid()
      and bm.status = 'active'
  );
$$;

create or replace function public.can_edit_budget(target_budget_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.budgets b
    where b.id = target_budget_id
      and b.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.budget_members bm
    where bm.budget_id = target_budget_id
      and bm.user_id = auth.uid()
      and bm.status = 'active'
      and bm.role in ('editor', 'admin')
  );
$$;

create or replace function public.is_budget_admin(target_budget_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.budgets b
    where b.id = target_budget_id
      and b.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.budget_members bm
    where bm.budget_id = target_budget_id
      and bm.user_id = auth.uid()
      and bm.status = 'active'
      and bm.role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.budgets enable row level security;
alter table public.budget_members enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.recurring_items enable row level security;
alter table public.savings_goals enable row level security;
alter table public.suppliers enable row level security;
alter table public.project_items enable row level security;
alter table public.notes enable row level security;
alter table public.attachments enable row level security;

create policy "profiles are visible to signed in users" on public.profiles for select to authenticated using (true);
create policy "users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "users insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());

create policy "members can read budgets" on public.budgets for select to authenticated using (public.is_budget_member(id));
create policy "users create owned budgets" on public.budgets for insert to authenticated with check (owner_id = auth.uid());
create policy "admins update budgets" on public.budgets for update to authenticated using (public.is_budget_admin(id)) with check (public.is_budget_admin(id));
create policy "owners delete budgets" on public.budgets for delete to authenticated using (owner_id = auth.uid());

create policy "members can read membership" on public.budget_members for select to authenticated using (public.is_budget_member(budget_id) or invited_email = auth.email());
create policy "admins invite members" on public.budget_members for insert to authenticated with check (public.is_budget_admin(budget_id));
create policy "admins update members" on public.budget_members for update to authenticated using (public.is_budget_admin(budget_id)) with check (public.is_budget_admin(budget_id));
create policy "admins remove members" on public.budget_members for delete to authenticated using (public.is_budget_admin(budget_id));

create policy "members read categories" on public.categories for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors manage categories" on public.categories for all to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));

create policy "members read transactions" on public.transactions for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors insert transactions" on public.transactions for insert to authenticated with check (public.can_edit_budget(budget_id) and created_by = auth.uid());
create policy "editors update transactions" on public.transactions for update to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));
create policy "editors delete transactions" on public.transactions for delete to authenticated using (public.can_edit_budget(budget_id));

create policy "members read recurring" on public.recurring_items for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors manage recurring" on public.recurring_items for all to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));

create policy "members read savings goals" on public.savings_goals for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors manage savings goals" on public.savings_goals for all to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));

create policy "members read suppliers" on public.suppliers for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors manage suppliers" on public.suppliers for all to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));

create policy "members read project items" on public.project_items for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors manage project items" on public.project_items for all to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));

create policy "members read notes" on public.notes for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors manage notes" on public.notes for all to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));

create policy "members read attachments" on public.attachments for select to authenticated using (public.is_budget_member(budget_id));
create policy "editors manage attachments" on public.attachments for all to authenticated using (public.can_edit_budget(budget_id)) with check (public.can_edit_budget(budget_id));

create index on public.budget_members (budget_id);
create index on public.budget_members (user_id);
create index on public.transactions (budget_id, date desc);
create index on public.categories (budget_id);
create index on public.project_items (budget_id, status);
create index on public.recurring_items (budget_id, next_due);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.accept_budget_invites()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.budget_members
  set user_id = new.id, status = 'active'
  where lower(invited_email) = lower(new.email)
    and user_id is null;
  return new;
end;
$$;

create trigger on_profile_created_accept_invites
after insert on public.profiles
for each row execute procedure public.accept_budget_invites();
