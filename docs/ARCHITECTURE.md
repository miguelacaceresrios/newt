# Arquitectura

## Dos mundos de ejecución

Newt corre en dos procesos distintos que **no comparten memoria ni API**:

| | Host de extensiones | Renderer del workbench |
|---|---|---|
| Código | `src/**` (TS → `dist/extension.js`) | CSS de `skins/**` y `runtime/newt-runtime.js` |
| Acceso | API `vscode`, Node, disco | Solo DOM |
| Llega por | Carga normal de la extensión | Cargador fijo en `workbench.html` → `newt-skins.css` + `newt-runtime.js` (D-014) |

La extensión **escribe** en disco; lo inyectado **solo pinta**. Todo lo que el workbench necesite saber (config, imágenes) se resuelve en el host y viaja como variables CSS o como archivos `newt-asset-*` junto a `workbench.html`.

## Capas

```
src/
├─ extension.ts      activate/deactivate: registra comandos y arranca el controlador
├─ controller.ts     estado (activo/pausa/recargar/error), cola de operaciones, avisos
├─ config.ts         lectura/escritura de settings newt.*
├─ uninstall.ts      hook vscode:uninstall (Node puro → dist/uninstall.js)
├─ ui/               todo lo que el usuario ve
│  ├─ statusBar.ts   icono con estado
│  ├─ menu.ts        menú y selectores (skins, wallpaper, opacidad)
│  ├─ doctor.ts      informe de diagnóstico
│  └─ errors.ts      errores → mensajes con acciones
├─ core/             newt-core, SIN dependencia de vscode (testeable, usable desde el hook)
│  ├─ workbench.ts   localizar workbench.html y product.json
│  ├─ patcher.ts     construir/insertar/quitar el cargador NEWT (puro)
│  ├─ integrity.ts   checksums de product.json (puro)
│  ├─ backup.ts      .newt-bak ligados al commit de VSCode
│  ├─ assets.ts      archivos newt-asset-* (wallpaper)
│  ├─ installer.ts   applyPatch / removePatch / inspect
│  ├─ records.ts     ~/.newt/installs.json para el hook de desinstalación
│  ├─ watcher.ts     vigila workbench.html (otras ventanas, updates)
│  ├─ fsutil.ts      escritura atómica, lock entre ventanas
│  ├─ errors.ts      NewtError con código
│  └─ trace.ts       puente al logger
├─ skins/            newt-skins
│  ├─ types.ts       contrato + validación de skin.json
│  ├─ registry.ts    descubrir skins
│  ├─ settings.ts    settings → valores CSS validados + assets
│  └─ compose.ts     orden, conflictos, variables, CSS final
└─ util/log.ts       LogOutputChannel "Newt"
runtime/             newt-runtime.js: recarga en vivo de newt-skins.css (solo DOM)
skins/<id>/          skin.json + css
```

Regla: `core/` y `skins/` no importan `vscode`. La UI depende de ellos, nunca al revés.

## Flujo de «Newt: Activar»

1. Primera vez: consentimiento (modal, o el botón «Empezar» del aviso de bienvenida).
2. Si no hay skins elegidas → selector de skins.
3. `controller.build()`: `registry` carga skins, `settings` valida los valores, `compose` arma el CSS.
4. `installer.applyPatch()`: lock → assets → `newt-runtime.js` → `newt-skins.css` → (solo si falta el cargador) backup → `workbench.html` → checksum.
5. Se registra la instalación en `~/.newt/installs.json` y el commit en `globalState`.
6. La primera vez: aviso «Recargar ahora» + icono «Recargar». Después, cada cambio se ve al instante (el runtime lee `newt-skins.css`).

## Arranque (`onStartupFinished`)

1. Se lee el hash del cargador en disco. Si `workbench.html` es más nuevo que el arranque del host, esta ventana no lo cargó: estado «Recargar».
2. Si Newt está activo y el hash no coincide con la config (típicamente tras un update de VSCode) → reaplica y avisa una vez (`newt.autoReinject`), o pregunta si está desactivado.
3. Se vigila `workbench.html`: si otra ventana cambia lo inyectado, el icono pasa a «Recargar» sin notificaciones.

## Cambios de configuración

`onDidChangeConfiguration` → si afecta a `newt.skins`, `newt.wallpaper.*` o `newt.fixChecksums`, y Newt está activo, la ventana con foco reaplica tras 600 ms de calma (D-011).
