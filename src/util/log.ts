// Logger sobre un LogOutputChannel "Newt". Toda operación de escritura en disco se loguea
// (vía core/trace) para poder diagnosticar instalaciones fallidas.

import * as vscode from "vscode";
import { setTrace } from "../core/trace";

let channel: vscode.LogOutputChannel | undefined;

export function initLog(context: vscode.ExtensionContext): vscode.LogOutputChannel {
  channel = vscode.window.createOutputChannel("Newt", { log: true });
  context.subscriptions.push(channel);
  setTrace((message) => channel?.info(message));
  return channel;
}

export const log = {
  info: (message: string) => channel?.info(message),
  warn: (message: string) => channel?.warn(message),
  error: (message: string | Error) => channel?.error(message),
  show: () => channel?.show(true),
};
