# Newt
 
Personalización real de la interfaz de VSCode: wallpaper, title bar, tabs, scrollbar, cursores y animaciones. Va más allá de los temas, que solo cambian colores.
 
Funciona inyectando un loader en el `workbench.html` de VSCode. Lo que lo diferencia de Custom CSS and JS Loader:
 
- **Sobrevive a las actualizaciones:** detecta cuándo VSCode cambió y vuelve a inyectar solo.
- **Skins componibles:** cada parte (wallpaper, tabs, cursor…) es un módulo que se activa por separado; no es un CSS de todo o nada.
- **Recarga en vivo:** editas una skin y se ve al instante, sin reiniciar VSCode.
- **Sin aviso de "instalación corrupta":** corrige el checksum después de parchear.
## Estado
 
**F0 lista** (estructura y documentación). Siguiente: **F1**, la primera inyección real con una skin `test` visible. Detalle en [`ROADMAP.md`](ROADMAP.md).
 
## Comandos
 
| Comando | Acción |
| --- | --- |
| `Newt: Install` | Hace backup y parchea el workbench |
| `Newt: Uninstall` | Restaura el original desde el backup |
| `Newt: Reload Skins` | Vuelve a aplicar las skins activas |
| `Newt: Status` | Muestra si está inyectado y qué skins hay activas |
 
Después de `Install` o `Uninstall` hay que reiniciar VSCode.
 
## Skins
 
Se activan y configuran desde los ajustes de VSCode. La primera es **wallpaper** (imagen, opacidad y tamaño). Formato de una skin en [`SKINS.md`](SKINS.md).
 
## Estructura
 
```
src/core/     inyección: ubicar workbench, backup, parcheo, checksum, detectar updates
src/skins/    tipos, registro y composición de skins
src/live/     recarga en vivo por WebSocket
runtime/      código que corre dentro de VSCode
```
 
## Desarrollo
 
```
npm install
npm run build
```
 
Para probar, abre la carpeta en VSCode y pulsa `F5`; se abre una ventana con la extensión cargada.
 
## Reglas
 
- Siempre backup antes de parchear.
- `Install` y `Uninstall` se pueden correr varias veces sin romper nada.
- Nunca pedir permisos de administrador.
- La ruta del `workbench.html` se busca desde `vscode.env.appRoot`, probando `electron-browser` y `electron-sandbox`.
Más contexto: [`ARCHITECTURE.md`](ARCHITECTURE.md), [`INJECTION.md`](INJECTION.md), [`DECISIONS.md`](DECISIONS.md).

 
