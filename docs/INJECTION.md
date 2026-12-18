# Inyección en el workbench

## Ubicación de `workbench.html`

Base: `vscode.env.appRoot` (nunca hardcodear la ruta de instalación; en Windows ya apunta a la carpeta versionada `<hash>/resources/app`).

1. La clave que declara `product.json → checksums` que coincide con `vs/code/electron-*/workbench/workbench.html`.
2. Si no hay (forks sin checksums), candidatos en este orden:

```
<appRoot>/out/vs/code/electron-browser/workbench/workbench.html
<appRoot>/out/vs/code/electron-sandbox/workbench/workbench.html
```

Si ninguno existe → `NewtError("NOT_FOUND")` con la versión de VSCode en el mensaje.

`product.json` está en `<appRoot>/product.json`.

## Cargador inyectado (D-014)

```html
<!-- NEWT:BEGIN v=2 h=<hash del cargador, 12 hex> -->
<link rel="stylesheet" id="newt-skins-link" href="./newt-skins.css">
<script src="./newt-runtime.js"></script>
<!-- NEWT:END -->
```

El bloque es **fijo**: el CSS de las skins está en `newt-skins.css`. Cambiar de skin, pausar o reanudar solo reescribe ese archivo, así que `workbench.html` y su checksum cambian una vez (al activar) y no con cada ajuste. `newt-runtime.js` lee `newt-skins.css` cada segundo mientras la ventana está visible y aplica los cambios en un `<style>` sin recargar; si fallara, el `<link>` cargado al arrancar sigue funcionando.

- Se inserta justo antes del último `</html>`, usando el fin de línea del archivo (VSCode en Windows usa **CRLF**).
- `install` = quitar bloque existente + insertar. Nunca dos bloques. Si el resultado es idéntico, no se escribe nada.
- `uninstall` = quitar bloque. El archivo queda **byte a byte** igual (test `installer.test.ts`).
- El hash `h=` identifica el cargador: si una ventana cargó otro, necesita recargar una vez (p. ej. al pasar de la 0.0.x, con CSS inline, a la 0.1).

## CSP (validada en VSCode 1.145.3 y 1.151)

| Directiva | Valor relevante | Consecuencia |
|---|---|---|
| `style-src` | `'self' 'unsafe-inline'` | ✅ `<style>` inline funciona |
| `script-src` | `'self' 'unsafe-eval' blob:` + Trusted Types | ❌ `<script>` inline no se ejecuta (D-007) · ✅ `<script src>` junto a `workbench.html` sí (D-014) |
| `img-src` | `'self' data: blob: https: …` | ✅ imágenes copiadas junto a `workbench.html` (D-005) |
| `connect-src` | `'self' https: ws:` | ✅ `fetch` de `newt-skins.css` (origen `'self'`) para la recarga en vivo |

## Archivos que Newt crea

Todos junto a `workbench.html` o `product.json`, y todos con prefijo reconocible:

| Archivo | Cuándo | Se borra en |
|---|---|---|
| `workbench.html.newt-bak`, `product.json.newt-bak`, `newt-backup.json` | Primera escritura para un commit de VSCode | Desinstalar |
| `newt-skins.css`, `newt-runtime.js` | Al activar | Desinstalar (en pausa `newt-skins.css` queda vacío) |
| `newt-asset-*` | Skins con assets (wallpaper) | Pausar / Desinstalar / cuando dejan de usarse |
| `newt.lock` | Durante una escritura | Al terminar (huérfano a los 15 s) |
| `*.newt-tmp` | Durante una escritura atómica | Al terminar |

## Escritura

1. Lock → leer → transformar en memoria → backup si hace falta → assets → `workbench.html.newt-tmp` → `rename` (con reintentos en Windows) → `product.json` igual.
2. Si falla `product.json`, se revierte `workbench.html` (nunca queda el aviso de "corrupta" a medias).
3. Permisos (`EACCES`/`EPERM`/`EROFS`) → `NewtError("NO_PERMISSION")` con la ruta; la UI ofrece «Abrir carpeta» / «Copiar ruta».
   - Windows *user install* (`%LOCALAPPDATA%\Programs\Microsoft VS Code`): no requiere admin.
   - Windows *system install* (`Program Files`), macOS `/Applications`, Linux `/usr/share/code`: requiere permisos. Newt **no** se auto-eleva (D-006).

## Checksums

`product.json → checksums` contiene sha256 (base64 sin `=`) de archivos del core, incluido `workbench.html`. Si no coincide, VSCode muestra *"installation appears to be corrupt"*.

- Con `newt.fixChecksums: true`: se recalcula **solo** la entrada de `workbench.html`, editando el texto.
- VSCode lee `product.json` al arrancar el proceso principal: tras **recargar** una ventana compara con el valor viejo y muestra el aviso; tras **reiniciar** VSCode ya no (D-012).
- Uninstall escribe el checksum del archivo limpio: si este es el original, coincide con el valor original (D-010).

## Actualizaciones de VSCode

Un update reemplaza `workbench.html` y `product.json` → el bloque desaparece y los backups quedan obsoletos (otro `commit`). Al arrancar, el controlador compara el hash del bloque en disco con el de la config: si difieren y `newt.autoReinject` está activo, reaplica (rehaciendo backups) y pide recargar con un único aviso.

## Desinstalación de la extensión

`vscode:uninstall` → `dist/uninstall.js` recorre `~/.newt/installs.json` y restaura cada instalación (D-010).

## Riesgos conocidos

- Selectores de VSCode cambian entre versiones → las skins deben usar selectores estables (`.part.*`, `.monaco-workbench`) y degradar sin romper.
- Otra extensión que también parchea `workbench.html` (Custom CSS Loader, etc.) → Newt solo toca lo que está entre sus marcadores; «Newt: Diagnóstico» avisa si detecta cambios ajenos.
- Detección de "esta ventana necesita recargar" en el arranque: si otra ventana escribe entre que esta carga el HTML y arranca su host de extensiones, no se detecta (ventana de ~1 s; se corrige al recargar).
