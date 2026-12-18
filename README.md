![Newt: wallpaper, tabs, scrollbar y animaciones para VSCode](docs/images/banner-spectrum.png)

# Newt

Un tema de colores solo cambia colores. **Newt** cambia la interfaz de VSCode: pon un wallpaper detrás del código, scrollbars finos y menús que aparecen con suavidad. Activa solo lo que quieras y quítalo con un clic.

![VSCode con un wallpaper de Newt](docs/images/wallpaper.png)

## Empieza en un minuto

1. Instala Newt y pulsa **Empezar** en el aviso de bienvenida.
2. Marca las skins que quieras o elige una imagen de fondo.
3. Pulsa **Recargar ahora**.

Todo lo demás está en el icono del cubo de pintura de la barra de estado:

![Menú de Newt](docs/images/menu.png)

## Skins

| Skin | Qué hace |
| --- | --- |
| **Wallpaper** | Imagen de fondo con intensidad, ajuste, posición y desenfoque |
| **Scrollbar fino** | Barras finas y redondeadas que se ensanchan al pasar el ratón |
| **Animaciones suaves** | Menús y autocompletado aparecen con suavidad; respeta «Reducir movimiento» |
| **Pestañas redondeadas** | Esquinas suaves en las pestañas (en VSCode reciente apenas se nota: ya vienen redondeadas) |
| **Test** | Una línea rosa en la barra de estado, para comprobar que Newt funciona |

Puedes combinarlas. Los colores siguen saliendo de tu tema y, con temas de alto contraste, lo decorativo se apaga solo.

## Sin miedo a romper nada

Para cambiar la interfaz, Newt añade un bloque de CSS a un archivo interno de VSCode. Por eso:

- **Antes de tocar nada guarda una copia**, y **Pausar** o **Desinstalar** dejan VSCode exactamente como estaba.
- **Sobrevive a las actualizaciones:** cuando VSCode se actualiza, Newt vuelve a aplicar tus skins solo.
- **Si desinstalas la extensión directamente**, Newt restaura VSCode al reiniciarlo.

> **¿«Your Code installation appears to be corrupt»?** Puede salir justo después de recargar. Cierra VSCode del todo y vuelve a abrirlo: el aviso desaparece. VSCode solo comprueba sus archivos al arrancar.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `Newt: Menú` | Todas las opciones en un sitio |
| `Newt: Elegir skins…` | Activa o desactiva skins |
| `Newt: Elegir wallpaper…` | Imagen de fondo e intensidad |
| `Newt: Pausar / reanudar` | Quita las skins sin desinstalar (útil al compartir pantalla) |
| `Newt: Diagnóstico` | Comprueba que todo esté bien |
| `Newt: Desinstalar (restaurar VSCode)` | Deja VSCode como estaba |

Todos los ajustes y la solución de problemas están en la [guía de uso](docs/USO.md).

## Requisitos

- VSCode 1.95 o posterior. Probado en Windows con VSCode 1.151.
- VSCode instalado **para tu usuario**, no para todo el equipo. Si está en Program Files, `/Applications` o `/usr/share`, Newt te avisará de que no tiene permiso. Nunca pide permisos de administrador.

## Licencia

[MIT](LICENSE). ¿Quieres colaborar? Mira [CONTRIBUTING.md](CONTRIBUTING.md).
