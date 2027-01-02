<p align="center">
  <img src="icon.png" alt="Nakama" width="160">
</p>

<h1 align="center">Nakama</h1>

<p align="center">
  <strong>Tu anime, en el idioma que elijas.</strong><br>
  Plugin para Kino TV, en el celular y en la TV.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-Apache%202.0-blue" alt="Licencia Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Kino-0.9.96%20o%20superior-FF5D73" alt="Kino 0.9.96 o superior">
</p>

<p align="center">
  <img src="previews/1.jpg" alt="Portada de Nakama" width="49%">
  <img src="previews/4.jpg" alt="Anime doblado al español en Nakama" width="49%">
</p>

Nakama reúne cada anime en una sola ficha, con sus temporadas en orden y los idiomas en que está disponible: japonés con subtítulos, español latino, español castellano o inglés. Al reproducir, elige el servidor con mejor imagen que tu conexión pueda sostener y, si falla, pasa al siguiente.

No pide cuenta.

## Características

### Idiomas

- Al tocar un anime en la portada de Nakama, pregunta en qué idioma quieres verlo, si está en más de uno.
- El botón «Idioma» del reproductor indica en cuál se está reproduciendo una serie y permite cambiarlo.
- Si un capítulo o una película no tiene video en el idioma elegido, lo avisa antes de reproducir otro.

### Reproducción

- Varios servidores por capítulo, con la resolución junto al nombre cuando se conoce.
- Mide la velocidad antes de empezar y evita los servidores que no alcanzan para ver sin cortes.
- Cambia de servidor si el primero no responde.
- Descargas para ver sin conexión, cuando el servidor lo permite.

### Catálogo

- Portada propia con destacados y las pestañas Inicio, Top 10, En español, Películas y En emisión.
- Top 10 en tendencia, mejor valorados, películas y por género.
- Recomendaciones a partir de lo último que viste en Nakama.
- Buscador que reconoce los títulos alternativos.
- Fichas con sinopsis, nota, géneros, año y temporadas.

### Integración con Kino

- «Seguir viendo», con el episodio y el tiempo que falta.
- Filas en el Inicio de Kino y, con Kino 1.2.0 o superior, secciones que puedes agregar desde el celular.
- Widget con los últimos episodios para la pantalla de inicio del celular.
- Avisos de episodios nuevos de lo que ves o guardas en favoritos.

## Instalación

Necesitas Kino 0.9.96 o superior.

1. En Kino, abre **Plugins** (en la TV, **Ajustes > Plugins**).
2. Toca **+** (en la TV, **Agregar**).
3. Escribe `Fullangel/Nakama_KinoTv` y confirma.
4. Revisa los permisos y toca **Instalar**.

Kino busca las versiones nuevas por su cuenta. Si una pide permisos adicionales, te preguntará antes de instalarla.

**Si ya tenías una versión anterior, desinstálala primero.** El repositorio cambió de dirección y Kino no instala dos plugins con el mismo identificador.

## Ajustes

| Ajuste | Qué hace |
| --- | --- |
| Idioma preferido | El primero que se ofrece al tocar un anime y el que se abre desde el buscador o el Inicio de Kino, si está disponible. |
| Avisar de episodios nuevos | Activa o apaga los avisos en la campanita. |

## Permisos y privacidad

| Permiso | Para qué se usa |
| --- | --- |
| Abrir páginas web ocultas | Algunos servidores arman la dirección del video en su propia página, y hay que abrirla para obtenerla. |
| Leer lo que has visto y guardado | Para «Seguir viendo», las recomendaciones y los avisos. |
| Ejecutarse en segundo plano | Para buscar episodios nuevos cada seis horas. Viene apagado hasta que lo actives. |
| Mostrar avisos en la campanita | Para avisar de esos episodios. |
| Descargar videos | Para verlos sin conexión. |
| Reproducir video desde cualquier servidor | Los servidores cambian con frecuencia el dominio desde el que entregan el video. |

Para funcionar, Nakama consulta servicios de terceros. Les envía el nombre o el identificador del anime que buscas o abres y, para recomendarte, [AniList](https://anilist.co/) recibe los nombres de los últimos que viste en Nakama. El plugin no añade ningún dato que te identifique; como en cualquier conexión a internet, esos servicios ven tu dirección IP. Los dominios a los que se conecta están declarados en `kino-plugin.json`.

## Limitaciones conocidas

- Algunos títulos no tienen un servidor compatible, o su video fue retirado.
- El doblaje puede tener menos episodios que la versión en japonés.
- Algunos servidores tardan entre 10 y 25 segundos en empezar, y otros limitan la descarga por conexión.
- Desde el buscador o el Inicio de Kino no se pregunta el idioma: se abre el preferido, si está disponible.
- Al cambiar de temporada dentro de la ficha, Kino conserva el título y la sinopsis de la que abriste.
- Las temporadas sin número en el nombre se ordenan por fecha de estreno, y su numeración puede no coincidir con la de otros servicios.
- Un cambio en los servicios de terceros puede dejar contenido sin mostrar hasta que se actualice el plugin.

## Soporte

[Abre un issue](https://github.com/Fullangel/Nakama_KinoTv/issues) con el título y el capítulo, tu versión de Kino, el dispositivo y el registro de errores del plugin.

## Desarrollo

El plugin es un solo archivo, sin dependencias ni compilación. El repositorio incluye el SDK de Kino para probarlo con Node 18 o superior:

```sh
node --test test/plugin.test.mjs           # pruebas automáticas, sin red
node sdk/validate.mjs .                    # revisa el manifiesto y el código
node sdk/run.mjs . home                    # filas del Inicio
node sdk/run.mjs . search "naruto"         # búsqueda
node sdk/run.mjs . episodes <ref>          # capítulos de un anime
node sdk/run.mjs . resolve <ref>           # video de un capítulo
```

Los servidores que usan el navegador oculto de Kino solo se pueden probar en la app.

| Archivo | Contenido |
| --- | --- |
| `kino-plugin.json` | Manifiesto: versión, permisos y dominios |
| `plugin.js` | Código del plugin |
| `scripts/` | Actualizan los índices incluidos en `plugin.js` |
| `test/` | Pruebas automáticas |
| `previews/`, `icon.png`, `menu-icon.png` | Imágenes de la tienda e iconos |
| `sdk/`, `examples/`, `fixtures/`, `contract.json`, `kino.d.ts` | SDK de Kino, de [kinotvapp](https://github.com/kinotvapp/kino-plugins) |

Cada cambio publicado necesita una `version` nueva en `kino-plugin.json` y volver a firmar el plugin con `sdk/seal.mjs`. La referencia completa está en la [documentación de plugins de Kino](https://kinotvapp.github.io/kino-plugins/).

## Aviso legal

Nakama es un proyecto no oficial de la comunidad, sin afiliación con Kino, AniList ni los servicios de terceros que consulta. No aloja, sube ni distribuye videos: enlaza contenido publicado por terceros. Cada persona es responsable de usarlo conforme a las leyes de su país. Los reclamos sobre un video deben dirigirse a quien lo aloja.

Los nombres y marcas mencionados pertenecen a sus dueños.

## Licencia

[Apache License 2.0](LICENSE). Copyright 2026 Fullangel. El SDK de Kino incluido es copyright 2026 de kinotvapp, bajo la misma licencia; consulta [NOTICE](NOTICE).
