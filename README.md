![Newt: wallpaper, tabs, scrollbar y animaciones para VSCode](docs/images/banner.png)

# Newt

Personaliza la UI de VSCode de verdad (wallpaper, tabs, scrollbar, animaciones), más allá de lo que permite un tema de colores. Inyecta CSS en `workbench.html` a partir de **skins componibles**.

![VSCode con la skin wallpaper](docs/images/wallpaper.png)

> ⚠️ Newt modifica archivos de la instalación de VSCode. Siempre hace backup, y **Pausar** o **Desinstalar** dejan VSCode exactamente como estaba. Si al recargar sale «Your Code installation appears to be corrupt», cierra VSCode del todo y vuelve a abrirlo: el aviso desaparece. Más en [INJECTION.md](docs/INJECTION.md).

## Skins

| Skin | Qué hace |
| --- | --- |
| `wallpaper` | Imagen de fondo con intensidad, ajuste, posición y desenfoque |
| `scrollbar` | Barras finas que se ensanchan al pasar el ratón |
| `tabs` | Pestañas con esquinas redondeadas (con la interfaz moderna de VSCode 1.151 apenas cambia: ya las redondea) |
| `motion` | Menús y autocompletado aparecen con suavidad (respeta «Reducir movimiento») |
| `test` | Línea rosa en la barra de estado para comprobar que la inyección funciona |

Los colores siguen saliendo de tu tema. Con temas de alto contraste, lo decorativo se apaga solo.

## Usar

1. Instala la extensión → **Empezar** en el aviso de bienvenida.
2. Marca las skins que quieras o elige un wallpaper.
3. **Recargar ahora**.

Todo está en el icono 🎨 de la barra de estado:

![Menú de Newt](docs/images/menu.png)

Si dice **Recargar**, hay cambios esperando. Cuando VSCode se actualiza, Newt vuelve a aplicar las skins solo.

| Comando | Acción |
| --- | --- |
| `Newt: Menú` | Todas las opciones |
| `Newt: Pausar / reanudar` | Quita las skins sin desinstalar |
| `Newt: Diagnóstico` | Rutas, permisos, checksum, backups y conflictos |
| `Newt: Desinstalar (restaurar VSCode)` | Deja VSCode como estaba |

Lista completa de comandos, `settings.json` y solución de problemas en [USO.md](docs/USO.md).

## Desarrollo

Node ≥ 22.

```bash
npm install
npm run build        # o: npm run watch
npm test             # 52 tests con fixtures reales de VSCode 1.145.3
npm run typecheck
npm run package      # genera el .vsix
```

`F5` → "Run Newt (Extension Development Host)". Ojo: parchea tu VSCode real (se revierte con **Pausar** o **Desinstalar**).

## Estado

F1 y F2 están implementadas, con tests en verde y probadas en VSCode 1.151 (Windows). Falta probar macOS y Linux; después sigue F3 (recarga en vivo). Pendientes en [ROADMAP.md](docs/ROADMAP.md).

Más: [arquitectura](docs/ARCHITECTURE.md) · [formato de skins](docs/SKINS.md) · [decisiones](docs/DECISIONS.md)
