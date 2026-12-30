-- Run this in Supabase SQL Editor after schema.sql has created store_settings.
grant select on public.store_settings to anon, authenticated;
grant select, insert, update, delete on public.store_settings to service_role;
drop policy if exists "public reads storefront configuration" on public.store_settings;
create policy "public reads storefront configuration" on public.store_settings
for select to anon, authenticated
using (
  key in ('clothyfitAnnouncement','clothyfitCategories','clothyfitContact','clothyfitRto')
  or key like 'clothyfitProduct:%'
);
