# Roadmap

Prioridad guiada por la experiencia de usuario: primero que **nunca se rompa nada** (tier S), luego que sea **cómodo** (tier A), luego **pulido** (tier B).

## Ahora

1. **Validar F1 con `F5`:** activar → recargar → se ve la línea de la skin `test`; pausar → recargar → sin aviso de corrupción y `workbench.html` idéntico al original.
2. **Validar F2 con `F5`:** wallpaper (posición, desenfoque, que no tape menús ni notificaciones) y las skins `scrollbar`, `tabs`, `motion`.
3. **Primer commit** (el repo tiene `git init` pero ninguno).
4. **Decidir licencia y `repository`**, que bloquean F4.
5. Con eso cerrado, arrancar **F3**.

## F0 — Base ✅
- [x] Estructura del repo, config TS/esbuild y documentación

## F1 — newt-core + confianza (tier S) ✅ código · ⏳ validación manual
- [x] `workbench.ts`: rutas desde la clave de checksum + sondeo de candidatos
- [x] `backup.ts`: backup limpio ligado al commit de VSCode
- [x] `patcher.ts`: insertar/quitar bloque, idempotente, respeta CRLF, CSS escapado
- [x] `integrity.ts`: checksum editando solo esa entrada
- [x] `installer.ts`: escritura atómica, lock entre ventanas, rollback si falla product.json
- [x] Validar CSP → D-007 (sin JS inline), D-005 (imagen copiada)
- [x] Tests: idempotencia y restauración byte a byte con fixtures reales (1.145.3)
- [x] Hook `vscode:uninstall` + registro `~/.newt/installs.json`
- [x] Settings `scope: application`, `extensionKind: ui`
- [x] Primer uso guiado (onboarding + consentimiento)
- [x] Errores con acción (permisos, versión no soportada, ventana ocupada)
- [x] Reinyección automática tras update de VSCode con un único aviso
- [ ] **Validación manual** (F5): install → reload → se ve la línea de la skin `test`; pausa → reload → sin aviso de corrupción y archivo idéntico

## F2 — Comodidad (tier A) ✅ código · ⏳ validación manual
- [x] `registry.ts` + validación de `skin.json`
- [x] `compose.ts` con orden, conflictos y CSS vars desde settings validados
- [x] Skin `wallpaper` (D-005) con ocultación en alto contraste
- [x] Selector de skins (QuickPick con casillas)
- [x] Selector de wallpaper (diálogo de archivo) + intensidad con presets; activa la skin sola
- [x] Icono en la status bar con estado (activo / pausa / recargar / error) y menú
- [x] Pausar / reanudar sin desinstalar
- [x] Aplicar al cambiar la config (debounce, solo la ventana con foco)
- [x] `Newt: Diagnóstico` (tier B adelantado)
- [x] Guía *Get Started* nativa + context keys (`newt.enabled`, `newt.hasWallpaper`, `newt.needsReload`)
- [x] Skins `scrollbar`, `tabs`, `motion` (selectores verificados en 1.145)
- [x] Wallpaper: posición, desenfoque, aviso de imagen pesada
- [x] Aviso único si otra extensión parchea el workbench
- [x] Test que hace cumplir las reglas de SKINS.md
- [ ] **Validación manual** del wallpaper (posición, desenfoque, z-index frente a menús y notificaciones) y de las skins `scrollbar`, `tabs`, `motion`

## F3 — newt-live, pulido y skins de usuario (tier B)
- [ ] WebSocket loopback con token (CSP `connect-src ws:` validada): ver cambios sin "Reload Window"
- [ ] JS de skins vía archivo copiado (`<script src>` con origen `'self'`, D-007)
- [ ] Wallpaper: solo en el área del editor; imagen distinta para tema claro/oscuro
- [ ] Presets (combinaciones de skins listas para usar)
- [ ] Carpeta de skins del usuario (fuera de la extensión) + `Newt: Crear skin`
- [ ] Más skins: titlebar, sidebar, paneles flotantes

## F4 — Publicación
- [ ] Licencia (`LICENSE`) y campo `repository` en package.json
- [ ] Icono, README de marketplace, capturas/video
- [ ] `.vsix` y/o Marketplace + Open VSX

## Fuera de alcance (tier D)
Auto-elevación de privilegios · selectores frágiles (`nth-child`, clases generadas) · JS que reordena la UI · animaciones largas o infinitas · tocar archivos de VSCode fuera de lo documentado · telemetría.
