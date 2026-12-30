/**
 * Correos de ejemplo con datos de mentira: los usa la previsualización de
 * desarrollo (`/api/preview-email`) y la del editor de `/admin/correos`.
 */
import { SolicitudRecibida } from "@/emails/SolicitudRecibida";
import { SolicitudAprobada } from "@/emails/SolicitudAprobada";
import { SolicitudConversemos } from "@/emails/SolicitudConversemos";
import { SolicitudRechazada } from "@/emails/SolicitudRechazada";
import { PagoRegistrado } from "@/emails/PagoRegistrado";
import { RecordatorioSaldo } from "@/emails/RecordatorioSaldo";
import { FormulariosPendientes } from "@/emails/FormulariosPendientes";
import { DatosFinales } from "@/emails/DatosFinales";
import { EncuestaExperiencia } from "@/emails/EncuestaExperiencia";
import { ComprobanteEnRevision } from "@/emails/ComprobanteEnRevision";
import { InscripcionCompleta } from "@/emails/InscripcionCompleta";
import { MensajeEquipo } from "@/emails/MensajeEquipo";
import { CRM_TEMPLATE_NUEVAS_FECHAS } from "@/lib/email/crm-templates";
import type { CopyOverrides } from "@/lib/email/templates";

const VIAJE = "Sesión en Buenos Aires";
const FECHAS = "5 de septiembre de 2026";
const ENLACE = "https://cosmic-eagle.vercel.app/viajes/x/solicitar";

const base = { nombre: "Camila", viaje: VIAJE, fechas: FECHAS, url: ENLACE };

/** Cada entrada es un correo de docs/COMUNICACIONES.md. */
export const PREVIEWS: Record<
  string,
  { titulo: string; template: string; el: (copy?: CopyOverrides, locale?: "es" | "en") => React.ReactElement }
> = {
  recibida: {
    titulo: "[01] Solicitud recibida",
    template: "recibida",
    el: (copy, locale = "es") => SolicitudRecibida({ ...base, copy, locale }),
  },
  aprobada: {
    titulo: "[02] Solicitud aprobada",
    template: "aprobada",
    el: (copy, locale = "es") => SolicitudAprobada({ ...base, copy, locale, total: 350, sena: 175 }),
  },
  conversemos: {
    titulo: "[03] Conversemos",
    template: "conversemos",
    el: (copy, locale = "es") => SolicitudConversemos({ copy, locale, nombre: base.nombre, viaje: VIAJE, url: ENLACE }),
  },
  rechazada: {
    titulo: "[04] No aprobada",
    template: "rechazada",
    el: (copy, locale = "es") => SolicitudRechazada({ copy, locale, nombre: base.nombre, viaje: VIAJE, url: ENLACE }),
  },
  sena: {
    titulo: "[05] Cupo reservado, queda saldo",
    template: "pago",
    el: (copy, locale = "es") =>
      PagoRegistrado({
        ...base,
        copy,
        locale,
        sinCargo: false,
        esSena: true,
        saldoCompletado: false,
        montoPagado: 175,
        abonado: 175,
        total: 350,
        saldo: 175,
        calendario: { google: "https://calendar.google.com/calendar/render?action=TEMPLATE", ics: "https://cosmiceaglejourney.com/api/calendario/ejemplo" },
      }),
  },
  pagado: {
    titulo: "[06] Pago confirmado",
    template: "pago",
    el: (copy, locale = "es") =>
      PagoRegistrado({
        ...base,
        copy,
        locale,
        sinCargo: false,
        esSena: false,
        saldoCompletado: false,
        montoPagado: 350,
        abonado: 350,
        total: 350,
        saldo: 0,
        calendario: { google: "https://calendar.google.com/calendar/render?action=TEMPLATE", ics: "https://cosmiceaglejourney.com/api/calendario/ejemplo" },
      }),
  },
  completo: {
    titulo: "[07] Saldo completado",
    template: "pago",
    el: (copy, locale = "es") =>
      PagoRegistrado({
        ...base,
        copy,
        locale,
        sinCargo: false,
        esSena: false,
        saldoCompletado: true,
        montoPagado: 175,
        abonado: 350,
        total: 350,
        saldo: 0,
        calendario: { google: "https://calendar.google.com/calendar/render?action=TEMPLATE", ics: "https://cosmiceaglejourney.com/api/calendario/ejemplo" },
      }),
  },
  saldo: {
    titulo: "[08] Recordatorio de saldo",
    template: "saldo",
    el: (copy, locale = "es") =>
      RecordatorioSaldo({ ...base, copy, locale, saldo: 175, fechaLimite: "22 de agosto" }),
  },
  formularios: {
    titulo: "[09] Formularios pendientes",
    template: "formularios",
    el: (copy, locale = "es") => FormulariosPendientes({ ...base, copy, locale, falta: "ambos" }),
  },
  consentimiento: {
    titulo: "[10] Falta sólo el consentimiento",
    template: "formularios",
    el: (copy, locale = "es") => FormulariosPendientes({ ...base, copy, locale, falta: "consentimiento" }),
  },
  comprobante: {
    titulo: "[16] Comprobante recibido",
    template: "comprobante",
    el: (copy, locale = "es") => ComprobanteEnRevision({ ...base, copy, locale }),
  },
  completa: {
    titulo: "[20] Inscripción completada",
    template: "completa",
    el: (copy, locale = "es") => InscripcionCompleta({ ...base, copy, locale, pendiente: null }),
  },
  mensaje: {
    titulo: "[CRM] Mensaje del equipo",
    template: "mensaje",
    el: () =>
      MensajeEquipo({
        nombre: base.nombre,
        asunto: CRM_TEMPLATE_NUEVAS_FECHAS.subject,
        mensaje: CRM_TEMPLATE_NUEVAS_FECHAS.message,
      }),
  },
  datos: {
    titulo: "[11] Datos finales",
    template: "datos",
    el: (copy, locale = "es") =>
      DatosFinales({
        copy,
        locale,
        nombre: base.nombre,
        viaje: VIAJE,
        cuando: "5 de septiembre de 2026, de 11:00 a 21:00",
        donde: "El Arrayán 1234, Santiago",
        queLlevar: "Ropa cómoda\nUna manta\nBotella de agua\nTu intención escrita",
        llegadas: "Llegada 10:30\nSalida 21:30",
        url: ENLACE,
      }),
  },
  encuesta: {
    titulo: "[12] Encuesta de experiencia",
    template: "encuesta",
    el: (copy, locale = "es") =>
      EncuestaExperiencia({
        copy,
        locale,
        nombre: base.nombre,
        viaje: VIAJE,
        url: "https://cosmiceaglejourney.com/encuesta/ejemplo",
      }),
  },
};

