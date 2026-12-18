# Roadmap

Prioridad guiada por la experiencia de usuario: primero que **nunca se rompa nada** (tier S), luego que sea **cómodo** (tier A), luego **pulido** (tier B).

## Ahora

1. Publicar la 0.1.0.
2. Probar en macOS y Linux (pendiente: no hay equipo con esos sistemas).
3. Traducir la interfaz al inglés (el README ya está en inglés).
4. Resto de F3: skins del usuario y skins nuevas.

## F0 — Base ✅
- [x] Estructura del repo, config TS/esbuild y documentación

## F1 — newt-core + confianza (tier S) ✅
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
- [x] Validación en VSCode 1.151 limpio (Windows): se ve la skin `test`; pausa, desinstalar y hook dejan los archivos idénticos. El aviso de corrupción sale al recargar y se va al reiniciar (D-012)

## F2 — Comodidad (tier A) ✅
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
- [x] Validación del wallpaper (frente a menús y notificaciones) y de `scrollbar`, `tabs`, `motion` en 1.151
- [ ] Revisar a la vista `newt.wallpaper.position` y `size`

## F3 — newt-live, pulido y skins de usuario (tier B)
- [x] Recarga en vivo sin "Reload Window": cargador fijo + `newt-runtime.js` que sondea `newt-skins.css` (D-014; sustituye al WebSocket)
- [x] Vista previa en vivo en los selectores de skins y presets (Esc deshace)
- [x] Wallpaper: solo detrás del editor; imagen para tema claro; rotación de varias imágenes
- [x] Presets (Minimal, Cozy, Focus, Original)
- [x] `tabs` rediseñada: acento en la pestaña activa (en 1.151 la versión anterior no se notaba)
- [x] Aviso específico para VSCode de Snap/Flatpak (solo lectura)
- [ ] JS de skins vía archivo copiado (`<script src>` con origen `'self'`)
- [ ] Carpeta de skins del usuario (fuera de la extensión) + `Newt: Crear skin`
- [ ] Más skins: titlebar, sidebar, paneles flotantes

## F4 — Publicación
- [x] `repository`, icono, banner, palabras clave y capturas en el README
- [x] Licencia MIT
- [x] Publisher `miguelacaceresr`
- [ ] `.vsix` y/o Marketplace + Open VSX

## Fuera de alcance (tier D)
Auto-elevación de privilegios · selectores frágiles (`nth-child`, clases generadas) · JS que reordena la UI · animaciones largas o infinitas · tocar archivos de VSCode fuera de lo documentado · telemetría.
