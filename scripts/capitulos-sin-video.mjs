// Rehace la lista NO_CHAPTER de plugin.js: capítulos de series dobladas que el sitio anuncia sin tener su video.
//   node scripts/capitulos-sin-video.mjs      tarda unos 10 minutos: mira uno por uno, sin cargar el sitio
// Después hay que volver a firmar el plugin.
import { readFileSync, writeFileSync } from "node:fs";

const PLUGIN = new URL("../plugin.js", import.meta.url);
const SITE = "https://tyanime.net";
const AT_ONCE = 6;

// Solo cuenta como falta lo que el propio sitio reconoce: una lista vacía o su error «player_url».
async function get(path) {
  for (let left = 4; ; left--) {
    try {
      const r = await fetch(SITE + path, { signal: AbortSignal.timeout(20000) });
      const text = await r.text();
      if (r.ok || r.status === 404 || (r.status === 500 && text.includes("player_url"))) return r.ok ? text : "";
      throw new Error("estado " + r.status);
    } catch (e) {
      if (left <= 1) { console.error(path, e.message); return null; }
      await new Promise((done) => setTimeout(done, 3000));
    }
  }
}

async function each(list, run) {
  const queue = [...list];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await run(queue.shift()); }));
}

const sheets = new Set();
for (let page = 1; ; page++) {
  const html = await get(`/directorio?genero%5B%5D=Latino-Espa%C3%B1ol&page=${page}`);
  for (const [, slug] of (html || "").matchAll(/\/anime\/(\d+\/[^"/.]+)"/g)) sheets.add(slug);
  if (!/<a\b[^>]*\brel="next"/i.test(html || "")) break;
}
const chapters = new Set();
await each(sheets, async (slug) => {
  const found = new Set(((await get("/anime/" + slug)) || "").match(/\/episodio\/\d+\/[^"]+/g));
  // Las fichas de un solo video las revisa sin-video.mjs.
  if (found.size > 1) for (const path of found) chapters.add(path);
});
console.log(`${sheets.size} fichas, ${chapters.size} capítulos`);
const without = [];
let unread = 0;
await each(chapters, async (path) => {
  const html = await get(path);
  if (html === null) unread++;
  else if (!/var videos\s*=\s*\[\s*\[/.test(html)) without.push(path);
});
const ids = without.map((path) => Number(path.split("/")[2])).sort((a, b) => a - b);
const row = /^const NO_CHAPTER = .*$/m;
const source = readFileSync(PLUGIN, "utf8");
if (!row.test(source)) throw new Error("plugin.js no tiene NO_CHAPTER");
writeFileSync(PLUGIN, source.replace(row, () => `const NO_CHAPTER = new Set([${ids.join(", ")}]);`));
console.log(`${ids.length} sin video, ${unread} sin leer:\n` + without.sort().join("\n"));
