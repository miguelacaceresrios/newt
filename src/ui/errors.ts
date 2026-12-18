// Convierte errores en mensajes que dicen qué pasó y qué hacer, con botones de acción.

import * as path from "node:path";
import * as vscode from "vscode";
import { NewtError, readOnlyPackage } from "../core/errors";
import { log } from "../util/log";

export async function showError(err: unknown, retry?: () => unknown): Promise<void> {
  log.error(err instanceof Error ? err : String(err));

  if (!(err instanceof NewtError)) {
    const msg = err instanceof Error ? err.message : String(err);
    const pick = await vscode.window.showErrorMessage(`Newt no pudo completar la operación: ${msg}`, "Ver log");
    if (pick) log.show();
    return;
  }

  switch (err.code) {
    case "NO_PERMISSION": {
      const dir = err.path ? path.dirname(err.path) : "";
      const sandbox = readOnlyPackage(err.path ?? "");
      if (sandbox) {
        await vscode.window.showErrorMessage(
          `Este VSCode viene de ${sandbox}, que instala la aplicación en modo solo lectura: Newt no puede ` +
            "modificarla. Instala VSCode con el paquete .deb, .rpm o .tar.gz de code.visualstudio.com. No se cambió nada.",
        );
        return;
      }
      const pick = await vscode.window.showErrorMessage(
        "Newt no tiene permiso para modificar la instalación de VSCode. Suele pasar cuando VSCode está " +
          "instalado para todos los usuarios (Program Files, /Applications, /usr/share). Puedes instalar " +
          "VSCode en modo usuario o dar permiso de escritura a esa carpeta. No se cambió nada.",
        "Abrir carpeta",
        "Copiar ruta",
      );
      if (pick === "Abrir carpeta" && dir) await vscode.env.openExternal(vscode.Uri.file(dir));
      if (pick === "Copiar ruta" && dir) await vscode.env.clipboard.writeText(dir);
      return;
    }
    case "NOT_FOUND": {
      const pick = await vscode.window.showErrorMessage(
        `${err.message} Puede que esta versión aún no esté soportada. No se cambió nada.`,
        "Diagnóstico",
      );
      if (pick) await vscode.commands.executeCommand("newt.doctor");
      return;
    }
    case "BUSY": {
      const pick = await vscode.window.showWarningMessage(`${err.message} Inténtalo en unos segundos.`, "Reintentar");
      if (pick && retry) await retry();
      return;
    }
    case "MALFORMED": {
      const pick = await vscode.window.showErrorMessage(`${err.message}`, "Diagnóstico");
      if (pick) await vscode.commands.executeCommand("newt.doctor");
      return;
    }
  }
}
