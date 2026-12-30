// Kino plugin: AnimeFLV (animeflv.com.mx) — portada, fichas, capítulos, catálogo, búsqueda y reproducción.
// Un solo archivo ESM, sin DOM ni dependencias, para QuickJS.

const BASE = "https://animeflv.com.mx";
const LOGO_IMAGE = {
  type: "Image", url: "https://animeflv.com.mx/wp-content/themes/animeflv/assets/img/logo.png",
  alt: "AnimeFLV", fit: "contain", height: 48,
  fallback: { type: "Text", text: "AnimeFLV", style: "h3" },
};
const SHADE_TOP = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABQAAAABACAYAAABFhNo8AAACC0lEQVR42u3DvQoIAACF0c9fRJIkSUlKSkkppZRSSillUMqgDMqgDAZlMBgMBoPBYDAYDAaLF/QcbufUqfqrqqqqqs7uj6qqqqo6u9+qqqqq6ux+qaqqqqqz+6mqqqqqzu6Hqqqqqjq776qqqqrq7L6pqqqqqrP7qqqqqqrO7ouqqqqqOrvPqqqqqursPqmqqqqqs/uoqqqqqs7ug6qqqqo6u/eqqqqq6uzeqaqqqqqze6uqqqqqzu6Nqqqqqjq716qqqqrq7F6pqqqqqrN7qaqqqqrO7oWqqqqqOrvnqqqqqursnqmqqqqqs3uqqqqqqs7uiaqqqqo6u8eqqqqq6uweqaqqqqqze6iqqqqqzu6Bqqqqqjq7+6qqqqrq7O6pqqqqqrO7q6qqqqrO7o6qqqqqOrvbqqqqqursbqmqqqqqs7upqqqqqs7uhqqqqqo6u+uqqqqq6uyuqaqqqqqzu6qqqqqqzu6Kqqqqqjq7y6qqqqrq7C6pqqqqqrO7qKqqqqrO7oKqqqqqOrvzqqqqqurszqmqqqqqszurqqqqqs7ujKqqqqo6u9Oqqqqq6uxOqaqqqqqzO6mqqqqqzu6Eqqqqqjq746qqqqrq7I6pqqqqqrM7qqqqqqrO7oiqqqqqOrvDqqqqqursDqmqqqqqszuoqqqqqs7ugKqqqqo6GwAAAAAAAAAAAPjv/AM0Jbo47/CycQAAAABJRU5ErkJggg==";
const SHADE_BOTTOM = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABQAAAABACAYAAABFhNo8AAACbklEQVR42u3YkVaEAQCE0ZUg+SVIkiBJgiQJkiBZCZIkSJIgSYIkCVaSIEmClSRIgiQJkiRIkiBJgqDOvMacO+fceYhvNAzDCAAAAADolJsBAAAAADolAM4CAAAAAJ0SAM3MzMzMzMzMzKx0CYBzAAAAAECnBMB5AAAAAKBTAuACAAAAANApAXARAAAAAOiUALgEAAAAAHRKAFwGAAAAADolAK4AAAAAAJ0SAFcBAAAAgE4JgGsAAAAAQKcEwHUAAAAAoFMC4AYAAAAA0CkBcBMAAAAA6JQAuAUAAAAAdEoAHAMAAAAAnRIAtwEAAACATgmAOwAAAABApwTAXQAAAACgUwLgHgAAAADQKQFwHwAAAADolAB4AAAAAAB0SgA8BAAAAAA6JQAeAQAAAACdEgCPAQAAAIBOCYAnAAAAAECnBMBTAAAAAKBTAuAZAAAAANApAfAcAAAAAOiUADgBAAAAADolAF4AAAAAAJ0SAC8BAAAAgE4JgFcAAAAAQKcEwGsAAAAAoFMC4A0AAAAA0CkBcAoAAAAAdEoAvAUAAAAAOiUA3gEAAAAAnRIA7wEAAACATgmADwAAAABApwTARwAAAACgUwLgEwAAAADQKQHwGQAAAADolAD4AgAAAAB0SgB8BQAAAAA6JQC+AQAAAACdEgDfAQAAAIBOCYAfAAAAAECnBMBPAAAAAKBTAuAXAAAAANApAfAbAAAAAOiUAPgDAAAAAHRKAPwFAAAAADolAP4BAAAAAJ0EQAAAAAAQAAEAAAAAARAAAAAAEAABAAAAAAEQAAAAABAAAQAAAAABEAAAAAAEQAAAAACgyT/ZkWCZj69QswAAAABJRU5ErkJggg==";

const GENRES = [
  ["accion", "Acción"], ["artes-marciales", "Artes Marciales"], ["aventura", "Aventura"],
  ["ciencia-ficcion", "Ciencia Ficción"], ["comedia", "Comedia"], ["deportes", "Deportes"],
  ["drama", "Drama"], ["escolares", "Escolares"], ["fantasia", "Fantasía"], ["historico", "Histórico"],
  ["isekai", "Isekai"], ["mecha", "Mecha"], ["misterio", "Misterio"], ["psicologico", "Psicológico"],
  ["recuentos-de-la-vida", "Recuentos de la Vida"], ["romance", "Romance"], ["seinen", "Seinen"],
  ["shounen", "Shounen"], ["sobrenatural", "Sobrenatural"], ["terror", "Terror"],
];

function log(...args) {
  try { kino.log(...args); } catch { /* no-op */ }
}

async function getHtml(url) {
  let r;
  try { r = await kino.fetch(url); }
  catch (e) { throw new Error("animeflv no respondio: " + (e && e.message ? e.message : String(e))); }
  if (!r.ok) { const err = new Error("animeflv respondio " + r.status); err.status = r.status; throw err; }
  let text;
  try { text = await r.text(); }
  catch (e) { throw new Error("animeflv no pudo leerse: " + (e && e.message ? e.message : String(e))); }
  return text;
}

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}

function listChunk(html, cls) {
  const re = new RegExp("<ul\\b[^>]*\\bclass=\"[^\"]*\\b" + cls + "\\b[^\"]*\"[\\s\\S]*?</ul>", "i");
  const m = re.exec(html);
  return m ? m[0] : "";
}

function extractArray(html, name) {
  const m = new RegExp("var\\s+" + name + "\\s*=", "i").exec(html);
  if (!m) return null;
  let i = m.index + m[0].length;
  while (i < html.length && " \t\n\r".includes(html[i])) i++;
  if (html[i] !== "[") return null;
  let depth = 0, inStr = false, esc = false, start = i;
  for (; i < html.length; i++) {
    const ch = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === "[") depth++;
    else if (ch === "]") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(html.slice(start, i + 1)); } catch { return null; }
      }
    }
  }
  return null;
}

function parseEpisodios(html) {
  const chunk = listChunk(html, "ListEpisodios");
  const items = [];
  const seen = new Set();
  for (const li of chunk.match(/<li[\s\S]*?<\/li>/gi) || []) {
    const href = /<a[^>]*href="([^"]*\/ver\/[^"]+)"[^>]*>/i.exec(li);
    if (!href) continue;
    const url = href[1];
    const full = (url.match(/\/ver\/(.+)\/$/) || [])[1] || "";
    const parts = full.match(/^(.+)-(\d+(?:\.\d+)?)$/);
    const slug = parts ? parts[1] : full;
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const capi = /<span class="Capi">([^<]*)<\/span>/i.exec(li);
    const numero = capi ? Number((capi[1].match(/(\d+(?:\.\d+)?)/) || [])[1] || 0) : 0;
    const img = /<img[^>]*src="([^"]*)"/i.exec(li);
    const title = /<strong class="Title">([^<]*)<\/strong>/i.exec(li);
    const t = title ? decodeEntities(title[1].trim()) : "";
    if (!t) continue;
    items.push({
      id: slug, ref: slug, title: t, kind: "series",
      poster: img ? img[1] : undefined,
      badges: numero ? ["Ep. " + numero] : undefined,
    });
  }
  return items;
}

function parseAnimes(html) {
  const chunk = listChunk(html, "ListAnimes");
  const items = [];
  const seen = new Set();
  for (const li of chunk.match(/<li[\s\S]*?<\/li>/gi) || []) {
    const a = /<a[^>]*href="([^"]*\/anime\/[^"]+)"[^>]*>/i.exec(li);
    if (!a) continue;
    const slug = (a[1].match(/\/anime\/([^\/]+)\/$/) || [])[1] || "";
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const estreno = /<span class="Estreno">/i.test(li);
    const img = /<img[^>]*src="([^"]*)"/i.exec(li);
    const type = /<span class="Type[^"]*">([^<]*)<\/span>/i.exec(li);
    const title = /<h3 class="Title">([^<]*)<\/h3>/i.exec(li);
    const t = title ? decodeEntities(title[1].trim()) : "";
    if (!t) continue;
    let overview;
    const descM = /<div class="Description">([\s\S]*?)<\/li>/i.exec(li);
    if (descM) {
      const ps = descM[1].match(/<p>([\s\S]*?)<\/p>/gi);
      if (ps && ps.length >= 2) overview = stripTags(ps[1]);
    }
    const badges = [];
    if (type) badges.push(decodeEntities(type[1].trim()));
    if (estreno) badges.push("Estreno");
    items.push({
      id: slug, ref: slug, title: t, kind: "series",
      poster: img ? img[1] : undefined,
      overview: overview || undefined,
      badges: badges.length ? badges : undefined,
    });
  }
  return items;
}

// El sitio solo da posters pequeños y verticales, que a pantalla ancha se ven borrosos: el arte de
// la portada sale de TMDB, que Kino consulta con su propia clave.
const ART = "https://image.tmdb.org/t/p/";
const ART_CANDIDATES = 12;

async function artOf(title) {
  // TMDB agrupa las temporadas en una sola serie.
  const query = title.replace(/\s*:?\s*(?:\d+(?:st|nd|rd|th) season|season \d+|part \d+)\b.*$/i, "").trim() || title;
  try {
    const answer = await Promise.race([kino.tmdb("/search/multi", { query, language: "es-MX" }), kino.sleep(4000)]);
    const hit = (answer?.results || []).find((r) =>
      (r.media_type === "tv" || r.media_type === "movie") && r.genre_ids?.includes(16) && r.backdrop_path && r.poster_path);
    return hit && { wide: ART + "w1280" + hit.backdrop_path, tall: ART + "w780" + hit.poster_path };
  } catch (e) {
    log("tmdb", "fallo:", e.code || "", e.message);
    return undefined;
  }
}

async function featuredOf(animes) {
  const plain = animes.slice(0, MAX_STARS);
  if (typeof kino.tmdb !== "function") return plain;
  const found = await Promise.all(animes.slice(0, ART_CANDIDATES).map(async (a) => ({ ...a, art: await artOf(a.title) })));
  const sharp = found.filter((a) => a.art).slice(0, MAX_STARS);
  return sharp.length ? sharp : plain;
}

async function frontPage() {
  let html;
  try { html = await getHtml(BASE); }
  catch (e) { throw kino.error("unavailable", "animeflv no respondio: " + (e && e.message ? e.message : String(e))); }
  const animes = parseAnimes(html);
  const episodios = parseEpisodios(html);
  const posters = new Map();
  for (const a of animes) if (a.poster) posters.set(a.id, a.poster);
  for (const e of episodios) {
    if (posters.has(e.id)) e.poster = posters.get(e.id);
  }
  const rows = [];
  if (episodios.length) rows.push({ id: "episodios", title: "Últimos episodios", genre: "anime", items: episodios });
  if (animes.length) rows.push({ id: "animes", title: "Últimos animes agregados", genre: "anime", ref: "todos", items: animes });
  if (!rows.length) throw kino.error("unavailable", "animeflv no devolvió filas");
  return { rows, animes };
}

export async function home() {
  return (await frontPage()).rows;
}

async function listPage(params, page) {
  const url = params ? BASE + "/browse/?" + params + "&page=" + page : BASE + "/browse/?page=" + page;
  let html;
  try { html = await getHtml(url); }
  catch (e) { throw kino.error("unavailable", "animeflv no respondio: " + (e && e.message ? e.message : String(e))); }
  const items = parseAnimes(html);
  // En la ultima pagina el enlace "siguiente" sigue ahi, pero apunta a "#".
  const links = listChunk(html, "pagination").match(/<a\b[^>]*>/gi) || [];
  const more = links.some((a) => /\brel="next"/i.test(a) && /\bhref="[^"]*page=/i.test(a));
  return { items, more };
}

function paramsOf(ref) {
  if (ref === "todos") return "";
  if (ref === "emision") return "status%5B%5D=1";
  if (ref === "peliculas") return "type%5B%5D=movie";
  if (ref === "ova") return "type%5B%5D=ova";
  const genre = GENRES.find(([slug]) => ref === "genero-" + slug);
  return genre ? "genre=" + genre[0] : null;
}

export async function categories() {
  return [
    { id: "todos", title: "Todos los animes", ref: "todos" },
    { id: "emision", title: "En emisión", ref: "emision" },
    { id: "peliculas", title: "Películas", ref: "peliculas" },
    { id: "ova", title: "OVA", ref: "ova" },
    ...GENRES.map(([slug, title]) => ({ id: "genero-" + slug, title, ref: "genero-" + slug })),
  ];
}

export async function browse(ref, cursor) {
  const params = paramsOf(ref);
  if (params === null) throw kino.error("not_found", "ref desconocido: " + ref);
  const page = Number(cursor) || 1;
  const { items, more } = await listPage(params, page);
  return { items, next: more ? String(page + 1) : undefined };
}

export async function search(query) {
  const q = String(query.q || query.originalTitle || "").trim();
  if (!q) return [];
  const page = Number(query.cursor) || 1;
  const { items, more } = await listPage("q=" + encodeURIComponent(q), page);
  const original = String(query.originalTitle || "").trim();
  if (!items.length && page === 1 && original && original !== q) {
    return { items: (await listPage("q=" + encodeURIComponent(original), 1)).items };
  }
  return { items, next: more ? String(page + 1) : undefined };
}

function heroOf(item) {
  if (!item) return undefined;
  return { title: item.title, image: item.art?.wide || item.poster, text: item.overview ? item.overview.slice(0, 300) : undefined };
}

export async function section() {
  const { rows, featured } = await loadPage();
  return { hero: heroOf(featured[0]), rows };
}

export async function episodes(ref) {
  const slug = ref;
  let html;
  try { html = await getHtml(`${BASE}/anime/${slug}/`); }
  catch (e) {
    if (e.status === 404) throw kino.error("not_found", "no existe la serie " + slug, { userMessage: "Este anime ya no está disponible en AnimeFLV." });
    throw kino.error("unavailable", e.status ? "animeflv respondio " + e.status : (e.message || String(e)));
  }
  const titleM = /<h1\b[^>]*\bclass="[^"]*\bTitle\b[^"]*"[\s\S]*?<\/h1>/i.exec(html);
  const title = titleM ? stripTags(titleM[0]) : slug;
  let overview;
  const descM = /<div\b[^>]*\bclass="[^"]*\bDescription\b[^"]*"/i.exec(html);
  if (descM) {
    const rest = html.slice(descM.index + descM[0].length);
    const p = /<p>([\s\S]*?)<\/p>/i.exec(rest);
    if (p) overview = stripTags(p[1]);
  }
  let poster;
  const coverM = /<div\b[^>]*\bclass="[^"]*\b(?:AnimeCover|Image)\b[^"]*"[^>]*>/i.exec(html);
  if (coverM) {
    const rest = html.slice(coverM.index + coverM[0].length);
    const imgM = /<img[^>]*src="([^"]*\/wp-content\/uploads\/[^"]*)"/i.exec(rest);
    if (imgM) poster = imgM[1];
  }
  const arr = extractArray(html, "episodes");
  const eps = [];
  if (arr) {
    for (const e of arr) {
      const number = typeof e[0] === "number" ? e[0] : parseFloat(String(e[0]));
      if (!Number.isFinite(number)) continue;
      let chapRef = slug + "-" + number;
      const u = typeof e[2] === "string" ? (e[2].match(/\/ver\/([^\/]+)\/$/) || [])[1] : null;
      if (u) chapRef = u;
      eps.push({ season: 1, number, ref: chapRef, title: "Episodio " + number, still: e[3] || undefined });
    }
  }
  eps.sort((a, b) => a.number - b.number);
  if (!eps.length) throw kino.error("not_found", "la serie " + slug + " no tiene capítulos", { userMessage: "Este anime todavía no tiene capítulos disponibles en AnimeFLV." });
  return { series: { id: slug, title, overview: overview || undefined, poster: poster || undefined }, episodes: eps };
}

const VIDEO_REQUEST = "^[^?#]+(\\.m3u8|\\.mpd|\\.mp4|/master\\.txt)|/get_video\\?";
const MAX_CAPTURES = 3;
const ADMITTED_HOSTS = ["www.mp4upload.com", "voe.sx"];

function hostOf(url) {
  try { return new URL(url).host; } catch { return ""; }
}

function mimeOf(url) {
  const path = url.split(/[?#]/)[0];
  if (/\.m3u8$|\/master\.txt$/i.test(path)) return "application/vnd.apple.mpegurl";
  if (/\.mpd$/i.test(path)) return "application/dash+xml";
  return /\.webm$/i.test(path) ? "video/webm" : "video/mp4";
}

const DELETED = /no longer available|has been deleted|can't find the (?:file|video)/i;

async function assertAlive(url) {
  let r;
  try { r = await kino.fetch(url, { timeoutMs: 5000 }); }
  catch { return; }
  let text = "";
  try { text = r.text(); } catch { /* sin texto decide el estado */ }
  const deleted = DELETED.exec(text);
  log(hostOf(url), "respondio", r.status, deleted ? "aviso: " + deleted[0] : "");
  if (r.status === 404 || r.status === 410 || deleted) throw kino.error("not_found", "archivo borrado");
}

async function resolveMp4upload(url) {
  let r;
  try { r = await kino.fetch(url, { timeoutMs: 8000 }); }
  catch (e) { throw kino.error("unavailable", "mp4upload no respondio: " + (e && e.message ? e.message : String(e))); }
  if (r.status === 404) throw kino.error("not_found", "video borrado");
  if (!r.ok) throw kino.error("unavailable", "mp4upload respondio " + r.status);
  let html;
  try { html = await r.text(); }
  catch (e) { throw kino.error("unavailable", "mp4upload no pudo leerse: " + (e && e.message ? e.message : String(e))); }
  const m = /<video\b[^>]*\bsrc="([^"]*)"/i.exec(html);
  if (!m) throw kino.error("unavailable", "sin video en mp4upload");
  return { url: decodeEntities(m[1]), mime: "video/mp4", headers: { Referer: "https://www.mp4upload.com/" } };
}

async function resolveVoe(url) {
  await assertAlive(url);
  const started = Date.now();
  let page;
  try { page = await kino.browser.capture(url, { match: VIDEO_REQUEST, timeoutMs: 18000 }); }
  catch (e) {
    log("voe", "captura fallo:", e.code || "", e.message, (Date.now() - started) + " ms");
    throw e;
  }
  // Solo servidor y archivo: la query lleva tokens.
  log("voe", "capturo", page.media.length, "en", hostOf(page.finalUrl), (Date.now() - started) + " ms:",
    page.media.map((m) => hostOf(m.url) + " " + m.url.split(/[?#]/)[0].split("/").pop()).join(", "));
  const copies = new Map(page.media.map((m) => [m.url, { url: m.url, mime: mimeOf(m.url), headers: m.headers }]));
  if (!copies.size) throw kino.error("unavailable", "la pagina no pidio video");
  const [first, ...rest] = [...copies.values()].sort((a, b) => /\/master\.txt/.test(a.url) - /\/master\.txt/.test(b.url));
  return { ...first, alternatives: rest };
}

async function resolveServer(url) {
  const host = hostOf(url);
  if (host === "www.mp4upload.com") return resolveMp4upload(url);
  if (host === "voe.sx") return resolveVoe(url);
  throw kino.error("not_found", "servidor no admitido: " + host);
}

// Servidores admitidos de la lista `videos` del capitulo.
function entriesOf(videos) {
  const entries = [];
  for (const v of videos) {
    const url = typeof v?.code === "string" ? v.code : "";
    const host = hostOf(url);
    if (ADMITTED_HOSTS.includes(host)) entries.push({ url, host, title: typeof v.title === "string" && v.title ? v.title : host });
  }
  return entries;
}

export async function resolve(ref) {
  const bar = ref.indexOf("|");
  if (bar !== -1) {
    return resolveServer(ref.slice(bar + 1));
  }

  let html;
  try { html = await getHtml(`${BASE}/ver/${ref}/`); }
  catch (e) {
    if (e.status === 404) throw kino.error("not_found", "capítulo no disponible", { userMessage: "Este capítulo ya no está disponible en AnimeFLV." });
    throw kino.error("unavailable", e.status ? "animeflv respondio " + e.status : (e.message || String(e)));
  }

  const videos = extractArray(html, "videos") || [];
  if (!videos.length) throw kino.error("not_found", "capítulo sin videos", { userMessage: "Este capítulo todavía no tiene video en AnimeFLV." });

  const entries = entriesOf(videos);
  const latino = (t) => /latino/i.test(t);
  const rank = (h) => h === "www.mp4upload.com" ? 0 : 1;
  entries.sort((a, b) => (latino(a.title) ? 1 : 0) - (latino(b.title) ? 1 : 0) || rank(a.host) - rank(b.host));

  let captures = 0;
  for (const [i, entry] of entries.entries()) {
    if (entry.host === "voe.sx" && captures >= MAX_CAPTURES) continue;
    try {
      const stream = await resolveServer(entry.url);
      const alternatives = [
        ...(stream.alternatives || []).map((c) => ({ ...c, label: entry.title })),
        ...entries.slice(i + 1).map((s) => ({ label: s.title, ref: ref + "|" + s.url })),
      ].slice(0, 8);
      return { ...stream, label: entry.title, alternatives };
    } catch (e) {
      log(entry.host, "fallo:", e.code, e.message);
      if (entry.host === "voe.sx") {
        if (e.code === "browser_unavailable" || e.code === "not_allowed") captures = MAX_CAPTURES;
        else if (e.code !== "not_found") captures++;
      }
    }
  }
  throw kino.error("unavailable", "Ningun servidor dio video", {
    userMessage: "Los servidores disponibles ahora no funcionan. Prueba de nuevo en unos minutos.",
  });
}

const PAGE_TTL = 10 * 60 * 1000;
const MAX_STARS = 6;
const STAGE_HEIGHT = { compact: 480, expanded: 400 };
const pages = new Map();

async function loadPage() {
  const kept = pages.get("home");
  if (kept && Date.now() - kept.at < PAGE_TTL) return kept.page;
  const { rows, animes } = await frontPage();
  const page = { rows, featured: await featuredOf(animes) };
  pages.set("home", { page, at: Date.now() });
  return page;
}

function shorten(value, max) {
  const line = value.replace(/\s+/g, " ").trim();
  return line.length <= max ? line : line.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

function starCard(item) {
  return {
    type: "heroCard", title: item.title,
    text: item.overview ? shorten(item.overview, 160) : undefined,
    image: item.art?.wide || item.poster,
    buttons: [{ type: "ElevatedButton", icon: "play", labelText: "Ver ahora",
      onPressed: { go: { title: { ref: item.ref, kind: item.kind, id: item.id, title: item.title } } } }],
  };
}

const SKELETON = [
  { type: "Skeleton", shape: "block", height: 240, fill: true },
  { type: "Skeleton", shape: "line", width: 160 },
  { type: "Row", gap: 12, children: [1, 2, 3].map(() => ({ type: "Skeleton", shape: "card", flex: 1 })) },
];

const FAILED = [
  { type: "errorState", title: "AnimeFLV no respondió", text: "Revisa tu conexión y vuelve a intentarlo." },
  { type: "ElevatedButton", icon: "refresh", labelText: "Reintentar", onPressed: "retry", alignSelf: "center", autofocus: true },
];

const railsOf = (rows) => rows.map(({ id, title, items, ref }) => ({ type: "titleRail", key: "rail-" + id, title, ref, items }));

function pageNodes(page) {
  const cards = (page.featured || []).slice(0, MAX_STARS).map(starCard);
  return [
    ...(cards.length ? [{ type: "PageView", key: "destacados", autoPlayMs: 7000, children: cards }] : []),
    ...railsOf(page.rows),
  ];
}

function coverPage(item, device) {
  const art = device === "phone" ? item.art?.tall : item.art?.wide;
  return {
    type: "Stack", key: "portada-" + item.id, fill: true, height: STAGE_HEIGHT,
    children: [
      { type: "Image", url: art || item.poster, alt: item.title, fit: "cover", focus: "top", fill: true, height: STAGE_HEIGHT, fallback: { type: "Stack", color: "surface", children: [] } },
      { type: "Image", url: SHADE_TOP, fit: "cover", fill: true, height: 160, positioned: { top: 0, left: 0, right: 0 } },
      { type: "Image", url: SHADE_BOTTOM, fit: "cover", fill: true, height: 320, positioned: { bottom: 0, left: 0, right: 0 } },
      {
        type: "Column", gap: 8, padding: 16, positioned: { bottom: 0, left: 0, right: 0 },
        children: [
          { type: "Text", text: item.title, style: "h2", maxLines: 2 },
          ...(item.overview ? [{ type: "Text", text: shorten(item.overview, 160), style: "p", maxLines: 3, maxWidth: 560 }] : []),
          { type: "ElevatedButton", icon: "play", labelText: "Ver ahora",
            onPressed: { go: { title: { ref: item.ref, kind: item.kind, id: item.id, title: item.title } } } },
        ],
      },
    ],
  };
}

function immersiveScreen(page, failed, { device, insets }) {
  const tv = device === "tv";
  const top = (insets?.top || 0) + (tv ? 16 : 4);
  const stars = (page?.featured || []).slice(0, MAX_STARS);
  const searchBtn = { type: "IconButton", icon: "search", labelText: "Buscar en AnimeFLV", onPressed: { go: { search: { q: "" } } } };
  let stage = { type: "SizedBox", height: 160, fill: true };
  if (stars.length) stage = { type: "PageView", key: "destacados", autoPlayMs: 7000, children: stars.map((s) => coverPage(s, device)) };
  else if (!page && !failed) stage = { type: "Skeleton", shape: "block", height: STAGE_HEIGHT, fill: true };
  const below = failed ? FAILED : page ? railsOf(page.rows) : SKELETON.slice(1);
  return {
    type: "Scaffold", immersive: true,
    body: {
      type: "SingleChildScrollView", key: "cuerpo",
      children: [
        { type: "Stack", fill: true, children: [stage, { type: "Row", crossAxisAlignment: "center", positioned: { top, left: 16, right: tv ? 72 : 56 }, children: [{ ...LOGO_IMAGE }, { type: "Spacer", flex: 1 }, searchBtn] }] },
        { type: "Column", fill: true, gap: 24, padding: { start: 16, end: 16, top: 16, bottom: 48 }, children: below },
      ],
    },
  };
}

export async function screen({ state, caps, device, insets }) {
  const page = state.ready && !state.failed ? await loadPage() : null;
  if (caps?.includes("immersive")) return immersiveScreen(page, state.failed, { device, insets });
  return {
    type: "Scaffold",
    appBar: {
      type: "AppBar", mergeWithKinoBar: true, dense: true, divider: false,
      leading: { type: "IconButton", icon: "arrow_back", labelText: "Atrás", onPressed: { go: { close: true } } },
      title: LOGO_IMAGE,
      actions: [{ type: "IconButton", icon: "search", labelText: "Buscar en AnimeFLV", onPressed: { go: { search: { q: "" } } } }],
    },
    body: { type: "SingleChildScrollView", key: "cuerpo", padding: 16, gap: 24,
      children: state.failed ? FAILED : page ? pageNodes(page) : SKELETON },
  };
}

export async function screenEvent({ name }) {
  if (!["open", "retry"].includes(name)) return null;
  try {
    await loadPage();
    return { state: { ready: true, failed: null } };
  } catch (e) {
    log("pantalla", "fallo:", e.code || "", e.message);
    return { state: { ready: true, failed: true } };
  }
}
