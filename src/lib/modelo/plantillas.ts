import type { Campo, Coleccion, DB, Elemento, Lista, PlantillaCol, TipoCampo } from "./tipos";

/* Plantillas de colección */
interface TextosJerarquia {
  sacar: string; marca: string; aTop: string; aunNo: string; ya: string; despues: string;
  ayuda: string[];
  curso?: { empezar: string; termine: string; pausa: string; ayuda: string };
  primeroPendiente?: boolean;
}
function jerarquia(n: string[], t: TextosJerarquia): Lista[] {
  // n: nombres [top, hecho, despues, propuestas, descartados] y, si t.curso, n[5] = lista en curso; t: textos de botones
  const c = t.curso;
  const ls: Lista[] = [
    { id: "top", nombre: n[0], ayuda: t.ayuda[0], sube: "", baja: "hecho", textoSube: "", textoBaja: t.sacar, marca: t.marca, base: true },
    { id: "hecho", nombre: n[1], ayuda: t.ayuda[1], sube: "top", baja: "despues", textoSube: t.aTop, textoBaja: t.aunNo, marca: "", base: false },
    { id: "despues", nombre: n[2], ayuda: t.ayuda[2], sube: c ? "encurso" : "hecho", baja: "descartados", textoSube: c ? c.empezar : t.ya, textoBaja: "Descartar", marca: "", base: false },
    { id: "propuestas", nombre: n[3], ayuda: t.ayuda[3], sube: "hecho", baja: "despues", textoSube: t.ya, textoBaja: t.despues, marca: "", base: false },
    { id: "descartados", nombre: n[4], ayuda: t.ayuda[4], sube: "despues", baja: "", textoSube: "Recuperar", textoBaja: "", marca: "", base: false },
  ];
  // Con primeroPendiente, de Propuestas no se salta a lo hecho: primero pasa por Pendientes y En curso
  if (t.primeroPendiente) Object.assign(ls[3], { sube: "despues", baja: "descartados", textoSube: t.despues, textoBaja: "Descartar" });
  if (c) ls.splice(2, 0, { id: "encurso", nombre: n[5], ayuda: c.ayuda, sube: "hecho", baja: "despues", textoSube: c.termine, textoBaja: c.pausa, marca: "", base: false });
  return ls;
}
export const campo = (k: string, nombre: string, tipo: TipoCampo = "texto"): Campo => ({ k, nombre, tipo });
export const PLANTILLAS: Record<string, () => PlantillaCol> = {
  libros: () => ({ nombre: "Libros y manga", singular: "libro", textoFecha: "Fecha en que lo terminé", agrupar: "kind", avance: false,
    campos: [campo("title", "Título"), campo("author", "Autor"), campo("kind", "Tipo"), campo("genre", "Género"), campo("pages", "Páginas", "numero"), campo("year", "Año", "numero")],
    listas: [
      { id: "hecho", nombre: "Leídos", ayuda: "Ya los leíste. ✕ = aún no lo leo.", sube: "", baja: "despues", textoSube: "", textoBaja: "Aún no lo leo", marca: "", base: false },
      { id: "despues", nombre: "Por leer", ayuda: "Los que quieres leer. ✓ = ya lo leí. ✕ = devolver a sugerencias.", sube: "hecho", baja: "propuestas", textoSube: "Ya lo leí", textoBaja: "Devolver a sugerencias", marca: "", base: false },
      { id: "propuestas", nombre: "Sugerencias", ayuda: "Recomendados, sin decidir. ✓ = quiero leerlo.", sube: "despues", baja: "", textoSube: "Quiero leerlo", textoBaja: "", marca: "", base: false },
    ] }),
  peliculas: () => ({ nombre: "Películas", singular: "película", textoFecha: "Fecha en que la vi", agrupar: "genre",
    campos: [campo("title", "Título"), campo("director", "Director"), campo("genre", "Género"), campo("year", "Año", "numero")],
    listas: jerarquia(["Favoritas", "Vistas", "Veré más adelante", "Propuestas", "Descartadas"], {
      primeroPendiente: true, sacar: "Sacar de favoritas", marca: "la pasé a favoritas", aTop: "Pasar a favoritas", aunNo: "Aún no la veo", ya: "Ya la vi", despues: "Verla más adelante",
      ayuda: ["Las que más te gustaron.", "Ya las viste. ✓ = pasar a favoritas. ✕ = aún no la veo.", "Pendientes. ✓ = ya la vi. ✕ = descartar.", "Sugeridas, sin revisar. ✓ = verla más adelante. ✕ = descartar.", "No te interesan. ✓ = recuperar en Veré más adelante."] }) }),
  series: () => ({ nombre: "Series", singular: "serie", textoFecha: "Fecha en que la terminé", agrupar: "genre",
    campos: [campo("title", "Título"), campo("creator", "Creador"), campo("genre", "Género"), campo("platform", "Plataforma"), campo("seasons", "Temporadas", "numero"), campo("year", "Año", "numero")],
    listas: jerarquia(["Favoritas", "Vistas", "Veré más adelante", "Propuestas", "Descartadas", "Viendo"], {
      primeroPendiente: true, sacar: "Sacar de favoritas", marca: "la pasé a favoritas", aTop: "Pasar a favoritas", aunNo: "Aún no la veo", ya: "Ya la vi", despues: "Verla más adelante",
      curso: { empezar: "Empecé a verla", termine: "La terminé", pausa: "Dejarla para después", ayuda: "Las que estás viendo. ✓ = la terminé. ✕ = dejarla para después." },
      ayuda: ["Las que más te gustaron.", "Ya las viste. ✓ = pasar a favoritas. ✕ = aún no la veo.", "Pendientes. ✓ = empecé a verla. ✕ = descartar.", "Sugeridas, sin revisar. ✓ = verla más adelante. ✕ = descartar.", "No te interesan. ✓ = recuperar en Veré más adelante."] }) }),
  anime: () => ({ nombre: "Anime", singular: "anime", textoFecha: "Fecha en que lo terminé", agrupar: "genre",
    campos: [campo("title", "Título"), campo("studio", "Estudio"), campo("genre", "Género"), campo("format", "Formato"), campo("episodes", "Episodios", "numero"), campo("year", "Año", "numero")],
    listas: jerarquia(["Favoritos", "Vistos", "Veré más adelante", "Propuestas", "Descartados", "Viendo"], {
      primeroPendiente: true, sacar: "Sacar de favoritos", marca: "lo pasé a favoritos", aTop: "Pasar a favoritos", aunNo: "Aún no lo veo", ya: "Ya lo vi", despues: "Verlo más adelante",
      curso: { empezar: "Empecé a verlo", termine: "Lo terminé", pausa: "Dejarlo para después", ayuda: "Los que estás viendo. ✓ = lo terminé. ✕ = dejarlo para después." },
      ayuda: ["Los que más te gustaron.", "Ya los viste. ✓ = pasar a favoritos. ✕ = aún no lo veo.", "Pendientes. ✓ = empecé a verlo. ✕ = descartar.", "Sugeridos, sin revisar. ✓ = verlo más adelante. ✕ = descartar.", "No te interesan. ✓ = recuperar en Veré más adelante."] }) }),
  juegos: () => ({ nombre: "Juegos", singular: "juego", textoFecha: "Fecha en que lo terminé", agrupar: "genre",
    campos: [campo("title", "Título"), campo("studio", "Estudio"), campo("genre", "Género"), campo("platform", "Plataforma"), campo("year", "Año", "numero")],
    listas: jerarquia(["Favoritos", "Jugados", "Jugaré más adelante", "Propuestas", "Descartados", "Jugando"], {
      primeroPendiente: true, sacar: "Sacar de favoritos", marca: "lo pasé a favoritos", aTop: "Pasar a favoritos", aunNo: "Aún no lo juego", ya: "Ya lo jugué", despues: "Jugarlo más adelante",
      curso: { empezar: "Empecé a jugarlo", termine: "Lo terminé", pausa: "Dejarlo para después", ayuda: "Los que estás jugando. ✓ = lo terminé. ✕ = dejarlo para después." },
      ayuda: ["Los que más te gustaron.", "Ya los jugaste. ✓ = pasar a favoritos. ✕ = aún no lo juego.", "Pendientes. ✓ = empecé a jugarlo. ✕ = descartar.", "Sugeridos, sin revisar. ✓ = jugarlo más adelante. ✕ = descartar.", "No te interesan. ✓ = recuperar en Jugaré más adelante."] }) }),
  canciones: () => ({ nombre: "Canciones", singular: "canción", textoFecha: "Fecha en que la escuché", agrupar: "genre",
    campos: [campo("title", "Título"), campo("artist", "Artista"), campo("album", "Álbum"), campo("genre", "Género")],
    listas: jerarquia(["Mi playlist", "Las que sí escuché", "Escucharé más adelante", "Propuestas", "Descartadas"], {
      sacar: "La saqué de mi playlist", marca: "la metí a mi playlist", aTop: "La metí a mi playlist", aunNo: "Aún no la escucho", ya: "Ya la escuché", despues: "Escucharla más adelante",
      ayuda: ["Tu playlist. Lo que subas con ✓ desde Las que sí escuché aparece aquí con su fecha.", "Ya las escuchaste. ✓ = ya la metí a mi playlist. ✕ = aún no la escucho.", "Aún no las escuchas. ✓ = ya la escuché. ✕ = descartarla.", "Sugeridas, sin revisar. ✓ = la escuché. ✕ = escucharla más adelante.", "No te interesan. ✓ = recuperarla en Escucharé más adelante."] }) }),
  vacia: () => ({ nombre: "Nueva colección", singular: "elemento", textoFecha: "Fecha", agrupar: "genre",
    campos: [campo("title", "Título"), campo("author", "Autor"), campo("genre", "Categoría")],
    listas: jerarquia(["Lo mejor", "Hechos", "Pendientes", "Propuestas", "Descartados"], {
      sacar: "Sacar de lo mejor", marca: "pasó a lo mejor", aTop: "Pasar a lo mejor", aunNo: "Aún no", ya: "Ya está", despues: "Más adelante",
      ayuda: ["Lo mejor de la colección.", "Ya hechos. ✓ = pasar a lo mejor. ✕ = aún no.", "Pendientes. ✓ = ya está. ✕ = descartar.", "Sugeridos, sin revisar. ✓ = ya está. ✕ = más adelante.", "Descartados. ✓ = recuperar en Pendientes."] }) }),
};
// Colecciones que la app trae de serie. Se agregan una vez a cualquier archivo; si las borras, no vuelven.
export const INCLUIDAS: string[] = ["peliculas", "series", "anime", "libros"];
export function completarIncluidas(db: DB): DB {
  const hechas = new Set<string>(Array.isArray(db.incluidas) ? db.incluidas : []);
  for (const k of INCLUIDAS) {
    if (hechas.has(k)) continue;
    if (!db.colecciones.some((c) => c.id === k)) { const p = PLANTILLAS[k](); db.colecciones.push({ id: k, nombre: p.nombre, singular: p.singular, textoFecha: p.textoFecha, agrupar: p.agrupar, ...(p.avance === false ? { avance: false } : {}), campos: p.campos, listas: p.listas, elementos: [] }); }
    hechas.add(k);
  }
  db.incluidas = [...hechas];
  return db;
}
// Campo numérico que marca el total (episodios, volúmenes…) para llevar el avance
export const TOTALES: string[] = ["episodes", "volumes", "chapters", "seasons", "pages"];
// Con varios (volúmenes y páginas), se usa el primero que el elemento tenga lleno
export function campoTotal(col: Coleccion, e?: Elemento | null): Campo | null {
  if (col.avance === false) return null;  // colección sin avance (libros)
  const fs = col.campos.filter((f) => f.tipo === "numero" && TOTALES.includes(f.k));
  if (!fs.length) return null;
  return (e && fs.find((f) => Number(e.v[f.k]) > 0)) || fs[0];
}
// Dónde buscar cada colección (se abre en otra pestaña con el título y, si sirve, el autor)
export type Sitio = [nombre: string, url: string, conAutor?: boolean];
export const BUSCAR: Record<string, Sitio[]> = {
  peliculas: [["Letterboxd", "https://letterboxd.com/search/films/%s/"], ["IMDb", "https://www.imdb.com/find/?s=tt&q=%s"]],
  series: [["IMDb", "https://www.imdb.com/find/?s=tt&q=%s"], ["TMDB", "https://www.themoviedb.org/search/tv?query=%s"]],
  anime: [["MyAnimeList", "https://myanimelist.net/anime.php?q=%s"], ["AniList", "https://anilist.co/search/anime?search=%s"]],
  libros: [["Goodreads", "https://www.goodreads.com/search?q=%s", true], ["MyAnimeList", "https://myanimelist.net/manga.php?q=%s"]],
  canciones: [["YouTube", "https://www.youtube.com/results?search_query=%s", true], ["Spotify", "https://open.spotify.com/search/%s", true]],
  juegos: [["Backloggd", "https://www.backloggd.com/search/games/%s/"], ["HowLongToBeat", "https://howlongtobeat.com/?q=%s"]],
};
export const PLANTILLA_NOMBRES: Record<string, string> = { peliculas: "Películas", series: "Series", anime: "Anime", libros: "Libros y manga", juegos: "Juegos", canciones: "Canciones", vacia: "Personalizada" };
