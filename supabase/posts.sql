create extension if not exists pgcrypto;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text,
  content text not null default '',
  image_url text,
  seo_title text,
  seo_description text,
  site_scope text not null default 'legacy' check (site_scope in ('legacy', 'altura_nova')),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  publish_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.posts add column if not exists seo_title text;
alter table public.posts add column if not exists seo_description text;
alter table public.posts add column if not exists site_scope text not null default 'legacy';
alter table public.posts drop constraint if exists posts_site_scope_check;
alter table public.posts add constraint posts_site_scope_check check (site_scope in ('legacy', 'altura_nova'));

create index if not exists posts_status_idx on public.posts (status);
create index if not exists posts_publish_at_idx on public.posts (publish_at desc);
create index if not exists posts_slug_idx on public.posts (slug);
create index if not exists posts_site_scope_status_publish_at_idx on public.posts (site_scope, status, publish_at desc);

create or replace function public.set_posts_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_posts_updated_at on public.posts;

create trigger set_posts_updated_at
before update on public.posts
for each row
execute function public.set_posts_updated_at();

alter table public.posts enable row level security;

drop policy if exists "Public can read public posts" on public.posts;
drop policy if exists "Public can read published posts" on public.posts;
create policy "Public can read public posts"
on public.posts
for select
to public
using (
  site_scope = 'altura_nova'
  and (
    status = 'published'
    and (publish_at is null or publish_at <= timezone('utc', now()))
  )
  or (
    site_scope = 'altura_nova'
    and
    status = 'scheduled'
    and publish_at is not null
    and publish_at <= timezone('utc', now())
  )
);

-- Remove only the historical blanket policy. A deployment may have its own
-- narrower policy under the same name, or separate policies per operation.
do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'posts'
      and policyname = 'Authenticated users can manage posts'
      and permissive = 'PERMISSIVE' and roles = array['authenticated']::name[]
      and cmd = 'ALL' and qual = 'true' and with_check = 'true'
  ) then
    drop policy "Authenticated users can manage posts" on public.posts;
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'posts'
      and permissive = 'PERMISSIVE' and cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE')
      and roles && array['public', 'authenticated']::name[]
  ) then
    return;
  end if;

  create policy "Editors can read Altura Nova drafts" on public.posts
    for select to authenticated using (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    );
  create policy "Editors can insert Altura Nova posts" on public.posts
    for insert to authenticated with check (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    );
  create policy "Editors can update Altura Nova posts" on public.posts
    for update to authenticated using (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    ) with check (
      site_scope = 'altura_nova' and (select auth.jwt()->'app_metadata') @> '{"marketing_editor":true}'
    );
end;
$$;

grant usage on schema public to anon, authenticated;
grant select on table public.posts to anon;
grant select, insert, update on table public.posts to authenticated;
revoke truncate, references, trigger on table public.posts from anon, authenticated;
