# Skins

Una skin es una carpeta `skins/<id>/` con un `skin.json` y sus recursos.

## `skin.json`

```json
{
  "id": "wallpaper",
  "name": "Wallpaper",
  "version": "0.0.1",
  "description": "Imagen de fondo detrás del workbench.",
  "css": ["style.css"],
  "js": [],
  "settings": ["newt.wallpaper.image", "newt.wallpaper.opacity"],
  "conflicts": []
}
```

| Campo | Req. | Notas |
|---|---|---|
| `id` | sí | kebab-case, único, igual al nombre de la carpeta |
| `name`, `version` | sí | `version` en semver |
| `css` | no | rutas relativas; se concatenan en orden |
| `js` | no | **aún no soportado** (la CSP bloquea scripts inline, D-007): se avisa y se ignora |
| `settings` | no | claves `newt.*` que lee; se validan en `skins/settings.ts` y `compose.ts` las expone como CSS vars |
| `conflicts` | no | ids que no pueden estar activos a la vez |

## Composición

- Orden = orden en `newt.skins`. En conflicto de CSS gana la última.
- Cada skin se envuelve en `/* newt:skin=<id> */` para ubicarla en DevTools (`Help → Toggle Developer Tools`).
- Settings → variables en `:root`, en kebab-case: `newt.wallpaper.opacity` → `--newt-wallpaper-opacity`, `newt.wallpaper.imageLight` → `--newt-wallpaper-image-light`. Solo se emiten las de skins activas; un test comprueba que cada `var(--newt-*)` de una skin la genera algún setting que declara.
- Una skin inválida, inexistente o en conflicto se omite con un aviso: nunca rompe el resto.
- Un setting nuevo que lean las skins necesita su validador en `src/skins/settings.ts` (el valor nunca llega crudo al CSS).

## Reglas para escribir CSS

- Prefijar todo con `.monaco-workbench` para no filtrar estilos a webviews.
- Selectores estables (`.part.titlebar`, `.part.statusbar`, `.tabs-container`, `.monaco-scrollable-element`). Evitar clases generadas o `nth-child` frágiles.
- Sin `!important` (lo comprueba `test/skin-rules.test.ts`). Única excepción: `translucent` (D-016), que lo explica en su CSS. Si VSCode aplica estilos inline, rodearlos (como hace `scrollbar` con `border` + `background-clip`) antes que forzarlos.
- Nada que bloquee eventos: capas decorativas con `pointer-events: none`.
- Accesibilidad: con temas de alto contraste (`.monaco-workbench.hc-black`, `.hc-light`) las capas decorativas se ocultan.
- Animaciones solo dentro de `@media (prefers-reduced-motion: no-preference)` y bajo `.monaco-workbench.monaco-enable-motion` (VSCode quita esa clase si el usuario activa «Reducir movimiento»). Cortas (≤ 150 ms) y una sola vez.
- Los menús contextuales del editor viven en un shadow DOM: el CSS de la página no entra. Solo se puede actuar sobre el contenedor `.shadow-root-host`.
- Los sliders miden 8px en listas y 14px/12px en el editor: un borde de la mitad o más los hace invisibles.
- Antes de escribir un selector, comprobarlo en `out/vs/workbench/workbench.desktop.main.css` de una instalación real y anotar la versión en un comentario.
- Las reglas de esta sección las verifica `test/skin-rules.test.ts` sobre todas las skins.

## Skins incluidas

| id | Estado | Qué hace |
|---|---|---|
| `test` | F1 | Línea de 2px en la status bar; valida que la inyección funciona |
| `wallpaper` | F2 | Imagen de fondo: intensidad, ajuste, posición, desenfoque, solo editor, imagen clara y rotación |
| `scrollbar` | F2 | Scrollbars finos y redondeados; se ensanchan al pasar el ratón (área de arrastre intacta) |
| `tabs` | F2 | Subrayado de acento en la pestaña activa; esquinas redondeadas con la interfaz clásica |
| `translucent` | 0.3 | Automática con el wallpaper: imagen detrás y paneles translúcidos. Única con `!important` (D-016) |
| `motion` | F2 | Aparición suave de menús contextuales y autocompletado |

Validadas a la vista en VSCode 1.151 (Windows, interfaz moderna).

## Wallpaper: cómo llega la imagen

Decidido en D-005: la imagen se **copia** junto a `workbench.html` como `newt-asset-wallpaper-<hash>.<ext>` y se referencia relativa:

```css
:root { --newt-wallpaper-image: url("./newt-asset-wallpaper-1a2b3c4d5e.png"); }
```

- Formatos: png, jpg/jpeg, gif, webp, avif, bmp, svg.
- La ruta se normaliza: se quitan comillas (al pegar «Copiar como ruta» de Windows) y se expanden `~` y `${userHome}`.
- Si la imagen no existe o el formato no vale, se avisa y el wallpaper no se aplica (el resto de skins sí).
- Lo más cómodo para el usuario: **Newt: Elegir wallpaper…** (selector de archivos + intensidad).
