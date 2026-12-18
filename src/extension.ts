// Punto de entrada de la extensión.
// Responsabilidad: registrar comandos y arrancar el controlador. No contiene lógica de
// parcheo: delega en controller.ts → core/.

import * as vscode from "vscode";
import { Newt } from "./controller";
import { chooseSkins, choosePreset, clearWallpaper, setWallpaper, showMenu } from "./ui/menu";
import { NewtPanel } from "./ui/panel";
import { initLog } from "./util/log";

export function activate(context: vscode.ExtensionContext): void {
  initLog(context);
  const newt = new Newt(context);
  context.subscriptions.push(newt);

  context.subscriptions.push(vscode.window.registerWebviewViewProvider(NewtPanel.viewId, new NewtPanel(newt)));

  const commands: Record<string, () => unknown> = {
    "newt.menu": () => showMenu(newt),
    "newt.openPanel": () => vscode.commands.executeCommand("workbench.view.extension.newt"),
    "newt.install": () => newt.enable(),
    "newt.toggle": () => (newt.enabled ? newt.pause() : newt.enable()),
    "newt.chooseSkins": () => chooseSkins(newt),
    "newt.presets": () => choosePreset(newt),
    "newt.setWallpaper": () => setWallpaper(newt),
    "newt.clearWallpaper": () => clearWallpaper(newt),
    "newt.reload": () => (newt.enabled ? newt.apply("user") : newt.enable()),
    "newt.doctor": () => newt.doctor(),
    "newt.openGuide": () => newt.openGuide(),
    "newt.uninstall": () => newt.uninstall(),
  };
  for (const [id, run] of Object.entries(commands)) {
    context.subscriptions.push(vscode.commands.registerCommand(id, run));
  }

  void newt.start();
}

export function deactivate(): void {
  // Nada que limpiar: la inyección persiste a propósito hasta "Newt: Pausar/Desinstalar".
  // Si la extensión se desinstala, el hook vscode:uninstall (src/uninstall.ts) restaura VSCode.
}
