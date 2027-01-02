// Pruebas de plugin.js sin red: el sitio, sus servidores y Kino se simulan.
//   node --test test/plugin.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Cada carga es un motor nuevo de Kino: la memoria del plugin empieza vacía y solo queda el almacén.
const SOURCE = readFileSync(new URL("../plugin.js", import.meta.url), "utf8");
let loads = 0;
const load = () => import("data:text/javascript;charset=utf-8," + encodeURIComponent(`${SOURCE}\nexport { artQuery, animes, nameOf, keyOf };\n// ${loads++}`));

const BASE = "https://tyanime.net";
const MINUTE = 60 * 1000;
const kinoError = (code, message, extra) => Object.assign(new Error(message), { code, ...extra });

// `pages` relaciona cada dirección con su HTML, un número de estado o un error que se lanza.
function fakeKino(pages = {}, { storage = new Map(), tmdb, capture, idioma, progress, watched = [], saved = [], device = "phone", posted = [] } = {}) {
  const requests = [];
  globalThis.kino = {
    log() {},
    error: kinoError,
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    config: { get: (k) => (k === "idioma" ? idioma : undefined) },
    device, appVersion: "1.3.0",
    library: { watched: async () => watched, saved: async () => saved },
    notifications: { post: async (n) => void posted.push(n) },
    ...(progress ? { progress: { get: async (id) => progress.get(id) ?? null, set: async (p) => void progress.set(p.id, JSON.parse(JSON.stringify(p))), list: async () => [...progress.values()].reverse() } } : {}),
    storage: { get: (k) => storage.get(k) ?? null, set: (k, v) => void storage.set(k, v) },
    async fetch(url, { timeoutMs, body: sent } = {}) {
      requests.push({ url, timeoutMs, sent });
      const answer = typeof pages[url] === "function" ? pages[url](JSON.parse(sent)) : pages[url];
      if (answer === undefined) throw kinoError("network", "caido");
      if (answer instanceof Error) throw answer;
      const { status, body } = typeof answer === "object" ? answer : typeof answer === "number" ? { status: answer, body: "" } : { status: 200, body: answer };
      return { ok: status < 400, status, text: () => body, json: () => JSON.parse(body) };
    },
    browser: { capture: capture || (async () => { throw kinoError("browser_unavailable", "sin navegador"); }) },
    ...(tmdb ? { tmdb } : {}),
  };
  return { requests, storage };
}

const card = (id, slug, title, type) => `<article class="anime"><a href="${BASE}/anime/${id}/${slug}"><img src="${BASE}/covers/${id}.jpg">
  ${type ? `<span class="anime-type-peli">${type}</span>` : ""}<h3 class="title">${title}</h3></a></article>`;
const chapterCard = (id, slug, title, n) => `<article class="episode"><a href="${BASE}/episodio/9${id}/${slug}-${n}"><img src="${BASE}/covers/${id}.jpg">
  <h3 class="title">${title} - Episodio ${n}</h3></a></article>`;
const FRONT = `<section>Últimos Episodios ${chapterCard(10, "serie", "Serie", 7)}${chapterCard(20, "peli", "Peli", 1)}</section>
  <section>Últimos Animes ${card(20, "peli", "Peli", "Película")}${card(11, "otra", "Otra")}</section>`;
const animePage = (chapters) => `<h1 class="title">Ao no Hako</h1><span class="season">Temporada Otoño-2026 </span>
  <p class="genres"><span><a href=" ">Romance</a></span><span><a href=" ">Deportes</a></span><span><a href=" ">Latino-Español</a></span></p>
  <span class="year">Blue Box</span><span class="year">アオのハコ</span><p class="sinopsis">Una historia.</p>
  <ul class="episodes-list">${chapters.map((n) => `<li><a href="${BASE}/episodio/5${n}/ao-no-hako-${n}">x</a></li>`).join("")}</ul>`;
const directory = (query, page = 1) => `${BASE}/directorio?${query}&page=${page}`;

function age(storage, ms) {
  const kept = JSON.parse(storage.get("portada2"));
  storage.set("portada2", JSON.stringify({ ...kept, at: kept.at - ms }));
}

test("la portada se guarda y se reutiliza mientras es reciente", async () => {
  const { storage, requests } = fakeKino({ [BASE]: FRONT });
  const rows = await (await load()).home();
  assert.deepEqual(rows.map((r) => r.id), ["episodios", "animes"]);
  assert.deepEqual(await (await load()).home(), JSON.parse(JSON.stringify(rows)));
  // La portada, tres listas y la comprobación del único título agregado que no está entre los episodios.
  assert.equal(requests.length, 5);
  age(storage, 11 * MINUTE);
  await (await load()).home();
  assert.equal(requests.length, 10);
});

test("los destacados salen de los ultimos episodios, nunca de un anime sin capitulos", async () => {
  fakeKino({ [BASE]: FRONT });
  const { hero } = await (await load()).section();
  assert.equal(hero.title, "Serie");
  const plugin = await load();
  const { state } = await plugin.screenEvent({ name: "open" });
  for (const caps of [["immersive"], []]) {
    const drawn = JSON.stringify(await plugin.screen({ state, caps }));
    const stars = drawn.split('"labelText":"Ver ahora"').slice(1).map((s) => /"ref\\?":\\?"([^"\\]+)/.exec(s)[1]);
    assert.deepEqual(stars, ["10/serie", "pelicula/20/peli"]);
  }
  // Sin episodios no hay destacados, pero las filas siguen.
  fakeKino({ [BASE]: `<section>Últimos Animes ${card(11, "otra", "Otra")}</section>` });
  const bare = await (await load()).section();
  assert.equal(bare.hero, undefined);
  assert.deepEqual(bare.rows.map((r) => r.id), ["animes"]);
});

test("con el sitio caido, lento o irreconocible sale la ultima portada buena", async () => {
  const { storage } = fakeKino({ [BASE]: FRONT });
  await (await load()).home();
  age(storage, 24 * 60 * MINUTE);
  const saved = storage.get("portada2");
  for (const answer of [undefined, 503, kinoError("timeout", "lento"), "<h1>Mantenimiento</h1>"]) {
    fakeKino({ [BASE]: answer }, { storage });
    assert.equal((await (await load()).home()).length, 2);
    assert.equal(storage.get("portada2"), saved);
  }
});

test("sin copia guardada, cada fallo tiene su frase", async () => {
  const cases = [[undefined, /conexión a internet/], [503, /fuera de servicio/], [429, /demasiadas consultas/],
    [kinoError("timeout", "lento"), /tardando/], ["<h1>x</h1>", /No se pudo leer/]];
  for (const [answer, phrase] of cases) {
    fakeKino({ [BASE]: answer });
    await assert.rejects((await load()).home(), (e) => phrase.test(e.userMessage));
  }
});

test("una copia ilegible o un almacen lleno no impiden la portada", async () => {
  for (const broken of ["{roto", "null", "{}"]) {
    fakeKino({ [BASE]: FRONT }, { storage: new Map([["portada2", broken]]) });
    kino.storage.set = () => { throw kinoError("too_large", "lleno"); };
    assert.equal((await (await load()).home()).length, 2);
  }
});

test("las esperas caben en los limites de Kino", async () => {
  const { requests } = fakeKino();
  const plugin = await load();
  await assert.rejects(plugin.home());
  assert.ok(requests[0].timeoutMs + 4000 < 18000);
  requests.length = 0;
  await assert.rejects(plugin.search({ q: "naruto" }), (e) => /conexión/.test(e.userMessage));
  assert.ok(requests[0].timeoutMs < 15000);
});

test("la pantalla abre con la portada guardada y conserva su arte", async () => {
  const tmdb = async () => ({ results: [{ media_type: "tv", genre_ids: [16], backdrop_path: "/b.jpg", poster_path: "/p.jpg" }] });
  const device = { device: "phone", caps: ["immersive"] };
  const { storage } = fakeKino({ [BASE]: FRONT }, { tmdb });
  await (await load()).screenEvent({ name: "open" });
  age(storage, 24 * 60 * MINUTE);
  fakeKino({}, { storage });
  const plugin = await load();
  const { state } = await plugin.screenEvent({ name: "open" });
  assert.equal(state.failed, null);
  assert.match(JSON.stringify(await plugin.screen({ state, ...device })), /w780\/p\.jpg/);
});

test("la pantalla explica por que fallo", async () => {
  fakeKino({ [BASE]: 503 });
  const plugin = await load();
  const { state } = await plugin.screenEvent({ name: "open" });
  for (const caps of [["immersive"], []]) {
    assert.match(JSON.stringify(await plugin.screen({ state, caps })), /fuera de servicio/);
  }
});

test("una pelicula de un solo video es movie; las de varias partes siguen como serie", async () => {
  fakeKino({ [directory("type%5B%5D=Pel%C3%ADcula")]: card(20, "peli", "Peli", "Película") + card(5358, "cosmos", "Cosmos", "Película") + card(30, "ova", "Ova", "Ova") });
  const { items } = await (await load()).browse("peliculas");
  assert.deepEqual(items.map((i) => [i.kind, i.ref]), [["movie", "pelicula/20/peli"], ["series", "5358/cosmos"], ["series", "30/ova"]]);
});

test("una pelicula sale igual en las dos filas de la portada", async () => {
  fakeKino({ [BASE]: FRONT });
  const [chapters, animes] = await (await load()).home();
  assert.deepEqual([chapters.items[1].kind, chapters.items[1].ref], ["movie", animes.items[0].ref]);
  assert.equal(chapters.items[0].kind, "series");
});

test("la ficha trae generos, año y otros titulos", async () => {
  fakeKino({ [BASE + "/anime/12/ao-no-hako"]: animePage([2, 1]) });
  const plugin = await load();
  const { series, episodes } = await plugin.episodes("12/ao-no-hako");
  assert.deepEqual([series.title, series.year, series.genres], ["Ao no Hako", "2026", ["Romance", "Deportes"]]);
  assert.match(series.overview, /^Una historia\.\n\nTambién conocido como: Blue Box \/ アオのハコ$/);
  assert.deepEqual(episodes.map((e) => e.number), [1, 2]);
  assert.equal((await plugin.details("pelicula/12/ao-no-hako")).year, "2026");
  assert.equal(await plugin.details("12/ao-no-hako"), null);
});

test("una pelicula guardada como serie en versiones anteriores sigue abriendo", async () => {
  fakeKino({ [BASE + "/anime/20/peli"]: animePage([1]) });
  const plugin = await load();
  assert.equal((await plugin.episodes("20/peli")).episodes.length, 1);
});

test("los avisos de la ficha distinguen lo borrado de lo que no tiene capitulos", async () => {
  fakeKino({ [BASE + "/anime/1/a"]: 404, [BASE + "/anime/2/b"]: animePage([]) });
  const plugin = await load();
  await assert.rejects(plugin.episodes("1/a"), (e) => e.code === "not_found" && /ya no está/.test(e.userMessage));
  await assert.rejects(plugin.episodes("2/b"), (e) => /todavía no tiene capítulos/.test(e.userMessage));
  await assert.rejects(plugin.resolve("pelicula/2/b"), (e) => /todavía no tiene video/.test(e.userMessage));
});

const player = (...embeds) => `<script>var videos = ${JSON.stringify(embeds.map((e, i) => ["op" + i, e]))};</script>`;
const wrapper = (url) => `<script>location.href = '${url}'</script>`;
const withVideo = (url) => ({
  [BASE + "/anime/20/peli"]: animePage([1]), [BASE + "/episodio/51/ao-no-hako-1"]: player("https://w/1"), "https://w/1": wrapper(url),
});

test("una pelicula se reproduce con su unico capitulo y deja las copias listas", async () => {
  const url = "https://playnixes.com/e/x";
  const capture = async () => ({ finalUrl: url, media: [{ url: "https://cdn.x/v.m3u8", headers: {} }] });
  fakeKino({ ...withVideo(url), [url]: "ok" }, { capture });
  const plugin = await load();
  assert.equal((await plugin.resolve("pelicula/20/peli")).url, "https://cdn.x/v.m3u8");
  assert.equal((await plugin.resolve("51/ao-no-hako-1")).url, "https://cdn.x/v.m3u8");
  for (const copy of ["|", "||", "|L|"]) assert.equal((await plugin.resolve("51/ao-no-hako-1@20" + copy + url)).url, "https://cdn.x/v.m3u8");
});

test("cuando no hay video el aviso dice el motivo", async () => {
  const playnixes = "https://playnixes.com/e/x";
  const cases = [
    [withVideo("https://otro.com/x"), /no puede reproducir/], [{ ...withVideo(playnixes), "https://w/1": 500 }, /no respondieron/],
    [{ ...withVideo(playnixes), [playnixes]: 404 }, /borrado/],
    [{ [BASE + "/episodio/51/ao-no-hako-1"]: { status: 500, body: "Attempt to read property player_url on null" } }, /todavía no tiene el video de este capítulo/],
    [{ [BASE + "/episodio/51/ao-no-hako-1"]: 500 }, /fuera de servicio/], [{ ...withVideo(playnixes), [playnixes]: "ok" }, /navegador oculto/],
  ];
  for (const [pages, phrase] of cases) {
    fakeKino(pages);
    await assert.rejects((await load()).resolve("51/ao-no-hako-1"), (e) => phrase.test(e.userMessage));
  }
});

test("artQuery quita el idioma y la temporada", async () => {
  fakeKino();
  const { artQuery } = await load();
  const cases = {
    "Sailor Moon ( Latino )": "Sailor Moon", "Sailor Moon Crystal ( Latino)": "Sailor Moon Crystal", "One Piece (Latino)": "One Piece",
    "Golden Boy Castellano": "Golden Boy", "Haikyuu!! Second Season Castellano": "Haikyuu!!", "Ranma  2024 3rd Season Latino": "Ranma  2024",
    "Beastars Final Season Part 2 Latino": "Beastars", "YAT La Patrulla Espacial S2 Castellano": "YAT La Patrulla Espacial",
    "Latino": "Latino", "Season 2": "Season 2", "Ponyo": "Ponyo",
  };
  for (const [title, name] of Object.entries(cases)) assert.equal(artQuery(title), name);
});

test("el buscador ordena por parecido y sigue si falla una de las consultas", async () => {
  fakeKino({ [directory("q=ao%20no%20hako")]: card(1, "x", "Otro Ao no Hako") + card(2, "y", "Ao no Hako") });
  const items = await (await load()).search({ q: "ao no hako", altTitles: ["Blue Box"] });
  assert.deepEqual(items.map((i) => i.id), ["2", "1"]);
});

test("el buscador prueba con el nombre original cuando el sitio no conoce el escrito", async () => {
  const asked = [];
  const tmdb = async (path, { query }) => {
    asked.push(query);
    return { results: [
      { media_type: "movie", genre_ids: [28], original_language: "ja", original_title: "Actores" },
      { media_type: "tv", genre_ids: [16], original_language: "en", original_name: "Cartoon" },
      { media_type: "tv", genre_ids: [16], original_language: "ja", original_name: "進撃の巨人" },
    ] };
  };
  const titan = card(5, "shingeki", "Shingeki no Kyojin");
  const { requests } = fakeKino({
    [directory("q=ataque%20a%20los%20titanes")]: "", [directory("q=" + encodeURIComponent("進撃の巨人"))]: titan,
    [directory("q=serie%20latino%20cap%C3%ADtulo%203")]: "", [directory("q=serie")]: card(6, "serie", "Serie"),
    [directory("q=86")]: card(7, "86", "86"),
  }, { tmdb });
  const plugin = await load();
  assert.deepEqual((await plugin.search({ q: "ataque a los titanes" })).map((i) => i.id), ["5"]);
  assert.equal(requests.length, 2);
  assert.deepEqual((await plugin.search({ q: "serie latino capítulo 3" })).map((i) => i.id), ["6"]);
  assert.deepEqual((await plugin.search({ q: "86" })).map((i) => i.id), ["7"]);
  assert.deepEqual(asked, ["ataque a los titanes"]);
  // Sin TMDB, o si falla, la búsqueda queda vacía pero no da error.
  kino.tmdb = async () => { throw kinoError("network", "caido"); };
  assert.deepEqual(await plugin.search({ q: "ataque a los titanes" }), []);
});

test("desde la ficha de Kino, la serie y sus temporadas llevan el número de TMDB para que no las descarte", async () => {
  const series = (...titles) => titles.map((t, i) => card(i + 1, "s" + i, t)).join("");
  const marked = async (html, query) => {
    fakeKino({ [directory("q=ficha")]: html });
    return (await (await load()).search({ q: "ficha", ...query })).filter((i) => i.ids?.tmdb === 77).map((i) => i.title).sort();
  };
  const query = { type: "series", tmdbId: 77 };
  assert.deepEqual(await marked(series("Sousou no Frieren 2nd Season", "Sousou no Frieren"), query), ["Sousou no Frieren", "Sousou no Frieren 2nd Season"]);
  assert.deepEqual(await marked(series("Boku no Hero ONA", "Vigilante Boku no Hero", "Boku no Hero 4th Season", "Boku no Hero Final Season"), query),
    ["Boku no Hero 4th Season", "Boku no Hero Final Season"]);
  assert.deepEqual(await marked(series("Kimetsu no Yaiba Yuukaku-hen", "Kimetsu no Yaiba", "Kimetsu no Yaiba: Kyoudai no Kizuna"), query),
    ["Kimetsu no Yaiba", "Kimetsu no Yaiba Yuukaku-hen"]);
  // Lo que se llama como lo pedido manda sobre lo más repetido.
  assert.deepEqual(await marked(series("Otra", "Otra 2", "Ficha"), query), ["Ficha"]);
  // Una serie no responde por una película, y sin número de Kino no se pone ninguno.
  assert.deepEqual(await marked(series("Sousou no Frieren"), { type: "movie", tmdbId: 77 }), []);
  assert.deepEqual(await marked(series("Sousou no Frieren"), {}), []);
});

// ---------- idiomas ----------
test("la tabla de idiomas no repite fichas y enlaza las que cambian de nombre", async () => {
  fakeKino();
  const { animes, nameOf } = await load();
  const groups = new Set(animes.values());
  assert.ok(groups.size > 350);
  assert.equal([...groups].reduce((n, g) => n + g.versions.length, 0), animes.size);
  for (const g of groups) assert.equal(new Set(g.versions.map((v) => v.code)).size, g.versions.length);
  assert.deepEqual(animes.get(2546).versions.map((v) => v.slug), ["2037/naruto", "2546/naruto-latino"]);
  assert.equal(animes.get(3209).versions[0].slug, "2098/sen-to-chihiro-no-kamikakushi");
  const names = { "Sailor Moon ( Latino )": "Sailor Moon", "Inuyasha ( Semi-Latino )": "Inuyasha", "Black Jack (TV) - Latino": "Black Jack (TV)", "Naruto": "Naruto", "Latino": "Latino" };
  for (const [title, name] of Object.entries(names)) assert.equal(nameOf(title), name);
});

const NARUTO = { [BASE + "/anime/2037/naruto"]: animePage([1, 2]), [BASE + "/anime/2546/naruto-latino"]: animePage([1]) };

test("una serie en varios idiomas es una sola tarjeta en el buscador", async () => {
  fakeKino({ [directory("q=naruto")]: card(2546, "naruto-latino", "Naruto latino") + card(2037, "naruto", "Naruto") });
  const items = await (await load()).search({ q: "naruto" });
  assert.deepEqual(items.map((i) => [i.id, i.ref, i.title, i.badges]), [["2037", "2037/naruto", "Naruto", ["Latino"]]]);
  // Con otro idioma preferido, la misma tarjeta abre esa versión y lleva su id.
  for (const [idioma, id] of [["latino", "2546"], ["castellano", "2546"], ["raro", "2037"]]) {
    kino.config.get = () => idioma;
    assert.equal((await (await load()).search({ q: "naruto" }))[0].id, id);
  }
});

// Los idiomas se eligen en el botón «Idioma» del reproductor: [{ ref, id, title, current }].
async function languagesIn(plugin, chapter) {
  const { root } = await plugin.panel({ kind: "episode", ref: chapter, features: ["screen"] });
  return (root?.children || []).map(({ title, onTap }) => ({ title, current: !onTap, id: onTap?.go.title.id, ref: onTap?.go.title.ref }));
}

test("los idiomas se eligen al reproducir y no se cuentan como temporadas", async () => {
  for (const [ref, id] of [["2037/naruto", "2037"], ["2546/naruto-latino", "2546"]]) {
    fakeKino(NARUTO, { idioma: "latino" });
    const plugin = await load();
    const { seasons, episodes, series } = await plugin.episodes(ref);
    assert.equal(seasons, undefined);
    assert.match(series.overview, id === "2037" ? /^Idioma: japonés\. También en español latino: .*«Idioma»/ : /^Idioma: español latino\. También en japonés: /);
    assert.deepEqual((await languagesIn(plugin, episodes[0].ref)).map((v) => [v.title, v.current]), [["Japonés (sub.)", id === "2037"], ["Español latino", id === "2546"]]);
    assert.equal(episodes[0].ref, "51/ao-no-hako-1@" + id);
  }
  fakeKino({ [BASE + "/anime/99002/unico"]: animePage([1]) });
  assert.equal((await (await load()).episodes("99002/unico")).seasons, undefined);
});

test("al cambiar el idioma preferido la portada guardada se arma otra vez", async () => {
  const pages = { [BASE]: `<section>Últimos Animes ${card(2037, "naruto", "Naruto")}</section>` };
  const { storage } = fakeKino(pages);
  assert.equal((await (await load()).home())[0].items[0].id, "2037");
  fakeKino(pages, { storage, idioma: "latino" });
  assert.equal((await (await load()).home())[0].items[0].ref, "2546/naruto-latino");
});

test("la pestaña en español abre el doblaje aunque se prefiera el japones", async () => {
  fakeKino({ ...NARUTO, [directory("genero%5B%5D=Latino-Espa%C3%B1ol")]: card(2546, "naruto-latino", "Naruto latino") });
  const plugin = await load();
  const [item] = (await plugin.browse("espanol")).items;
  assert.deepEqual([item.id, item.title], ["2546", "Naruto"]);
  assert.match((await plugin.episodes(item.ref)).episodes[0].ref, /@2546$/);
});

test("los filtros de lista y genero se combinan y lo desconocido se rechaza", async () => {
  const { requests } = fakeKino({ [directory("type%5B%5D=Pel%C3%ADcula&genero%5B%5D=Acci%C3%B3n", 2)]: card(20, "peli", "Peli", "Película") });
  const plugin = await load();
  assert.equal((await plugin.browse("peliculas:accion", "2")).items.length, 1);
  assert.equal(requests.length, 1);
  for (const ref of ["nada", "peliculas:nada", "genero-nada"]) await assert.rejects(plugin.browse(ref), (e) => e.code === "not_found");
  for (const { ref } of await plugin.categories()) await assert.rejects(plugin.browse(ref), (e) => /conexión|consultas/.test(e.userMessage));
});

test("una pelicula ofrece los demas idiomas como copias, sin su calidad", async () => {
  const embeds = { 2098: "https://playnixes.com/e/jp", 3209: "https://playnixes.com/e/es" };
  const pages = {};
  for (const [id, slug] of [[2098, "sen-to-chihiro-no-kamikakushi"], [3209, "el-viaje-de-chihiro-latino"]]) {
    pages[`${BASE}/anime/${id}/${slug}`] = `<ul class="episodes-list"><a href="${BASE}/episodio/7${id}/x-1">x</a></ul>`;
    pages[`${BASE}/episodio/7${id}/x-1`] = player("https://w/" + id);
    pages["https://w/" + id] = wrapper(embeds[id]);
    pages[embeds[id]] = "ok";
  }
  const capture = async (url) => ({ finalUrl: url, media: [{ url: "https://cdn.x/" + url.split("/").pop() + ".m3u8", headers: {} }] });
  const JAPANESE = "pelicula/2098/sen-to-chihiro-no-kamikakushi";
  const play = async (idioma, ref = JAPANESE) => {
    fakeKino(pages, { capture, idioma });
    const plugin = await load();
    const stream = await plugin.resolve(ref);
    return { url: stream.url, label: stream.label, copies: stream.alternatives.map((c) => c.label), again: stream.alternatives[0] && (await plugin.resolve(stream.alternatives[0].ref)).label };
  };
  assert.deepEqual(await play(), { url: "https://cdn.x/jp.m3u8", label: "Japonés · Playnixes", copies: ["Latino · Playnixes"], again: "Latino · Playnixes" });
  assert.equal((await play(undefined, "pelicula/3209/el-viaje-de-chihiro-latino")).url, "https://cdn.x/es.m3u8");
  // Sin video en el idioma pedido se avisa cuál hay, y solo al volver a tocar se reproduce.
  pages[embeds[2098]] = 404;
  const { storage } = fakeKino(pages, { capture });
  await assert.rejects((await load()).resolve(JAPANESE), (e) => e.userMessage === "Esta película no tiene video disponible en japonés. Vuelve a tocar Reproducir para verla en español latino." && e.userMessage.length <= 160);
  fakeKino(pages, { capture, storage });
  const again = await (await load()).resolve(JAPANESE);
  assert.deepEqual([again.url, again.label], ["https://cdn.x/es.m3u8", "Latino · Playnixes"]);
  // El permiso vale para ese título y por un rato.
  storage.set("otroidioma", JSON.stringify({ ...JSON.parse(storage.get("otroidioma")), at: Date.now() - 7 * 60 * MINUTE }));
  await assert.rejects((await load()).resolve(JAPANESE), (e) => /Vuelve a tocar/.test(e.userMessage));
});

test("un doblaje sin video no se anuncia ni se abre de primero", async () => {
  const LATIN = card(6448, "bishoujo-senshi-sailor-moon-r-the-movie-latino", "Bishoujo Senshi Sailor Moon R: The Movie Latino", "Película");
  fakeKino({ [directory("q=sailor")]: LATIN, [directory("genero%5B%5D=Latino-Espa%C3%B1ol")]: LATIN + card(2546, "naruto-latino", "Naruto latino") });
  const plugin = await load();
  assert.deepEqual((await plugin.search({ q: "sailor" }))[0].badges, ["Película", "Inglés"]);
  assert.deepEqual((await plugin.browse("espanol")).items.map((i) => i.id), ["2546"]);
});

test("la ficha de una pelicula dice en que idioma suena si falta el suyo, y se reproduce a la primera", async () => {
  // El castellano de Damnation no tiene video y el japonés sí.
  const capture = async (url) => ({ finalUrl: url, media: [{ url: "https://cdn.x/c.m3u8", headers: {} }] });
  const damnation = "5048/resident-evil-damnation-castellano";
  fakeKino({}, {});
  const [main] = (await load()).animes.get(5048).versions;
  const japanese = "playnixes.com/e/jp";
  fakeKino({
    [`${BASE}/anime/${damnation}`]: animePage([]), [`${BASE}/anime/${main.slug}`]: animePage([1]),
    [BASE + "/episodio/51/ao-no-hako-1"]: player("https://w/1"), "https://w/1": wrapper("https://" + japanese), ["https://" + japanese]: "ok",
  }, { capture });
  const plugin = await load();
  const { overview } = await plugin.details("pelicula/" + damnation);
  assert.match(overview, /^Se reproduce en japonés: no hay video en español castellano\.\n\nUna historia\./);
  assert.equal((await plugin.resolve("pelicula/" + damnation)).label, "Japonés · Playnixes");
  fakeKino({ [`${BASE}/anime/3344/ponyo-latino`]: animePage([1]) });
  const ponyo = (await load());
  const others = ponyo.animes.get(3344)?.versions.filter((v) => v.id !== 3344) || [];
  const phrase = others.length ? /^Se reproduce en / : /^Todavía no hay video en español latino/;
  assert.match((await ponyo.details("pelicula/3344/ponyo-latino")).overview, phrase);
});

test("una serie doblada sin capitulos abre otro idioma y lo dice", async () => {
  fakeKino({ ...NARUTO, [BASE + "/anime/2546/naruto-latino"]: animePage([]) });
  const { series, episodes, seasons } = await (await load()).episodes("2546/naruto-latino");
  assert.equal(episodes[0].ref, "51/ao-no-hako-1@2037");
  assert.match(series.overview, /^Todavía no hay capítulos en español latino: se muestran en japonés\./);
  assert.equal(seasons, undefined);
});

test("lo agregado sin capitulos no sale en la portada", async () => {
  fakeKino({ [BASE]: FRONT, [BASE + "/anime/11/otra"]: animePage([]) });
  const rows = await (await load()).home();
  assert.deepEqual(rows.find((r) => r.id === "animes").items.map((i) => i.id), ["20"]);
});

// ---------- pantallas ----------
const HERO = async () => ({ results: [{ media_type: "tv", genre_ids: [16], backdrop_path: "/b.jpg", poster_path: "/p.jpg", overview: "Sinopsis." }] });
const LISTED = { [BASE]: FRONT, [directory("genero%5B%5D=Latino-Espa%C3%B1ol")]: card(2546, "naruto-latino", "Naruto latino"), [directory("status=En%20emisi%C3%B3n")]: card(10, "serie", "Serie") + card(99, "nueva", "Nueva") };
const PHONE = { device: "phone", caps: ["immersive", "lifecycle"] };
const TV = { device: "tv", caps: ["immersive", "focusDetails", "lifecycle"] };

test("cada pestaña carga lo suyo y no muestra titulos que aun no tienen video", async () => {
  // La ficha 99 existe pero está vacía; la de "serie" no responde y se da por buena.
  const { requests } = fakeKino({ ...LISTED, ...NARUTO, [BASE + "/anime/99/nueva"]: animePage([]) }, { tmdb: HERO });
  const plugin = await load();
  for (const [tab, shown] of [["espanol", /2546\/naruto-latino/], ["emision", /"key":"portada-10"/]]) {
    const { state } = await plugin.screenEvent({ name: "tab", arg: tab, state: {}, ...PHONE });
    assert.deepEqual(state, { tab, failed: null });
    const drawn = JSON.stringify(await plugin.screen({ state, ...PHONE }));
    assert.match(drawn, shown);
    assert.ok(!drawn.includes("99/nueva"));
  }
  assert.match((await plugin.screenEvent({ name: "tab", arg: "peliculas", state: {}, ...PHONE })).state.failed, /conexión/);
  // Lista, comprobación y arte, una tras otra, caben en los 20 s de Kino.
  const longest = (match) => Math.max(...requests.filter((r) => match.test(r.url)).map((r) => r.timeoutMs));
  assert.ok(longest(/directorio/) + longest(/\/(anime|pelicula)\//) + 3000 < 18000);
});

test("en la TV el foco empieza en la primera tarjeta y cada una lleva su fondo", async () => {
  fakeKino(LISTED, { tmdb: HERO });
  const plugin = await load();
  const { state, focus } = await plugin.screenEvent({ name: "open", state: {}, ...TV });
  assert.equal(focus, "inicio-episodios-10");
  const drawn = JSON.stringify(await plugin.screen({ state, ...TV }));
  assert.ok(drawn.includes(`"key":"${focus}"`));
  assert.match(drawn, /"focusData":\{"backdrop":"https:\/\/image\.tmdb\.org\/t\/p\/w1280\/b\.jpg"/);
});

test("TMDB no recibe mas consultas de las que Kino admite", async () => {
  let asked = 0;
  const many = Array.from({ length: 40 }, (_, i) => card(1000 + i, "a" + i, "Anime " + i)).join("");
  fakeKino({ [BASE]: `<section>Últimos Animes ${many}</section>` , [directory("status=En%20emisi%C3%B3n")]: many.replaceAll("Anime ", "Otro ") }, { tmdb: async () => { asked++; return HERO(); } });
  const plugin = await load();
  await plugin.screenEvent({ name: "open", state: {}, ...PHONE });
  await plugin.screenEvent({ name: "tab", arg: "emision", state: {}, ...PHONE });
  assert.ok(asked > 0 && asked < 20, String(asked));
});

test("las secciones del Inicio y el widget salen de la portada", async () => {
  const { requests } = fakeKino(LISTED, { tmdb: HERO });
  const plugin = await load();
  for (const id of ["episodios", "espanol", "emision", "portada"]) assert.ok((await plugin.homeSection({ id, tab: "anime" }))?.root, id);
  assert.equal(await plugin.homeSection({ id: "peliculas", tab: "anime" }), null);
  assert.ok(Math.max(...requests.map((r) => r.timeoutMs)) + 2000 < 8000);
  const { title, items } = await plugin.widget();
  assert.deepEqual([title, items[0].subtitle, items[0].backdrop], ["Últimos episodios", "Episodio 7", "https://image.tmdb.org/t/p/w1280/b.jpg"]);
});

// ---------- seguir viendo ----------
const CHAPTER = "https://playnixes.com/e/x";
const PLAYED = {
  ...NARUTO, [BASE + "/episodio/51/ao-no-hako-1"]: `<h1 class="anime-title text-center">Naruto - Episodio 1</h1><a href="${BASE}/anime/2037/naruto">x</a>` + player("https://w/1"),
  "https://w/1": wrapper(CHAPTER), [CHAPTER]: "ok",
};
const captureX = async () => ({ finalUrl: CHAPTER, media: [{ url: "https://cdn.x/v.m3u8", headers: {} }] });
async function shelf(plugin) {
  const { state } = await plugin.screenEvent({ name: "open", state: {}, ...PHONE });
  const drawn = JSON.stringify(await plugin.screen({ state, ...PHONE }));
  return drawn.includes("Seguir viendo") ? drawn : "";
}

test("seguir viendo muestra lo que se vio, no lo que solo se descargo o comprobo", async () => {
  const progress = new Map();
  const pages = { ...PLAYED, [BASE]: FRONT };
  fakeKino(pages, { capture: captureX, progress });
  let plugin = await load();
  await plugin.resolve("51/ao-no-hako-1@2037");
  assert.equal(progress.get("2037").resume.wait, true);
  assert.equal(await shelf(plugin), "");
  // El historial de Kino confirma que se vio y dice por dónde va.
  fakeKino(pages, { progress, watched: [{ kind: "series", title: "Naruto", episode: 1, progress: 0.5, watchedAtMs: 0 }] });
  assert.match(await shelf(await load()), /"text":"Ep. 1"/);
  // También lo confirma el reproductor, con el ref tal como lo manda Kino en el celular.
  fakeKino(pages, { progress });
  plugin = await load();
  const ref = "plg1:nakama:" + Buffer.from(JSON.stringify({ r: "51/ao-no-hako-1@2037" })).toString("base64url");
  await plugin.playerEvent({ type: "paused" }, { ref, kind: "episode", title: "Naruto", positionMs: 6e5, durationMs: 12e5 });
  assert.match(await shelf(plugin), /"Ep\. 1 · 10 min"/);
  // Al terminar pasa al siguiente, y con el último sale de la fila.
  await plugin.playerEvent({ type: "ended" }, { ref: "51/ao-no-hako-1@2037", kind: "episode" });
  assert.match(await shelf(plugin), /Sigue: ep\. 2/);
  await plugin.playerEvent({ type: "ended" }, { ref: "52/ao-no-hako-2@2037", kind: "episode" });
  assert.equal(await shelf(plugin), "");
});

test("un fallo al anotar no impide reproducir", async () => {
  fakeKino(PLAYED, { capture: captureX, progress: new Map() });
  kino.progress.get = async () => { throw kinoError("not_allowed", "no"); };
  assert.equal((await (await load()).resolve("51/ao-no-hako-1@2037")).url, "https://cdn.x/v.m3u8");
});

// ---------- avisos ----------
const newest = (n) => ({ [BASE]: `<section>Últimos Episodios ${chapterCard(10, "serie", "Serie", n)}${chapterCard(20, "peli", "Peli", 1)}</section>` });
const place = (episode, extra) => new Map([["10", { id: "10", title: "Serie", done: true, fraction: 1, resume: { ref: "10/serie", episode, ...extra } }]]);

test("avisa una sola vez de cada episodio nuevo de lo que se ve o se guarda", async () => {
  const posted = [];
  const storage = new Map();
  const run = async (n, options) => {
    fakeKino(newest(n), { storage, posted, device: "tv", ...options });
    await (await load()).job({ id: "capitulos" });
    return posted.length;
  };
  assert.equal(await run(7, { progress: place(6) }), 1);
  assert.match(posted[0].text, /episodio 7/);
  assert.equal(await run(7, { progress: place(6) }), 1);
  assert.equal(await run(8, { progress: place(8) }), 1);
  assert.equal(await run(9, { progress: new Map(), saved: [{ title: "SERIE" }] }), 2);
  assert.equal(await run(10, { progress: new Map() }), 2);
  const { dialog } = await (await load()).screenEvent({ name: "open", state: {}, route: posted[0].go.screen, ...PHONE });
  assert.equal((await (await load()).screenEvent({ name: "serie", arg: dialog.buttons[0].arg })).go.title.ref, "10/serie");
});

test("quien va atrasado no recibe avisos viejos, y en el celular avisa Kino", async () => {
  const posted = [];
  for (const [progress, device] of [[place(3), "tv"], [place(6), "phone"]]) {
    fakeKino(newest(7), { posted, progress, device });
    await (await load()).job({ id: "capitulos" });
  }
  fakeKino({}, { posted, progress: place(6), device: "tv" });
  await (await load()).job({ id: "capitulos" });
  assert.equal(posted.length, 0);
});

test("si TMDB no responde la pantalla abre igual, sin pasarse de su espera", async () => {
  fakeKino({ [BASE]: FRONT }, { tmdb: () => new Promise(() => {}) });
  const started = Date.now();
  const { state } = await (await load()).screenEvent({ name: "open", state: {}, ...PHONE });
  assert.equal(state.failed, null);
  assert.ok(Date.now() - started < 4000);
});

// ---------- doblaje al inglés ----------
const EN = "https://anikoto.cz";
const enCard = (tip, jp, en, { dub = true, type = "TV" } = {}) => `<div class="ani poster tip" data-tip="${tip}"><a href="#">
  ${dub ? '<span class="ep-status dub"><span> 2</span></span>' : ""}<div class="right">${type}</div></a><a class="name d-title" data-jp="${jp}">${en}</a></div>`;
const enSearch = (words) => `${EN}/filter?keyword=${encodeURIComponent(words)}`;
const enLink = (n, dub, ids) => `<a href="#" data-id="1" data-num="${n}" data-dub="${dub}" data-ids="${ids}">`;
const EMBED = "https://megaplay.buzz/stream/s-2/9/dub";
const ENGLISH = {
  [enSearch("naruto")]: enCard(8, "Naruto: Shippuuden", "Naruto Shippuden") + enCard(7, "Naruto", "Naruto"),
  [`${EN}/ajax/episode/list/7`]: JSON.stringify({ result: enLink(2, 0, "x2") + enLink(1, 1, "x=1") }),
  [`${EN}/ajax/server/list?servers=x%3D1`]: JSON.stringify({ result: '<div data-type="sub"><li data-link-id="malo"></li></div><div data-type="dub"><li data-link-id="a"></li></div>' }),
  [`${EN}/ajax/server?get=a`]: JSON.stringify({ result: { url: EMBED, skip_data: { intro: [31, 111], outro: [1376, 1447] } } }),
  [EMBED]: '<div data-id="55">',
  "https://megaplay.buzz/stream/getSources?id=55": JSON.stringify({ tracks: [{ file: "https://s.test/en.vtt", label: "English", kind: "captions" },
    { file: "https://s.test/es.vtt", label: "Spanish (Latin America)", kind: "captions" }, { file: "https://s.test/t.vtt", kind: "thumbnails" }] }),
};
const playEnglish = async () => ({ media: [{ url: "https://v.test/lista", mime: "application/vnd.apple.mpegurl", headers: { Referer: "r" } }], finalUrl: EMBED, subtitles: [] });

test("la ficha ofrece el ingles, con los mismos datos y solo los capitulos doblados", async () => {
  fakeKino({ ...NARUTO, ...ENGLISH });
  const plugin = await load();
  const { episodes } = await plugin.episodes("2546/naruto-latino");
  const languages = await languagesIn(plugin, episodes[0].ref);
  const english = languages.at(-1);
  assert.deepEqual([english.id, english.ref, english.title], ["2037-en", "en:7:2037/naruto", "Inglés"]);
  const opened = await plugin.episodes(english.ref);
  assert.deepEqual(opened.episodes.map((e) => e.ref), ["en:7:2037/naruto:1"]);
  assert.deepEqual((await languagesIn(plugin, opened.episodes[0].ref)).map((v) => [v.title, v.current]), languages.map((v) => [v.title, v.title === "Inglés"]));
});

test("sin doblaje, con nombres repetidos o con el sitio caido no se ofrece ingles", async () => {
  const same = enCard(1, "Naruto", "Naruto") + enCard(2, "Naruto", "Naruto");
  for (const answer of [enCard(7, "Naruto", "Naruto", { dub: false }), same, enCard(8, "Naruto Shippuuden", "x"), "", 503, undefined]) {
    fakeKino({ ...NARUTO, [enSearch("naruto")]: answer });
    assert.equal((await languagesIn(await load(), "51/ao-no-hako-1@2037")).length, 2);
  }
  // Una película con el mismo nombre no estorba a la serie.
  fakeKino({ ...NARUTO, [enSearch("naruto")]: enCard(1, "Naruto", "Naruto", { type: "MOVIE" }) + enCard(7, "Naruto", "Naruto") });
  assert.equal((await languagesIn(await load(), "51/ao-no-hako-1@2037")).at(-1).ref, "en:7:2037/naruto");
});

test("el ingles se reproduce con subtitulos en español primero y se anota aparte", async () => {
  const progress = new Map();
  fakeKino({ ...NARUTO, ...ENGLISH }, { capture: playEnglish, progress });
  const plugin = await load();
  await plugin.episodes("2037/naruto");
  const stream = await plugin.resolve("en:7:2037/naruto:1");
  assert.equal(stream.url, "https://v.test/lista");
  assert.equal(stream.label, "Inglés · MegaPlay");
  assert.deepEqual(stream.subtitles.map((s) => s.lang), ["es", "en"]);
  assert.deepEqual(stream.skip, { openingStartMs: 31000, openingEndMs: 111000, endingStartMs: 1376000 });
  const kept = progress.get("2037-en");
  assert.deepEqual([kept.title, kept.resume.ref, kept.resume.episode], ["Naruto", "en:7:2037/naruto", 1]);
  await plugin.playerEvent({ type: "paused" }, { kind: "episode", ref: "en:7:2037/naruto:1", positionMs: 60000, durationMs: 1200000 });
  assert.equal(progress.get("2037-en").fraction, 0.05);
});

test("si el ingles falla lo dice con una frase clara", async () => {
  fakeKino({ ...NARUTO, ...ENGLISH });
  await assert.rejects((await load()).resolve("en:7:2037/naruto:1"), (e) => /navegador oculto/.test(e.userMessage));
  fakeKino({ ...NARUTO });
  await assert.rejects((await load()).episodes("en:7:2037/naruto"), (e) => /versión en inglés/.test(e.userMessage));
});

const LOST = { status: 500, body: "Attempt to read property player_url on null" };
test("un capitulo sin video suena en otro idioma, la lista lo dice y se anota en seguir viendo", async () => {
  const progress = new Map();
  const pages = { ...NARUTO, ...ENGLISH, [BASE]: FRONT, [BASE + "/episodio/51/ao-no-hako-1"]: LOST };
  const { storage } = fakeKino(pages, { capture: playEnglish, progress });
  let plugin = await load();
  // Sin otra versión en el sitio queda el doblaje al inglés, pero antes se pregunta.
  await assert.rejects(plugin.resolve("51/ao-no-hako-1@2037"), (e) => e.userMessage === "Este episodio no tiene video en japonés. Vuelve atrás y tócalo otra vez para verlo en inglés con subtítulos en español.");
  assert.equal(progress.size, 0);
  const stream = await plugin.resolve("51/ao-no-hako-1@2037");
  assert.equal(stream.label, "Inglés · MegaPlay");
  const { episodes: marked, series } = await plugin.episodes("2037/naruto");
  assert.match(series.overview, /^Idioma: japonés\. También en .*\n\nEl episodio 1 no tiene video en japonés: se reproduce en /);
  assert.match(marked[0].title, /^Episodio 1 \(en (inglés|español latino)\)$/);
  assert.match(marked[0].overview, /^No hay video en japonés: se reproduce en /);
  assert.equal(marked[1].title, "Episodio 2");
  assert.deepEqual([progress.get("2037").title, progress.get("2037").resume.episode], ["Ao no Hako", 1]);
  await plugin.playerEvent({ type: "paused" }, { ref: "51/ao-no-hako-1@2037", kind: "episode", positionMs: 6e5, durationMs: 12e5 });
  assert.match(await shelf(plugin), /Ep\. 1 · 10 min/);
  // Cuando el sitio lo sube, deja de estar marcado.
  fakeKino({ ...pages, ...PLAYED }, { capture: captureX, storage, progress });
  plugin = await load();
  await plugin.resolve("51/ao-no-hako-1@2037");
  assert.equal((await plugin.episodes("2037/naruto")).episodes[0].title, "Episodio 1");
  // Con el sitio caído el video sí existe: no se cambia de idioma.
  fakeKino({ ...pages, [BASE + "/episodio/51/ao-no-hako-1"]: 503 }, { capture: playEnglish });
  await assert.rejects((await load()).resolve("51/ao-no-hako-1@2037"), (e) => /fuera de servicio/.test(e.userMessage));
  // Y sin ninguna otra copia se dice que falta.
  fakeKino({ [BASE + "/episodio/51/ao-no-hako-1"]: LOST });
  await assert.rejects((await load()).resolve("51/ao-no-hako-1@2037"), (e) => /todavía no tiene el video/.test(e.userMessage));
});

test("una pelicula que suena en la copia inglesa lo avisa y sale en seguir viendo", async () => {
  const ref = "pelicula/6449/bishoujo-senshi-sailor-moon-r-the-movie";
  const progress = new Map();
  const storage = new Map([["arte", JSON.stringify([["Bishoujo Senshi Sailor Moon R The Movie", { wide: "https://image.tmdb.org/b.jpg", tall: "x", text: "De TMDB." }]])]]);
  fakeKino({ ...ENGLISH, [BASE]: FRONT,
    [directory("type%5B%5D=Pel%C3%ADcula")]: card(6449, ref.split("/")[2], "Bishoujo Senshi Sailor Moon R The Movie", "Película"),
    [`${BASE}/anime/${ref.slice(9)}`]: animePage([1]), [BASE + "/episodio/51/ao-no-hako-1"]: LOST,
    [enSearch("bishoujo senshi sailor moon r the movie")]: enCard(7, "Bishoujo Senshi Sailor Moon R The Movie", "Sailor Moon R", { type: "MOVIE" }) },
  { capture: playEnglish, progress, storage });
  const plugin = await load();
  // La tarjeta ya lo dice: su sinopsis tapa la de la ficha.
  const item = (await plugin.home()).flatMap((r) => r.items).find((i) => i.id === "6449");
  assert.deepEqual([item.backdrop, item.overview, item.badges], ["https://image.tmdb.org/b.jpg", "Se reproduce en inglés: no hay video en japonés. De TMDB.", ["Película", "Inglés"]]);
  assert.match((await plugin.details(ref)).overview, /^Se reproduce en inglés: no hay video en japonés\./);
  // En la pantalla propia se pregunta antes de abrirla; en el Inicio de Kino, que no admite preguntas, se abre.
  const { state } = await plugin.screenEvent({ name: "tab", arg: "peliculas", state: {}, ...PHONE });
  const [, arg] = /"event":"idioma","arg":("(?:[^"\\]|\\.)*")/.exec(JSON.stringify(await plugin.screen({ state, ...PHONE })));
  const { dialog } = await plugin.screenEvent({ name: "idioma", arg: JSON.parse(arg) });
  assert.equal(dialog.body, "Se reproduce en inglés: no hay video en japonés.");
  const yes = await plugin.screenEvent({ name: dialog.buttons[0].event, arg: dialog.buttons[0].arg });
  assert.equal(yes.go.title.ref, ref);
  assert.doesNotMatch(JSON.stringify(await plugin.homeSection({ id: "peliculas", tab: "foryou" })), /"event"/);
  assert.equal((await plugin.resolve(ref)).label, "Inglés · MegaPlay");
  const sent = "plg1:nakama:" + Buffer.from(JSON.stringify({ r: ref })).toString("base64url");
  await plugin.playerEvent({ type: "paused" }, { ref: sent, kind: "movie", positionMs: 6e5, durationMs: 36e5 });
  assert.match(await shelf(plugin), /"Inglés · Quedan 50 min"/);
});

test("al tocar una serie en la portada se pregunta el idioma, si hay mas de uno", async () => {
  const ask = async (item, idioma, pages = {}) => {
    fakeKino({ ...NARUTO, ...ENGLISH, ...pages }, { idioma });
    return (await load()).screenEvent({ name: "idioma", arg: JSON.stringify({ kind: "series", title: "Naruto", ...item }), state: {}, ...PHONE });
  };
  const naruto = { id: "2037", ref: "2037/naruto" };
  const { menu } = await ask(naruto);
  assert.equal(menu.title, "Naruto");
  assert.deepEqual(menu.items.map((i) => i.label), ["Japonés (sub.)", "Español latino", "Inglés"]);
  assert.deepEqual(menu.items[1].onTap.go.title, { ref: "2546/naruto-latino", kind: "series", id: "2546", title: "Naruto" });
  // El preferido va primero, y el de la tarjeta si ya es un doblaje.
  assert.equal((await ask(naruto, "latino")).menu.items[0].label, "Español latino");
  assert.equal((await ask({ id: "2546", ref: "2546/naruto-latino" })).menu.items[0].label, "Español latino");
  // Con un solo idioma, o con los otros sitios caídos, se abre sin preguntar.
  assert.equal((await ask({ id: "99002", ref: "99002/unico", title: "Unico" })).go.title.ref, "99002/unico");
  // Las tarjetas de la portada preguntan; las del Inicio de Kino no pueden.
  fakeKino(LISTED, { tmdb: HERO });
  const plugin = await load();
  const { state } = await plugin.screenEvent({ name: "open", state: {}, ...PHONE });
  assert.match(JSON.stringify(await plugin.screen({ state, ...PHONE })), /"event":"idioma"/);
  assert.doesNotMatch(JSON.stringify(await plugin.homeSection({ id: "espanol", tab: "anime" })), /"event"/);
});

test("el logotipo cabe en la proporcion que admite Kino", () => {
  const [, w, h] = /LOGO_IMAGE = \{[\s\S]*?aspect: "([\d.]+):([\d.]+)"/.exec(SOURCE);
  assert.ok(w / h >= 0.2 && w / h <= 5);
});

// ---------- tops y recomendaciones ----------
const ANILIST = "https://graphql.anilist.co";
const media = (romaji, extra) => ({ title: { romaji, english: null }, synonyms: [], format: "TV", averageScore: 86, genres: ["Action", "Ecchi"], ...extra });
const RANKED = [
  media("Gintama: THE FINAL", { format: "MOVIE", averageScore: 90 }), media("Gintama°"), media("No Está En El Sitio"), media("Mob Psycho 100 II"),
  media("Ashita no Joe 2"), media("ONE PIECE"), media("Recién Agregado"),
];
// Contesta a cada lista pedida con las mismas; a una búsqueda, con lo que haya en `found`.
const aniList = (list, found = []) => ({ query, variables }) => JSON.stringify({
  data: variables?.q ? { list: { media: found } } : Object.fromEntries([...query.matchAll(/(\w+): Page/g)].map(([, name]) => [name, { pageInfo: { hasNextPage: false }, media: list }])),
});

test("un nombre de AniList encuentra su ficha aunque el sitio lo escriba de otra forma", async () => {
  fakeKino();
  const { keyOf } = await load();
  for (const [theirs, ours, movie] of [
    ["Mob Psycho 100 II", "Mob Psycho 100 S2"], ["Chainsaw Man: Reze-hen", "Chainsaw Man Movie Reze-hen", true], ["Black Clover", "Black Clover (TV)"],
    ["HUNTER×HUNTER (2011)", "Hunter x Hunter (2011)"], ["Haikyuu!! 2nd Season", "Haikyuu!! Second Season Castellano"],
  ]) assert.equal(keyOf(theirs, movie), keyOf(ours, movie));
  assert.notEqual(keyOf("Violet Evergarden", false), keyOf("Violet Evergarden Movie", true));
  assert.notEqual(keyOf("Vinland Saga"), keyOf("Vinland Saga Season 2"));
});

test("el top solo trae lo que esta en el sitio, sin repetir un anime por temporada, y se guarda un dia", async () => {
  const { requests, storage } = fakeKino({ ...LISTED, [BASE]: FRONT.replace("Otra", "Recién Agregado"), [ANILIST]: aniList(RANKED) }, { tmdb: HERO });
  const plugin = await load();
  const asked = () => requests.filter((r) => r.url === ANILIST).length;
  const { state } = await plugin.screenEvent({ name: "open", state: {}, ...TV });
  await plugin.screenEvent({ name: "tab", arg: "top", state: {}, ...TV });
  const drawn = JSON.stringify(await plugin.screen({ state: { tab: "top" }, ...TV }));
  assert.match(drawn, /Top 10 en terror/);
  assert.match(drawn, /"title":"Gintama: THE FINAL","subtitle":"Película · Nota 9,0 · Acción/);
  assert.match(drawn, /"title":"Ashita no Joe 2","subtitle":"Latino · /);
  assert.ok(!drawn.includes("No Está En El Sitio") && !drawn.includes('"title":"Gintama"'));
  // Lo que el sitio agregó después de hacer la tabla se reconoce por su portada.
  assert.match(JSON.stringify(await plugin.screen({ state, ...TV })), /Top 10 en tendencia/);
  assert.match(drawn, /11\/otra/);
  assert.equal(asked(), 2);
  const again = await load();
  await again.screenEvent({ name: "tab", arg: "top", state: {}, ...TV });
  assert.equal(asked(), 2);
  assert.ok(storage.get("tops").length < 30000);
});

test("sin AniList la portada sale igual, la pestaña lo dice y no se insiste", async () => {
  const { requests } = fakeKino({ ...LISTED, [ANILIST]: 429 }, { tmdb: HERO });
  const plugin = await load();
  const { state } = await plugin.screenEvent({ name: "open", state: {}, ...PHONE });
  assert.equal(state.failed, null);
  assert.ok(!JSON.stringify(await plugin.screen({ state, ...PHONE })).includes("Top 10 en"));
  assert.match((await plugin.screenEvent({ name: "tab", arg: "top", state: {}, ...PHONE })).state.failed, /AniList/);
  assert.equal(await plugin.homeSection({ id: "top", tab: "anime" }), null);
  assert.equal(requests.filter((r) => r.url === ANILIST).length, 1);
});

// AniList enlaza cada temporada con la de al lado, y lo que queda lejos llega con la lista vacía.
const CHAIN = [["Shingeki no Kyojin", "TV"], ["Shingeki no Kyojin Season 2", "TV"], ["Shingeki no Kyojin: La Pelicula", "MOVIE"], ["Shingeki no Kyojin Season 3", "TV"],
  ["Shingeki no Kyojin Season 3 Part 2", "TV"], ["Shingeki no Kyojin: The Final Season", "TV"], ["Shingeki no Kyojin: The Final Season Part 2", "TV"], ["Shingeki no Kyojin 9", "TV"]];
const linked = (i, steps) => ({ ...media(CHAIN[i][0], { format: CHAIN[i][1] }), id: i + 1, type: "ANIME", startDate: { year: 2010 + i, month: 1 },
  relations: { edges: steps ? [["PREQUEL", i - 1], ["SEQUEL", i + 1]].filter(([, j]) => CHAIN[j]).map(([relationType, j]) => ({ relationType, node: linked(j, steps - 1) })) : [] } });
const chained = (at) => ({ query, variables }) => JSON.stringify({ data: variables?.q ? { list: { media: [linked(at, 2)] } }
  : Object.fromEntries([...query.matchAll(/m(\d+): Media/g)].map(([, id]) => ["m" + id, linked(id - 1, 2)])) });

test("la lista de temporadas trae las del anime, en orden y en el idioma abierto, y se guarda", async () => {
  const slug = "4010/shingeki-no-kyojin-the-final-season";
  const page = { [`${BASE}/anime/${slug}`]: animePage([1]).replace(/<h1 class="title">[^<]*/, '<h1 class="title">' + CHAIN[5][0]) };
  const { requests, storage } = fakeKino({ ...page, [ANILIST]: chained(5) });
  const { seasons, episodes, series } = await (await load()).episodes(slug);
  assert.deepEqual(seasons.map((s) => [s.title, parseInt(s.ref, 10)]), [["Temporada 1", 829], ["Temporada 2", 2393], ["Temporada 3", 2730], ["Temporada 3, parte 2", 3257],
    ["Temporada 4 · The Final Season", 4010], ["Temporada 4, parte 2 · The Final Season", 4366]]);
  assert.deepEqual(seasons.filter((s) => s.current).map((s) => [s.id, s.number]), [["4010", episodes[0].season]]);
  assert.equal(series.family, undefined);
  const asked = requests.filter((r) => r.url === ANILIST).length;
  assert.ok(asked <= 5, asked + " consultas");
  const again = fakeKino({ ...page, [ANILIST]: 500 }, { storage });
  assert.equal((await (await load()).episodes(slug)).seasons.length, seasons.length);
  assert.equal(again.requests.filter((r) => r.url === ANILIST).length, 0);
});

test("sin AniList salen las temporadas que solo cambian de numero", async () => {
  fakeKino({ [BASE + "/anime/2713/sousou-no-frieren-2nd-season"]: animePage([1]), [ANILIST]: 500 });
  const { seasons, episodes } = await (await load()).episodes("2713/sousou-no-frieren-2nd-season");
  assert.deepEqual(seasons.map((s) => [s.title, s.ref, s.number]), [["Temporada 1", "5167/sousou-no-frieren", undefined], ["Temporada 2", "2713/sousou-no-frieren-2nd-season", 2]]);
  assert.equal(episodes[0].season, 2);
});

test("una temporada que no esta en el idioma abierto lo dice", async () => {
  // Ajin tiene sus dos temporadas en latino; la tercera de One Punch Man solo está en japonés.
  fakeKino({ [BASE + "/anime/2621/ajin-latino"]: animePage([1]), [ANILIST]: 500 });
  const ajin = (await (await load()).episodes("2621/ajin-latino")).seasons;
  assert.deepEqual(ajin.slice(0, 2).map((s) => [s.title, s.ref]), [["Temporada 1", "2621/ajin-latino"], ["Temporada 2", "2675/ajin-segunda-temporada-latino"]]);
  fakeKino({ [BASE + "/anime/2565/one-punch-man-latino"]: animePage([1]), [ANILIST]: 500 });
  const punch = (await (await load()).episodes("2565/one-punch-man-latino")).seasons;
  assert.match(punch.find((s) => s.title.startsWith("Temporada 3")).title, /^Temporada 3 \(en japonés\)$/);
});

test("recomienda segun lo ultimo que se vio, sin lo ya visto y solo si es el mismo anime", async () => {
  const nodes = [...["Steins;Gate", "Cowboy Bebop", "MONSTER", "BLEACH", "ONE PIECE"].map((t) => media(t)), media("Dorohedoro", { isAdult: true }), null].map((m) => ({ mediaRecommendation: m }));
  const seen = (found) => {
    fakeKino({ ...LISTED, [ANILIST]: aniList([], found) }, { tmdb: HERO, progress: new Map([
      ["172", { id: "172", title: "One Piece", fraction: 1, done: true, resume: { ref: "172/one-piece" } }],
      ["153", { id: "153", title: "Black Clover (TV)", fraction: 1, done: true, resume: { ref: "153/black-clover-tv" } }],
    ]) });
  };
  const draw = async () => {
    const plugin = await load();
    const { state } = await plugin.screenEvent({ name: "open", state: {}, ...PHONE });
    return JSON.stringify(await plugin.screen({ state, ...PHONE }));
  };
  seen([media("Black Clover: Mahou Tei no Ken", { format: "MOVIE", recommendations: { nodes: [] } }), media("Black Clover", { recommendations: { nodes } })]);
  const drawn = await draw();
  assert.match(drawn, /Porque viste Black Clover/);
  for (const id of [1211, 1935, 1896]) assert.ok(drawn.includes(`"key":"inicio-parecidos-`) && drawn.includes(id + "/"), String(id));
  assert.ok(!drawn.includes("172/one-piece") && !drawn.includes("Dorohedoro"));
  seen([media("Otro", { recommendations: { nodes } })]);
  assert.ok(!(await draw()).includes("Porque viste"));
});

test("la ficha suma la nota y los generos que le faltan", async () => {
  fakeKino({ [BASE + "/anime/6408/ao-no-hako"]: animePage([1]), [ANILIST]: aniList([], [media("Ao no Hako", { genres: ["Romance", "Drama"] })]) });
  const { series } = await (await load()).episodes("6408/ao-no-hako");
  assert.deepEqual([series.rating, series.genres], [8.6, ["Romance", "Deportes", "Drama"]]);
});

test("si MEGA retiro el archivo, el capitulo suena en otro idioma", async () => {
  const mega = { ...NARUTO, ...ENGLISH, [BASE + "/episodio/51/ao-no-hako-1"]: player("https://w/1"), "https://w/1": wrapper("https://mega.nz/embed/abcdefgh#" + "a".repeat(43)) };
  fakeKino(mega, { capture: playEnglish });
  kino.fetch = ((fetch) => async (url, options) => (url.includes("g.api.mega") ? { ok: true, status: 200, json: () => [-6] } : fetch(url, options)))(kino.fetch);
  const plugin = await load();
  await assert.rejects(plugin.resolve("51/ao-no-hako-1@2546"), (e) => /no tiene video en español latino\. Vuelve atrás y tócalo otra vez/.test(e.userMessage));
  assert.equal((await plugin.resolve("51/ao-no-hako-1@2546")).label, "Inglés · MegaPlay");
});

// Subtítulos de la versión japonesa para el doblaje.
const clock = (ms) => new Date(ms).toISOString().slice(11, 23);
const cues = (at, word) => "WEBVTT\n\n" + at.map((ms, i) => `${clock(ms)} --> ${clock(ms + 1500)}\n${word} ${i}`).join("\n\n");
const STARTS = Array.from({ length: 90 }, (_, i) => 10000 + i * 14000 + ((i * i * 7919) % 9000));
const SUB = "https://megaplay.buzz/stream/s-2/9/sub";
const times = (from, to) => ({ start: from, end: to });
function dubbed({ dubIntro = times(0, 90), subIntro = times(0, 90), dubCues = STARTS, spanish = true }) {
  const track = (name, label) => ({ file: `https://a.mysubsplay.com/${name}.vtt`, label, kind: "captions" });
  return { ...NARUTO, ...ENGLISH,
    [`${EN}/ajax/server?get=malo`]: JSON.stringify({ result: { url: SUB } }), [SUB]: '<div data-id="56">',
    "https://megaplay.buzz/stream/getSources?id=55": JSON.stringify({ tracks: [track("ia", "English (AI)"), track("en", "English")], intro: dubIntro, outro: times(0, 0) }),
    "https://megaplay.buzz/stream/getSources?id=56": JSON.stringify({ tracks: [track("en2", "English"), ...(spanish ? [track("es", "Spanish (- Espanol(Espana))"), track("la", "Spanish (- Espanol)")] : [])], intro: subIntro, outro: times(0, 0) }),
    "https://a.mysubsplay.com/en.vtt": cues(dubCues, "hi"), "https://a.mysubsplay.com/la.vtt": cues(STARTS, "hola") };
}
const subtitlesOf = async (options) => {
  fakeKino(dubbed(options), { capture: playEnglish });
  return (await (await load()).resolve("en:7:2037/naruto:1")).subtitles;
};

test("el ingles toma los subtitulos en español de la version japonesa si calzan", async () => {
  // Mismos tiempos: las pistas tal cual, la latina primero y la generada al final.
  assert.deepEqual((await subtitlesOf({})).map((t) => t.url), ["la", "es", "en", "ia"].map((n) => `https://a.mysubsplay.com/${n}.vtt`));
  // Un desfase constante se corrige.
  const [moved, ...rest] = await subtitlesOf({ dubIntro: times(9, 99), dubCues: STARTS.map((ms) => ms + 9000) });
  assert.deepEqual([moved.lang, moved.format, moved.url, rest.length], ["es", "vtt", undefined, 2]);
  assert.ok(moved.text.includes(`${clock(STARTS[3] + 9000)} --> ${clock(STARTS[3] + 10500)}\nhola 3`));
  // Otro corte, aunque los tiempos declarados no lo digan: no se ofrecen.
  const cut = STARTS.map((ms, i) => ms + (i < 40 ? 8000 : 14000));
  assert.deepEqual((await subtitlesOf({ dubIntro: times(0, 0), subIntro: times(0, 0), dubCues: cut })).map((t) => t.lang), ["en", "en"]);
});

test("el aviso dice si el ingles solo trae subtitulos en ingles, y el permiso cubre la serie", async () => {
  const pages = { ...dubbed({ spanish: false }), [BASE + "/episodio/51/ao-no-hako-1"]: LOST };
  const { requests } = fakeKino(pages, { capture: playEnglish });
  const plugin = await load();
  await assert.rejects(plugin.resolve("51/ao-no-hako-1@2037"), (e) => /en inglés, solo con subtítulos en inglés\.$/.test(e.userMessage) && e.userMessage.length <= 160);
  const asked = requests.length;
  assert.deepEqual((await plugin.resolve("51/ao-no-hako-1@2037")).subtitles.map((t) => t.lang), ["en", "en"]);
  // Lo ya leído para el aviso no se vuelve a pedir.
  assert.ok(!requests.slice(asked).some((r) => /getSources|server\/list/.test(r.url)));
  // Un capítulo que tampoco está doblado no se ofrece.
  fakeKino({ ...pages, [`${EN}/ajax/episode/list/7`]: JSON.stringify({ result: enLink(5, 1, "x=1") }) }, { capture: playEnglish });
  await assert.rejects((await load()).resolve("51/ao-no-hako-1@2037"), (e) => /todavía no tiene el video/.test(e.userMessage));
});

test("si Kino suma las consultas de toda la sesion, se dice como seguir y el registro da el detalle", async () => {
  const lines = [];
  const spent = kinoError("invalid_request", "too many requests in one call (at most 60)");
  fakeKino({ [directory("q=naruto")]: spent, ...NARUTO, [BASE + "/episodio/51/ao-no-hako-1"]: player("https://w/1"), "https://w/1": wrapper(CHAPTER), [CHAPTER]: spent });
  kino.log = (...args) => lines.push(args.join(" "));
  const plugin = await load();
  await assert.rejects(plugin.search({ q: "naruto" }), (e) => /Cierra la aplicación/.test(e.userMessage));
  assert.match(lines.join("\n"), /1 consultas desde que se abrió; en curso: search/);
  assert.match(lines.join("\n"), /consultas: search 1, total 1/);
});

test("un titulo con capitulos se comprueba una sola vez", async () => {
  const { storage, requests } = fakeKino({ [BASE]: FRONT, [BASE + "/anime/11/otra"]: animePage([1]) });
  await (await load()).home();
  age(storage, 11 * MINUTE);
  await (await load()).home();
  assert.equal(requests.filter((r) => r.url.endsWith("/anime/11/otra")).length, 1);
});

// Más servidores: anime-jl.net y animegratis.net.
const JL = "https://www.anime-jl.net";
const jlCard = (id, title, type = "Anime") => `<article class='Anime alt B'> <a href='${JL}/anime/${id}/x-${id}'><span class='Type' style="c">${type}</span>
  <h3 class='Title'>${title}</h3></a><div class='Title'><strong>${title}</strong></div></article>`;
const jlVideo = (...urls) => urls.map((u, i) => `video[${i}] = '<iframe src="${u}" frameborder="0"></iframe>';`).join("\n");
const gratisPage = (groups) => `<script id="player-ui-data" type="application/json">${JSON.stringify({ defaultLang: "ja", groups })}</script>`;
const inGroup = (...urls) => [{ key: "a", name: "X", players: urls.map((url) => ({ url, label: "" })) }];
const UPN = "https://animeav1.uns.bio/#abc";
const upnAsk = (file) => `https://animeav1.uns.bio/api/public/resolve?file1=${file}&host=animeav1.uns.bio`;
const captureAny = async (url) => ({ finalUrl: url, media: [{ url: "https://cdn.example/master.m3u8", headers: {} }] });

test("si tyanime no tiene el capitulo, suena en el mismo idioma con los servidores de otro sitio", async () => {
  const pages = { ...NARUTO, [BASE + "/episodio/51/ao-no-hako-1"]: LOST, [upnAsk("abc")]: "{}",
    "https://animegratis.net/anime/naruto/episodio-1": gratisPage({ ja: inGroup("https://voe.sx/e/1", UPN), lat: inGroup("https://byselapuix.com/e/latino") }) };
  const opened = [];
  fakeKino(pages, { capture: async (url) => { opened.push(url); return captureAny(url); } });
  const stream = await (await load()).resolve("51/ao-no-hako-1@2037");
  assert.equal(stream.label, "UPNShare");
  assert.deepEqual(opened, [UPN]);
  // Un archivo retirado se sabe antes de abrir el navegador.
  fakeKino({ ...pages, [upnAsk("abc")]: 404 }, { capture: async () => assert.fail("no debe abrir la página") });
  await assert.rejects((await load()).resolve("51/ao-no-hako-1@2037"));
});

test("un idioma que solo tiene anime-jl.net se ofrece en la ficha, se reproduce y se anota aparte", async () => {
  const progress = new Map();
  const ficha = JL + "/anime/7/x-7";
  const pages = { [BASE + "/anime/99001/nuevo-2nd-season"]: animePage([1, 2]), [BASE + "/anime/99001/nuevo-2nd-season?"]: 404,
    [`${JL}/animes?q=nuevo`]: jlCard(7, "Nuevo Temporada 2 Español Latino") + jlCard(8, "Nuevo Latino") + jlCard(9, "Nuevo Temporada 2 Castellano") + jlCard(10, "Nuevo Temporada 2 Castellano") + jlCard(11, "Nuevo Temporada 2 Latino", "Pelicula"),
    [ficha]: 'var episodes = [[2,"episodio-2","a.jpg",""],[1,"episodio-1","b.jpg",""],];',
    [ficha + "/episodio-2"]: jlVideo("https://hglink.to/e/1", "https://bysezoxexe.com/e/2") };
  fakeKino(pages, { capture: captureAny, progress });
  const plugin = await load();
  const languages = await languagesIn(plugin, "51/nuevo-2nd-season-1@99001");
  assert.deepEqual(languages.map((v) => v.title), ["Japonés (sub.)", "Español latino"]);
  const latino = await plugin.episodes(languages[1].ref);
  assert.deepEqual((await languagesIn(plugin, latino.episodes[0].ref)).map((v) => v.current), [false, true]);
  assert.equal(latino.episodes[0].season, 2);
  assert.deepEqual(latino.episodes.map((e) => e.number), [1, 2]);
  const stream = await plugin.resolve(latino.episodes[1].ref);
  assert.equal(stream.label, "Latino · Byse");
  assert.equal(progress.get("99001-L").resume.episode, 2);
  await plugin.playerEvent({ type: "ended" }, { ref: latino.episodes[0].ref, kind: "episode", positionMs: 9, durationMs: 10 });
  assert.match(progress.get("99001-L").label, /ep\. 2/);
});

test("si solo anime-jl.net tiene el doblaje se le espera mas, y si no responde se pide volver a intentarlo", async () => {
  const waits = [];
  const slow = (limit) => {
    fakeKino({ [`${JL}/animes?q=nuevo`]: jlCard(7, "Nuevo Latino"), [JL + "/anime/7/x-7/episodio-1"]: jlVideo(UPN), [upnAsk("abc")]: "{}" }, { capture: captureAny });
    kino.fetch = ((fetch) => async (url, options) => {
      if (!url.startsWith(JL)) return fetch(url, options);
      waits.push(options.timeoutMs);
      if (options.timeoutMs < limit) throw kinoError("timeout", "lento");
      return fetch(url, options);
    })(kino.fetch);
  };
  slow(10000);
  assert.equal((await (await load()).resolve("jl:L:99001/nuevo:1")).label, "Latino · UPNShare");
  assert.ok(waits.every((ms) => ms >= 10000));
  slow(Infinity);
  await assert.rejects((await load()).resolve("jl:L:99001/nuevo:1"), (e) => /Vuelve a intentarlo/.test(e.userMessage));
});

test("los otros sitios caidos no impiden reproducir lo de tyanime", async () => {
  fakeKino({ ...NARUTO, ...PLAYED }, { capture: captureX });
  assert.ok((await (await load()).resolve("51/ao-no-hako-1@2037")).url);
});

// Un MP4 de prueba: cabecera con su altura y duración, y un servidor que tarda lo que se le diga en dar un trozo.
const be = (n) => String.fromCharCode((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
function mp4(height, seconds) {
  const mvhd = "mvhd" + be(0) + be(0) + be(0) + be(1000) + be(seconds * 1000);
  const tkhd = "tkhd" + "\0".repeat(80) + be(height << 16);
  const body = "moov" + be(0) + mvhd + tkhd;
  return (be(8) + "ftyp" + be(body.length + 4) + body).padEnd(65536, "\0");
}
function serveVideos(videos) {
  kino.fetch = ((fetch) => async (url, options) => {
    const video = videos[url];
    if (!video) return fetch(url, options);
    const from = Number(/=(\d+)-/.exec(options.headers.Range)[1]);
    if (from) {
      video.probes = (video.probes || 0) + 1;
      if (video.hangs) throw kinoError("timeout", "lento");
      await new Promise((done) => setTimeout(done, video.wait || 0));
    }
    return { ok: true, status: 206, headers: { "content-range": "bytes 0-1/" + video.size }, base64: () => btoa(from ? "" : mp4(video.height, video.seconds)) };
  })(kino.fetch);
}
const MP4UP = "https://www.mp4upload.com/embed-a.html";
const YOURUP = "https://www.yourupload.com/embed/b";
const BYSE = "https://byselapuix.com/e/";
const byseAsk = (id) => `https://byselapuix.com/api/videos/${id}/embed/details`;
const inJapanese = (...urls) => ({ ...NARUTO, [BASE + "/episodio/51/ao-no-hako-1"]: LOST, "https://animegratis.net/anime/naruto/episodio-1": gratisPage({ ja: inGroup(...urls) }),
  [MP4UP]: '<video src="https://v.mp4upload.com/a.mp4">', [YOURUP]: "file: 'https://v.yourupload.com/b.mp4'" });
const EPISODE = "51/ao-no-hako-1@2037";

test("con muchas consultas hechas se gasta lo justo, y lo ya leido sigue abriendo cuando se agotan", async () => {
  const size = 450e6;
  const own = { [BASE + "/episodio/51/ao-no-hako-1"]: player("https://w/1"), "https://w/1": wrapper(MP4UP) };
  const site = { ...inJapanese(YOURUP, BYSE + "1", BYSE + "2"), ...own };
  const good = { height: 1080, seconds: 1400, size };
  const spend = async (plugin, n) => { for (let i = 0; i < n; i++) await plugin.search({ q: "nada " + i }).catch(() => {}); };
  const spentOn = async (before) => {
    const { requests } = fakeKino(site, { capture: captureAny });
    serveVideos({ "https://v.mp4upload.com/a.mp4": { ...good }, "https://v.yourupload.com/b.mp4": { ...good } });
    const inner = kino.fetch;
    let count = 0;
    kino.fetch = (...args) => { count++; return inner(...args); };
    const plugin = await load();
    await spend(plugin, before);
    count = 0;
    requests.length = 0;
    const stream = await plugin.resolve(EPISODE);
    return { count, label: stream.label, others: requests.filter((r) => /anime-jl|animegratis/.test(r.url)).length };
  };
  const [full, short, proven] = [await spentOn(0), await spentOn(30), await spentOn(61)];
  assert.equal(short.label, full.label);
  assert.equal(short.others, 0);
  assert.ok(short.count < full.count, `${short.count} de ${full.count}`);
  // Pasar de 60 sin rechazo prueba que Kino no las suma: se vuelve a buscar en todos los sitios.
  assert.equal(proven.count, full.count);

  // Si los servidores del sitio fallan, se buscan los de los otros aunque se esté ahorrando.
  const { requests } = fakeKino({ ...inJapanese(YOURUP), ...own, [MP4UP]: 404 });
  let plugin = await load();
  await spend(plugin, 30);
  assert.equal((await plugin.resolve(EPISODE)).label, "YourUpload");
  assert.ok(requests.some((r) => /anime-jl|animegratis/.test(r.url)));

  fakeKino(NARUTO);
  plugin = await load();
  const ref = Object.keys(NARUTO).find((url) => url.includes("/anime/")).split("/anime/")[1];
  const before = await plugin.episodes(ref);
  kino.fetch = async () => { throw kinoError("invalid_request", "too many requests in one call (at most 60)"); };
  const real = Date.now;
  Date.now = () => real() + 11 * MINUTE;
  try { assert.deepEqual((await plugin.episodes(ref)).episodes, before.episodes); } finally { Date.now = real; }
});

test("un servidor lento no se elige si hay otro que va bien, y queda al final de la lista", async () => {
  const size = 450e6;
  const slow = { height: 1080, seconds: 1400, size, hangs: true };
  fakeKino(inJapanese(MP4UP, YOURUP), {});
  serveVideos({ "https://v.mp4upload.com/a.mp4": slow, "https://v.yourupload.com/b.mp4": { height: 720, seconds: 1400, size: 2e8 } });
  let plugin = await load();
  let stream = await plugin.resolve(EPISODE);
  assert.deepEqual([stream.label, stream.alternatives.map((c) => c.label)], ["YourUpload 720p", ["MP4Upload 1080p"]]);
  assert.ok(!("seconds" in stream) && !("size" in stream));
  // Ya se sabe que va lento: no se vuelve a medir.
  await plugin.resolve(EPISODE);
  assert.equal(slow.probes, 1);
  // Si el único directo va lento se busca en los que abren con el navegador; si tampoco, lento es mejor que nada.
  for (const [capture, label, copies] of [[captureAny, "Byse", ["MP4Upload 1080p"]], [async () => { throw kinoError("timeout", "nada"); }, "MP4Upload 1080p", ["Byse"]]]) {
    fakeKino(inJapanese(MP4UP, BYSE + "1"), { capture });
    serveVideos({ "https://v.mp4upload.com/a.mp4": slow });
    plugin = await load();
    stream = await plugin.resolve(EPISODE);
    assert.deepEqual([stream.label, stream.alternatives.map((c) => c.label)], [label, copies]);
  }
  // El único que hay no se mide.
  const only = { ...slow, probes: 0 };
  fakeKino(inJapanese(MP4UP), {});
  serveVideos({ "https://v.mp4upload.com/a.mp4": only });
  assert.equal((await (await load()).resolve(EPISODE)).label, "MP4Upload 1080p");
  assert.equal(only.probes, 0);
});

test("la lista de servidores no ofrece archivos borrados, numera los repetidos y deja al final los que fallaron", async () => {
  const pages = { ...inJapanese(MP4UP, UPN, BYSE + "1", BYSE + "2", BYSE + "3"), [upnAsk("abc")]: 404, [byseAsk(1)]: "{}", [byseAsk(2)]: 404, [byseAsk(3)]: "{}" };
  const fast = { "https://v.mp4upload.com/a.mp4": { height: 1080, seconds: 1400, size: 4e8 } };
  const { storage } = fakeKino(pages, { capture: async () => { throw kinoError("timeout", "nada"); } });
  serveVideos(fast);
  const plugin = await load();
  const { alternatives } = await plugin.resolve(EPISODE);
  assert.deepEqual(alternatives.map((c) => [c.label, c.ref.split("/").pop()]), [["Byse", "1"], ["Byse (2)", "3"]]);
  await assert.rejects(plugin.resolve(alternatives[0].ref));
  fakeKino(pages, { storage, capture: captureAny });
  serveVideos(fast);
  const again = await (await load()).resolve(EPISODE);
  assert.deepEqual(again.alternatives.map((c) => c.ref.split("/").pop()), ["3", "1"]);
  // Si vuelve a responder recupera su lugar.
  await (await load()).resolve(again.alternatives[1].ref);
  assert.deepEqual((await (await load()).resolve(EPISODE)).alternatives.map((c) => c.ref.split("/").pop()), ["1", "3"]);
});

test("el boton de idioma del reproductor abre la ficha de cada idioma", async () => {
  fakeKino({ ...NARUTO, ...ENGLISH });
  const plugin = await load();
  const features = ["loading", "screen"];
  const tiles = async (ref) => (await plugin.panel({ kind: "episode", ref, title: "Naruto", features })).root.children.map((t) => [t.title, t.onTap?.go.title.ref]);
  for (const ref of [EPISODE, "plg1:nakama:" + btoa(JSON.stringify({ r: EPISODE }))]) {
    assert.deepEqual(await tiles(ref), [["Japonés (sub.)", undefined], ["Español latino", "2546/naruto-latino"], ["Inglés", "en:7:2037/naruto"]]);
  }
  assert.deepEqual((await tiles("en:7:2037/naruto:1")).map(([, ref]) => Boolean(ref)), [true, true, false]);
  const textOf = async (context) => (await plugin.panel(context)).elements[0].text;
  assert.equal(await textOf({ kind: "episode", ref: EPISODE }), "También está en español latino, inglés. Para cambiarlo desde aquí, activa las pantallas de plugins en los ajustes de Kino.");
  assert.match(await textOf({ kind: "movie", ref: "pelicula/20/peli" }), /Servidor/);
  assert.match(await textOf({ kind: "episode", ref: "51/ao-no-hako-1@12", features }), /solo está en japonés/);
});

test("el reproductor dice el idioma que suena y su boton abre el panel", async () => {
  fakeKino({ ...NARUTO, ...ENGLISH });
  const plugin = await load();
  const labels = async (context) => (await plugin.playerSlot(context)).items.map((i) => i.label);
  assert.deepEqual(await labels({ kind: "episode", ref: EPISODE }), ["Idioma: Japonés"]);
  assert.deepEqual(await labels({ kind: "episode", ref: "en:7:2037/naruto:1" }), ["Idioma: Inglés"]);
  // Si se elige un servidor de otro idioma, lo dice.
  assert.deepEqual(await labels({ kind: "episode", ref: EPISODE, playing: { label: "Latino · Byse" } }), ["Idioma: Latino"]);
  assert.deepEqual(await labels({ kind: "episode", ref: EPISODE, playing: { label: "MP4Upload 1080p" } }), ["Idioma: Japonés"]);
  for (const context of [{ kind: "movie", ref: "pelicula/20/peli" }, { kind: "episode", ref: "51/ao-no-hako-1@12" }, { foreign: true, live: false }, { kind: "episode", foreign: true, ref: "foreign:ab" }]) {
    assert.deepEqual(await labels(context), []);
  }
  assert.deepEqual(await plugin.playerSlotAction({ id: "idioma" }), { openPanel: true });
});

test("los dominios de Byse que casi nunca responden van despues de los demas", async () => {
  const silent = "https://byselapuix.com/e/1", good = "https://bysekoze.com/e/2";
  fakeKino(inJapanese(silent, good), { capture: captureAny });
  const { alternatives } = await (await load()).resolve(EPISODE);
  assert.deepEqual(alternatives.map((c) => c.ref.split("/").pop()), ["1"]);
});

test("a un servidor que no respondio hace poco no se le vuelve a esperar", async () => {
  const pages = inJapanese(YOURUP, BYSE + "1");
  const { storage } = fakeKino({ ...pages, [YOURUP]: kinoError("timeout", "lento") }, { capture: captureAny });
  await (await load()).resolve(EPISODE);
  fakeKino(pages, { storage, capture: captureAny });
  kino.fetch = ((fetch) => (url, options) => (url === YOURUP ? new Promise(() => {}) : fetch(url, options)))(kino.fetch);
  const stream = await (await load()).resolve(EPISODE);
  assert.deepEqual([stream.label, stream.alternatives.map((c) => c.label)], ["Byse", ["YourUpload"]]);
});

test("si el unico servidor no responde a la primera se intenta otra vez", async () => {
  let times = 0;
  fakeKino(inJapanese(BYSE + "1"), { capture: async (url) => { if (!times++) throw kinoError("timeout", "nada"); return captureAny(url); } });
  assert.equal((await (await load()).resolve(EPISODE)).label, "Byse");
  assert.equal(times, 2);
});
