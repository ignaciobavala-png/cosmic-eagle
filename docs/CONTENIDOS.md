# Contenidos — artículos editables desde el panel

Fecha: 2026-08-18. `/contenidos` dejó de ser la sección mock que se había mudado
de la home: ahora es un listado real, alimentado por la tabla `articles`, que
Estela y Sofía cargan desde `/admin/contenidos`.

## Qué se puede cargar

Por artículo: **título**, **dirección** (el slug de la URL), **bajada**,
**portada** (opcional: sin ella va la foto de la categoría), **categoría**, **estado** y el **texto**.

- **Estado**: `draft` (nadie más lo ve) o `published`. Es el interruptor con el
  que se escribe tranquila y se publica cuando está listo.
- **Categoría**: Biblioteca, Ciencia Almática o Testimonios — las tres del hub
  que definió `docs/CONTENT_MAP.md`. Son un enum, no texto libre: son la
  navegación de la página, no una etiqueta suelta.
- **Texto**: texto plano con dos reglas y nada más — línea en blanco = párrafo
  nuevo, línea que empieza con `## ` = subtítulo.

## Decisiones

**Tabla y no constantes tipadas.** `docs/CONTENT_MAP.md` decía que 20 recursos no
justificaban CRUD ni CMS. Lo que cambió el criterio no es la cantidad: es que el
pedido explícito es que la clienta **cargue contenido sin tocar código**. Un
archivo de constantes obliga a un deploy por cada texto.

**No es `site_content`.** Multimedia sirve para slots que **el código declara**
(la portada de la home es una y siempre está). Acá la cantidad de artículos la
decide la clienta, así que necesita filas propias con id, slug y estado.

**Nada de markdown ni editor rico.** El cuerpo se renderiza a `<p>` y `<h2>` con
el texto como texto, nunca como HTML. Aceptar HTML de un formulario y volcarlo en
una página pública es un XSS almacenado, y en el proyecto no hay sanitizador. Las
dos reglas (`línea en blanco`, `## `) cubren lo que un artículo necesita.

**El borrador no sale de la base.** La policy pública es
`using (status = 'published')` y hay una segunda policy para que el admin vea
todo. Es distinto de `trips`, donde la policy deja leer los borradores y cada
página tiene que acordarse de filtrarlos (ver el "Ojo" de CLAUDE.md). Acá una
ruta nueva que se olvide del filtro no puede filtrar un borrador.

**`published_at` lo sella el trigger** la primera vez que pasa a publicado, y no
se vuelve a tocar: es la fecha que muestra el sitio, y corregir una coma de un
texto viejo no debería mandarlo arriba de todo en el listado.

**La portada va al bucket `site-assets`**, bajo el prefijo `articles/`, y no a un
bucket nuevo: es contenido editable del sitio, con el mismo criterio de RLS
(escritura solo admin, lectura pública por URL) que ya está auditado. Se recorta
a 16:9 **en el browser antes de subir**, con el mismo helper que las portadas de
viaje (`compressImage`, ver `docs/PORTADAS.md`).

**El slug se sugiere solo desde el título** y se puede editar. En un artículo que
ya existe deja de seguir al título: cambiar la dirección rompe el link que ya
circuló. Al guardar, el server lo normaliza igual — el CHECK de la tabla no
acepta nada fuera de `[a-z0-9-]`.

## Lo que quedó afuera

- **Orden manual**: el listado ordena por fecha de publicación, descendente. No
  hay "fijar arriba" ni orden a mano.
- **Autor visible**: `updated_by` se registra pero no se muestra. Todo el
  contenido es de Cosmic Eagle.
- **Imágenes dentro del texto**: hay una sola portada por artículo.
- **Buscador y paginado**: con la cantidad esperada no hacen falta; si el listado
  crece, el paginado va antes que el buscador.
- **Los testimonios de la home** (`TestimonialsSection`) siguen siendo mock y no
  leen de acá. Unificarlos es una decisión de diseño, no de datos.

## Sin verificar end-to-end

Requiere sesión de admin (la hace Ignacio): cargar un artículo con portada desde
el panel, publicarlo y verlo en `/contenidos` y en su página. Lo verificado por
código: build de producción, y las policies probadas con `set role` — `anon` y un
usuario logueado no admin solo ven los publicados y no pueden escribir; el admin
ve borradores, escribe, y el trigger registra autor y fecha de publicación.

---

## Actualizacion 03/09/2026 — la biblioteca de Sofia

Sofia mando la especificacion de como tiene que funcionar esta seccion y los
primeros contenidos reales. **El documento vive en `docs/BIBLIOTECA.md`** y lo
que sigue es lo que cambio de lo escrito arriba:

- **Las categorias pasaron de tres a cinco** (migracion
  `20260903190000_article_categories_biblioteca.sql`): Preparación e
  Integración, Salud y Bienestar, Evolución y Conciencia, Tecnología Humana,
  Testimonios. Se reemplazo el enum entero en vez de sumarle valores porque la
  tabla estaba en cero filas.
- **El cuerpo ya no es "parrafo y `## ` y nada mas"**: entiende tambien `### `,
  listas con `- `, citas con `> ` y una entradilla en negrita al empezar un
  item. Sigue sin ser markdown y sigue sin aceptar HTML.
- **El render del detalle se mudo a `src/components/ui/ArticleBody.tsx`**, que
  es la plantilla de lectura unica que pide el documento. La grafica definitiva
  la tiene que definir Julia.
- **Hay un cargador por linea de comandos** (`scripts/cargar-contenidos.mjs`)
  que sube los `.md` de `docs/contenidos/` sin pasar por el panel. El panel
  sigue igual y sigue siendo la via de la clienta.
- Lo que **todavia no existe** y el documento pide: niveles de acceso,
  navegacion tipo Netflix, Manual Evolutivo, marca de agua y newsletter de
  contenidos. Ver el plan en `docs/BIBLIOTECA.md` §7.
