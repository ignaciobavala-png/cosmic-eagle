import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * La solicitud propia (la más nueva del viaje, o `applicationId`) con los datos
 * que necesitan sus correos. **No leer `applications` con la sesión del
 * postulante**: no tiene policy de SELECT y devuelve vacío sin error.
 */
export async function myApplication(tripId: string, applicationId?: string) {
  const supabase = await createClient();
  const [{ data: rows, error }, { data: trip }] = await Promise.all([
    supabase.rpc("my_application_contact", { p_trip_id: tripId }),
    supabase
      .from("trips")
      .select("title, title_en, start_date, end_date, price, currency, deposit_amount")
      .eq("id", tripId)
      .single(),
  ]);
  const app = applicationId ? rows?.find((r) => r.id === applicationId) : rows?.[0];
  if (error || !app) {
    console.error(`[email] sin datos de la solicitud: ${error?.message ?? tripId}`);
    return null;
  }
  return { ...app, trip };
}
