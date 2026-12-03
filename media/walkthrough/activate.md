# Cómo funciona Newt

VSCode no permite cambiar su interfaz más allá de los colores del tema. Newt lo consigue añadiendo
un pequeño bloque de CSS a un archivo interno de VSCode (`workbench.html`).

- **Siempre hay backup.** Antes de tocar nada, Newt guarda una copia.
- **Es reversible.** «Pausar» o «Desinstalar» dejan VSCode exactamente como estaba.
- **Sin avisos raros.** Newt corrige el checksum para que VSCode no diga que la instalación está corrupta.
- **Sobrevive a las actualizaciones.** Cuando VSCode se actualiza, Newt vuelve a aplicar tus skins solo.
