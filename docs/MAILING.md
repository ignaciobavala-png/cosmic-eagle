# Mailing: correos simples, editables y en el idioma de la persona

Pedido de la organización (01/12/2026): correos institucionales, **sin diseño**,
editables desde el panel y en el idioma del viajero.

## Qué cambió

- **Sin diseño.** `src/emails/BaseLayout.tsx`: texto sobre blanco, tipografía del
  sistema, sin logo, tarjetas, degradés ni botones de color. El «botón» es un
  link subrayado en su propio renglón. Los medios de pago del correo de
  aprobación van como texto, no como tarjetas. La firma y el pie siguen
  (literal de la clienta, `docs/COMUNICACIONES.md` §3).
- **Sección Mailing** (`/admin/correos`, antes «Correos»): una portada con dos
  grupos, los recordatorios antes del evento (`/admin/recordatorios`, ver
  `docs/RECORDATORIOS.md`) y las comunicaciones de la inscripción.
- **Idioma.** `applications.locale` (`es`/`en`, default `es`) guarda el idioma
  del sitio en que la persona postuló (`submitApplication`). Todos los envíos
  —aprobada, conversemos, rechazada, pago, saldo, formularios, datos finales y
  los recordatorios— salen en ese idioma: texto, saludo, fechas, moneda, nombre
  del viaje (`title_en`) y links (`/en/...`).
- **Textos en inglés.** De fábrica en `src/lib/email/templates-en.ts` (traducción
  de los textos de la organización; «recibida» los trae como `defaultEn`). Se
  editan en la pestaña **Inglés** del editor y se guardan en `email_templates`
  con la clave `en:<campo>` (sólo queda fila de lo que difiere del original).
- **Vista previa** (`/api/preview-email?t=<clave>&lang=en`, sólo en desarrollo)
  y las pruebas de los recordatorios existen en los dos idiomas.

## Límites conocidos

- Los datos de los medios de pago los carga la organización en `/admin/pagos`:
  están en el idioma en que los escribió.
- Quien postuló antes del 01/12 queda con `locale = 'es'`.
- El mensaje del CRM («Mensaje del equipo») lo escribe una persona del equipo en
  un solo idioma; no se traduce solo.
- Los correos de autenticación (recuperar contraseña) los manda Supabase, con su
  propia plantilla (`docs/AUTH_EMAIL.md`).
- Las traducciones al inglés son nuevas y conviene que la organización las lea.
