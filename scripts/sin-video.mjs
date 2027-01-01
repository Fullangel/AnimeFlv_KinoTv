// Rehace la lista NO_VIDEO de plugin.js: fichas de un idioma que el sitio publica sin un video que el plugin pueda abrir.
//   node scripts/sin-video.mjs      tarda medio minuto; va después de idiomas.mjs
// Mira todas las películas y las series dobladas. Después hay que volver a firmar el plugin.
import { readFileSync, writeFileSync } from "node:fs";

const PLUGIN = new URL("../plugin.js", import.meta.url);
const SITE = "https://tyanime.net";
const SUFFIX = { L: "-latino", C: "-castellano", I: "-sub-ingles" };

const source = readFileSync(PLUGIN, "utf8");
const row = /^const NO_VIDEO = .*$/m;
const hosts = new Set([...source.matchAll(/\{ host: "([^"]+)", name:/g)].map((m) => m[1]));
if (!row.test(source) || !hosts.size) throw new Error("plugin.js no tiene NO_VIDEO o SERVERS");

// Con 404 o 500 la página existe pero no hay video; cualquier otro fallo se reintenta.
async function get(url, headers) {
  for (let left = 3; ; left--) {
    try {
      const r = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
      if (r.ok) return await r.text();
      if (r.status === 404) return "";
      const text = await r.text();
      if (r.status === 500 && text.includes("player_url")) return "";
      throw new Error("estado " + r.status);
    } catch (e) {
      if (left <= 1) throw new Error(url + ": " + e.message);
      await new Promise((done) => setTimeout(done, 1500));
    }
  }
}

const sheets = new Map();
for (const line of /^const VERSIONS = "([^"]+)"/m.exec(source)[1].split("|")) {
  const [first, ...others] = line.split(" ");
  const [, code, slug, film] = /^([LCI]?)(\d+\/[^*]+)(\*?)$/.exec(first);
  const base = slug.slice(slug.indexOf("/") + 1);
  if (film || code) sheets.set(slug, Boolean(film));
  for (const other of others) {
    const [id, name] = other.slice(1).split("/");
    sheets.set(id + "/" + (name || base + SUFFIX[other[0]]), Boolean(film));
  }
}
await Promise.all([1, 2, 3, 4, 5, 6].map(async (page) => {
  const html = await get(`${SITE}/directorio?type%5B%5D=Pel%C3%ADcula&genero%5B%5D=Latino-Espa%C3%B1ol&page=${page}`);
  for (const [, slug] of html.matchAll(/\/anime\/(\d+\/[^"/.]+)"/g)) sheets.set(slug, true);
}));

async function hasVideo(slug, film) {
  const chapters = (await get(`${SITE}/anime/${slug}`)).match(/\/episodio\/\d+\/[^"]+/g);
  if (!chapters || !film) return Boolean(chapters);
  const html = await get(SITE + chapters[chapters.length - 1]);
  const videos = JSON.parse(/var videos\s*=\s*(\[.*?\]\s*\])\s*;/s.exec(html)?.[1] || "[]");
  const found = await Promise.all(videos.map(async ([, url]) => {
    const page = await get(url.startsWith("//") ? "https:" + url : url, { Referer: SITE + "/" });
    return new URL(/location\.href\s*=\s*'([^']+)'/.exec(page)?.[1] || "https://nada/").hostname;
  }));
  return found.some((host) => hosts.has(host));
}

const queue = [...sheets];
const without = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) if (!(await hasVideo(...next))) without.push(next[0]);
}));
without.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
writeFileSync(PLUGIN, source.replace(row, () => `const NO_VIDEO = new Set([${without.map((s) => parseInt(s, 10)).join(", ")}]);`));
console.log(`${sheets.size} fichas, ${without.length} sin video:\n` + without.join("\n"));
