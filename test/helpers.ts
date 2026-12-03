// Utilidades de test: instalación falsa de VSCode en una carpeta temporal, construida
// con los fixtures reales (test/fixtures/*-<versión>.*).

import { promises as fs } from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

export const FIXTURES = path.join(__dirname, "fixtures");
export const WORKBENCH_FIXTURE = path.join(FIXTURES, "workbench-1.145.3.html");
export const PRODUCT_FIXTURE = path.join(FIXTURES, "product-1.145.3.json");
export const WORKBENCH_KEY = "vs/code/electron-browser/workbench/workbench.html";

export interface FakeInstall {
  appRoot: string;
  workbenchHtml: string;
  productJson: string;
  cleanup(): Promise<void>;
}

export async function fakeInstall(dirName = "electron-browser"): Promise<FakeInstall> {
  const appRoot = await fs.mkdtemp(path.join(os.tmpdir(), "newt-test-"));
  const workbenchDir = path.join(appRoot, "out", "vs", "code", dirName, "workbench");
  await fs.mkdir(workbenchDir, { recursive: true });
  const workbenchHtml = path.join(workbenchDir, "workbench.html");
  const productJson = path.join(appRoot, "product.json");
  await fs.copyFile(WORKBENCH_FIXTURE, workbenchHtml);
  await fs.copyFile(PRODUCT_FIXTURE, productJson);
  await fs.writeFile(path.join(workbenchDir, "workbench.js"), "// fake\n");
  return {
    appRoot,
    workbenchHtml,
    productJson,
    cleanup: () => fs.rm(appRoot, { recursive: true, force: true }),
  };
}
