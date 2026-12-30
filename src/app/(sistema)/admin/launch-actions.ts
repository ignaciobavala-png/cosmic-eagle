"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { LAUNCH_KEY } from "@/lib/maintenance";

export type LaunchState = { error: string | null };

/**
 * Prende o apaga la salida oficial del sitio (la pantalla de "en construcción"
 * del dominio propio, ver `src/lib/maintenance.ts`).
 *
 * El interruptor es una fila de `site_content`: ya es de lectura pública y sólo
 * la escribe un admin (policies de la migración 20260812150000), así que no
 * hace falta tabla nueva ni tocar variables en Vercel.
 */
export async function setSiteLaunched(launched: boolean): Promise<LaunchState> {
  const supabase = await createClient();

  // No va `upsert`: también reescribe `key`, y sólo hay permiso de UPDATE sobre
  // `value` (migración 20260812150000), así que fallaba siempre.
  const value = launched ? "true" : "false";
  const { data: fila } = await supabase
    .from("site_content")
    .select("key")
    .eq("key", LAUNCH_KEY)
    .maybeSingle();
  const { error } = fila
    ? await supabase.from("site_content").update({ value }).eq("key", LAUNCH_KEY)
    : await supabase.from("site_content").insert({ key: LAUNCH_KEY, value });

  // Lo autoriza la policy de admin; si falla, es que no lo es.
  if (error) return { error: "No se pudo cambiar el estado del sitio." };

  revalidatePath("/admin");
  return { error: null };
}
