# Juan García Arteaga, ORL — jgarciaarteaga.pro

Página profesional del Dr. Juan García Arteaga, otorrinolaringólogo en Huelva (Instituto Otosur, Hospital Quirónsalud Huelva).
Su objetivo es aparecer en Google cuando se busca «otorrinolaringólogo en Huelva» u «otorrino Huelva» y llevar al paciente a pedir cita.

Forma parte de tres sitios con el mismo diseño:

| Sitio | Dominio | Repositorio |
|---|---|---|
| Página profesional (este) | `jgarciaarteaga.pro` | website |
| Información para pacientes | `info.jgarciaarteaga.pro` | info |
| Trayectoria / CV | `bio.jgarciaarteaga.pro` | bio |

Español en `/` (el idioma en que se busca en Huelva) e inglés en `/en/`.

## Dónde se cambia cada cosa

- `src/data/site.ts`: teléfonos, correo, dirección, horario de consulta y enlaces a los otros dos sitios. Lo leen la página y los datos estructurados para Google.
- `src/i18n/ui.ts`: todos los textos en español e inglés (qué trato, pruebas, sobre mí, preguntas frecuentes).
- `src/components/LandingPage.astro`: la página y los datos estructurados (schema.org `Physician`, `MedicalClinic`, `Hospital`, `FAQPage`).
- `src/pages/*.md` y `src/pages/en/*.md`: aviso legal, privacidad y cookies.
- `public/og.jpg`, `public/og-en.jpg`: imagen al compartir en redes. Se regeneran con `npm run og` (necesita Playwright con Chromium).
- `src/assets/hospital-quironsalud-huelva.jpg`: foto de la fachada, retocada (fachada y calle uniformes, sin transeúntes, sin el coche aparcado del borde).
- `src/assets/hospital-quironsalud-huelva-holo.jpg`: la misma foto como holograma (contornos del edificio), que es la que muestra la página. Se regenera con `python3 scripts/make-holo-photo.py src/assets/hospital-quironsalud-huelva.jpg src/assets/hospital-quironsalud-huelva-holo.jpg` (necesita `opencv-python-headless`).

- Holograma de la cabecera: es el del sitio para pacientes en pequeño, sin interacción y con un vaivén lento. `src/scripts/holo.js` es copia de info; `src/assets/holo-head.bin` es su `src/assets/head.bin` y `src/assets/holo-skeleton.bin` sale de `node scripts/bake-anatomy.mjs assets/atlas.glb <destino> bone` (en info; licencia CC BY-SA, citada en el aviso legal). `src/assets/holo-head.webp` es la foto que se ve mientras carga, sin WebGL o con «reducir movimiento» (`scripts/make-holo-photo.mjs` en info).

- Prueba de audición online (`/prueba-audicion/`, `/en/hearing-check/`): orientativa, no calibrada, y funciona entera en el navegador: no envía ni guarda nada (así lo dice la política de privacidad). Textos en `src/i18n/hearing.ts`; pantallas en `src/components/HearingCheck.astro`; pasos y pitidos en `src/scripts/hearing-check.ts`; motor en `src/lib/hearing/` (generador de tonos, búsqueda de umbral Hughson-Westlake modificada y cálculo del resultado). Viene de la prueba remota de ENT Senses (repositorio entsenses-lab, módulo Hearing), adaptada a esta web: sin cuenta ni bandeja, con «Pedir cita» e impresión del resultado (la hoja impresa añade los niveles estimados para el médico).

El estilo, el logotipo, el cursor y el modo claro/oscuro son copia de info (`src/styles/global.css`, `src/data/mark.js`, `src/scripts/`): si cambian allí, se copian aquí.

## Desarrollo

```
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
```

## Los sitios en Netlify

| Proyecto de Netlify | Dominio | Repositorio | Rama publicada |
|---|---|---|---|
| `webjga` | `jgarciaarteaga.pro` (y `www`) | website | `main` |
| `infojga` | `info.jgarciaarteaga.pro` | info | `main` |
| `biojga` | `bio.jgarciaarteaga.pro` | bio | `main` |
| (por crear) | `brand.jgarciaarteaga.pro`, privado | brand | `main` |

El paso del dominio principal a esta web ya está hecho. `netlify.toml` redirige con 301 las direcciones antiguas del sitio para pacientes (`/es/zonas/…`, `/en/areas/…`, `/es/`, avisos legales, `/holo/…`, `/firma/…`) a `info.`, así no se pierde posicionamiento ni se rompe la imagen de la firma de correo.

**Google Search Console**: verificar el dominio (propiedad de tipo *Dominio*, cubre también `info.` y `bio.`), enviar `https://jgarciaarteaga.pro/sitemap-index.xml` y `https://info.jgarciaarteaga.pro/sitemap-index.xml`, y pasar la portada por la prueba de resultados enriquecidos.

## SEO local: lo que no está en el código

Lo que más pesa para «otorrino en Huelva» en Google Maps y en el bloque local es la **ficha de Google Business Profile**:

- Crear (o reclamar) la ficha «Dr. Juan García Arteaga – Otorrinolaringólogo», categoría *Otorrinolaringólogo*, en C/ Punta Umbría, 8, 21002 Huelva, con el teléfono de cita y la web `https://jgarciaarteaga.pro/`. Google permite fichas de profesionales que trabajan dentro de un centro.
- Nombre, dirección y teléfono idénticos a los de esta web (pie de página y `src/data/site.ts`).
- Pedir reseñas a los pacientes y responderlas.
- Dar de alta el mismo nombre, dirección y web en directorios médicos (Doctoralia, Top Doctors, cuadro médico de Quirónsalud y de las aseguradoras) y pedir a Instituto Otosur que enlace esta página desde otorrinohuelva.es.
