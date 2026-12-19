# Changelog

## [0.3.0] - 2026-12-19
### Added
- **Interfaz translúcida** (`newt.wallpaper.style`): el wallpaper va detrás de la interfaz y cada panel lo deja ver a través de su color del tema. El texto conserva todo su contraste. Es el modo por defecto; el anterior sigue disponible como «velo».
- Selector **Velo / Translúcido** en el panel lateral y en el menú.

### Changed
- La intensidad del panel llega al 100 %.
- El preset Cozy usa la interfaz translúcida.

### Fixed
- Subir la intensidad del wallpaper ya no apaga ni lava la interfaz: con el velo, la imagen se pintaba encima del código y de los paneles.

## [0.2.0] - 2026-12-18
### Added
- **Panel lateral:** icono **N** en la barra de actividades con interruptor, presets, skins y todos los ajustes del wallpaper a la vista.
- **Deslizadores en vivo** de intensidad y desenfoque: se ve mientras arrastras y se guarda al soltar. Botones rápidos Sutil / Suave / Media / Intensa.
- Ajuste, posición y zona del wallpaper sin abrir los ajustes de VSCode.
- Comando `Newt: Abrir panel` y entrada en el menú.

## [0.1.0] - 2026-12-18
### Added
- **Cambios al instante:** después de activar Newt y recargar una vez, cambiar de skin, de wallpaper, pausar o reanudar se ve sin recargar la ventana.
- **Presets:** Minimal, Cozy, Focus y Original (`Newt: Presets…`), con vista previa al pasar por encima.
- **Vista previa en el selector de skins:** lo que marcas se ve al momento; Enter guarda, Esc deshace.
- Wallpaper **solo detrás del editor** (`newt.wallpaper.area`).
- Wallpaper distinto para **temas claros** (`newt.wallpaper.imageLight`).
- **Rotación** de varias imágenes (`newt.wallpaper.images`, `newt.wallpaper.rotateMinutes`).
- Mensaje claro si VSCode viene de Snap o Flatpak (instalaciones de solo lectura).
- README en inglés; la versión en español está en `README.es.md`.

### Changed
- `workbench.html` solo lleva un cargador fijo y el CSS vive en `newt-skins.css`: el aviso de «instalación corrupta» ya no sale al cambiar de skin, solo al activar o desinstalar (D-014).
- «Pestañas con acento» sustituye a «Pestañas redondeadas»: subrayado de color en la pestaña activa, visible también con la interfaz moderna de VSCode.

### Fixed
- Las variables CSS de settings en camelCase (`imageLight`) no llegaban a las skins.

## [0.0.2] - 2026-12-18
### Changed
- Icono nuevo: una «N» con degradado de espectro; banner a juego.
- README pensado para la tienda; la guía de desarrollo pasa a `CONTRIBUTING.md`.

## [0.0.1] - 2026-12-17
### Added
- Estructura inicial del proyecto, configuración de build y documentación (F0).
- newt-core: localizar, respaldar, parchear y restaurar `workbench.html` y su checksum, con escritura atómica, lock entre ventanas y rollback (F1).
- Restauración byte a byte en pausa/desinstalación, y hook `vscode:uninstall` que restaura VSCode si se desinstala la extensión directamente.
- Reaplicación automática tras actualizar VSCode, con un único aviso de recarga.
- Bienvenida y consentimiento la primera vez; errores con acciones (abrir carpeta, copiar ruta, reintentar, diagnóstico).
- Icono en la barra de estado con menú: activar/pausar, elegir skins, elegir wallpaper e intensidad, diagnóstico, desinstalar.
- Skins: registro con validación, composición con orden y conflictos, settings validados antes de llegar al CSS.
- Skin `wallpaper` funcional (imagen copiada junto al workbench; se oculta en temas de alto contraste).
- `Newt: Diagnóstico`: informe de rutas, permisos, checksum, backups y cambios de otras extensiones.
- Skins `scrollbar` (finos y redondeados), `tabs` (pestañas redondeadas) y `motion` (aparición suave de menús y autocompletado, respeta «Reducir movimiento»), con selectores verificados contra el CSS de VSCode 1.145.
- Wallpaper: `newt.wallpaper.position`, `newt.wallpaper.blur`; aviso si la imagen pesa más de 8 MB o si hay imagen sin la skin activa.
- Guía *Get Started* de VSCode (`Newt: Guía de inicio`) y botón «Ver guía» en la bienvenida.
- Aviso único (por versión de VSCode) si otra extensión también modifica `workbench.html`.
- `test/skin-rules.test.ts`: las reglas de docs/SKINS.md se comprueban en todas las skins.
- Tests (51) con fixtures reales de VSCode 1.145.3; configuración de depuración F5.

### Fixed
- `scrollbar`: las barras de listas y paneles (8px) quedaban invisibles en VSCode 1.151.
- `motion`: los menús contextuales del editor no se animaban (shadow DOM).
- `test`: la línea rosa no se veía con la interfaz moderna de VSCode.
- Activar sin elegir skins ya no modifica VSCode ni pide recargar.
- El mensaje de recarga explica el aviso de «instalación corrupta» y cómo quitarlo.

### Changed
- Icono, `repository`, palabras clave y banner para el Marketplace; `runtime/` ya no se incluye en el `.vsix`.
- Settings con `scope: application`; la extensión corre siempre en local (`extensionKind: ui`).
- Node ≥ 22 para desarrollo; `@types/vscode` fijado a 1.95 para no usar APIs más nuevas que el mínimo soportado.
- La skin `test` ya no usa `!important`.
- Comandos renombrados: `Newt: Status` se reemplaza por `Newt: Menú` y `Newt: Diagnóstico`.
- README resumido; la referencia completa de comandos, configuración y problemas está en `docs/USO.md`.
- `.vscodeignore` pasa a lista blanca: al `.vsix` solo entran `package.json`, README, CHANGELOG, LICENSE, `dist/*.js`, `runtime/`, `skins/` y `media/`.
