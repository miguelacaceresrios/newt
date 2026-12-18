# Cómo funciona Newt

VSCode no permite cambiar su interfaz más allá de los colores del tema. Newt lo consigue añadiendo
un pequeño bloque de CSS a un archivo interno de VSCode (`workbench.html`).

- **Siempre hay backup.** Antes de tocar nada, Newt guarda una copia.
- **Es reversible.** «Pausar» quita las skins al instante y «Desinstalar» deja VSCode exactamente como estaba.
- **¿«Instalación corrupta»?** Puede salir al recargar tras activar. Cierra VSCode del todo y vuelve a abrirlo: Newt ya corrigió el checksum y el aviso desaparece.
- **Sobrevive a las actualizaciones.** Cuando VSCode se actualiza, Newt vuelve a aplicar tus skins solo.
