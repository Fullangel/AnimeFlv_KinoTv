// Kino plugin: TYanime (tyanime.net) — portada, fichas, capítulos, catálogo, búsqueda y reproducción.
// Un solo archivo ESM, sin DOM ni dependencias, para QuickJS.

const BASE = "https://tyanime.net";
const LOGO_IMAGE = {
  type: "Image", url: BASE + "/assets/images/logo4.png",
  alt: "TYanime", fit: "contain", height: 48,
  fallback: { type: "Text", text: "TYanime", style: "h3" },
};
const SHADE_TOP = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABQAAAABACAYAAABFhNo8AAACC0lEQVR42u3DvQoIAACF0c9fRJIkSUlKSkkppZRSSillUMqgDMqgDAZlMBgMBoPBYDAYDAaLF/QcbufUqfqrqqqqqs7uj6qqqqo6u9+qqqqq6ux+qaqqqqqz+6mqqqqqzu6Hqqqqqjq776qqqqrq7L6pqqqqqrP7qqqqqqrO7ouqqqqqOrvPqqqqqursPqmqqqqqs/uoqqqqqs7ug6qqqqo6u/eqqqqq6uzeqaqqqqqze6uqqqqqzu6Nqqqqqjq716qqqqrq7F6pqqqqqrN7qaqqqqrO7oWqqqqqOrvnqqqqqursnqmqqqqqs3uqqqqqqs7uiaqqqqo6u8eqqqqq6uweqaqqqqqze6iqqqqqzu6Bqqqqqjq7+6qqqqrq7O6pqqqqqrO7q6qqqqrO7o6qqqqqOrvbqqqqqursbqmqqqqqs7upqqqqqs7uhqqqqqo6u+uqqqqq6uyuqaqqqqqzu6qqqqqqzu6Kqqqqqjq7y6qqqqrq7C6pqqqqqrO7qKqqqqrO7oKqqqqqOrvzqqqqqurszqmqqqqqszurqqqqqs7ujKqqqqo6u9Oqqqqq6uxOqaqqqqqzO6mqqqqqzu6Eqqqqqjq746qqqqrq7I6pqqqqqrM7qqqqqqrO7oiqqqqqOrvDqqqqqursDqmqqqqqszuoqqqqqs7ugKqqqqo6GwAAAAAAAAAAAPjv/AM0Jbo47/CycQAAAABJRU5ErkJggg==";
const SHADE_BOTTOM = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABQAAAABACAYAAABFhNo8AAACbklEQVR42u3YkVaEAQCE0ZUg+SVIkiBJgiQJkiBZCZIkSJIgSYIkCVaSIEmClSRIgiQJkiRIkiBJgqDOvMacO+fceYhvNAzDCAAAAADolJsBAAAAADolAM4CAAAAAJ0SAM3MzMzMzMzMzKx0CYBzAAAAAECnBMB5AAAAAKBTAuACAAAAANApAXARAAAAAOiUALgEAAAAAHRKAFwGAAAAADolAK4AAAAAAJ0SAFcBAAAAgE4JgGsAAAAAQKcEwHUAAAAAoFMC4AYAAAAA0CkBcBMAAAAA6JQAuAUAAAAAdEoAHAMAAAAAnRIAtwEAAACATgmAOwAAAABApwTAXQAAAACgUwLgHgAAAADQKQFwHwAAAADolAB4AAAAAAB0SgA8BAAAAAA6JQAeAQAAAACdEgCPAQAAAIBOCYAnAAAAAECnBMBTAAAAAKBTAuAZAAAAANApAfAcAAAAAOiUADgBAAAAADolAF4AAAAAAJ0SAC8BAAAAgE4JgFcAAAAAQKcEwGsAAAAAoFMC4A0AAAAA0CkBcAoAAAAAdEoAvAUAAAAAOiUA3gEAAAAAnRIA7wEAAACATgmADwAAAABApwTARwAAAACgUwLgEwAAAADQKQHwGQAAAADolAD4AgAAAAB0SgB8BQAAAAA6JQC+AQAAAACdEgDfAQAAAIBOCYAfAAAAAECnBMBPAAAAAKBTAuAXAAAAANApAfAbAAAAAOiUAPgDAAAAAHRKAPwFAAAAADolAP4BAAAAAJ0EQAAAAAAQAAEAAAAAARAAAAAAEAABAAAAAAEQAAAAABAAAQAAAAABEAAAAAAEQAAAAACgyT/ZkWCZj69QswAAAABJRU5ErkJggg==";

// [ref, título, valor del filtro del sitio cuando no es igual al título]
const GENRES = [
  ["accion", "Acción"], ["artes-marciales", "Artes Marciales"], ["aventura", "Aventura", "Aventuras"],
  ["ciencia-ficcion", "Ciencia Ficción"], ["comedia", "Comedia"], ["deportes", "Deportes"],
  ["drama", "Drama"], ["escolares", "Escolares"], ["fantasia", "Fantasía"], ["historico", "Histórico", "Historico"],
  ["isekai", "Isekai"], ["mecha", "Mecha"], ["misterio", "Misterio"], ["psicologico", "Psicológico"],
  ["recuentos-de-la-vida", "Recuentos de la Vida", "Recuentos de la vida"], ["romance", "Romance"], ["seinen", "Seinen"],
  ["shounen", "Shounen"], ["sobrenatural", "Sobrenatural"], ["terror", "Terror"],
];

function log(...args) {
  try { kino.log(...args); } catch { /* no-op */ }
}

async function getHtml(url) {
  let r;
  try { r = await kino.fetch(url); }
  catch (e) { throw new Error("tyanime no respondio: " + (e && e.message ? e.message : String(e))); }
  if (!r.ok) { const err = new Error("tyanime respondio " + r.status); err.status = r.status; throw err; }
  let text;
  try { text = await r.text(); }
  catch (e) { throw new Error("tyanime no pudo leerse: " + (e && e.message ? e.message : String(e))); }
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

function sectionOf(html, title) {
  const start = html.indexOf(title);
  if (start === -1) return "";
  const end = html.indexOf("</section>", start);
  return html.slice(start, end === -1 ? undefined : end);
}

const articlesOf = (html) => html.match(/<article\b[\s\S]*?<\/article>/gi) || [];
const coverOf = (html) => (/<img[^>]*src="([^"]*\/covers\/[^"]*)"/i.exec(html) || [])[1];

// El enlace del capítulo no lleva el anime: su id sale de la carátula y su nombre, del enlace sin el número.
function parseEpisodios(html) {
  const items = [];
  const seen = new Set();
  for (const article of articlesOf(sectionOf(html, "Últimos Episodios"))) {
    const link = /href="[^"]*\/episodio\/\d+\/([^"\/]+)-(\d+(?:\.\d+)?)"/i.exec(article);
    const poster = coverOf(article);
    const id = (/\/covers\/(\d+)\./.exec(poster || "") || [])[1];
    const heading = /<h3 class="title">([\s\S]*?)<\/h3>/i.exec(article);
    if (!link || !id || !heading || seen.has(id)) continue;
    seen.add(id);
    const title = stripTags(heading[1]).replace(/\s*-\s*Episodio\s+[\d.]+$/i, "");
    items.push({ id, ref: id + "/" + link[1], title, kind: "series", poster, badges: ["Ep. " + link[2]] });
  }
  return items;
}

function parseAnimes(html) {
  const items = [];
  const seen = new Set();
  for (const article of articlesOf(html)) {
    const slug = (/href="[^"]*\/anime\/(\d+\/[^"\/]+)"/i.exec(article) || [])[1];
    const heading = /<h3 class="title">([\s\S]*?)<\/h3>/i.exec(article);
    if (!slug || !heading || seen.has(slug)) continue;
    seen.add(slug);
    const type = /<span class="anime-type[^"]*">([^<]*)<\/span>/i.exec(article);
    items.push({
      id: slug.split("/")[0], ref: slug, title: stripTags(heading[1]), kind: "series", poster: coverOf(article),
      badges: type ? [decodeEntities(type[1].trim())] : undefined,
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
  const query = title.replace(/\s+latino$/i, "").replace(/\s*:?\s*(?:\d+(?:st|nd|rd|th) season|season \d+|part \d+)\b.*$/i, "").trim() || title;
  try {
    const answer = await Promise.race([kino.tmdb("/search/multi", { query, language: "es-MX" }), kino.sleep(4000)]);
    const hit = (answer?.results || []).find((r) =>
      (r.media_type === "tv" || r.media_type === "movie") && r.genre_ids?.includes(16) && r.backdrop_path && r.poster_path);
    return hit && { wide: ART + "w1280" + hit.backdrop_path, tall: ART + "w780" + hit.poster_path, text: hit.overview || undefined };
  } catch (e) {
    log("tmdb", "fallo:", e.code || "", e.message);
    return undefined;
  }
}

async function featuredOf(animes) {
  const plain = animes.slice(0, MAX_STARS);
  if (typeof kino.tmdb !== "function") return plain;
  const found = await Promise.all(animes.slice(0, ART_CANDIDATES).map(async (a) => {
    const art = await artOf(a.title);
    return { ...a, art, overview: a.overview || art?.text };
  }));
  const sharp = found.filter((a) => a.art).slice(0, MAX_STARS);
  return sharp.length ? sharp : plain;
}

async function frontPage() {
  let html;
  try { html = await getHtml(BASE); }
  catch (e) { throw kino.error("unavailable", "tyanime no respondio: " + (e && e.message ? e.message : String(e))); }
  const animes = parseAnimes(sectionOf(html, "Últimos Animes"));
  const episodios = parseEpisodios(html);
  const rows = [];
  if (episodios.length) rows.push({ id: "episodios", title: "Últimos episodios", genre: "anime", items: episodios });
  if (animes.length) rows.push({ id: "animes", title: "Últimos animes agregados", genre: "anime", ref: "todos", items: animes });
  if (!rows.length) throw kino.error("unavailable", "tyanime no devolvió filas");
  return { rows, animes };
}

export async function home() {
  return (await frontPage()).rows;
}

async function listPage(params, page) {
  let html;
  try { html = await getHtml(BASE + "/directorio?" + (params ? params + "&" : "") + "page=" + page); }
  catch (e) { throw kino.error("unavailable", e && e.message ? e.message : String(e)); }
  return { items: parseAnimes(html), more: /<a\b[^>]*\brel="next"/i.test(html) };
}

function paramsOf(ref) {
  if (ref === "todos") return "";
  if (ref === "emision") return "status=" + encodeURIComponent("En emisión");
  if (ref === "peliculas") return "type%5B%5D=" + encodeURIComponent("Película");
  if (ref === "ova") return "type%5B%5D=Ova";
  const genre = GENRES.find(([slug]) => ref === "genero-" + slug);
  return genre ? "genero%5B%5D=" + encodeURIComponent(genre[2] || genre[1]) : null;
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

// Sin acentos, símbolos ni apóstrofos: "Demons’ Crest" -> "demons crest", "½" -> "1 2".
// Sin \p{L} y con normalize opcional: no consta que el motor de Kino los tenga.
const ACCENTS = { á: "a", é: "e", í: "i", ó: "o", ú: "u", ü: "u", ñ: "n", "½": " 1 2" };

function plainText(text) {
  const lower = String(text || "").toLowerCase().replace(/[áéíóúüñ½]/g, (c) => ACCENTS[c]);
  return (typeof lower.normalize === "function" ? lower.normalize("NFKD") : lower)
    .replace(/[\u0300-\u036f'\u2018\u2019]/g, "")
    .replace(/[\u0000-\u002f\u003a-\u0060\u007b-\u00bf\u2000-\u2bff\u3000-\u303f]+/g, " ").trim();
}

// 0: mismo título, 1: empieza igual, 2: están todas las palabras, -1: no coincide.
function rankOf(title, wanted) {
  if (title === wanted) return 0;
  if (title.startsWith(wanted)) return 1;
  return wanted.split(" ").every((word) => (" " + title).includes(" " + word)) ? 2 : -1;
}

// El buscador del sitio también mira los títulos alternativos, pero no ordena por parecido.
export async function search(query) {
  const asked = new Map();
  for (const text of [query.q, query.originalTitle, ...(query.altTitles || [])]) {
    const key = plainText(text);
    if (key && !asked.has(key)) asked.set(key, String(text).trim());
  }
  const wanted = [...asked.keys()].slice(0, 3);
  if (!wanted.length) return [];
  const pages = await Promise.allSettled(wanted.map((key) => listPage("q=" + encodeURIComponent(asked.get(key)), 1)));
  if (pages.every((p) => p.status === "rejected")) throw pages[0].reason;
  const hits = new Map();
  for (const page of pages) {
    for (const item of page.status === "fulfilled" ? page.value.items : []) {
      const title = plainText(item.title);
      const ranks = wanted.map((w) => rankOf(title, w)).filter((r) => r >= 0);
      if (!hits.has(item.id)) hits.set(item.id, { item, rank: ranks.length ? Math.min(...ranks) : 3 });
    }
  }
  return [...hits.values()].sort((a, b) => a.rank - b.rank).map((h) => h.item);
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
  try { html = await getHtml(`${BASE}/anime/${slug}`); }
  catch (e) {
    if (e.status === 404) throw kino.error("not_found", "no existe la serie " + slug, { userMessage: "Este anime ya no está disponible en TYanime." });
    throw kino.error("unavailable", e.status ? "tyanime respondio " + e.status : (e.message || String(e)));
  }
  const heading = /<h1 class="title">([\s\S]*?)<\/h1>/i.exec(html);
  const title = heading ? stripTags(heading[1]) : slug;
  const synopsis = /<p class="sinopsis">([\s\S]*?)<\/p>/i.exec(html);
  const overview = synopsis ? stripTags(synopsis[1]) : "";
  const poster = coverOf(html);
  const eps = [];
  const seen = new Set();
  for (const link of listChunk(html, "episodes-list").match(/<a\b[^>]*>/gi) || []) {
    const m = /href="[^"]*\/episodio\/(\d+\/[^"\/]+-(\d+(?:\.\d+)?))"/i.exec(link);
    const number = m ? Number(m[2]) : NaN;
    if (!m || seen.has(number)) continue;
    seen.add(number);
    eps.push({ season: 1, number, ref: m[1], title: "Episodio " + number });
  }
  eps.sort((a, b) => a.number - b.number);
  if (!eps.length) throw kino.error("not_found", "la serie " + slug + " no tiene capítulos", { userMessage: "Este anime todavía no tiene capítulos disponibles en TYanime." });
  return { series: { id: slug.split("/")[0], title, overview: overview || undefined, poster: poster || undefined }, episodes: eps };
}

const VIDEO_REQUEST = "^[^?#]+(\\.m3u8|\\.mpd|\\.mp4|/master\\.txt)|/get_video\\?";
const MAX_CAPTURES = 3;
// OK.ru firma sus enlaces para el navegador que abrió la página: se lee y se reproduce con el mismo.
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function hostOf(url) {
  try { return new URL(url).hostname; } catch { return ""; }
}

function mimeOf(url) {
  const path = url.split(/[?#]/)[0];
  if (/\.m3u8$|\/master\.txt$/i.test(path)) return "application/vnd.apple.mpegurl";
  if (/\.mpd$/i.test(path)) return "application/dash+xml";
  return /\.webm$/i.test(path) ? "video/webm" : "video/mp4";
}

// ---------- calidad: la altura que declara la cabecera del MP4 ----------
const HEAD_BYTES = 65536;

function u32(bytes, at) {
  return ((bytes.charCodeAt(at) << 24) | (bytes.charCodeAt(at + 1) << 16) | (bytes.charCodeAt(at + 2) << 8) | bytes.charCodeAt(at + 3)) >>> 0;
}

function moovOffset(head) {
  let at = 0;
  while (at + 16 <= head.length) {
    if (head.slice(at + 4, at + 8) === "moov") return at;
    let size = u32(head, at);
    if (size === 1) size = u32(head, at + 8) * 4294967296 + u32(head, at + 12);
    if (size < 8) return -1;
    at += size;
  }
  return at;
}

function trackHeight(bytes) {
  let height = 0;
  for (let at = bytes.indexOf("tkhd"); at !== -1; at = bytes.indexOf("tkhd", at + 4)) {
    const field = at + 4 + (bytes.charCodeAt(at + 4) === 1 ? 92 : 80);
    if (field + 4 <= bytes.length) height = Math.max(height, u32(bytes, field) >>> 16);
  }
  return height;
}

// `read(offset, length)` da los bytes como texto binario. 0 si no se puede saber.
async function mp4Height(read) {
  try {
    const head = await read(0, HEAD_BYTES);
    const at = moovOffset(head);
    if (at < 0) return 0;
    return trackHeight(head.slice(at)) || trackHeight(await read(at, HEAD_BYTES));
  } catch (e) {
    log("calidad", "sin leer:", e.code || "", e.message);
    return 0;
  }
}

async function rangeOf(url, headers, offset, length) {
  const r = await kino.fetch(url, { headers: { ...headers, Range: `bytes=${offset}-${offset + length - 1}` }, maxBytes: length, timeoutMs: 5000 });
  if (r.status !== 206) throw kino.error("unavailable", hostOf(url) + " respondio " + r.status);
  return atob(r.base64());
}

// ---------- servidores que dan el video sin navegador ----------
async function serverPage(url) {
  const r = await kino.fetch(url, { headers: { "User-Agent": BROWSER }, timeoutMs: 8000 });
  if (r.status === 404 || r.status === 410) throw kino.error("not_found", "video borrado");
  if (!r.ok) throw kino.error("unavailable", hostOf(url) + " respondio " + r.status);
  return r.text();
}

async function fileStream(url, pattern, referer) {
  const m = pattern.exec(await serverPage(url));
  if (!m) throw kino.error("not_found", "sin video en " + hostOf(url));
  const video = decodeEntities(m[1]);
  const headers = { Referer: referer };
  return { url: video, mime: "video/mp4", headers, height: await mp4Height((at, n) => rangeOf(video, headers, at, n)) };
}

const OK_HEIGHTS = { mobile: 144, lowest: 240, low: 360, sd: 480, hd: 720, full: 1080, quad: 1440, ultra: 2160 };

// HLS con todas las calidades: se eligen en el reproductor de Kino.
async function okStream(url) {
  const html = await serverPage(url);
  const options = [...html.matchAll(/data-options="([^"]+)"/g)].map((m) => decodeEntities(m[1])).find((o) => o.includes("flashvars"));
  let meta = options ? JSON.parse(options).flashvars?.metadata : null;
  if (typeof meta === "string") meta = JSON.parse(meta);
  const video = meta?.hlsManifestUrl;
  if (!video) throw kino.error("not_found", "video borrado en ok.ru");
  return {
    url: video, mime: "application/vnd.apple.mpegurl", headers: { "User-Agent": BROWSER, Referer: "https://ok.ru/" },
    height: Math.max(0, ...(meta.videos || []).map((v) => OK_HEIGHTS[v.name] || 0)),
  };
}

// ---------- MEGA: el archivo llega cifrado y Kino pide los bytes a `read` ----------
const megaFiles = new Map();

function base64Of(text) {
  const plain = text.replace(/-/g, "+").replace(/_/g, "/");
  return plain + "=".repeat((4 - (plain.length % 4)) % 4);
}

async function megaFile(id, fresh) {
  if (!fresh && megaFiles.has(id)) return megaFiles.get(id);
  const r = await kino.fetch("https://g.api.mega.co.nz/cs", { method: "POST", body: { json: [{ a: "g", g: 1, ssl: 2, p: id }] }, timeoutMs: 8000 });
  const answer = r.json();
  const file = Array.isArray(answer) ? answer[0] : answer;
  // Un número es un código de error de MEGA: -9 no existe, -16 bloqueado, -17 límite de transferencia.
  if (!file?.g) throw kino.error(file === -9 || file === -16 ? "not_found" : "unavailable", "mega respondio " + JSON.stringify(file?.e ?? file));
  megaFiles.set(id, file);
  return file;
}

async function megaBytes(id, secret, offset, length) {
  const raw = atob(base64Of(secret));
  if (raw.length !== 32) throw kino.error("not_found", "clave de mega no valida");
  let key = "";
  for (let i = 0; i < 16; i++) key += String.fromCharCode(raw.charCodeAt(i) ^ raw.charCodeAt(i + 16));
  let block = Math.floor(offset / 16);
  let counter = "";
  for (let i = 0; i < 8; i++) { counter = String.fromCharCode(block % 256) + counter; block = Math.floor(block / 256); }
  let r;
  for (const fresh of [false, true]) {
    const file = await megaFile(id, fresh);
    r = await kino.fetch(`${file.g}/${offset}-${Math.min(offset + length, file.s) - 1}`, { timeoutMs: 9000 });
    if (r.ok) break;
    if (r.status === 509) throw kino.error("unavailable", "limite de transferencia de mega");
  }
  if (!r.ok) throw kino.error("unavailable", "mega respondio " + r.status);
  return kino.crypto.decrypt("aes-128-ctr", {
    key: btoa(key), keyEncoding: "base64", iv: btoa(raw.slice(16, 24) + counter), ivEncoding: "base64",
    data: r.base64(), inputEncoding: "base64", outputEncoding: "base64",
  });
}

export async function read({ handle, offset, length }) {
  const [id, secret] = handle.split("#");
  return { bytes: await megaBytes(id, secret, offset, length) };
}

async function megaStream(url) {
  // Formas vistas: /embed/ID#CLAVE, /embed/#ID#CLAVE y /embed/#!ID!CLAVE.
  const m = /\/embed\/?[#!]*([\w-]{8})[#!]([\w-]{43})/.exec(url);
  if (!m) throw kino.error("not_found", "enlace de mega no valido");
  const [, id, secret] = m;
  const { s: size } = await megaFile(id);
  const part = async (at, n) => atob(await megaBytes(id, secret, at - (at % 16), n)).slice(at % 16);
  const head = await part(0, 16);
  const mkv = head.startsWith("\x1a\x45\xdf\xa3");
  if (!mkv && head.slice(4, 8) !== "ftyp") throw kino.error("not_found", "archivo de mega ilegible");
  return { source: "plugin", handle: id + "#" + secret, size, mime: mkv ? "video/x-matroska" : "video/mp4", height: mkv ? 0 : await mp4Height(part) };
}

// ---------- servidores que arman el video con sus scripts ----------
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

async function captureStream(url, match = VIDEO_REQUEST) {
  await assertAlive(url);
  const host = hostOf(url);
  const started = Date.now();
  let page;
  try { page = await kino.browser.capture(url, { match, timeoutMs: 18000 }); }
  catch (e) {
    log(host, "captura fallo:", e.code || "", e.message, (Date.now() - started) + " ms");
    throw e;
  }
  // Solo servidor (con su puerto) y archivo: la query lleva tokens.
  log(host, "capturo", page.media.length, "en", hostOf(page.finalUrl), (Date.now() - started) + " ms:",
    page.media.map((m) => m.url.split("/")[2] + " " + m.url.split(/[?#]/)[0].split("/").pop()).join(", "));
  const copies = new Map(page.media.map((m) => [m.url, { url: m.url, mime: mimeOf(m.url), headers: m.headers }]));
  if (!copies.size) throw kino.error("unavailable", "la pagina no pidio video");
  const [first, ...rest] = [...copies.values()].sort((a, b) => /\/master\.txt/.test(a.url) - /\/master\.txt/.test(b.url));
  return { ...first, alternatives: rest };
}

// De mejor a peor. Fuera de la lista: Byse y DoodStream (verificación que Kino no pasa), Mail.ru y Drive.
const SERVERS = [
  { host: "www.mp4upload.com", name: "MP4Upload", way: "direct", open: (url) => fileStream(url, /<video\b[^>]*\bsrc="(https:[^"]+)"/i, "https://www.mp4upload.com/") },
  { host: "www.yourupload.com", name: "YourUpload", way: "direct", open: (url) => fileStream(url, /\bfile:\s*'(https:[^']+)'/i, "https://www.yourupload.com/") },
  { host: "ok.ru", name: "OK.ru", way: "direct", open: okStream },
  { host: "sendvid.com", name: "Sendvid", way: "direct", open: (url) => fileStream(url, /<source\b[^>]*\bsrc="(https:[^"]+)"/i, "https://sendvid.com/") },
  { host: "mega.nz", name: "MEGA", way: "mega", open: megaStream },
  { host: "playnixes.com", name: "Playnixes", way: "capture", open: (url) => captureStream(url) },
  { host: "habetar.com", name: "Habetar", way: "capture", open: (url) => captureStream(url) },
  // La propia página de Streamtape termina en ".mp4": solo vale la petición del video.
  { host: "streamtape.com", name: "Streamtape", way: "capture", open: (url) => captureStream(url, "/get_video\\?") },
  // Uqload va al final: en la app abrió la página, pero falló la conexión con su servidor de video (causa sin conocer).
  { host: "uqload.vc", name: "Uqload", way: "capture", open: (url) => captureStream(url) },
  { host: "uqload.cx", name: "Uqload", way: "capture", open: (url) => captureStream(url) },
];

async function openServer(server, url) {
  const { height, ...stream } = await server.open(url);
  return {
    ...stream, height: height || 0, label: height ? `${server.name} ${height}p` : server.name,
    ...(height ? { media: { video: { height } } } : {}),
  };
}

function finish({ height, ...stream }, copies) {
  return { ...stream, alternatives: [...(stream.alternatives || []).map((c) => ({ ...c, label: stream.label })), ...copies].slice(0, 8) };
}

// Cada opción del sitio es una página intermedia, que solo responde si se llega desde tyanime.
async function embedOf(wrapper) {
  const url = wrapper.startsWith("//") ? "https:" + wrapper : wrapper;
  const r = await kino.fetch(url, { headers: { Referer: BASE + "/" }, timeoutMs: 8000 });
  const m = r.ok ? /location\.href\s*=\s*'(https?:[^']+)'/i.exec(r.text()) : null;
  if (!m) throw kino.error("unavailable", "opcion sin enlace, estado " + r.status);
  return decodeEntities(m[1]);
}

async function entriesOf(videos) {
  const found = await Promise.all(videos.map(async ([name, wrapper]) => {
    try { return await embedOf(wrapper); }
    catch (e) { log("opcion", name, "fallo:", e.code || "", e.message); return ""; }
  }));
  const entries = [];
  for (const url of new Set(found)) {
    const server = SERVERS.find((s) => s.host === hostOf(url));
    if (server) entries.push({ url, server });
    else if (url) log("servidor no admitido:", hostOf(url));
  }
  return entries.sort((a, b) => SERVERS.indexOf(a.server) - SERVERS.indexOf(b.server));
}

export async function resolve(ref) {
  // Copia alternativa que Kino pide después: "<capítulo>|<url del servidor>".
  const bar = ref.indexOf("|");
  if (bar !== -1) {
    const url = ref.slice(bar + 1);
    const server = SERVERS.find((s) => s.host === hostOf(url));
    if (!server) throw kino.error("not_found", "servidor no admitido: " + hostOf(url));
    return finish(await openServer(server, url), []);
  }

  let html;
  try { html = await getHtml(`${BASE}/episodio/${ref}`); }
  catch (e) {
    if (e.status === 404) throw kino.error("not_found", "capítulo no disponible", { userMessage: "Este capítulo ya no está disponible en TYanime." });
    throw kino.error("unavailable", e.message || String(e));
  }
  const videos = (extractArray(html, "videos") || []).filter((v) => Array.isArray(v) && typeof v[1] === "string");
  if (!videos.length) throw kino.error("not_found", "capítulo sin videos", { userMessage: "Este capítulo todavía no tiene video en TYanime." });

  const entries = await entriesOf(videos);
  const by = (way) => entries.filter((e) => e.server.way === way);
  const lazy = ({ server, url }, label) => ({ label: label || server.name, ref: ref + "|" + url });
  const failed = ({ server }, e) => log(server.name, "fallo:", e.code || "", e.message);

  // Los directos se abren a la vez y gana el de mejor calidad; a igual calidad, el orden de SERVERS.
  const opened = (await Promise.all(by("direct").map(async (entry) => {
    try { return { entry, stream: await openServer(entry.server, entry.url) }; }
    catch (e) { failed(entry, e); return null; }
  }))).filter(Boolean).sort((a, b) => b.stream.height - a.stream.height);
  if (opened.length) {
    const [best, ...rest] = opened;
    return finish(best.stream, [...rest.map((o) => lazy(o.entry, o.stream.label)), ...by("capture").map((e) => lazy(e))]);
  }

  // Kino no admite copias alternativas junto a un video servido por `read`: MEGA va solo.
  for (const entry of by("mega")) {
    try {
      const { height, ...stream } = await openServer(entry.server, entry.url);
      return stream;
    } catch (e) { failed(entry, e); }
  }

  const captures = by("capture");
  let tries = 0;
  for (const [i, entry] of captures.entries()) {
    if (tries >= MAX_CAPTURES) break;
    try { return finish(await openServer(entry.server, entry.url), captures.slice(i + 1).map((e) => lazy(e))); }
    catch (e) {
      failed(entry, e);
      if (e.code === "browser_unavailable" || e.code === "not_allowed") break;
      if (e.code !== "not_found") tries++;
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
  { type: "errorState", title: "TYanime no respondió", text: "Revisa tu conexión y vuelve a intentarlo." },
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
  const searchBtn = { type: "IconButton", icon: "search", labelText: "Buscar en TYanime", onPressed: { go: { search: { q: "" } } } };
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
      actions: [{ type: "IconButton", icon: "search", labelText: "Buscar en TYanime", onPressed: { go: { search: { q: "" } } } }],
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
