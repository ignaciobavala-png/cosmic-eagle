import { copyFor, rich, fill, type CopyOverrides } from "@/lib/email/templates";
import { BaseLayout, CtaButton, Paragraph, Title, c } from "./BaseLayout";
import { formatAmount } from "@/lib/format";

export type MedioDePago = {
  id: string;
  label: string;
  audience: string | null;
  instructions: string;
  currency: string | null;
  link_url: string | null;
};

/**
 * Aviso de que una solicitud fue aprobada.
 *
 * Lo dispara `reviewApplication` cuando el admin aprieta "Aprobar", solo en la
 * transicion a `approved`. **Igual no sale nada hasta verificar el dominio en
 * Resend**: hasta entonces el sandbox solo entrega a la casilla dueña de la
 * cuenta, y el fallo queda anotado en /admin/notificaciones.
 *
 * No dice nada del codigo de acceso a proposito: ese mecanismo esta en revision
 * (ver `docs/consulta-sofia-acceso.txt`).
 *
 * Desde el 01/09 lleva los datos de pago (`medios`, cargados en /admin/pagos):
 * el paso siguiente a la aprobacion es pagar, y hasta ahora este mail no decia
 * como. Si no hay ningun medio activo cae en el texto viejo — "te escribimos
 * con los datos" — que es lo que pasaba antes.
 */
export function SolicitudAprobada({
  nombre,
  viaje,
  fechas,
  url,
  medios = [],
  total = 0,
  sena = null,
  moneda = "USD",
  copy,
  locale = "es",
}: {
  nombre: string;
  viaje: string;
  fechas: string;
  url: string;
  medios?: MedioDePago[];
  total?: number;
  /** `null` cuando el viaje se paga completo: no hay dos opciones que ofrecer. */
  sena?: number | null;
  /** Moneda de la experiencia: CLP, USD o EUR. */
  moneda?: string;
  copy?: CopyOverrides;
  /** Idioma de quien postuló (`applications.locale`). */
  locale?: "es" | "en";
}) {
  const k = copyFor("aprobada", copy, locale);
  const vars = {
    nombre,
    viaje,
    fechas,
    total: formatAmount(total, locale, moneda),
    sena: sena ? formatAmount(sena, locale, moneda) : "",
  };
  return (
    <BaseLayout preview={fill(k.preview, vars)} locale={locale}>
      <Title>{fill(k.title, vars)}</Title>

      <Paragraph>{locale === "en" ? `Hi ${nombre},` : `Hola ${nombre},`}</Paragraph>

      <Paragraph preLine>{rich(k.intro, vars)}</Paragraph>

      {/* Las dos opciones, tal como las pide el correo [2] de Sofía
          (docs/COMUNICACIONES.md). Se dicen antes de los medios de pago: son
          la decisión, y los medios son el cómo. */}
      {total > 0 && (
        <Paragraph preLine>
          {rich(sena ? k.price_deposit : k.price_full, vars)}
        </Paragraph>
      )}

      {medios.length === 0 ? (
        <Paragraph preLine>{rich(k.no_methods, vars)}</Paragraph>
      ) : (
        <>
          <Paragraph preLine>{rich(k.with_methods, vars)}</Paragraph>

          {medios.map((medio) => (
            <Paragraph key={medio.id} preLine>
              <strong>
                {medio.label}
                {medio.currency ? ` · ${medio.currency}` : ""}
              </strong>
              {medio.audience ? `\n${medio.audience}` : ""}
              {`\n${medio.instructions}`}
              {medio.link_url ? (
                <>
                  {"\n"}
                  <a href={medio.link_url} style={{ color: c.link }}>
                    {fill(k.pay_link, vars)}
                  </a>
                </>
              ) : null}
            </Paragraph>
          ))}
        </>
      )}

      <Paragraph preLine>{rich(k.account, vars)}</Paragraph>

      <CtaButton href={url}>{fill(k.button, vars)}</CtaButton>
    </BaseLayout>
  );
}

export default SolicitudAprobada;
