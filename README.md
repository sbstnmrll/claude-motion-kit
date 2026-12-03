# Claude Motion Kit

**English** · [Español](README.es.md)

An MCP server and a set of Claude skills that let Claude build, animate, inspect and render motion graphics in Adobe After Effects, with optional handoff to Premiere Pro.

<!-- DEMO: GIF o video aquí -->

## What it is

- **`ae-mcp/`**: an MCP server (Node/TypeScript) plus a signed CEP extension ("AE MCP Bridge") that runs inside After Effects. Claude sends ExtendScript through a file bridge; every change runs as one undo step and returns a read-back of what actually changed. 45 tools: comps, layers, keyframes, named easing, expressions, effects, text, shapes, masks, rendered-frame capture and contact sheets, an automatic motion critique, background renders with `aerender` verified by ffprobe, MOGRT export, Premiere handoff, data-driven versions and a library for your own scripts.
- **Brand-driven `motion_*` tools**: lower thirds, titles, word-synced captions, 2.5D pushes, grades, outros and formatted comps, driven by a `brand.json` profile. No brand is built in; without a profile they use neutral defaults.
- **`skills/`**: seven Claude skills covering how to operate After Effects through the server, motion numbers (durations, easings, staggers, legibility), storyboard review, storyboard to finished video, delivery audits, HTML overlays with HyperFrames, and a template for your own brand canon.
- **`docs/`**: installation, workflows, guides for the third-party Premiere Pro MCP and the HyperFrames CLI, known issues and a list of pending improvements.

## What you can ask Claude

With After Effects open and the server registered:

- "Build a vertical 1080×1920 comp at 30 fps with a lower third for 'Ana Pérez, Director' that enters at 2 seconds."
- "Here is the storyboard in Figma: <link>. Review it before animating and tell me what will not read on a phone."
- "Turn these timed words (`words.json`) into word-by-word captions over the MASTER comp."
- "Critique the animation of the 'Title' layer as a product video and apply only the numeric fixes."
- "Render the comp with alpha and place it on a new track in the active Premiere sequence."

The loop Claude follows: build, read the read-back, look at the rendered frame, then continue.

## How it works

```
Claude ──MCP (stdio)──> ae-mcp (Node) ──cmd_<id>.jsx──> bridge temp folder <──polls every 200 ms── CEP extension inside AE
                                      <──res_<id>.json──                                          (runs the ExtendScript)
```

- Nothing works without After Effects open: the extension inside AE is the other end of the bridge.
- Properties are addressed by matchName (`ADBE Transform Group/ADBE Position`), so tools do not depend on the AE interface language.
- Renders run through `aerender` as a background job and never block the AE interface.
- Each After Effects major version gets its own bridge folder, so 2025 and 2026 can be installed side by side.

## Requirements

| What | Version | Notes |
|---|---|---|
| macOS or Windows 10/11 | — | Verified on AE 26.3 (Windows) and 26.5 (macOS arm64) |
| Adobe After Effects | 2025 or 2026 | AE 2026 only loads signed CEP extensions |
| Node.js | 20.19 or newer | |
| ffmpeg and ffprobe | recent | Render verification and audio analysis |
| Claude Code or Claude Desktop | — | Any MCP client should work; the docs use Claude Code |
| Premiere Pro, Figma desktop, HyperFrames | optional | Only for the workflows that use them |

## Installation

The quickest way: open Claude Code inside this folder and ask it to "install the kit". [`CLAUDE.md`](CLAUDE.md) tells it the order and how to verify each step. The manual steps for After Effects are below; Premiere, Figma, HyperFrames and the skills are covered in [`docs/instalacion.md`](docs/instalacion.md) (Spanish).

Close After Effects completely first. The bridge only loads on a clean start.

```bash
git clone https://github.com/sbstnmrll/claude-motion-kit.git
cd claude-motion-kit/ae-mcp
npm ci
npm run build
node dist/index.js --install-cep   # installs the signed bridge and sets PlayerDebugMode
node dist/index.js --doctor        # checks AE installs, the bridge, the brand profile and ffmpeg
```

On Windows, `powershell -ExecutionPolicy Bypass -File scripts\setup.ps1` runs the same steps with Node and ffmpeg checks.

Register the server with Claude Code (absolute paths, because MCP clients start servers with a minimal environment):

macOS:

```bash
claude mcp add ae -s user -e AE_MCP_TARGET=auto -- "$(command -v node)" "$(pwd)/dist/index.js"
```

Windows (PowerShell):

```powershell
claude mcp add ae -s user -e AE_MCP_TARGET=auto -- "$((Get-Command node).Source)" "$((Get-Location).Path)\dist\index.js"
```

For Claude Desktop, `node dist/index.js --print-mcp-config` prints the JSON block for its config file.

Copy the skills so Claude can use them from any project:

```bash
mkdir -p ~/.claude/skills && cp -R ../skills/* ~/.claude/skills/
```

Restart Claude, open After Effects (`Window > Extensions > AE MCP Bridge` should appear), and ask Claude to call `ae_status`. It should report `connected: true` and your AE version.

### About the signed bridge and ZXPSignCmd

After Effects 2026 rejects unsigned CEP extensions. The repo ships the bridge already packaged and self-signed in `ae-mcp/artifacts/AeMcpCEP.zxp`, and that is what `--install-cep` installs. You do not need to sign anything unless you change `ae-mcp/cep-plugin/`.

To re-sign, you need Adobe's `ZXPSignCmd`, which is **not included** in this repo. Download the build for your OS from [Adobe-CEP/CEP-Resources](https://github.com/Adobe-CEP/CEP-Resources) (folder `ZXPSignCMD`), place it in `ae-mcp/tools/` or point the `ZXPSIGNCMD` environment variable at it, then run `node dist/index.js --sign-cep` followed by `--install-cep`, with AE closed. The first run generates a local self-signed certificate (`.p12`) and a random password stored in `ae-mcp/.env.local`; both are git-ignored and must never be committed.

On After Effects 2025 and earlier, `--install-cep --unsigned` also works.

## Brand configuration

The `motion_*` tools read colors, fonts, formats, durations, type scale, motion patterns and rules from a JSON profile, looked up in this order:

1. The path in `AE_MCP_BRAND_FILE` (the file must exist).
2. `~/.ae-mcp/brand.json`.
3. Built-in neutral defaults (the same values as `ae-mcp/brand.example.json`).

```bash
mkdir -p ~/.ae-mcp && cp ae-mcp/brand.example.json ~/.ae-mcp/brand.json
```

Every key is optional; what you leave out falls back to the default. The file is validated, re-read when it changes, and reported by `--doctor` and `ae_status`. If it is invalid, the `motion_*` tools refuse to run and list the bad fields. Fonts are PostScript names; install licensed fonts on each machine and do not commit them.

For judgment that does not fit in numbers (how your highlight enters, what is never done), copy `skills/brand-motion-template/` into a skill of your own. Details in [`docs/tu-marca.md`](docs/tu-marca.md) (Spanish).

## Repository layout

| Path | Contents |
|---|---|
| `ae-mcp/src/` | The MCP server (TypeScript). `src/jsx/` is the ExtendScript that runs inside AE; `src/motion/` holds the motion numbers |
| `ae-mcp/cep-plugin/` | Source of the CEP extension (the bridge inside AE) |
| `ae-mcp/artifacts/AeMcpCEP.zxp` | The bridge, packaged and self-signed |
| `ae-mcp/scripts/` | Install, uninstall and signing scripts (`.sh` for macOS, `.ps1` for Windows) |
| `ae-mcp/library-starter/` | Reusable ExtendScript snippets to seed the script library (`lib_*` tools) |
| `ae-mcp/data/sdk/` | ExtendScript API reference served as MCP resources |
| `ae-mcp/docs/supported-actions.md` | Generated parameter reference for every tool |
| `ae-mcp/tests/unit/` | Unit tests (no After Effects needed): `npm test` |
| `skills/` | Claude skills to copy into `~/.claude/skills/` |
| `docs/` | Installation, workflows, Premiere, HyperFrames, known issues, improvements, brand setup |

The server's own reference (tools, resources, environment variables, CLI flags) is in [`ae-mcp/README.md`](ae-mcp/README.md), in English.

## Documentation language

This README and `ae-mcp/README.md` are in English. The detailed guides in `docs/` and the skills in `skills/` are in Spanish. Claude reads them either way; translations are welcome.

## Known limitations

- After Effects must be open for anything to work.
- The bundled `.zxp` was signed on macOS and has not been tested on Windows. If the CEP log on Windows reports `Signature verification failed`, sign it on that machine with `ZXPSignCmd.exe` (`--sign-cep`) and reinstall.
- `ae_dialogs` (listing and answering modal dialogs) is Windows-only. On macOS, a modal dialog returns `ENGINE_BUSY` and has to be closed by hand.
- `--install-cep --unsigned` no longer loads on After Effects 2026.
- The fallback transport without CEP (an ExtendScript poller) is more fragile and has not been tested live on macOS.
- The automatic critique reads keyframes; animation driven by expressions is only judged from the rendered frames.
- Several tool quirks are documented rather than fixed (see the gotchas table in `skills/ae-motion/SKILL.md` and [`docs/mejoras.md`](docs/mejoras.md)).
- The Premiere Pro side relies on a third-party MCP ([`premiere-pro-mcp`](https://github.com/leancoderkavy/premiere-pro-mcp)) that is not part of this repo.

Troubleshooting: [`docs/problemas-conocidos.md`](docs/problemas-conocidos.md) (Spanish) and `node dist/index.js --doctor`.

## License

MIT, see [`LICENSE`](LICENSE). The After Effects server adapts parts of [`premiere-pro-mcp`](https://github.com/leancoderkavy/premiere-pro-mcp) (MIT) and the ExtendScript reference from [`pushREC/after-effects-sdk-kb`](https://github.com/pushREC/after-effects-sdk-kb) (MIT). The easing and duration tables cite Carbon (Apache-2.0), Material (CC BY 4.0), Polaris and easings.net (MIT) and other sources. Full attribution in [`ae-mcp/THIRD_PARTY_NOTICES.md`](ae-mcp/THIRD_PARTY_NOTICES.md) and `skills/motion-intelligence/LICENSES.md`.

Not affiliated with Adobe, Figma, HeyGen or Anthropic.
