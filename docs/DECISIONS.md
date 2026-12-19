# Registro de decisiones

Formato: `D-NNN — título` · estado (aceptada / pendiente / reemplazada) · fecha.

---

### D-001 — TypeScript estricto + esbuild · aceptada · 2026-11-09
`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. Bundle único con esbuild (`vscode` externo). Sin webpack.

### D-002 — Rutas desde `vscode.env.appRoot` con sondeo · aceptada · 2026-11-09 (ampliada 2026-11-11)
La carpeta de `workbench.html` ha alternado entre `electron-sandbox` y `electron-browser`. Primero se usa la clave que declara `product.json → checksums` (la escribe el build de VSCode, es la fuente más fiable); si no existe (forks), se sondean ambos candidatos. Nunca se hardcodea la ruta de instalación.

### D-003 — Inyección inline entre marcadores · aceptada · 2026-11-09
`<!-- NEWT:BEGIN v=<ver> h=<hash> -->…<!-- NEWT:END -->`, inline, idempotente, escritura atómica. No se toca nada fuera de los marcadores salvo la entrada de checksum y los archivos `newt-*` (D-005).

### D-004 — Corregir checksum de product.json por defecto · aceptada · 2026-11-09
Evita el aviso de instalación corrupta. Configurable con `newt.fixChecksums`. Se edita el texto (no `JSON.stringify`) para cambiar solo ese valor.

### D-005 — Cómo llega la imagen del wallpaper · aceptada · 2026-11-11
Se **copia** la imagen junto a `workbench.html` como `newt-asset-wallpaper-<hash>.<ext>` y el CSS la referencia relativa (`url("./…")`). Validado contra la CSP real de VSCode 1.145.3: `img-src 'self'` lo permite. El hash (ruta + tamaño + mtime) cambia el nombre si cambia la imagen, evitando cachés. Todos los `newt-asset-*` se borran en pausa/desinstalación. Descartado data URI: inflaría `workbench.html` (que se lee en cada arranque de ventana).

### D-006 — Sin auto-elevación de privilegios · aceptada · 2026-11-09
Si la instalación no es escribible, Newt explica el motivo y ofrece «Abrir carpeta» / «Copiar ruta»; no ejecuta `sudo`/UAC.

### D-007 — Sin JS inyectado por ahora · aceptada · 2026-11-11
La CSP de `workbench.html` (1.145.3) tiene `script-src 'self' 'unsafe-eval' blob:` y `require-trusted-types-for 'script'`: un `<script>` inline **no se ejecuta**. `<style>` inline sí (`style-src 'unsafe-inline'`). Las skins solo aportan CSS; si declaran `js`, se avisa y se ignora. Cuando haga falta JS: copiar `newt-runtime.js` junto a `workbench.html` y cargarlo con `<script src>` (origen `'self'`), como los assets de D-005.

### D-008 — Settings con scope `application` y `extensionKind: ui` · aceptada · 2026-11-11
Newt modifica la instalación global: ningún `.vscode/settings.json` de un repositorio debe poder cambiar `newt.*` (riesgo real en cuanto haya skins de usuario con código). `extensionKind: ["ui"]` hace que en sesiones remotas (SSH, WSL, contenedores) la extensión corra en la máquina local, que es donde está el VSCode que se personaliza.

### D-009 — Node ≥ 22 para desarrollo · aceptada · 2026-11-11
Node 20 llegó a fin de vida en abril de 2026. Los tests usan `node --test` con globs y `tsx` para ejecutar TypeScript directamente.

### D-010 — Uninstall recalcula el checksum y existe un hook de desinstalación · aceptada · 2026-11-11
- `removePatch` quita el bloque y escribe como checksum el sha256 del archivo limpio: si este vuelve a ser el original, `product.json` queda byte a byte igual sin depender de un backup que pudiera ser de otra versión.
- Los backups llevan el `commit` de VSCode (`newt-backup.json`); de otro commit se consideran obsoletos y se rehacen.
- `vscode:uninstall` (`dist/uninstall.js`, Node puro) restaura cada instalación anotada en `~/.newt/installs.json` cuando el usuario desinstala la extensión sin pasar por «Newt: Desinstalar».

### D-011 — Ventanas múltiples: lock + solo aplica la ventana con foco · aceptada · 2026-11-11
Un cambio de config llega a todas las ventanas; solo la que tiene foco escribe. Un lock de archivo (`newt.lock`, huérfano a los 15 s) serializa escrituras. Cada ventana vigila `workbench.html` y, si cambia lo que ella cargó, muestra «Recargar» en la status bar en lugar de una notificación.

### D-012 — Aviso de «instalación corrupta» al recargar: se explica, no se oculta · aceptada · 2026-12-17
Comprobado en 1.151: VSCode carga `product.json` (con los checksums) al arrancar el proceso principal. Tras aplicar y **recargar la ventana** compara `workbench.html` con el checksum viejo y avisa; tras **cerrar y abrir** VSCode no. Newt lo dice en el mensaje de recarga y en la documentación. Resuelto en D-014: ahora solo pasa al activar o desinstalar.

### D-013 — Sin skins activas no se inyecta nada · aceptada · 2026-12-17
Si el CSS compuesto está vacío se quita el bloque en lugar de escribir uno vacío: VSCode queda en su estado original y no se pide recargar sin motivo.

### D-014 — Cargador fijo + CSS en archivo propio + recarga en vivo por sondeo · aceptada · 2026-12-18
`workbench.html` lleva solo `<link href="./newt-skins.css">` y `<script src="./newt-runtime.js">` (origen `'self'`, permitido por la CSP; validado en 1.151). El CSS compuesto va en `newt-skins.css`. Consecuencias:
- `workbench.html` y su checksum cambian al activar y al desinstalar, no con cada ajuste: el aviso de «corrupta» (D-012) deja de salir al cambiar de skin.
- `newt-runtime.js` lee `newt-skins.css` cada segundo (solo con la ventana visible; `fetch` a `'self'`, archivo de pocos KB) y lo aplica en un `<style>`: los cambios se ven al instante en todas las ventanas. Se descarta el servidor WebSocket planeado para F3: más piezas (puerto, token) para el mismo resultado.
- Pausar deja el cargador con un CSS vacío (instantáneo). «Desinstalar» es lo que restaura VSCode byte a byte.
- Esto revisa D-003 (CSS inline) y D-007 (ahora sí hay JS, pero desde archivo y solo DOM).

### D-015 — Panel lateral como webview · aceptada · 2026-12-18
Los ajustes continuos (intensidad, desenfoque) son incómodos en un QuickPick. Un `WebviewView` en la barra de actividades da deslizadores reales: durante el arrastre manda `preview` (como mucho cada 120 ms, sin guardar) y al soltar guarda el setting. El webview no confía en sus mensajes: el panel solo acepta claves conocidas y fija sus límites (`src/ui/panel.ts`), y `settings.ts` vuelve a validar todo (regla 7). CSP con nonce y sin recursos externos. El QuickPick se mantiene como menú rápido.

### D-016 — Interfaz translúcida por defecto, con `!important` justificado · aceptada · 2026-12-19
El wallpaper original (D-005) es una capa encima de todo con opacidad: más intensidad = interfaz más lavada y texto con menos contraste. El modo translúcido pone la imagen detrás (`z-index: -1` con `isolation`) y pinta cada panel con su color del tema mezclado con transparente (`color-mix`), así que el texto no pierde contraste.
- VSCode pinta los fondos de los paneles con estilo inline y, con la interfaz moderna, con `!important` de 5 clases: solo se pueden sobrescribir con `!important` y el prefijo `.monaco-workbench` ×3. Es la única skin con permiso (`IMPORTANT_OK` en `test/skin-rules.test.ts`).
- Es una skin aparte (`skins/translucent`) que no se elige a mano: `skinOrder` la añade tras `wallpaper` salvo con `newt.wallpaper.style = overlay`.
- La status bar queda opaca (su color cambia al depurar). El minimapa y el terminal se vuelven transparentes. Validado en 1.151 con tema oscuro y claro, ventana y solo editor.
