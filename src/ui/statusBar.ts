// Icono de Newt en la status bar: el punto de entrada siempre visible.
// Estados: activo · en pausa · cambios pendientes de recargar · error.

import * as vscode from "vscode";

export type NewtState = "disabled" | "active" | "pending" | "error";

export interface StatusView {
  visible: boolean;
  state: NewtState;
  skins: readonly string[];
  error?: string | undefined;
}

export class StatusBar implements vscode.Disposable {
  private readonly item = vscode.window.createStatusBarItem("newt.status", vscode.StatusBarAlignment.Right, 100);

  constructor() {
    this.item.name = "Newt";
  }

  update(view: StatusView): void {
    const item = this.item;
    item.backgroundColor = undefined;
    item.color = undefined;
    switch (view.state) {
      case "pending":
        item.text = "$(paintcan) Recargar";
        item.tooltip = "Newt: hay cambios listos. Clic para recargar la ventana y verlos.";
        item.command = "workbench.action.reloadWindow";
        item.backgroundColor = new vscode.ThemeColor("statusBarItem.warningBackground");
        break;
      case "error":
        item.text = "$(paintcan) $(warning)";
        item.tooltip = `Newt: ${view.error ?? "algo falló"}\nClic para ver el diagnóstico.`;
        item.command = "newt.doctor";
        item.backgroundColor = new vscode.ThemeColor("statusBarItem.errorBackground");
        break;
      case "active":
        item.text = "$(paintcan)";
        item.tooltip =
          view.skins.length > 0
            ? `Newt activo · ${view.skins.join(", ")}\nClic para abrir el menú.`
            : "Newt activo, sin skins elegidas.\nClic para abrir el menú.";
        item.command = "newt.menu";
        break;
      case "disabled":
        item.text = "$(paintcan)";
        item.tooltip = "Newt en pausa.\nClic para abrir el menú.";
        item.command = "newt.menu";
        item.color = new vscode.ThemeColor("disabledForeground");
        break;
    }
    if (view.visible) item.show();
    else item.hide();
  }

  dispose(): void {
    this.item.dispose();
  }
}
