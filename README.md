<p align="center">
  <img src="icon.png" alt="AnimeFLV" width="160">
</p>

<h1 align="center">AnimeFLV para Kino TV</h1>

<p align="center">
  Anime de <a href="https://animeflv.com.mx/">animeflv.com.mx</a> dentro de Kino, en el celular y en la TV.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-Apache%202.0-blue" alt="Licencia Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Kino-0.9.96%20o%20superior-00B5E2" alt="Kino 0.9.96 o superior">
</p>

> Plugin no oficial, hecho por la comunidad. No está afiliado a AnimeFLV ni a Kino.

## Qué incluye

- **Portada propia** con los últimos episodios y los animes agregados.
- **Catálogo** con todos los animes, en emisión, películas, OVA y 20 géneros.
- **Búsqueda** por título.
- **Fichas de título** con sinopsis, póster y capítulos.
- **Reproducción** desde MP4Upload y VOE. Byse no se admite (pide captcha).
- **Pantalla propia** con destacados y filas navegables.

No pide cuenta ni necesita configuración.

## Instalación

Necesitas Kino 0.9.96 o superior.

1. En Kino, abre **Plugins** (en la TV, **Ajustes > Plugins**).
2. Toca **+** (en la TV, **Agregar**).
3. Escribe `Fullangel/AnimeFlv_KinoTv` y confirma.
4. Revisa los permisos y toca **Instalar**.

## Permisos

| Permiso | Para qué se usa |
| --- | --- |
| Abrir páginas web ocultas | VOE arma la dirección del video con sus propios scripts, y hay que abrir su página para obtenerla. |
| Reproducir video desde cualquier servidor | Los servidores cambian con frecuencia el dominio desde el que entregan el video. |

## Desarrollo

El plugin es un solo archivo, sin dependencias ni compilación.

| Archivo | Contenido |
| --- | --- |
| `kino-plugin.json` | Manifiesto: versión, permisos y colores |
| `plugin.js` | Código del plugin |
| `icon.png`, `menu-icon.png` | Iconos de la tienda y del menú |
| `sdk/`, `examples/`, `fixtures/`, `contract.json`, `kino.d.ts` | SDK de Kino, de [kinotvapp](https://github.com/kinotvapp/kino-plugins) |

## Aviso legal

Este plugin no aloja, sube ni distribuye videos: solo enlaza contenido publicado por terceros en animeflv.com.mx. Cada persona es responsable de usarlo conforme a las leyes de su país. Los reclamos sobre un video deben dirigirse al sitio que lo aloja.

El nombre y el logo de AnimeFLV pertenecen a sus dueños.

## Licencia

[Apache License 2.0](LICENSE). Copyright 2026 Fullangel. El SDK de Kino incluido es copyright 2026 de kinotvapp, bajo la misma licencia; consulta [NOTICE](NOTICE).
