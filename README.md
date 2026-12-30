<p align="center">
  <img src="icon.png" alt="TYanime" width="160">
</p>

<h1 align="center">TYanime para Kino TV</h1>

<p align="center">
  Anime de <a href="https://tyanime.net/">tyanime.net</a> dentro de Kino, en el celular y en la TV.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-Apache%202.0-blue" alt="Licencia Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Kino-0.9.96%20o%20superior-00B5E2" alt="Kino 0.9.96 o superior">
</p>

> Plugin no oficial, hecho por la comunidad. No está afiliado a TYanime ni a Kino.

## Qué incluye

- **Portada propia** con destacados, últimos episodios y animes agregados.
- **Filas en el Inicio de Kino** con las novedades del sitio.
- **Buscador** en todo el catálogo, también por títulos alternativos.
- **Categorías:** en emisión, películas, OVA y géneros.
- **Fichas** con sinopsis, póster y capítulos disponibles.
- **Varios servidores de video:** empieza por el de mayor resolución y la muestra junto a su nombre ("MP4Upload 1080p"). Si uno falla, prueba otro.

No pide cuenta ni necesita configuración.

## Instalación

Necesitas Kino 0.9.96 o superior.

1. En Kino, abre **Plugins** (en la TV, **Ajustes > Plugins**).
2. Toca **+** (en la TV, **Agregar**).
3. Escribe `Fullangel/TYAnime_KinoTv` y confirma.
4. Revisa los permisos y toca **Instalar**.

Kino busca las versiones nuevas por su cuenta. Si una pide permisos adicionales, te preguntará antes de instalarla.

Si tenías una versión anterior a la 1.0.0, desinstálala primero: el plugin cambió de identificador y Kino lo trata como uno distinto.

## Permisos

| Permiso | Para qué se usa |
| --- | --- |
| Abrir páginas web ocultas | Algunos servidores arman la dirección del video con sus propios scripts, y hay que abrir su página para obtenerla. |
| Reproducir video desde cualquier servidor | Los servidores cambian con frecuencia el dominio desde el que entregan el video. |

## Servidores

| Servidor | Uso |
| --- | --- |
| MP4Upload, YourUpload, OK.ru, Sendvid | Primera opción |
| MEGA | Automático, cuando ninguno de los anteriores funciona; no aparece en la lista de servidores |
| Playnixes, Habetar, Uqload | Alternativas |

## Problemas conocidos

- Algunos títulos no tienen un servidor compatible, o su video fue borrado del servidor.
- No se admiten los servidores que piden un captcha o una verificación del navegador (Byse, DoodStream y Streamtape).
- MEGA limita la descarga gratuita por conexión y no permite cambiar de servidor durante el video.
- Uqload puede fallar al conectar con su servidor de video.
- Algunos animes se anuncian en el sitio antes de tener capítulos.
- Un cambio en tyanime.net puede dejar de mostrar contenido hasta que se actualice el plugin.

Si algo falla, [abre un issue](https://github.com/Fullangel/TYAnime_KinoTv/issues) con el título y el capítulo, tu versión de Kino, el dispositivo y el registro de errores del plugin.

## Desarrollo

El plugin es un solo archivo, sin dependencias ni compilación. El repositorio incluye el SDK de Kino para probarlo con Node 18 o superior:

```sh
node sdk/validate.mjs .                                    # revisa el manifiesto y el código
node sdk/run.mjs . home                                    # filas del Inicio
node sdk/run.mjs . search "naruto"                         # búsqueda
node sdk/run.mjs . episodes 6029/fudanshi-koukou-seikatsu  # capítulos de un anime
node sdk/run.mjs . resolve 92242/fudanshi-koukou-seikatsu-1   # video de un capítulo
node sdk/run.mjs --state '{"ready":true}' . screen         # portada propia
```

Playnixes, Habetar y Uqload usan el navegador oculto de Kino, así que solo se pueden probar en la app.

| Archivo | Contenido |
| --- | --- |
| `kino-plugin.json` | Manifiesto: versión, permisos y servidores |
| `plugin.js` | Código del plugin |
| `icon.png`, `menu-icon.png` | Iconos de la tienda y del menú |
| `sdk/`, `examples/`, `fixtures/`, `contract.json`, `kino.d.ts` | SDK de Kino, de [kinotvapp](https://github.com/kinotvapp/kino-plugins) |

Para publicar un cambio hay que subir `version` en `kino-plugin.json`; sin eso, Kino no lo ofrece como actualización. La referencia completa está en la [documentación de plugins de Kino](https://kinotvapp.github.io/kino-plugins/).

## Aviso legal

Este plugin no aloja, sube ni distribuye videos: solo enlaza contenido publicado por terceros en tyanime.net y en servidores externos. Cada persona es responsable de usarlo conforme a las leyes de su país. Los reclamos sobre un video deben dirigirse al sitio que lo aloja.

El nombre y el logo de TYanime pertenecen a sus dueños.

## Licencia

[Apache License 2.0](LICENSE). Copyright 2026 Fullangel. El SDK de Kino incluido es copyright 2026 de kinotvapp, bajo la misma licencia; consulta [NOTICE](NOTICE).
