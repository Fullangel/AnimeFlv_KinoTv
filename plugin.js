// Kino plugin: AnimeFLV (animeflv.com.mx) — primera parte: portada, fichas y capítulos.
// Sin búsqueda ni reproducción todavía. Un solo archivo ESM, sin dependencias, para QuickJS.

const BASE = "https://animeflv.com.mx";
const LOGO_IMAGE = {
  type: "Image", url: "https://animeflv.com.mx/wp-content/themes/animeflv/assets/img/logo.png",
  alt: "AnimeFLV", fit: "contain", height: 40,
  fallback: { type: "Text", text: "AnimeFLV", style: "h3" },
};
const SHADE_TOP = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABQAAAABACAYAAABFhNo8AAACC0lEQVR42u3DvQoIAACF0c9fRJIkSUlKSkkppZRSSillUMqgDMqgDAZlMBgMBoPBYDAYDAaLF/QcbufUqfqrqqqqqs7uj6qqqqo6u9+qqqqq6ux+qaqqqqqz+6mqqqqqzu6Hqqqqqjq776qqqqrq7L6pqqqqqrP7qqqqqqrO7ouqqqqqOrvPqqqqqursPqmqqqqqs/uoqqqqqs7ug6qqqqo6u/eqqqqq6uzeqaqqqqqze6uqqqqqzu6Nqqqqqjq716qqqqrq7F6pqqqqqrN7qaqqqqrO7oWqqqqqOrvnqqqqqursnqmqqqqqs3uqqqqqqs7uiaqqqqo6u8eqqqqq6uweqaqqqqqze6iqqqqqzu6Bqqqqqjq7+6qqqqrq7O6pqqqqqrO7q6qqqqrO7o6qqqqqOrvbqqqqqursbqmqqqqqs7upqqqqqs7uhqqqqqo6u+uqqqqq6uyuqaqqqqqzu6qqqqqqzu6Kqqqqqjq7y6qqqqrq7C6pqqqqqrO7qKqqqqrO7oKqqqqqOrvzqqqqqurszqmqqqqqszurqqqqqs7ujKqqqqo6u9Oqqqqq6uxOqaqqqqqzO6mqqqqqzu6Eqqqqqjq746qqqqrq7I6pqqqqqrM7qqqqqqrO7oiqqqqqOrvDqqqqqursDqmqqqqqszuoqqqqqs7ugKqqqqo6GwAAAAAAAAAAAPjv/AM0Jbo47/CycQAAAABJRU5ErkJggg==";
const SHADE_BOTTOM = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABQAAAABACAYAAABFhNo8AAACbklEQVR42u3YkVaEAQCE0ZUg+SVIkiBJgiQJkiBZCZIkSJIgSYIkCVaSIEmClSRIgiQJkiRIkiBJgqDOvMacO+fceYhvNAzDCAAAAADolJsBAAAAADolAM4CAAAAAJ0SAM3MzMzMzMzMzKx0CYBzAAAAAECnBMB5AAAAAKBTAuACAAAAANApAXARAAAAAOiUALgEAAAAAHRKAFwGAAAAADolAK4AAAAAAJ0SAFcBAAAAgE4JgGsAAAAAQKcEwHUAAAAAoFMC4AYAAAAA0CkBcBMAAAAA6JQAuAUAAAAAdEoAHAMAAAAAnRIAtwEAAACATgmAOwAAAABApwTAXQAAAACgUwLgHgAAAADQKQFwHwAAAADolAB4AAAAAAB0SgA8BAAAAAA6JQAeAQAAAACdEgCPAQAAAIBOCYAnAAAAAECnBMBTAAAAAKBTAuAZAAAAANApAfAcAAAAAOiUADgBAAAAADolAF4AAAAAAJ0SAC8BAAAAgE4JgFcAAAAAQKcEwGsAAAAAoFMC4A0AAAAA0CkBcAoAAAAAdEoAvAUAAAAAOiUA3gEAAAAAnRIA7wEAAACATgmADwAAAABApwTARwAAAACgUwLgEwAAAADQKQHwGQAAAADolAD4AgAAAAB0SgB8BQAAAAA6JQC+AQAAAACdEgDfAQAAAIBOCYAfAAAAAECnBMBPAAAAAKBTAuAXAAAAANApAfAbAAAAAOiUAPgDAAAAAHRKAPwFAAAAADolAP4BAAAAAJ0EQAAAAAAQAAEAAAAAARAAAAAAEAABAAAAAAEQAAAAABAAAQAAAAABEAAAAAAEQAAAAACgyT/ZkWCZj69QswAAAABJRU5ErkJggg==";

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

function extractEpisodesArray(html) {
  const m = /var\s+episodes\s*=\s*/i.exec(html);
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
  if (animes.length) rows.push({ id: "animes", title: "Últimos animes agregados", genre: "anime", items: animes });
  const featured = animes.slice(0, 6);
  if (!rows.length) throw kino.error("unavailable", "animeflv no devolvió filas");
  return { rows, featured };
}

export async function home() {
  return (await frontPage()).rows;
}

function heroOf(item) {
  if (!item) return undefined;
  return { title: item.title, image: item.poster, text: item.overview ? item.overview.slice(0, 300) : undefined };
}

export async function section() {
  const { rows, featured } = await frontPage();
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
  const arr = extractEpisodesArray(html);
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

export async function resolve(ref) {
  throw kino.error("unavailable", "resolve pendiente: " + ref, { userMessage: "Esta versión del plugin todavía no reproduce video." });
}

const PAGE_TTL = 10 * 60 * 1000;
const MAX_STARS = 6;
const STAGE_HEIGHT = { compact: 480, expanded: 400 };
const pages = new Map();

async function loadPage() {
  const kept = pages.get("home");
  if (kept && Date.now() - kept.at < PAGE_TTL) return kept.page;
  const page = await frontPage();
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
    image: item.poster,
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

const railsOf = (rows) => rows.map(({ id, title, items }) => ({ type: "titleRail", key: "rail-" + id, title, items }));

function pageNodes(page) {
  const cards = (page.featured || []).slice(0, MAX_STARS).map(starCard);
  return [
    ...(cards.length ? [{ type: "PageView", key: "destacados", autoPlayMs: 7000, children: cards }] : []),
    ...railsOf(page.rows),
  ];
}

function coverPage(item) {
  return {
    type: "Stack", key: "portada-" + item.id, fill: true, height: STAGE_HEIGHT,
    children: [
      { type: "Image", url: item.poster, alt: item.title, fit: "cover", focus: "top", fill: true, height: STAGE_HEIGHT, fallback: { type: "Stack", color: "surface", children: [] } },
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
  let stage = { type: "SizedBox", height: 160, fill: true };
  if (stars.length) stage = { type: "PageView", key: "destacados", autoPlayMs: 7000, children: stars.map(coverPage) };
  else if (!page && !failed) stage = { type: "Skeleton", shape: "block", height: STAGE_HEIGHT, fill: true };
  const below = failed ? FAILED : page ? railsOf(page.rows) : SKELETON.slice(1);
  return {
    type: "Scaffold", immersive: true,
    body: {
      type: "SingleChildScrollView", key: "cuerpo",
      children: [
        { type: "Stack", fill: true, children: [stage, { ...LOGO_IMAGE, positioned: { top, left: 16 } }] },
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
