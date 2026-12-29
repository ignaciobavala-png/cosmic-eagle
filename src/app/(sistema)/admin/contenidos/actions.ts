"use server";

import { revalidatePath } from "next/cache";
import { publicPath } from "@/i18n/public-path";
import { parseArticleForm } from "@/lib/article-form";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isArticleCategory } from "@/lib/article";

export type ArticleFormState = { error: string | null };

/**
 * Las portadas de articulo viven en `site-assets`, el mismo bucket de
 * Multimedia (escritura solo admin), bajo el prefijo `articles/`. Un bucket
 * nuevo seria un juego de policies mas para auditar sin ganar nada.
 */
const BUCKET = "site-assets";
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

/**
 * El listado publico, el detalle y el panel muestran lo mismo. El detalle va
 * con el patron `[slug]` y no con el slug concreto: invalida todos los
 * articulos, que es barato (son ISR) y ademas cubre la URL vieja cuando la
 * clienta cambia la direccion.
 */
function revalidateArticlePaths() {
  revalidatePath(publicPath("/contenidos"), "page");
  revalidatePath(publicPath("/contenidos/[slug]"), "page");
  revalidatePath("/admin/contenidos");
}

/** Borra un archivo de nuestro bucket a partir de su URL pública. */
async function removeOwnFile(supabase: SupabaseClient, url: string | null | undefined) {
  if (!url?.includes(PUBLIC_PREFIX)) return;
  const path = url.split(PUBLIC_PREFIX)[1]?.split("?")[0];
  if (path) await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]);
}

/** El slug es unico: el mensaje crudo de Postgres no le dice nada a la clienta. */
function friendlyError(message: string, action: "crear" | "guardar") {
  if (message.includes("articles_slug_key")) {
    return "Ya hay un contenido con esa dirección. Cambia el título o la dirección.";
  }
  return `No se pudo ${action} el contenido: ${message}`;
}

export async function createArticle(
  _prevState: ArticleFormState,
  formData: FormData
): Promise<ArticleFormState> {
  const parsed = await parseArticleForm(formData);
  if (!parsed.data) return { error: parsed.error };

  if (parsed.data.body === undefined) {
    return { error: "Elige el archivo .html a subir." };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("articles")
    .insert({ ...parsed.data, body: parsed.data.body });

  if (error) return { error: friendlyError(error.message, "crear") };

  revalidateArticlePaths();
  redirect("/admin/contenidos");
}

export async function updateArticle(
  id: string,
  _prevState: ArticleFormState,
  formData: FormData
): Promise<ArticleFormState> {
  const parsed = await parseArticleForm(formData);
  if (!parsed.data) return { error: parsed.error };

  const supabase = await createClient();

  const { data: current } = await supabase
    .from("articles")
    .select("slug, audio_url, audio_url_en")
    .eq("id", id)
    .single();

  const { error } = await supabase
    .from("articles")
    .update(parsed.data)
    .eq("id", id);

  if (error) return { error: friendlyError(error.message, "guardar") };

  // El audio anterior se borra recién con el cambio guardado.
  for (const field of ["audio_url", "audio_url_en"] as const) {
    const old = current?.[field];
    if (old && old !== parsed.data[field]) await removeOwnFile(supabase, old);
  }

  revalidateArticlePaths();
  redirect("/admin/contenidos");
}

export async function deleteArticle(id: string) {
  const supabase = await createClient();

  const { data: article } = await supabase
    .from("articles")
    .select("slug, cover_url, audio_url, audio_url_en")
    .eq("id", id)
    .single();

  const { error } = await supabase.from("articles").delete().eq("id", id);
  if (error) return;

  // La portada se borra despues de la fila: si el delete falla por RLS, el
  // articulo sigue en pie y con su imagen.
  if (article?.cover_url?.includes(PUBLIC_PREFIX)) {
    const path = article.cover_url.split(PUBLIC_PREFIX)[1]?.split("?")[0];
    if (path) {
      await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]);
    }
  }

  await removeOwnFile(supabase, article?.audio_url);
  await removeOwnFile(supabase, article?.audio_url_en);

  revalidateArticlePaths();
}

/**
 * Crea el link para compartir un contenido, o devuelve el que ya tiene: hay uno
 * solo por contenido, así que volver a tocar "Compartir" no invalida el que ya
 * se mandó. El token lo genera la base (`article_shares.token`).
 */
export async function shareArticle(
  id: string
): Promise<{ token: string | null; error: string | null }> {
  const supabase = await createClient();

  const { error: insertError } = await supabase
    .from("article_shares")
    .upsert({ article_id: id }, { onConflict: "article_id", ignoreDuplicates: true });
  if (insertError) return { token: null, error: insertError.message };

  const { data, error } = await supabase
    .from("article_shares")
    .select("token")
    .eq("article_id", id)
    .single();
  if (error) return { token: null, error: error.message };

  revalidatePath("/admin/contenidos");
  return { token: data.token, error: null };
}

/** Borra el link: deja de abrir en el acto, la página compartida no cachea. */
export async function unshareArticle(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.from("article_shares").delete().eq("article_id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin/contenidos");
  return { error: null };
}

/**
 * Reubica un contenido en otra categoría desde el listado. Solo toca la
 * columna `category`; el resto del artículo queda como está.
 */
export async function setArticleCategory(
  id: string,
  category: string
): Promise<{ error: string | null }> {
  if (!isArticleCategory(category)) return { error: "Categoría inválida." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("articles")
    .update({ category })
    .eq("id", id);
  if (error) return { error: error.message };

  revalidateArticlePaths();
  return { error: null };
}
