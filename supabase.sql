-- Execute uma vez em SQL Editor, no seu próprio projeto Supabase.
begin;
create table if not exists public.catalog_admins (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.categories (
 id uuid primary key default gen_random_uuid(),
 name text not null unique check (length(name) between 1 and 60)
);
create table if not exists public.products (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(name) between 1 and 100),
 category_id uuid not null references public.categories(id) on delete restrict,
 material text not null default '', size text not null default '',
 description text not null default '', image_url text not null default '',
 published boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.settings (
 id integer primary key check (id=1),
 whatsapp text not null default '' check (whatsapp='' or whatsapp ~ '^[0-9]{10,15}$')
);
alter table public.catalog_admins enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.settings enable row level security;
revoke all on public.catalog_admins from anon, authenticated;
grant select on public.catalog_admins to authenticated;
create or replace function public.is_catalog_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.catalog_admins where user_id=auth.uid());
$$;
revoke all on function public.is_catalog_admin() from public;
grant execute on function public.is_catalog_admin() to authenticated;
drop policy if exists admin_self on public.catalog_admins;
create policy admin_self on public.catalog_admins for select to authenticated using (user_id=auth.uid());
revoke all on public.categories,public.products,public.settings from anon,authenticated;
grant select on public.categories,public.products,public.settings to anon,authenticated;
grant insert,update,delete on public.categories,public.products to authenticated;
grant update on public.settings to authenticated;
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select to anon, authenticated using (true);
drop policy if exists categories_admin on public.categories;
create policy categories_admin on public.categories for all to authenticated using (public.is_catalog_admin()) with check (public.is_catalog_admin());
drop policy if exists products_read on public.products;
create policy products_read on public.products for select to anon,authenticated using (published);
drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all to authenticated using (public.is_catalog_admin()) with check (public.is_catalog_admin());
drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select to anon,authenticated using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for update to authenticated using (public.is_catalog_admin()) with check (public.is_catalog_admin());
insert into public.categories(name) values ('Pokémon'),('Naruto'),('Geek e Games'),('Dragon Ball'),('Action figures'),('Dragões e articulados'),('Chaveiros'),('Utilidades'),('Personalizados') on conflict(name) do nothing;
insert into public.settings(id,whatsapp) values(1,'') on conflict(id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('catalog-photos','catalog-photos',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;
drop policy if exists goyart_upload on storage.objects;
create policy goyart_upload on storage.objects for insert to authenticated with check (bucket_id='catalog-photos' and public.is_catalog_admin());
drop policy if exists goyart_manage_photos on storage.objects;
create policy goyart_manage_photos on storage.objects for select to authenticated using (bucket_id='catalog-photos' and public.is_catalog_admin());
commit;
-- Depois de criar sua conta em Authentication > Users, copie o UUID e
-- execute separadamente (substitua o texto pelo UUID real):
-- insert into public.catalog_admins(user_id) values ('SEU_UUID_AQUI') on conflict do nothing;
