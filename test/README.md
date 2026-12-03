# Tests

`npm test` → `node --import tsx --test "test/**/*.test.ts"` (Node ≥ 22). Sin VSCode: se prueba newt-core y newt-skins, que no dependen de la API `vscode`.

| Archivo | Qué cubre |
|---|---|
| `patcher.test.ts` | insertar/quitar bloque, idempotencia, CRLF y LF byte a byte, CSS malicioso |
| `integrity.test.ts` | checksum contra el valor real de VSCode 1.145.3, edición de una sola entrada, forks sin checksums |
| `installer.test.ts` | extremo a extremo sobre una instalación falsa: backup, checksum, pausa, desinstalación byte a byte, assets, update de VSCode, lock, diagnóstico, registro |
| `workbench.test.ts` | resolución de rutas por clave de checksum y por sondeo, error NOT_FOUND |
| `skins.test.ts` | skins del repo válidas, validación de manifest, composición, settings validados (incl. posición, blur, imagen pesada) |
| `skin-rules.test.ts` | reglas de docs/SKINS.md sobre todas las skins: `.monaco-workbench`, sin `nth-child` ni `!important`, animaciones protegidas, capas sin eventos |
| `doctor.test.ts` | informe de diagnóstico: casos sano, sin permisos, checksum roto, desactualizado, otras extensiones |

## Fixtures

`test/fixtures/` contiene archivos reales de una instalación de VSCode, con la versión en el nombre:

- `workbench-<versión>.html`: copia exacta (CRLF incluido; `.gitattributes` evita que git la normalice).
- `product-<versión>.json`: recorte de `product.json` con `version`, `commit` y `checksums`.

Al soportar una versión nueva de VSCode, añadir sus fixtures en vez de reemplazar los existentes.
