-- El audio en inglés de un contenido (29/12): las grabaciones de preparación e
-- integración llegaron en los dos idiomas. Sin él, /en usa el de `audio_url`.
alter table public.articles add column audio_url_en text;

grant insert (audio_url_en) on public.articles to authenticated;
grant update (audio_url_en) on public.articles to authenticated;

-- Cambia el tipo de retorno: hay que soltar la funcion y crearla de nuevo.
drop function public.shared_article(text);
create function public.shared_article(p_token text)
returns table (
  title text,
  title_en text,
  excerpt text,
  excerpt_en text,
  body text,
  body_en text,
  cover_url text,
  audio_url text,
  audio_url_en text,
  category public.article_category,
  body_format text
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.title, a.title_en, a.excerpt, a.excerpt_en, a.body, a.body_en,
         a.cover_url, a.audio_url, a.audio_url_en, a.category, a.body_format
  from public.article_shares s
  join public.articles a on a.id = s.article_id
  where s.token = p_token;
$$;
revoke all on function public.shared_article(text) from public;
grant execute on function public.shared_article(text) to anon, authenticated;
