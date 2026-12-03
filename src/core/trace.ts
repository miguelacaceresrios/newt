// Traza de operaciones de disco. newt-core no depende de vscode: la capa de UI conecta
// aquí su logger (util/log.ts). Por defecto no hace nada (tests, hook de uninstall).

type TraceFn = (message: string) => void;

let sink: TraceFn = () => undefined;

export function setTrace(fn: TraceFn): void {
  sink = fn;
}

export function trace(message: string): void {
  sink(message);
}
