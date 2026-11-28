# Crate Digger

Ordena colecciones (canciones, libros, películas, series, juegos…) en listas jerárquicas: cada lista define a dónde va **✓** y a dónde va **✕**.

Es una app local en Next.js: un servidor en tu PC que lee y escribe los `.json` de `datos/`. Sin cuentas ni internet.

## Colecciones incluidas
La app trae **Canciones, Películas, Series, Anime y Libros y manga**. Las cuatro últimas se agregan solas a cualquier archivo la primera vez; si borras una, no vuelve.

- **Libros y manga**: tres listas, Leídos, Por leer y Sugerencias, sin avance.
- **Viendo** (series, anime): de *Más adelante* ✓ pasa a *Viendo*; de *Viendo* ✓ pasa a *Vistos*, ✕ lo deja para después.
- **Avance** (series y anime): si el elemento tiene total (episodios, temporadas), muestra "5/12 episodios". En *Viendo* hay un botón **+1** (o la tecla **A**). Se corrige a mano en el diálogo del elemento.
- **Libros y manga** se agrupan por *Tipo* (Libro, Manga…). Para pegar varios: una línea `Manga`, debajo `- Berserk: Kentaro Miura`, etc.
- **Buscar en…**: el diálogo del elemento enlaza a Letterboxd/IMDb, TMDB, MyAnimeList/AniList, Goodreads, YouTube/Spotify o Backloggd según la colección.
- **Búsqueda en todas las listas**: debajo de la lista aparece «En otras listas» con las coincidencias de otras pestañas, colecciones y archivos; al pulsar una, salta a ella.
- **Decidir uno por uno** (botón sobre la lista o tecla D): revisa lo que se ve, de a uno y a pantalla completa, con ✕ / Saltar / ✓ (o B, Espacio, S) y Ctrl+Z para volver.
- **Estadísticas** (Menú): totales, por lista, por grupo, terminados por mes y valoraciones de la colección actual.
- Al pegar, solo «: » (dos puntos y espacio) separa título y autor, así «Re:Zero» queda entero.
- Nueva colección (al final del selector de colección): parte de una plantilla (Juegos, Personalizada…).

## Cómo se usa
```
npm install          una vez
npm run dev          y abrir http://127.0.0.1:3001
```
Para algo más liviano en el día a día: `npm run build && npm start` (misma dirección).

## Estructura
```
src/
  app/          página y API (api/archivos: leer, guardar y crear los .json de datos/)
  components/   pantalla, lista, filas y diálogos
  lib/          modelo y migración (modelo/), vista, estado con deshacer, servidor
datos/          tus listas en .json (vienen unos ejemplos)
```

## Cómo se guarda
- **Directo en `datos/`**: cada cambio se escribe solo en el archivo abierto, sin permisos ni diálogos de guardar.
- **Un archivo a la vez**: el selector «Archivo» arriba lista los `.json` de `datos/` (y subcarpetas); al cambiar, termina de guardar el anterior. Menú → Crear archivo nuevo o Importar JSON crean uno nuevo ahí. Recuerda el último que usaste.
- **Respaldo diario**: el primer guardado de cada día copia el archivo a `datos/respaldos/auto/` antes de escribirlo.
- **Conflictos**: al guardar, la app compara el archivo en disco, byte a byte (por un hash), con el que leyó al abrirlo o escribió en su último guardado. Cualquier cambio de fuera (otra pestaña, otra copia de la app, una edición a mano o un script, aunque no toque `actualizado` o el archivo no lo tenga) hace que avise y te deje elegir: usar la versión del disco o quedarte con lo tuyo. Si el archivo del disco quedó con el JSON roto, solo se puede quedar con lo tuyo, y antes de sobrescribirlo se guarda una copia del dañado en `datos/respaldos/danados/`. Un archivo de una versión de formato más nueva que la app no se sobrescribe nunca. Si el archivo se borró, el guardado falla y avisa.
- Si un guardado falla, el indicador de arriba lo dice y deja reintentar; el motivo sale en un aviso abajo y al pasar el ratón sobre el indicador. Si reintentar no puede arreglarlo (el archivo ya no existe o el del disco no se puede sobrescribir), el aviso pide usar Menú → **Exportar JSON**, que descarga una copia, antes de recargar.
- `localStorage` solo guarda preferencias de vista (pestaña, orden) y el último archivo, nunca datos.

## Formato del archivo (v1)
```json
{ "formato": "listas-zm", "version": 1, "siguienteId": 430,
  "colecciones": [{ "id": "libros", "nombre": "Libros", "singular": "libro", "agrupar": "genre",
    "campos": [{ "k": "title", "nombre": "Título", "tipo": "texto" }, { "k": "pages", "nombre": "Páginas", "tipo": "numero" }],
    "listas": [{ "id": "hecho", "nombre": "Leídos", "sube": "top", "baja": "despues", "textoSube": "Pasar a favoritos", "marca": "", "base": false }],
    "elementos": [{ "id": 429, "lista": "hecho", "v": { "title": "Crimen y castigo", "pages": 671 },
      "nota": "", "valor": 5, "fecha": "2026-11-20", "fuente": "Fallout", "aviso": "", "base": false }] }],
  "registro": [{ "t": "2026-11-26T17:44:27.486Z", "c": "canciones", "id": 323, "tipo": "mover", "de": "prop", "a": "web", "titulo": "…" }] }
```
Claves opcionales: `incluidas` (colecciones de serie ya agregadas) y, por elemento, `avance` (número); por colección, `avance: false` (sin avance).
`migrar()` en `src/lib/modelo/migrar.ts` convierte formatos viejos (incluida la exportación del prototipo) y es donde se encadenan futuras versiones.
