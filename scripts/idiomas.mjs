// Rehace la tabla VERSIONS de plugin.js: qué fichas de tyanime.net son el mismo anime en otro idioma.
//   node scripts/idiomas.mjs            baja el directorio (alrededor de un minuto)
//   node scripts/idiomas.mjs lista.json usa una lista ya bajada: [["id/enlace", "título", "tipo"], ...]
// Después de rehacerla hay que volver a firmar el plugin.
import { readFileSync, writeFileSync } from "node:fs";

const PLUGIN = new URL("../plugin.js", import.meta.url);
const SITE = "https://tyanime.net/directorio?page=";

// Mismo anime con otro nombre: [doblada, japonesa], comprobados a mano.
const BY_HAND = [
  [3209, 2098], [3795, 1880], [2994, 5987], [3471, 807], [3350, 2819], [3823, 374], [3310, 2325], [4078, 1411],
  [4079, 915], [2686, 2267], [3494, 505], [3495, 6131], [3739, 1402], [2678, 5991], [3157, 3156], [2675, 216],
  [2682, 433], [3610, 701], [3102, 2643], [3444, 2086], [3263, 2006], [3023, 653], [2786, 2752], [5265, 2284],
  [3544, 2628], [4971, 4817],
];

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

const LANGUAGE = /\s*[-(]*\s*(?:\b(?:semi|sub)[- ])?\b(latino|castellano|ingl[eé]s)\b\s*\)?\s*/i;
const CODES = { l: "L", c: "C", i: "I" };
const bare = (title) => title.replace(LANGUAGE, " ").replace(/\s+/g, " ").trim().toLowerCase();
const plain = (title) => bare(title).normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const loose = (title) => ` ${plain(title)} `
  .replace(/ (\d+)(?:st|nd|rd|th) season | (?:season|temporada) (\d+) /g, (_, a, b) => ` s${a || b} `)
  .replace(/ second season /g, " s2 ").replace(/ third season /g, " s3 ").replace(/ tv /g, " ").replace(/\s+/g, " ").trim();

const list = (process.argv[2] ? JSON.parse(readFileSync(process.argv[2], "utf8")) : await download())
  .map(([ref, title, type]) => ({ id: Number(ref.split("/")[0]), ref, slug: ref.split("/")[1], title: decode(title), type }))
  .map((a) => ({ ...a, code: CODES[LANGUAGE.exec(a.title)?.[1][0].toLowerCase()] || "J" }));
if (list.length < 5000) throw new Error(`solo ${list.length} fichas: el sitio cambió o no respondió`);

const byId = new Map(list.map((a) => [a.id, a]));
const originals = list.filter((a) => a.code === "J");
const hand = new Map(BY_HAND);
for (const pair of BY_HAND) if (pair.some((id) => !byId.has(id))) throw new Error("ficha desaparecida: " + pair);

function originalOf(dub) {
  if (hand.has(dub.id)) return byId.get(hand.get(dub.id));
  const levels = [bare, plain, loose].map((as) => originals.filter((o) => as(o.title) === as(dub.title)));
  // Una serie doblada no es la OVA que se llama igual: manda el tipo, y sin él solo vale el nombre exacto.
  for (const level of levels) {
    const same = level.find((o) => o.type === dub.type);
    if (same) return same;
  }
  return levels[0][0] || levels[1][0];
}

const groups = new Map();
const alone = new Map();
for (const dub of list.filter((a) => a.code !== "J").sort((a, b) => a.id - b.id)) {
  const original = originalOf(dub);
  const key = original ? original.id : plain(dub.title) + dub.type;
  const target = original ? groups : alone;
  if (!target.has(key)) target.set(key, original ? [original] : []);
  // De un mismo idioma basta la primera ficha.
  if (!target.get(key).some((a) => a.code === dub.code)) target.get(key).push(dub);
}
// Sin versión japonesa, la latina hace de ficha principal.
for (const [key, dubs] of alone) if (dubs.length > 1) groups.set(key, dubs.sort((a, b) => "LCI".indexOf(a.code) - "LCI".indexOf(b.code)));

const SUFFIX = { L: "-latino", C: "-castellano", I: "-sub-ingles" };
const lines = [...groups.values()].map(([main, ...rest]) => [
  (main.code === "J" ? "" : main.code) + main.ref + (main.type === "Película" ? "*" : ""),
  ...rest.map((a) => a.code + a.id + (a.slug === main.slug + SUFFIX[a.code] ? "" : "/" + a.slug)),
].join(" "));

const source = readFileSync(PLUGIN, "utf8");
const row = /^const VERSIONS = .*$/m;
if (!row.test(source)) throw new Error("plugin.js no tiene la línea const VERSIONS");
writeFileSync(PLUGIN, source.replace(row, () => `const VERSIONS = ${JSON.stringify(lines.join("|"))};`));
console.log(`${list.length} fichas, ${groups.size} animes con varios idiomas, tabla de ${lines.join("|").length} caracteres`);
if (process.argv[3] === "--ver") console.log(lines.join("\n"));
