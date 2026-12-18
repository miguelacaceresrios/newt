# Contribuir a Newt

Node ≥ 22.

```bash
npm install
npm run build        # o: npm run watch
npm test             # 52 tests con fixtures reales de VSCode 1.145.3
npm run typecheck
npm run package      # genera el .vsix
```

`F5` → "Run Newt (Extension Development Host)". Ojo: parchea tu VSCode real (se revierte con **Pausar** o **Desinstalar**).

Estado y pendientes en [ROADMAP.md](docs/ROADMAP.md). Más: [arquitectura](docs/ARCHITECTURE.md) · [formato de skins](docs/SKINS.md) · [inyección](docs/INJECTION.md) · [decisiones](docs/DECISIONS.md).
