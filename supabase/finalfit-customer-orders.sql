-- Apply once in Supabase SQL Editor to enable guest activity and checkout records.
create table if not exists public.guest_customers (
  guest_id uuid primary key,
  first text not null default '',
  last text not null default '',
  mobile text not null default '',
  email text not null default '',
  address text not null default '',
  pin text not null default '',
  state text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_activity (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null,
  action text not null check (action in ('Added to cart','Added to wishlist','Removed from wishlist')),
  product_id text not null,
  product_name text not null,
  size text not null default '',
  quantity integer not null default 1 check (quantity between 1 and 20),
  created_at timestamptz not null default now()
);

create index if not exists customer_activity_created_idx on public.customer_activity(created_at desc);
create index if not exists customer_activity_guest_idx on public.customer_activity(guest_id, created_at desc);
alter table public.guest_customers enable row level security;
alter table public.customer_activity enable row level security;
revoke all on public.guest_customers, public.customer_activity from anon, authenticated;
grant select, insert, update on public.guest_customers to service_role;
grant select, insert, update, delete on public.customer_activity to service_role;
grant select, insert, update, delete on public.orders, public.order_items to service_role;
