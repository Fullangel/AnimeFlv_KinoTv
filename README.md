<p align="center">
  <img src="icon.png" alt="Nakama" width="160">
</p>

<h1 align="center">Nakama para Kino TV</h1>

<p align="center">
  Un anime, una ficha y el idioma que elijas. En Kino, en el celular y en la TV.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-Apache%202.0-blue" alt="Licencia Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Kino-0.9.96%20o%20superior-FF5D73" alt="Kino 0.9.96 o superior">
</p>

> Plugin no oficial, hecho por la comunidad. No está afiliado a TYanime, a Anikoto, a AniList ni a Kino. Hasta la 1.0.2 se llamaba TYanime.

## Qué incluye

- **Un anime, todos sus idiomas:** cuando el sitio lo tiene en japonés con subtítulos y doblado al español (latino o castellano), sale una sola vez y el idioma se elige con el botón «Idioma» al reproducir. En las películas, el otro idioma aparece en la lista de servidores; si el idioma pedido no tiene video, el plugin avisa antes de reproducir otro, también en los capítulos de una serie.
- **Pregunta el idioma al tocar un anime** en la portada de Nakama, si está en más de uno. Lo que sigues viendo se abre directo.
- **Botón «Idioma» en el reproductor:** dice en qué idioma suena la serie, muestra los demás y abre la ficha del que elijas. En el celular está arriba a la derecha.
- **Todas las temporadas juntas:** el sitio guarda cada temporada en una ficha suelta; aquí salen en orden en un solo selector, en la ficha y en «Episodios» del reproductor, y cada una abre en el idioma que estás viendo si existe. El orden sale de AniList.
- **Sin huecos:** si al sitio le falta el video de un capítulo, se reproduce el mismo capítulo en otro idioma, y la lista lo dice antes de tocarlo. Una película que solo está en otro idioma lo avisa antes de abrirse.
- **Más servidores, de otros sitios:** cada capítulo se busca también en anime-jl.net y animegratis.net, en el idioma elegido, y se reproduce la copia de mayor resolución que responda. Si tyanime.net no tiene el doblaje latino o castellano y anime-jl.net sí, aparece entre los idiomas.
- **Doblaje al inglés**, de Anikoto, cuando el título lo tiene: aparece entre los idiomas, con los subtítulos disponibles (primero en español) y los tiempos para saltar la intro. Si el doblaje no trae español, se toma de la versión japonesa del mismo servidor cuando los tiempos calzan.
- **Portada propia** con destacados y pestañas: Inicio, Top 10, En español, Películas y En emisión.
- **Top 10** en tendencia, mejor valorados, películas y por género (acción, romance, comedia, fantasía, terror y ciencia ficción), según [AniList](https://anilist.co/). Solo salen títulos que están en el catálogo.
- **Recomendaciones** a partir de lo último que viste en Nakama.
- **Seguir viendo**, con el episodio y el tiempo que falta.
- **Filas en el Inicio de Kino**, y con Kino 1.2.0 o superior, secciones que puedes agregar a tu Inicio en el celular.
- **Widget** para la pantalla de inicio del celular con los últimos episodios.
- **Avisos** de episodios nuevos de lo que ves o guardas en favoritos.
- **Descargas** para ver sin conexión, si el servidor lo permite.
- **Buscador** en todo el catálogo, también por títulos alternativos.
- **Categorías:** doblados al español, en emisión, películas, OVA y géneros.
- **Fichas** con sinopsis, nota, géneros, año, otros títulos y capítulos disponibles.
- **Películas** que se reproducen directo desde su ficha; las que el sitio divide en partes se muestran como capítulos.
- **Portada de respaldo:** si tyanime.net no responde, se muestra la última guardada (hasta 7 días).
- **Varios servidores de video:** empieza por el de mayor resolución y la muestra junto a su nombre ("MP4Upload 1080p"). Antes mide su velocidad: si no alcanza para ver sin cortes, usa otro. Si uno falla, prueba el siguiente. La lista no ofrece los archivos que se sabe borrados y deja al final los servidores lentos o que fallaron hace poco.

No pide cuenta. En los ajustes del plugin puedes elegir el idioma preferido y apagar los avisos.

## Instalación

Necesitas Kino 0.9.96 o superior.

1. En Kino, abre **Plugins** (en la TV, **Ajustes > Plugins**).
2. Toca **+** (en la TV, **Agregar**).
3. Escribe `Fullangel/TYAnime_KinoTv` y confirma.
4. Revisa los permisos y toca **Instalar**.

Kino busca las versiones nuevas por su cuenta. Si una pide permisos adicionales, te preguntará antes de instalarla.

Si tenías una versión anterior a la 1.0.0, desinstálala primero: el plugin cambió de identificador y Kino lo trata como uno distinto.

## Permisos

Para buscar más servidores, el plugin consulta en anime-jl.net y animegratis.net el nombre del anime que abres. Para mostrar la nota, los géneros y las recomendaciones, el plugin le envía a AniList el nombre del anime cuya ficha abres y el de los últimos que viste en Nakama, sin ningún dato tuyo.

| Permiso | Para qué se usa |
| --- | --- |
| Abrir páginas web ocultas | Algunos servidores arman la dirección del video con sus propios scripts, y hay que abrir su página para obtenerla. |
| Leer lo que has visto y guardado | Solo para «Seguir viendo» y para saber de qué animes avisarte. El plugin no envía ese historial a ningún sitio. |
| Ejecutarse en segundo plano | Para buscar episodios nuevos cada seis horas. Viene apagado hasta que lo actives. |
| Mostrar avisos en la campanita | Para avisar de esos episodios. |
| Descargar videos | Para verlos sin conexión. |
| Reproducir video desde cualquier servidor | Los servidores cambian con frecuencia el dominio desde el que entregan el video. |

## Servidores

| Servidor | Uso |
| --- | --- |
| MP4Upload, YourUpload, OK.ru, Sendvid | Primera opción |
| MEGA | Automático, cuando ninguno de los anteriores funciona; no aparece en la lista de servidores |
| Playnixes, UPNShare, Byse, Uqload | Alternativas; algunas tardan entre 10 y 25 segundos en empezar |
| MegaPlay | Doblaje al inglés |

## Problemas conocidos

- Algunos títulos no tienen un servidor compatible, o su video fue borrado del servidor.
- No se admiten los servidores que piden un captcha o una verificación del navegador (DoodStream, Streamtape y Netu).
- MEGA limita la descarga gratuita por conexión y no permite cambiar de servidor durante el video.
- Uqload puede fallar al conectar con su servidor de video.
- De muchos animes el sitio solo tiene una versión, y el doblaje puede tener menos episodios que el japonés.
- El inglés tarda unos 10 segundos en empezar, y solo se ofrece si el título se llama igual en los dos sitios.
- Kino solo da un selector por ficha y cuenta todo lo que hay en él como temporadas. Por eso el idioma se elige en la portada de Nakama o con el botón «Idioma» al reproducir, y desde el buscador o el Inicio de Kino se abre el preferido; la descripción del anime dice en cuál estás y cuáles hay.
- Al cambiar de temporada dentro de la ficha, Kino conserva el título y la sinopsis de la que abriste.
- Cuando el nombre de una temporada no trae número (los arcos de *Kimetsu no Yaiba*, por ejemplo), se numera por orden de estreno y puede no coincidir con otros sitios.
- Algunos animes se anuncian en el sitio antes de tener capítulos.
- Los servidores de otros sitios solo se ofrecen si el anime se llama igual en ellos.
- Un cambio en tyanime.net, anime-jl.net, animegratis.net o anikoto.cz puede dejar de mostrar contenido hasta que se actualice el plugin.

Si algo falla, [abre un issue](https://github.com/Fullangel/TYAnime_KinoTv/issues) con el título y el capítulo, tu versión de Kino, el dispositivo y el registro de errores del plugin.

## Desarrollo

El plugin es un solo archivo, sin dependencias ni compilación. El repositorio incluye el SDK de Kino para probarlo con Node 18 o superior:

```sh
node sdk/validate.mjs .                                    # revisa el manifiesto y el código
node sdk/run.mjs . home                                    # filas del Inicio
node sdk/run.mjs . search "naruto"                         # búsqueda
node sdk/run.mjs . episodes 6029/fudanshi-koukou-seikatsu  # capítulos de un anime
node sdk/run.mjs . resolve 92242/fudanshi-koukou-seikatsu-1   # video de un capítulo
node sdk/run.mjs --state '{"tab":"inicio"}' . screen       # portada propia
node scripts/idiomas.mjs                                   # rehace la tabla de versiones por idioma
node scripts/sin-video.mjs                                 # rehace la lista de fichas sin video
node scripts/capitulos-sin-video.mjs                       # rehace la lista de capítulos sin video (unos 10 minutos)
```

Las pruebas automáticas no usan la red: `node --test test/plugin.test.mjs`.

Playnixes, Uqload y MegaPlay usan el navegador oculto de Kino, así que solo se pueden probar en la app.

| Archivo | Contenido |
| --- | --- |
| `kino-plugin.json` | Manifiesto: versión, permisos y servidores |
| `plugin.js` | Código del plugin |
| `icon.png`, `menu-icon.png` | Iconos de la tienda y del menú |
| `scripts/idiomas.mjs` | Busca qué fichas del sitio son el mismo anime en otro idioma y actualiza la tabla de `plugin.js` |
| `scripts/sin-video.mjs` | Busca qué películas y doblajes publica el sitio sin video y actualiza la lista de `plugin.js` |
| `scripts/capitulos-sin-video.mjs` | Busca qué capítulos de series dobladas publica el sitio sin video y actualiza la lista de `plugin.js` |
| `test/` | Pruebas automáticas |
| `sdk/`, `examples/`, `fixtures/`, `contract.json`, `kino.d.ts` | SDK de Kino, de [kinotvapp](https://github.com/kinotvapp/kino-plugins) |

Para publicar un cambio hay que subir `version` en `kino-plugin.json`; sin eso, Kino no lo ofrece como actualización. Desde la 1.1.0 el plugin va firmado: después de cualquier cambio hay que volver a firmarlo con la misma clave (`node sdk/seal.mjs --sign --repo Fullangel/TYAnime_KinoTv --key <clave>`). La referencia completa está en la [documentación de plugins de Kino](https://kinotvapp.github.io/kino-plugins/).

## Aviso legal

Este plugin no aloja, sube ni distribuye videos: solo enlaza contenido publicado por terceros en tyanime.net, anikoto.cz y servidores externos. Cada persona es responsable de usarlo conforme a las leyes de su país. Los reclamos sobre un video deben dirigirse al sitio que lo aloja.

Los nombres de TYanime y Anikoto pertenecen a sus dueños.

## Licencia

[Apache License 2.0](LICENSE). Copyright 2026 Fullangel. El SDK de Kino incluido es copyright 2026 de kinotvapp, bajo la misma licencia; consulta [NOTICE](NOTICE).
