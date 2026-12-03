# Claude Motion Kit — instrucciones para Claude

Este repositorio conecta Claude con After Effects (MCP propio en `ae-mcp/`), Premiere Pro (MCP de npm `premiere-pro-mcp`), Figma (MCP oficial) y HyperFrames (CLI). Trae además skills (`skills/`) y documentación (`docs/`).

Si el usuario abrió Claude aquí, casi siempre quiere **instalar el kit** o **usarlo**.

## Instalar

Sigue [`docs/instalacion.md`](docs/instalacion.md) en este orden y **verifica cada paso antes de pasar al siguiente**. Que un comando no dé error no prueba nada: comprueba lo que la tabla indica.

1. **Requisitos**: `node -v` (20.19+), `ffprobe -version`. Si falta Node o es viejo, que el usuario instale el LTS de nodejs.org; no sigas sin eso. Detecta el SO (`uname` / PowerShell) y usa los comandos de ese sistema.
2. **After Effects** (sección 1). **Antes de empezar, pide al usuario que cierre After Effects por completo.** Desde `ae-mcp/`: `npm ci` → `npm run build` → `node dist/index.js --install-cep` → `node dist/index.js --doctor` → registrar con `claude mcp add ae -s user …` usando **rutas absolutas** (el `node` real de `command -v node` y la ruta absoluta a `dist/index.js`).
3. **Premiere** (sección 2), solo si el usuario lo usa. Con Premiere cerrado.
4. **Figma** (sección 3), solo si va a trabajar con storyboards.
5. **HyperFrames** (sección 4), solo si va a hacer overlays en HTML. `hyperframes doctor` tiene que salir en verde.
6. **Skills**: copiar `skills/*` a `~/.claude/skills/` y comprobar que existe `~/.claude/skills/ae-motion/SKILL.md`.
7. **Marca** (opcional): ofrecer crear `~/.ae-mcp/brand.json` a partir de `ae-mcp/brand.example.json` con los colores, fuentes y formatos del usuario ([`docs/tu-marca.md`](docs/tu-marca.md)).
8. Pedir al usuario que **reinicie Claude** y abra After Effects; luego `ae_status` debe dar `connected: true`.

Si algo falla: `node dist/index.js --doctor` y [`docs/problemas-conocidos.md`](docs/problemas-conocidos.md). No adivines.

**No hagas:** instalar el puente con AE abierto; usar `--install-cep --unsigned` en AE 2026; tocar Safe Mode si AE ofrece "Crash Repair Options" (el botón es Continue); subir `.env*`, `*.p12` ni `ZXPSignCmd` al repo (la herramienta de Adobe se descarga aparte; ver `docs/instalacion.md`).

## Usar

- **Primera llamada de cada sesión: `ae_status`** (y `verify_premiere_connection` si vas a tocar Premiere).
- Carga la skill **`ae-motion`** antes de trabajar en AE, **`motion-intelligence`** antes de decidir duraciones, easings o staggers, y **`storyboard-to-video`** si hay un storyboard de Figma.
- Si el usuario tiene un canon de marca (una skill hecha desde `skills/brand-motion-template/`), cárgalo antes del primer keyframe: **gana sobre los defaults genéricos**.
- `ae_checkpoint action=create` antes de cualquier edición de varios pasos sobre un proyecto real.
- Lee el read-back de cada mutación y **mira el frame** (`ae_frame action=capture` / `contact_sheet`) antes de declarar algo terminado.
- `ae_project action=save` después de cada cambio estructural.
- `ENGINE_BUSY` no es una desconexión: es un diálogo modal abierto en AE.
- Renders por `ae_render` (no bloquea AE). En Premiere, todo lo nuevo en una pista nueva; verificar con `get_full_sequence_info`, porque ese conector reporta éxitos que no hizo.

Los workflows completos están en [`docs/workflows.md`](docs/workflows.md).

## Mapa del repo

| Ruta | Qué es |
|---|---|
| `ae-mcp/src/` | El servidor MCP (TypeScript). `src/jsx/` es el ExtendScript que corre dentro de AE; `src/motion/` son los números del motion (fuente única) |
| `ae-mcp/cep-plugin/` | La extensión CEP: el puente que vive dentro de AE |
| `ae-mcp/artifacts/AeMcpCEP.zxp` | Ese puente, empaquetado y firmado. Es lo que instala `--install-cep` |
| `ae-mcp/library-starter/` | Scripts de ExtendScript reutilizables para sembrar la librería (`lib_*`) |
| `ae-mcp/brand.example.json` | Plantilla de marca para las tools `motion_*` |
| `ae-mcp/docs/supported-actions.md` | Referencia completa de parámetros de cada tool |
| `skills/` | Skills para copiar a `~/.claude/skills/` |
| `docs/` | Instalación, workflows, Premiere, HyperFrames, problemas conocidos, mejoras, marca |
| `~/.ae-mcp/` (fuera del repo) | Datos en caliente: jobs de render, checkpoints, librería, frames, `brand.json` |

## Si cambias el código

- Solo `src/`: `npm run build` y reiniciar el cliente MCP.
- `cep-plugin/`: hay que volver a firmar e instalar con AE cerrado (`--sign-cep`, luego `--install-cep`).
- Tools nuevas: regenerar `docs/supported-actions.md` con `npm run docs:supported-actions`, y `npm test` en verde.
- Un hallazgo nuevo de un proyecto va a **uno** de tres sitios: un número al código (`src/motion/`), un comportamiento raro a la tabla de gotchas de la skill que toque, una decisión de oficio a la skill del flujo.
