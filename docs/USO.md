# Uso de Newt

Referencia completa para el día a día. El resumen está en el [README](../README.md).

## Comandos

| Comando | Qué hace |
|---|---|
| `Newt: Menú` | Todas las opciones en un solo sitio (también con clic en el icono de la barra de estado) |
| `Newt: Activar` | Activa Newt; la primera vez pide confirmación y ofrece elegir skins |
| `Newt: Elegir skins…` | Lista con casillas de las skins disponibles |
| `Newt: Elegir wallpaper…` | Selector de imagen + intensidad; activa la skin `wallpaper` sola |
| `Newt: Quitar wallpaper` | Quita la imagen y desactiva la skin |
| `Newt: Pausar / reanudar` | Quita las skins sin desinstalar (útil al compartir pantalla) |
| `Newt: Reaplicar skins` | Vuelve a aplicar la configuración actual |
| `Newt: Guía de inicio` | Abre el paso a paso en la página de bienvenida de VSCode |
| `Newt: Diagnóstico` | Informe del estado: rutas, permisos, checksum, backups, conflictos con otras extensiones |
| `Newt: Desinstalar (restaurar VSCode)` | Restaura los archivos originales y borra los backups |

## Configuración

Todo se puede hacer desde los comandos, pero también desde `settings.json` (solo ajustes de usuario):

```jsonc
"newt.skins": ["wallpaper"],
"newt.wallpaper.image": "C:\\Users\\<user>\\Pictures\\fondo.png",
"newt.wallpaper.opacity": 0.12,   // 0..1
"newt.wallpaper.size": "cover",   // cover | contain | auto
"newt.wallpaper.position": "center", // center | top | bottom | left | right
"newt.wallpaper.blur": 0,         // px de desenfoque, 0..40
"newt.autoReinject": true,        // reaplicar tras actualizar VSCode
"newt.fixChecksums": true,        // evitar el aviso de "instalación corrupta"
"newt.showStatusBar": true
```

## Si algo va mal

- **No tengo permisos**: VSCode está instalado para todos los usuarios (Program Files, /Applications, /usr/share). Instálalo en modo usuario o da permiso de escritura a esa carpeta. Newt nunca pide permisos de administrador por su cuenta.
- **«Your Code installation appears to be corrupt»**: cierra VSCode del todo y vuelve a abrirlo: el aviso desaparece. VSCode solo lee el checksum al arrancar, no al recargar una ventana.
- **Algo se ve raro**: `Newt: Pausar` → recargar. Si se arregla, es una skin; `Newt: Diagnóstico` ayuda a ver cuál.
- **Uso otra extensión de personalización** (Custom CSS Loader, Background…): pueden convivir; el diagnóstico avisa si detecta sus cambios.

Detalles de qué archivos toca Newt y cómo se restauran: [INJECTION.md](INJECTION.md).
