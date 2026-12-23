# Asistente de IA del panel (`/admin/ia`)

> Rama `ia`. Objetivo del proyecto: que un agente dentro de la plataforma pueda
> operar el sistema completo (viajes y sesiones, solicitudes, textos, banners,
> correos). La organización está armando la API de WhatsApp; el chat interno es
> la primera superficie y el mismo motor servirá para WhatsApp. **Etapa 1
> (28/10): solo consulta.** Las escrituras llegan en la etapa 2.

## Cómo está armado

```
/admin/ia  (ChatInterface, useChat)
   └─ POST /api/ia/chat          ← verifica sesión + is_admin en el SERVIDOR
        └─ ToolLoopAgent (AI SDK v7, deepseek-flash, máx. 8 pasos)
             └─ herramientas de lectura (src/lib/ia/tools.ts)
                  └─ cliente Supabase de LA SESIÓN del admin (RLS)
                  └─ cada llamada → ai_agent_log
```

- **Motor:** `ai@7` + `@ai-sdk/deepseek@3`, modelo **`deepseek-flash`**. Los alias
  `deepseek-chat` / `deepseek-reasoner` se retiraron el 24/07/2026: no usarlos.
  Es un modelo que **razona**: el razonamiento llega como parte `reasoning` y la UI
  no lo muestra. Con herramientas, el SDK reenvía el razonamiento al siguiente
  paso solo (DeepSeek devuelve 400 si falta).
- **El agente se arma por request**, nunca como singleton: lleva el cliente y el
  `user_id` de quien habla.
- **El rol sale de la sesión**, no de un header ni del body
  (`permiso-por-header-falsificable` en brain-data).
- Variable de entorno: `DEEPSEEK_API_KEY` (en `.env.local` y, para producción,
  en Vercel → Production). Sin ella el endpoint responde 503.

## Qué datos ve el modelo (decisión del 28/10)

Lo que devuelve una herramienta **sale a DeepSeek**, un tercero. Por eso:

- **Ve nombres. No ve mails ni teléfonos.**
- **Nada de salud:** ni el filtro médico de `applications` (`serious_illness`,
  `current_medication`, `mental_health_treatment` y sus detalles), ni los
  comentarios libres, ni el formulario de salud, el consentimiento o los
  comprobantes.
- Cada herramienta lista sus columnas **a mano**; nunca `select("*")`. Una columna
  nueva en esas tablas no entra sola.
- Topes: 25 filas por respuesta, textos recortados.

## Herramientas de la etapa 1

| Herramienta | Qué devuelve |
|---|---|
| `listar_viajes` | retiros y sesiones: fechas, USD, cupo, solicitudes por estado, lugares libres. Por defecto solo próximos; `cuando: pasados` para la historia |
| `listar_solicitudes` | nombre, país, estado, pago y evento (filtros por estado, pago, viaje, nombre, `tipo` retiro/sesión y `cuando`) |
| `consultar_crm` | segmentos del CRM (estado, nivel de experiencia, país, género, evento) con conteos del segmento completo; sin mails |
| `ver_participante` | ficha de una persona + historial de reservas (qué retiros y sesiones, cuáles ya pasaron, si asistió) |
| `listar_textos_sitio` | clave, grupo y valor actual de los textos editables (para encontrar la clave antes de cambiarlos) |
| `listar_avisos` | la campanita: solicitudes nuevas, comprobantes, correos que fallaron |

## Fechas y tipo de evento (30/10)

- `momento()` en `tools.ts` calcula `ya sucedió` / `en curso` / `próximo` contra
  la fecha de **Buenos Aires** (`trips.start_date`/`end_date` son `date`, sin
  hora) y marca `estado_desactualizado` si un evento pasado sigue `open`/`closed`
  (hoy hay un retiro así). En un evento pasado `lugares_libres` es `null`.
- Antes `listar_viajes` ordenaba por fecha ascendente con tope de 25: la historia
  tapaba lo que viene. Ahora el default es `proximos`.
- Cada resultado trae `tipo_nombre` (Retiro / Sesión). No existe la entidad
  "invitado": una solicitud es la reserva de una persona en **un** evento.
- `ver_participante` expone país, género, profesión, experiencia previa,
  prácticas espirituales y cómo nos conoció, **sin** mail, teléfono ni salud.
  `asistio` = aprobada + evento pasado + pago distinto de `pending`.

**Cierre automático:** `/api/cron/cerrar-eventos` (13:30 UTC, exige `CRON_SECRET`)
pasa a `completed` lo `open`/`closed` cuya `end_date` ya pasó. Un evento que
termina hoy se cierra mañana.

## Totales, resumen y tope de uso (01/11)

- **`total` real.** `listar_viajes` y `listar_solicitudes` usan `count: "exact"` y
  devuelven `total` + `aviso` cuando el tope de 25 corta la lista. Antes el modelo
  podía tomar "25 filas" por "25 en total".
- **`resumen`**: ocupación, solicitudes y pagos por estado y cobrado en USD, ya
  calculado (sin nombres). El prompt le prohíbe sumar o contar filas a mano.
- **Tope diario:** 100 mensajes por persona y por día de Buenos Aires
  (`IA_DAILY_LIMIT` lo cambia sin tocar código) y 4000 caracteres por mensaje.
  Responde 429 / 413.
- **Uso en el log:** `kind='message'` al empezar el turno (un turno abortado
  igual cuenta) y `kind='usage'` al terminar, con `input_tokens` y
  `output_tokens` (migración `20261101160000`). Medida inicial: una consulta
  simple con dos herramientas gastó ~8.300 tokens de entrada.

## Voz y correo al equipo (01/11)

- **Dictado gratis:** botón de micrófono en el chat (Web Speech API del navegador,
  `es-AR`). El texto cae en el cuadro y **no se envía solo**: se revisa antes,
  sobre todo los nombres propios. Chrome manda el audio a Google para
  transcribirlo; en Firefox no existe y el botón no aparece.
- **`enviar_correo_equipo`** (primera herramienta de escritura): correo interno
  por Resend (`AvisoInterno`) a una persona del equipo o a todos. El destinatario
  sale de `profiles.is_admin` en el servidor: el modelo no ve ni escribe
  direcciones, y no puede escribirle a un viajero. **Exige aprobación**: el chat
  muestra el borrador completo con "Aprobar y enviar" / "Rechazar"
  (`toolApproval: 'user-approval'`) y el pedido va firmado
  (`experimental_toolApprovalSecret`, derivado de la llave de servicio salvo que
  exista `TOOL_APPROVAL_SECRET`). Tope de 20 correos por persona y día; cada envío
  queda en `ai_agent_log` (`kind='write'`).
- Hoy hay **una sola cuenta admin** (sin nombre cargado), así que "todos" o
  cualquier nombre llegan a esa cuenta. Cuando Estela y Sofía tengan cuenta de
  admin con nombre, se las puede nombrar.
- El e2e prueba el camino de rechazo. **El de aprobar (envío real por Resend) todavía
  no se probó**: falta hacerlo una vez a mano desde `/admin/ia`.

## Burbuja del asistente en todo el panel (01/11)

- **`AssistantBubble`** (`src/app/(sistema)/admin/AssistantBubble.tsx`) vive en el
  layout del admin: botón flotante en todas las pantallas menos `/admin/ia`. Misma
  `ChatInterface` en `variant="bubble"`.
- **La charla sobrevive a la navegación** (el layout no se desmonta) y cerrada
  no se desmonta: si contesta con la ventana cerrada, aparece un punto en el botón.
- **Sabe dónde estás:** el cliente manda `pagina` (la ruta) y el servidor la limpia
  con `cleanPagina` (solo `/admin…`, sin query). `src/lib/ia/panel-guide.ts` trae
  el mapa del panel (qué hace cada sección y cómo se usa) y, de la pantalla actual,
  el detalle. **Si una pantalla cambia, se actualiza esa guía**: es lo que evita
  que el asistente invente botones. Lo que no está en la guía, lo dice.
- **Sugerencias por pantalla** (en `AssistantBubble.tsx`), "Nueva conversación"
  y mensajes de error del servidor tal cual (tope diario, mensaje largo).
- **Responsive:** hoja a pantalla completa en celular, ventana abajo a la derecha
  en escritorio. Esc la cierra y devuelve el foco al botón. Solo transiciones CSS
  (`motion-reduce`), sin cambiar el árbol.
- e2e: `e2e/ia.panel.spec.ts` (abre, sabe la pantalla, responde, Esc, no aparece
  en `/admin/ia`).

## Búsqueda de nombres tolerante (01/11)

`src/lib/ia/names.ts`: normaliza (sin acentos ni mayúsculas) y tolera un error de
tipeo en palabras largas ("Sofia" = "Sofía", "Estella" = "Estela", "Maria Jose" =
"María José"). Todas las palabras buscadas tienen que aparecer, en cualquier
orden. Lo usan `listar_solicitudes`, `ver_participante` (por nombre), `listar_viajes`
(por título: hay "Sabado" con y sin tilde), `consultar_crm` (país) y
`listar_textos_sitio`. Compara en memoria sobre `id, user_id, full_name` (tope
5000 filas): alcanza para cientos de personas; si la base crece, el paso
siguiente es `unaccent` + `pg_trgm` en Postgres. Se verificó con un script suelto
(no hay runner de tests unitarios en el repo) y que las herramientas corren sin
error; **falta probarlo con personas reales**, hoy no hay solicitudes cargadas.

## Historial, más lectura, crear viajes y artículos (01/11)

- **Conversaciones guardadas** (`ai_conversations`, migración `20261101180000`):
  el servidor guarda la charla completa al terminar cada turno (`onFinish`);
  cada admin ve **solo las suyas** (RLS). El botón **Historial** las lista (lectura
  directa desde el browser, con RLS), las retoma tal cual quedaron y las borra.
  No hay borrado automático por antigüedad.
- **Lectura nueva** (`tools-extra.ts`): artículos, FAQs, testimonios, correos
  programados enviados, códigos de acceso, material, suscriptores (solo conteo) y
  medios de cobro. **No salen del servidor** (a propósito, el modelo es un
  tercero): el valor de los códigos, el token de los links de material, el cuerpo
  de artículos y material, los correos de los suscriptores y los datos de cuenta.
- **Escritura con aprobación** (`write-tools.ts`), todas con `toolApproval` y
  firma: `crear_viaje` (siempre **borrador**, rechaza duplicados por tipo + fechas
  + ciudad) y `crear_articulo` (borrador salvo que pidan publicar; el texto lo
  pone la persona, el modelo no escribe contenido de la organización).
  Las reglas de validación **son las del panel**: se extrajeron a
  `src/lib/trip-form.ts` y `src/lib/article-form.ts`, y `experiencias/actions.ts`
  y `contenidos/actions.ts` las importan. Una regla nueva se escribe una vez.
  No cargan portada, galería, audio ni programa: eso se completa en el panel
  (la herramienta devuelve `editar_en`).
- **Interfaz** (`ChatParts.tsx`): tablas, botón Copiar, rastro con los filtros
  usados ("Consultó solicitudes (estado: pending_review)"), tarjetas de aprobación
  por herramienta (con aviso de "borrador" o "se publica ya") y cuadro que crece.
- **Pendiente:** `crear_usuario` (decisión abierta: ver abajo) y edición de lo
  existente. e2e: `ia.panel.spec.ts` (historial y rechazo de `crear_viaje`);
  el camino de aprobar se probó a mano creando y borrando un viaje y un artículo.
- Dos tests viejos de `panel.panel.spec.ts` fallan desde antes: esperan un título
  "Viajes" (hoy "Retiros") y 13 secciones en el menú (hay 15).

## Testimonios (01/11)

Antes el asistente solo veía los primeros 160 caracteres de cada testimonio (un
recorte mío para no gastar tokens), así que no podía copiarlos a artículos ni
cargar nuevos. Ahora:

- `listar_testimonios` trae la cita completa (≤ 250 caracteres, el largo de la
  tarjeta) y avisa si hay relato completo y de cuántos caracteres.
- `ver_testimonio(id)`: cita + relato completo, bajo demanda.
- `crear_articulos_desde_testimonios(ids)`: **el servidor copia el texto completo**
  (relato o cita) a Contenidos, categoría Testimonios, **borrador**; el modelo no
  lee ni reescribe nada. Saltea títulos que ya existen. La tarjeta de aprobación
  lista **quiénes** se copian, calculado en el servidor (`toolApproval` con
  `reason`), no los ids que puso el modelo.
- `crear_testimonio`: borrador, con la validación del panel
  (`src/lib/testimonial-form.ts`, compartida).
- Dato real: de los 27 testimonios, 11 son de home y 11 de viajes (mismo largo
  medio: posiblemente los mismos textos) y 5 de sesiones con relato de hasta 6.178
  caracteres; **esos 5 ya están publicados en Contenidos**.

## Editar y publicar (01/11)

`src/lib/ia/edit-tools.ts`. **Editar sí, publicar sí, borrar no** (no existe ningún
delete en el asistente).

- `editar_viaje`, `editar_articulo`, `editar_testimonio`, `editar_faq`,
  `cambiar_texto_sitio`. Todas con `toolApproval` firmado.
- **La tarjeta muestra el antes → después calculado en el servidor**
  (`buildEditApprovals`: lee el valor actual de la base y compara), con
  "⚠ SE PUBLICA" / "Se OCULTA" arriba. Si el objeto no existe o no hay cambios,
  deniega sin molestar.
- **Publicar es un campo**: `estado` (`open` abre inscripciones y se ve; `published`
  en artículos) o `publicado`/`publicada`. El prompt exige que la persona lo pida
  de forma explícita.
- **Solo cambia lo que se manda** (update parcial): no pisa programa, galería,
  habitaciones ni versiones en inglés (que no se tocan y se avisa). Aplica las
  reglas del panel sobre los valores combinados (fin ≥ inicio, seña < precio, cupo
  ≥ reservas aprobadas).
- No edita imágenes, audio, HTML subido (se sube otro archivo), slugs ni los
  legales (copia literal de la clienta).
- `cambiar_texto_sitio` usa `revalidateTag(SITE_CONTENT_TAG, { expire: 0 })`:
  `updateTag` solo existe en Server Actions y esto corre en un Route Handler.
- Tope de 60 escrituras por persona y día, registradas en `ai_agent_log`.
- Probado: la cita de un testimonio se editó y guardó con aprobación; publicar se
  mostró como "SE PUBLICA" y, rechazado, no publicó. **El camino de publicar con
  aprobación real no se ejecutó** para no tocar el sitio en vivo.

## Guía de la organización, lectura de contenidos y cronología (04/11)

- **`consultar_guia(tema)`** (`src/lib/ia/guide-tools.ts`) sirve por tema
  `docs/GUIA_ORG.md`: cómo funciona la plataforma, por qué y qué está **[PENDIENTE]**.
  El archivo viaja al bundle de Vercel por `outputFileTracingIncludes` en
  `next.config.ts`. **`guia_sin_respuesta(pregunta)`** deja en `ai_agent_log` lo que
  la guía no cubre (`select created_at, args->>'pregunta' from ai_agent_log where
  tool = 'guia_sin_respuesta'`): es la lista de lo que falta documentar.
- **`buscar_en_contenidos(texto)` y `leer_articulo(id, desde)`**
  (`content-tools.ts`). Los 31 artículos suman ~225.000 caracteres (~60.000 tokens):
  en el prompt se pagarían en cada mensaje, así que se busca primero y se lee
  completo (tramos de 6.000 caracteres) lo que hace falta. La búsqueda es por
  **comienzo de palabra** ("ayuno" no encuentra "desayuno") y también cubre las
  preguntas frecuentes. Un HTML subido se pasa a texto plano. Sale a DeepSeek texto
  que la propia organización escribió, incluido el de nivel "programa".
- **Cronología.** `momento()` ahora suma un contador ya calculado
  (`dias_para_que_empiece` / `dias_para_que_termine` / `dias_desde_que_termino`):
  el modelo restaba fechas mal. **Ojo con el CRM**: "viajero" = tiene al menos una
  reserva *aprobada*, aunque el evento no haya pasado, y `countCeremonies` también
  cuenta las futuras. El prompt lo aclara y manda comprobar con
  `ver_participante.asistio` antes de decir que alguien "ya viajó".
- **Auditoría** (`e2e/ia.cronologia.panel.spec.ts`, llama a DeepSeek): preguntas con
  trampa sobre pasado/futuro, contenidos y mapa del sitio; deja las respuestas en
  `test-results/ia-cronologia.md` para leerlas. Resultado del 04/11: separa bien lo
  sucedido de lo próximo, los días son correctos y no da "lugares libres" de un
  evento pasado.
- **Bug del historial, corregido.** `route.ts` hacía `upsert` sobre
  `ai_conversations`: el `ON CONFLICT DO UPDATE` de PostgREST pisa también `id` y
  `user_id`, y la migración solo da UPDATE sobre `(title, page, messages,
  updated_at)`. Daba `permission denied` siempre y **el historial nunca se
  guardaba**. Ahora es update y, si no existe, insert.

## Control de acceso desde el asistente (04/11)

`src/lib/ia/access-tools.ts`. Las tres palancas de `/admin/acceso` y
`/admin/contenidos`, con las mismas reglas del panel y **siempre con tarjeta de
aprobación calculada en el servidor** (lee la base y lista nombres y títulos
reales; lo que ABRE contenido a más gente se marca con ⚠):

| Herramienta | Qué hace |
|---|---|
| `ver_acceso` (lectura) | contenidos por nivel (publicados / borradores), habilitaciones vigentes con su origen (solicitud, código, manual); con `nombre`: nivel efectivo de esa persona y qué NO puede leer. Devuelve `persona_id` |
| `cambiar_acceso_contenidos` | nivel de uno o varios contenidos (por categoría o por ids, máx. 40). No cambia el estado publicado/borrador |
| `habilitar_acceso` / `quitar_acceso` | una persona, nivel programa. Quitar = `revoked_at`, nunca delete |
| `cambiar_acceso_por_evento` | habilita o quita a todas las reservas **aprobadas** de un evento (máx. 100). Reactiva la fila revocada de esa solicitud en vez de duplicarla; quitar solo revoca las que nacieron de ese evento |
| `crear_codigo_acceso` / `cambiar_estado_codigo` | códigos de canje; el texto lo da la persona |

Reglas: corre con la sesión del admin (RLS del panel); **nunca toca
`profiles.is_admin`**; los valores de los códigos no salen en lecturas ni en
`ai_agent_log`; cada cambio cuenta para el tope de 60 escrituras por día.
`listar_codigos_acceso` ahora devuelve el `id` (sin el código).

Verificado en vivo (`e2e/ia.acceso.panel.spec.ts` y `ia.acceso-evento.panel.spec.ts`,
escriben en la base real con datos "Zz …" y los borran): habilitar, quitar,
cambiar nivel, rechazar un cambio masivo sin tocar nada, crear y apagar un código,
y habilitar/quitar por evento con reactivación.

**Dato del 04/11:** hoy **no hay ningún contenido publicado del nivel
«programa»** (30 abiertos, 1 «con cuenta»): habilitar a alguien no le muestra nada
nuevo hasta que se publique alguno. La tarjeta lo dice.

## Auditoría

`ai_agent_log` (migración `20261028160000`): una fila por llamada a herramienta
(`kind`, `tool`, `args`, `rows_returned`, `error`, `user_id`, `conversation_id`).
Solo admin la lee; el panel no puede editarla ni borrarla. Es el registro de lo
que el modelo vio y, desde la etapa 2, de lo que hizo.

## Etapa 2 (pendiente): escrituras con confirmación

Diseño, tomado del agente de RRHH de `contexto-investment` y del `dental-saas`:

- **Operaciones con nombre, no escritura libre de tablas** (`crear_viaje`,
  `aprobar_solicitud`, `cambiar_texto`…): llaman a las **mismas funciones** que el
  panel, para que IA y panel no puedan divergir y se disparen los efectos
  (correos, habilitaciones).
- `toolApproval: 'user-approval'` del AI SDK + **`experimental_toolApprovalSecret`**
  (el historial viaja del cliente: sin firma, un cliente puede fabricar una
  aprobación).
- Cada operación declara su **inversa** para deshacer; el log guarda los argumentos.
- Todo lo que le llegue a un viajero (correos) exige confirmación humana siempre.
- Subir banners: la imagen entra por la UI (no por el modelo: DeepSeek no ve
  imágenes) y se comprime en el browser como hoy.

## Verificación

`e2e/ia.panel.spec.ts` (proyecto `panel`): el endpoint da 401 sin sesión, y el
chat contesta con datos reales usando la herramienta. Llama a DeepSeek de verdad.
Ojo de Playwright: `playwright.request.newContext()` **hereda** el `storageState`
del proyecto; para probar "sin sesión" hay que pasarle uno vacío.

## Viajes y sesiones en español e inglés (01/12, rama `ia-bilingue`)

El sitio está en dos idiomas y `localized()` cae al español cuando la columna
`_en` está vacía: un evento creado sin inglés se veía mezclado en `/en`.

- `crear_viaje` exige `titulo_en` si hay `titulo`, y `descripcion_en` si hay
  `descripcion`; el **servidor** devuelve error si faltan (no depende del
  prompt). Sin nombre, el inglés se arma solo: «Cosmic Session / Cosmic Journey
  in {ciudad}» (los nombres de `messages/en.json`).
- `editar_viaje` acepta `titulo_en`, `descripcion_en`, `incluye_en`,
  `notas_llegada_en` y `que_llevar_en`, y exige el par cuando cambia el texto
  en español.
- La tarjeta de aprobación muestra las dos versiones (ES / EN): la traducción la
  hace el modelo, la persona la revisa antes de aprobar. Una traducción de copy
  de la organización **no se guarda sin ese visto bueno**.
- **Pendiente:** artículos, testimonios y FAQs siguen sólo en español (el
  asistente avisa que el inglés no se tocó); es copy largo de la organización y
  se decide aparte.

## Adjuntos con el clip y traducciones de viajes (09/12/2026)

- **Clip (📎) en el chat** (`ChatInterface`, en `/admin/ia` y en la burbuja). El
  archivo se sube **desde el browser** directo a Storage, como en el panel:
  audio a `site-assets/articles/audio/`, imagen a `trip-images/ia/` (recortada a
  16:9 al centro y comprimida con `compressImage`, igual que el form de
  experiencias). Al modelo le llega sólo una línea
  `[Adjunto: «nombre» · audio|imagen · tamaño · ruta: …]` (`src/lib/ia/adjuntos.ts`);
  el globo la dibuja como chip. **DeepSeek nunca recibe el archivo.**
- **Herramientas** (`src/lib/ia/file-tools.ts`), con aprobación:
  `poner_audio_articulo` y `poner_portada_experiencia`. La ruta se valida contra
  un patrón fijo (bucket + carpeta + uuid + extensión) y se comprueba que el
  objeto exista; la tarjeta lee el estado actual de la base. El archivo
  anterior se borra recién al aprobar. Si rechazan, el adjunto queda huérfano
  (mismo costo que el panel).
- **Topes**: `site-assets` acepta hasta **8 MB** y `trip-images` 5 MB. El clip
  avisa antes de subir. Un audio de 320 kbps de 10 minutos pesa ~25 MB: hay que
  pasarlo a AAC (80 kbps estéreo ≈ 0,6 MB por minuto). Subir el tope exige una
  migración sobre `storage.buckets`.
- **`ver_textos_viaje`** (lectura): título, descripción, qué incluye, cómo
  llegar y qué llevar de un viaje, en español e inglés lado a lado. Antes el
  asistente no podía leer el inglés cargado, y cuando Sofía le pidió "corregí la
  versión en inglés" le contestó pidiéndole el texto exacto
  (`docs/entregas/2026-12-09-feedback-mobile/IA-traduccion-sofia.md`). Ahora la
  regla TRADUCCIÓN del prompt le dice que lea, compare y proponga sólo los
  campos `_en` con `editar_viaje`.
- **Sin probar de punta a punta**: en local no hay `DEEPSEEK_API_KEY`, así que el
  asistente responde 503. `tsc` y lint limpios. Falta probarlo en producción
  con los dos audios de Preparación e Integración.

## La charla abierta sobrevive a salir del panel, y ventana más chica (16/12)

- **Pedido explícito de la organización**: «se borra todo apenas dejo esa
  página». El guardado en `ai_conversations` funcionaba (en producción había
  conversaciones suyas del 01/12 al 16/12), pero el asistente arrancaba siempre
  en una charla nueva y vacía: lo guardado sólo se veía yendo a «Historial».
- **Ahora** `ChatInterface` recuerda en `localStorage`
  (`cej:ia:conversacion-actual`) **sólo el id** de la charla abierta y, al
  montar, trae sus mensajes de la base. Los mensajes no se guardan en el
  navegador. «Nueva conversación» y elegir otra del historial cambian el id
  recordado. Si la persona escribe antes de que termine la carga, gana lo que
  escribió (`touched`).
- Límite conocido: un turno que se corta a mitad (cerrar la pestaña mientras
  responde) no llega a `onFinish` y ese último intercambio no se guarda.
- **Ventana** en escritorio: de 25rem × hasta 40rem a 22rem × hasta 32rem
  (pedido de la organización: tapaba el dashboard). En celular sigue a pantalla
  completa.
- **Sin verificar en el browser**: no estaban las credenciales del admin de
  prueba (`~/Escritorio/account/cosmic-eagle-acces.txt` no existe).

## Memoria entre conversaciones (16/12)

Pedido de la organización: que el asistente recuerde entre conversaciones (no
sólo retomar la charla). `src/lib/ia/memory-tools.ts` + tabla `ai_memories`
(migración `20261216150000`).

- **Notas del EQUIPO**, no de una persona: lo que le enseña Estela lo sabe
  cuando le escribe Sofía. Cada nota guarda quién la dejó (`created_by`).
  RLS: sólo admins, SELECT/INSERT/DELETE (no se editan: corregir = olvidar +
  recordar).
- **Se cargan en cada request** (`cargarMemorias` en `/api/ia/chat`) y van al
  final de las instrucciones con sus reglas: guardar sólo si lo piden o después
  de preguntar, nada sensible, nada que ya está en el sistema (las herramientas
  ganan sobre una nota vieja).
- **Herramientas `recordar(nota)` y `olvidar(id)`, sin tarjeta de aprobación**
  (no tocan nada visible y una tarjeta por cada "acordate" es fricción). Se
  anotan en `ai_agent_log` como `write`. En el chat se ven como «Guardó en la
  memoria: «…»».
- **Tope de 80 notas** (`MAX_MEMORIAS`): todas viajan en cada mensaje y se pagan
  en tokens. Llena, `recordar` pide olvidar alguna.
- Para ver qué recuerda: preguntarle «¿qué recordás?». No hay pantalla propia.
- Si la tabla no existe (migración sin aplicar), el asistente anda igual: sin
  notas, y `recordar` devuelve el error.

## Textos del sitio en los dos idiomas (23/12/2026)

- `listar_textos_sitio` devuelve `valor` y `valor_en` (lo que se ve en `/en`), filtra
  por `grupo` y pagina con `desde`. Con filtro trae los textos completos.
- `cambiar_texto_sitio` recibe `cambios: [{ clave, valor?, valor_en? }]`, hasta 20 por
  aprobación. `planTextos` arma los cambios para la tarjeta y para la escritura.
- Traduce sin pedir el texto y redacta sólo si se lo piden de forma explícita. La
  tarjeta muestra el texto nuevo completo, porque puede haberlo escrito el modelo.
