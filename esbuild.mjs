// Build de la extensión (host de extensiones, Node/CommonJS).
// Dos entradas:
//   - extension.ts → dist/extension.js   (la extensión)
//   - uninstall.ts → dist/uninstall.js   (hook "vscode:uninstall": Node puro, sin API vscode)
// runtime/ NO se bundlea aquí. --production minifica y quita sourcemaps (lo usa vscode:prepublish).
import * as esbuild from "esbuild";

const watch = process.argv.includes("--watch");
const production = process.argv.includes("--production");

const ctx = await esbuild.context({
  entryPoints: ["src/extension.ts", "src/uninstall.ts"],
  bundle: true,
  outdir: "dist",
  platform: "node",
  format: "cjs",
  target: "node20",
  external: ["vscode"],
  sourcemap: !production,
  minify: production,
  logLevel: "info",
});

if (watch) {
  await ctx.watch();
} else {
  await ctx.rebuild();
  await ctx.dispose();
}
