![Newt: wallpaper, tabs, scrollbar and animations for VSCode](docs/images/banner-spectrum.png)

# Newt

A color theme only changes colors. **Newt** changes the VSCode interface itself: a wallpaper behind your code, slim scrollbars, an accent on the active tab and menus that fade in. Turn on only what you like, see it instantly, and undo it with one click.

> 🇪🇸 [Leer en español](README.es.md) · The interface is in Spanish for now; English is coming next.

![VSCode with a Newt wallpaper](docs/images/wallpaper.png)

## Get started in a minute

1. Install Newt and click **Empezar** (Start) in the welcome message.
2. Pick a preset or the skins you like, or choose a background image.
3. Reload the window **once**. From then on, every change shows up instantly.

Everything lives in the **Newt panel** (the **N** in the activity bar): on/off switch, presets, skins and wallpaper sliders for intensity and blur that update as you drag. The paint-bucket icon in the status bar opens the same options as a quick menu.

## Presets

Move through the list and each preset previews live; **Enter** keeps it, **Esc** puts things back.

![Newt presets](docs/images/presets.png)

| Preset | What you get |
| --- | --- |
| **Minimal** | Slim scrollbars, tab accent and soft animations. No image. |
| **Cozy** | Translucent UI: a slightly blurred wallpaper shows through every panel. |
| **Focus** | A very faint wallpaper behind the code only, no animations. |
| **Original** | No skins: VSCode as it ships. |

## Skins

| Skin | What it does |
| --- | --- |
| **Wallpaper** | Background image **behind a translucent UI** (or as a faint veil on top), with intensity, fit, position and blur; behind the whole window or just the editor; a separate image for light themes; rotate several images |
| **Slim scrollbar** | Thin, rounded scrollbars that widen on hover |
| **Tab accent** | A colored underline on the active tab, in your theme's focus color |
| **Soft animations** | Menus and suggestions fade in; respects "Reduce Motion" |
| **Test** | A pink line on the status bar, to check that Newt works |

Colors still come from your theme, and with high-contrast themes the decorative layers switch off.

![Translucent UI](docs/images/translucent.png)

| Wallpaper only behind the editor | Light theme with its own image |
| --- | --- |
| ![Wallpaper behind the editor only](docs/images/editor-only.png) | ![Light theme wallpaper](docs/images/light.png) |

## Safe by design

To change the interface, Newt adds a small loader to an internal VSCode file.

- **It backs up first.** Pausing removes the skins instantly; **Uninstall** restores VSCode byte for byte.
- **It survives VSCode updates:** after an update Newt re-applies your skins on its own.
- **Uninstalling the extension directly** also restores VSCode on the next restart.

> **"Your Code installation appears to be corrupt"?** It can show up right after activating Newt and reloading. Close VSCode completely and open it again: the warning goes away. VSCode only checks its files at startup, and switching skins never triggers it.

## Commands

| Command | What it does |
| --- | --- |
| `Newt: Menú` | Every option in one place |
| `Newt: Presets…` | Ready-made combinations, with live preview |
| `Newt: Elegir skins…` | Turn skins on and off, with live preview |
| `Newt: Elegir wallpaper…` | Background image and intensity |
| `Newt: Pausar / reanudar` | Remove the skins instantly (handy when screen sharing) |
| `Newt: Diagnóstico` | Checks that everything is fine |
| `Newt: Desinstalar (restaurar VSCode)` | Puts VSCode back as it was |

All settings and troubleshooting (in Spanish): [docs/USO.md](docs/USO.md).

## Requirements

- VSCode 1.95 or later. Tested on Windows with VSCode 1.151; macOS and Linux are not tested yet.
- VSCode installed **for your user**, not system-wide. If it lives in Program Files, `/Applications` or `/usr/share`, Newt tells you it lacks permission; it never asks for admin rights. Snap and Flatpak installs are read-only and not supported.

## License

[MIT](LICENSE). Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).
