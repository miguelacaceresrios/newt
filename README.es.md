![Newt: wallpaper, tabs, scrollbar y animaciones para VSCode](docs/images/banner-spectrum.png)

# Newt

Un tema de colores solo cambia colores. **Newt** cambia la interfaz de VSCode: un wallpaper detrás del código, scrollbars finos, un acento en la pestaña activa y menús que aparecen con suavidad. Activa solo lo que quieras, míralo al instante y quítalo con un clic.

> 🇬🇧 [Read in English](README.md)

![VSCode con un wallpaper de Newt](docs/images/wallpaper.png)

## Empieza en un minuto

1. Instala Newt y pulsa **Empezar** en el aviso de bienvenida.
2. Elige un preset o las skins que quieras, o una imagen de fondo.
3. Recarga la ventana **una vez**. Desde ahí, cada cambio se ve al instante.

Todo está en el **panel de Newt** (la **N** de la barra de actividades): interruptor, presets, skins y deslizadores de intensidad y desenfoque del wallpaper que se ven mientras arrastras. El cubo de pintura de la barra de estado abre las mismas opciones como menú rápido.

## Presets

Muévete por la lista y cada preset se ve en vivo; **Enter** lo guarda y **Esc** lo deja como estaba.

![Presets de Newt](docs/images/presets.png)

| Preset | Qué tienes |
| --- | --- |
| **Minimal** | Scrollbar fino, acento en la pestaña y animaciones suaves. Sin imagen. |
| **Cozy** | Interfaz translúcida: un wallpaper algo desenfocado se ve a través de todos los paneles. |
| **Focus** | Wallpaper muy tenue solo detrás del código, sin animaciones. |
| **Original** | Sin skins: VSCode tal como viene. |

## Skins

| Skin | Qué hace |
| --- | --- |
| **Wallpaper** | Imagen de fondo **detrás de una interfaz translúcida** (o como velo tenue encima), con intensidad, ajuste, posición y desenfoque; en toda la ventana o solo detrás del editor; imagen propia para temas claros; rotación de varias imágenes |
| **Scrollbar fino** | Barras finas y redondeadas que se ensanchan al pasar el ratón |
| **Pestañas con acento** | Un subrayado del color de foco de tu tema en la pestaña activa |
| **Animaciones suaves** | Menús y autocompletado aparecen con suavidad; respeta «Reducir movimiento» |
| **Test** | Una línea rosa en la barra de estado, para comprobar que Newt funciona |

Los colores siguen saliendo de tu tema y, con temas de alto contraste, lo decorativo se apaga solo.

![Interfaz translúcida](docs/images/translucent.png)

| Wallpaper solo detrás del editor | Tema claro con su propia imagen |
| --- | --- |
| ![Wallpaper solo en el editor](docs/images/editor-only.png) | ![Wallpaper en tema claro](docs/images/light.png) |

## Sin miedo a romper nada

Para cambiar la interfaz, Newt añade un pequeño cargador a un archivo interno de VSCode.

- **Antes de tocar nada guarda una copia.** Pausar quita las skins al instante; **Desinstalar** deja VSCode byte a byte como estaba.
- **Sobrevive a las actualizaciones:** cuando VSCode se actualiza, Newt vuelve a aplicar tus skins solo.
- **Si desinstalas la extensión directamente**, Newt restaura VSCode al reiniciarlo.

> **¿«Your Code installation appears to be corrupt»?** Puede salir justo después de activar Newt y recargar. Cierra VSCode del todo y vuelve a abrirlo: el aviso desaparece. VSCode solo comprueba sus archivos al arrancar, y cambiar de skin nunca lo provoca.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `Newt: Menú` | Todas las opciones en un sitio |
| `Newt: Presets…` | Combinaciones listas, con vista previa en vivo |
| `Newt: Elegir skins…` | Activa o desactiva skins, con vista previa en vivo |
| `Newt: Elegir wallpaper…` | Imagen de fondo e intensidad |
| `Newt: Pausar / reanudar` | Quita las skins al instante (útil al compartir pantalla) |
| `Newt: Diagnóstico` | Comprueba que todo esté bien |
| `Newt: Desinstalar (restaurar VSCode)` | Deja VSCode como estaba |

Todos los ajustes y la solución de problemas están en la [guía de uso](docs/USO.md).

## Requisitos

- VSCode 1.95 o posterior. Probado en Windows con VSCode 1.151; macOS y Linux aún sin probar.
- VSCode instalado **para tu usuario**, no para todo el equipo. Si está en Program Files, `/Applications` o `/usr/share`, Newt te avisará de que no tiene permiso; nunca pide permisos de administrador. Las versiones de Snap y Flatpak son de solo lectura y no están soportadas.

## Licencia

[MIT](LICENSE). ¿Quieres colaborar? Mira [CONTRIBUTING.md](CONTRIBUTING.md).
