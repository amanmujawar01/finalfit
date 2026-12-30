-- ClothyFit Supabase starter schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;
create schema if not exists private;

create table if not exists public.categories (
 id uuid primary key default gen_random_uuid(), slug text unique not null, name text not null,
 image_url text, sort_order int not null default 0, active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.products (
 id text primary key, category_id uuid references public.categories(id) on delete set null,
 name text not null, description text not null default '', price numeric(12,2) not null check(price >= 0),
 mrp numeric(12,2) not null check(mrp >= price), colors jsonb not null default '[]',
 size_type text not null default 'clothing' check(size_type in ('clothing','pants')),
 size_guide text, best_seller boolean not null default false, new_arrival boolean not null default true,
 active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.product_media (
 id uuid primary key default gen_random_uuid(), product_id text not null references public.products(id) on delete cascade,
 kind text not null check(kind in ('image','video')), public_url text not null, alt_text text not null default '',
 sort_order int not null default 0, created_at timestamptz not null default now()
);
create table if not exists public.inventory (
 product_id text not null references public.products(id) on delete cascade, size text not null,
 quantity integer not null default 0 check(quantity >= 0), updated_at timestamptz not null default now(), primary key(product_id,size)
);
create table if not exists public.customer_profiles (
 id uuid primary key references auth.users(id) on delete cascade, first_name text not null default '', last_name text not null default '',
 mobile text, email text, address text, pin text, state text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.wishlists (
 user_id uuid not null references auth.users(id) on delete cascade, product_id text not null references public.products(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,product_id)
);
create table if not exists public.cart_items (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 product_id text not null references public.products(id) on delete cascade, size text not null, color text,
 quantity integer not null check(quantity > 0), updated_at timestamptz not null default now(), unique(user_id,product_id,size,color)
);
create table if not exists public.orders (
 id uuid primary key default gen_random_uuid(), order_number text unique not null default ('CF-'||upper(substr(gen_random_uuid()::text,1,8))),
 user_id uuid references auth.users(id) on delete set null, customer_snapshot jsonb not null,
 subtotal numeric(12,2) not null check(subtotal >= 0), shipping numeric(12,2) not null default 0,
 total numeric(12,2) not null check(total >= 0), payment_method text not null, payment_status text not null default 'pending',
 order_status text not null default 'placed', rto_flag boolean not null default false, rto_note text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.order_items (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
 product_id text references public.products(id) on delete set null, name_snapshot text not null, size text not null,
 color text, quantity integer not null check(quantity > 0), unit_price numeric(12,2) not null check(unit_price >= 0)
);
create table if not exists public.product_reviews (
 id uuid primary key default gen_random_uuid(), product_id text not null references public.products(id) on delete cascade,
 user_id uuid references auth.users(id) on delete set null, display_name text not null, rating integer not null check(rating between 1 and 5),
 review text not null, approved boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.store_settings (
 key text primary key, value jsonb not null default '{}', updated_at timestamptz not null default now()
);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_media enable row level security;
alter table public.inventory enable row level security;
alter table public.customer_profiles enable row level security;
alter table public.wishlists enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.product_reviews enable row level security;
alter table public.store_settings enable row level security;

-- Storefront configuration is public; admin writes go through the authenticated Vercel API.
grant select on public.store_settings to anon, authenticated;
drop policy if exists "public reads storefront configuration" on public.store_settings;
create policy "public reads storefront configuration" on public.store_settings for select to anon, authenticated using (
 key in ('clothyfitAnnouncement','clothyfitCategories','clothyfitContact','clothyfitRto') or key like 'clothyfitProduct:%'
);

-- Public storefront reads published catalogue, stock and approved reviews.
create policy "public reads active categories" on public.categories for select using(active);
create policy "public reads active products" on public.products for select using(active);
create policy "public reads product media" on public.product_media for select using(exists(select 1 from public.products p where p.id=product_id and p.active));
create policy "public reads inventory" on public.inventory for select using(exists(select 1 from public.products p where p.id=product_id and p.active));
create policy "public reads approved reviews" on public.product_reviews for select using(approved);
create policy "public submits reviews" on public.product_reviews for insert with check(user_id is null or auth.uid()=user_id);

-- Customer access is restricted to that signed-in user. Guest checkout should be created by a trusted Edge Function.
create policy "customer reads own profile" on public.customer_profiles for select to authenticated using(auth.uid()=id);
create policy "customer inserts own profile" on public.customer_profiles for insert to authenticated with check(auth.uid()=id);
create policy "customer updates own profile" on public.customer_profiles for update to authenticated using(auth.uid()=id) with check(auth.uid()=id);
create policy "customer manages own wishlist" on public.wishlists for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "customer manages own cart" on public.cart_items for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "customer reads own orders" on public.orders for select to authenticated using(auth.uid()=user_id);
create policy "customer reads own order items" on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid()));
create policy "admin reads customer profiles" on public.customer_profiles for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin reads wishlists" on public.wishlists for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin reads carts" on public.cart_items for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');

-- Admin CRUD requires an authenticated user's app_metadata.role to be set to "admin" server-side.
create policy "admin manages categories" on public.categories for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin manages products" on public.products for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin manages media" on public.product_media for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin manages inventory" on public.inventory for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin manages reviews" on public.product_reviews for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin manages orders" on public.orders for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin manages order items" on public.order_items for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin manages settings" on public.store_settings for all to authenticated using((auth.jwt()->'app_metadata'->>'role')='admin') with check((auth.jwt()->'app_metadata'->>'role')='admin');

-- Product/campaign files are delivered publicly, while uploads require an authenticated admin claim.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('clothyfit-media','clothyfit-media',true,52428800,array['image/jpeg','image/png','image/webp','image/avif','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true;
create policy "public reads ClothyFit media" on storage.objects for select using(bucket_id='clothyfit-media');
create policy "admin uploads ClothyFit media" on storage.objects for insert to authenticated with check(bucket_id='clothyfit-media' and (auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin updates ClothyFit media" on storage.objects for update to authenticated using(bucket_id='clothyfit-media' and (auth.jwt()->'app_metadata'->>'role')='admin') with check(bucket_id='clothyfit-media' and (auth.jwt()->'app_metadata'->>'role')='admin');
create policy "admin deletes ClothyFit media" on storage.objects for delete to authenticated using(bucket_id='clothyfit-media' and (auth.jwt()->'app_metadata'->>'role')='admin');
