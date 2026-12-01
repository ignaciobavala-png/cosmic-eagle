-- Idioma del sitio en que la persona postuló: los correos le llegan en ese idioma.
alter table public.applications
  add column locale text not null default 'es' check (locale in ('es', 'en'));

-- `applications` tiene INSERT por columna: una columna nueva necesita su grant.
grant insert (locale) on public.applications to authenticated;
