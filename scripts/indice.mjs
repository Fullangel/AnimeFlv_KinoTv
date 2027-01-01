// Rehace la tabla INDEX de plugin.js: con qué nombre se busca cada ficha de tyanime.net en los tops de AniList.
//   node scripts/indice.mjs            baja el directorio (alrededor de un minuto)
//   node scripts/indice.mjs lista.json usa una lista ya bajada: [["id/enlace", "título", "tipo"], ...]
// Después de rehacerla hay que volver a firmar el plugin. Lo que el sitio agregue luego se reconoce por su portada.
import { readFileSync, writeFileSync } from "node:fs";

const PLUGIN = new URL("../plugin.js", import.meta.url);
const SITE = "https://tyanime.net/directorio?page=";
const source = readFileSync(PLUGIN, "utf8");
const row = /^const INDEX = .*$/m;
if (!row.test(source)) throw new Error("plugin.js no tiene la línea const INDEX");
const { keyOf } = await import("data:text/javascript;charset=utf-8," + encodeURIComponent(source + "\nexport { keyOf };"));

const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"').replace(/&amp;/g, "&");

async function pageOf(n) {
  for (let left = 3; ; left--) {
    try {
      const r = await fetch(SITE + n, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error("estado " + r.status);
      return await r.text();
    } catch (e) {
      if (left <= 1) throw new Error(`página ${n}: ${e.message}`);
      await new Promise((done) => setTimeout(done, 1500));
    }
  }
}

async function download() {
  const found = new Map();
  const read = (html) => {
    for (const card of html.match(/<article\b[\s\S]*?<\/article>/gi) || []) {
      const ref = /\/anime\/(\d+\/[^"/]+)"/.exec(card)?.[1];
      if (ref) found.set(ref, [ref, /<h3 class="title">([\s\S]*?)<\/h3>/.exec(card)?.[1].trim() || "", /anime-type[^"]*">([^<]*)/.exec(card)?.[1].trim() || ""]);
    }
  };
  const first = await pageOf(1);
  read(first);
  const last = Math.max(...[...first.matchAll(/page=(\d+)/g)].map((m) => Number(m[1])));
  let next = 2;
  await Promise.all([1, 2, 3].map(async () => {
    while (next <= last) {
      read(await pageOf(next++));
      await new Promise((done) => setTimeout(done, 250));
    }
  }));
  return [...found.values()];
}

const list = (process.argv[2] ? JSON.parse(readFileSync(process.argv[2], "utf8")) : await download())
  .map(([ref, title, type]) => ({ ref, id: parseInt(ref, 10), title: decode(title), movie: type === "Película" }));
if (list.length < 5000) throw new Error(`solo ${list.length} fichas: el sitio cambió o no respondió`);

// Con el mismo nombre vale la primera: antes la japonesa que la doblada, y "Gintama" antes que "Gintama°" o "Gintama.".
const dubbed = (a) => /\b(latino|castellano|ingl[eé]s)\b/i.test(a.title);
const marked = (a) => /[.°']$/.test(a.title);
list.sort((a, b) => dubbed(a) - dubbed(b) || marked(a) - marked(b) || a.id - b.id);
const index = new Map();
for (const a of list) {
  const key = keyOf(a.title, a.movie);
  if (!index.has(key)) index.set(key, a.ref);
}
const text = [...index].map(([key, ref]) => key + "=" + ref).join("|");
writeFileSync(PLUGIN, source.replace(row, () => `const INDEX = ${JSON.stringify(text)};`));
console.log(`${list.length} fichas, ${index.size} nombres, tabla de ${text.length} caracteres`);
