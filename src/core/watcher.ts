// Observa workbench.html mientras la ventana está abierta.
// Sirve para que TODAS las ventanas sepan que necesitan recargar cuando otra ventana
// (o una actualización) cambia lo inyectado, sin mostrar notificaciones repetidas.
// Se vigila la carpeta (no el archivo): la escritura atómica reemplaza el archivo y un
// watcher sobre el archivo dejaría de recibir eventos en Windows.

import { watch, type FSWatcher } from "node:fs";
import * as path from "node:path";

export interface Disposable {
  dispose(): void;
}

export function watchWorkbench(workbenchHtml: string, onChange: () => void, debounceMs = 300): Disposable {
  const name = path.basename(workbenchHtml);
  let timer: NodeJS.Timeout | undefined;
  let watcher: FSWatcher | undefined;
  try {
    watcher = watch(path.dirname(workbenchHtml), (_event, filename) => {
      if (filename && filename.toString() !== name) return;
      clearTimeout(timer);
      timer = setTimeout(onChange, debounceMs);
    });
    // Un error del watcher (carpeta borrada en un update) no debe tumbar la extensión.
    watcher.on("error", () => watcher?.close());
  } catch {
    watcher = undefined;
  }
  return {
    dispose() {
      clearTimeout(timer);
      watcher?.close();
    },
  };
}
