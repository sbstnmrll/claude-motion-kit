# ae-mcp — After Effects MCP server

An MCP server that lets Claude (Claude Code, Claude Desktop, or any MCP client) drive Adobe After Effects on macOS or Windows: build comps and layers, animate with proper easing, apply effects by matchName, validate expressions, **see rendered frames**, critique motion against a rubric, render in the background with `aerender` and verify the output with ffprobe, export MOGRTs and hand them to the Premiere Pro MCP, and build brand-driven elements (lower thirds, titles, word-synced captions, 2.5D pushes, outros) from a `brand.json` profile.

Part of the Claude Motion Kit. Installation (Spanish, step by step): [`../docs/instalacion.md`](../docs/instalacion.md). Troubleshooting: [`../docs/problemas-conocidos.md`](../docs/problemas-conocidos.md).

## Requirements

- macOS or Windows 10/11, After Effects 2025 or 2026 (verified on 26.3 Windows and 26.5 macOS arm64), Node 20.19+
- `ffmpeg` / `ffprobe` on PATH for render verification and audio analysis
- After Effects 2026 only loads **signed** CEP bundles (since September 2026). `--install-cep` installs `artifacts/AeMcpCEP.zxp`; rebuild it with `--sign-cep` if you change `cep-plugin/` (needs Adobe's `ZXPSignCmd` for your OS in `tools/` or `$ZXPSIGNCMD`). On AE 2025 and older, `--install-cep --unsigned` also works.
- `ae_dialogs` (list and answer modal dialogs) is Windows-only.

## Install

With After Effects **closed**:

```bash
npm ci
npm run build
node dist/index.js --install-cep      # installs the signed bridge into the CEP extensions folder and sets PlayerDebugMode
node dist/index.js --doctor           # checks installs, PlayerDebugMode, bridge dirs, brand profile, ffmpeg
node dist/index.js --seed-library     # optional: copies library-starter/ into your script library (lib_* tools)
```

Windows also has `powershell -ExecutionPolicy Bypass -File scripts\setup.ps1` (Node/ffmpeg checks, npm ci, build, install-cep, doctor).

Start After Effects. The bridge auto-starts (an invisible headless extension); `Window > Extensions > AE MCP Bridge` shows a status panel.

Register the server:

```bash
claude mcp add ae -s user -e AE_MCP_TARGET=auto -- "$(command -v node)" "$(pwd)/dist/index.js"
```

Claude Desktop: `node dist/index.js --print-mcp-config` prints the JSON snippet. First call in every session: `ae_status`.

## How it works

```
MCP client ──stdio──> ae-mcp (Node) ──cmd_<id>.jsx──> <tmp>/ae-mcp-bridge/v26/ <──poll 200 ms── CEP headless extension inside AE
                                     <──res_<id>.json──                                       (Node in CEP: $.evalFile → ExtendScript)
```

- One bridge directory per After Effects major version, so 2025 and 2026 never see each other's commands (`AE_MCP_TARGET=2026|26|auto`).
- Helpers (`src/jsx/helpers.jsx` + json2) are loaded once per engine, versioned by hash.
- Every mutating tool runs in **one undo group** and returns a **read-back snapshot** of what changed.
- Properties are addressed by **matchName** (`ADBE Transform Group/ADBE Position`) or aliases (`position`, `scale`, `opacity`, …); display names are locale dependent.
- Renders never block the UI: `ae_render` saves a copy and runs `aerender` as a detached job, then verifies the file (duration, fps, size, alpha, head black, luma).
- Modal dialogs block the scripting engine. Calls return `ENGINE_BUSY`; on Windows `ae_dialogs` lists and answers them (the MOGRT font warning is answered automatically).

## Tools (45)

| Area | Tools |
|---|---|
| Core | `ae_status`, `ae_dialogs`, `ae_undo`, `ae_batch`, `ae_execute_extendscript` (gated: `AE_MCP_ALLOW_RAW=1`) |
| Project | `ae_project`, `ae_items` |
| Comps | `ae_comp`, `ae_markers`, `ae_precompose` |
| Layers | `ae_layer_create`, `ae_layer_query`, `ae_layer_update`, `ae_layer_transform`, `ae_masks` |
| Animation | `ae_property_get`, `ae_property_set`, `ae_keyframes`, `ae_ease` (57 named eases from house/GSAP, easings.net, Carbon, Material, Fluent, Atlassian + cubic-bezier; `list`), `ae_expression` (validate, parametrised library, `library_info`) |
| Effects / text / shapes | `ae_effects_catalog`, `ae_effect`, `ae_text` (incl. `legibility`), `ae_text_animator`, `ae_shape` |
| Render & vision | `ae_render` (aerender jobs + verify), `ae_render_queue`, `ae_frame` (capture, contact sheet, onion skin, stats, compare, critique) |
| Safety & growth | `ae_checkpoint`, `ae_tool_library` (save working scripts; `promote` registers `lib_*` tools) |
| Handoff | `ae_mogrt`, `ae_handoff` (exact `premiere-pro` MCP calls), `ae_audio` |
| Brand-driven motion | `motion_tokens` (brand tokens, `resolve_ease`, `plan_motion`: intent → register, duration, ease, stagger), `motion_comp`, `motion_lower_third`, `motion_type`, `motion_captions`, `motion_push_25d`, `motion_grade`, `motion_outro`, `motion_conform`, `motion_ui_composite`, `motion_board_review` (measures a Figma storyboard dump before animating) |
| Batch | `ae_versions` (nexrender-style data-driven renders) |

Full parameter reference: [`docs/supported-actions.md`](docs/supported-actions.md) (`npm run docs:supported-actions`).

## Brand profile

The `motion_*` tools read colors, fonts, formats, durations, type scale, motion patterns and rules from a JSON profile:

1. `AE_MCP_BRAND_FILE` (must exist), else
2. `<AE_MCP_DATA_DIR or ~/.ae-mcp>/brand.json`, else
3. the built-in neutral default (same values as [`brand.example.json`](brand.example.json)).

Every key is optional; objects deep-merge over the default, arrays replace. The file is validated (unknown keys are rejected), re-read when it changes, and reported by `--doctor` and `ae_status`. An invalid file never crashes the server: the `motion_*` tools refuse with the list of bad fields.

## Resources

| URI | Content |
|---|---|
| `config://ae-instructions`, `ae://matchnames`, `ae://status`, `ae://project`, `ae://comps` | Instructions, matchName cheat sheet, live bridge/project state |
| `motion://tokens/easings` | Every named ease: cubic-bezier, CSS, AE influences, GSAP name, role, source, license |
| `motion://tokens/durations`, `motion://tokens/staggers`, `motion://tokens/distance-duration` | Duration scales (Carbon, Material 3, Fluent 2, Atlassian, Val Head, house), stagger table, distance → duration formula |
| `motion://ae/ease-conversion` | cubic-bezier → KeyframeEase formulas, clamp, units, spatial arity caveat |
| `motion://taxonomy/{registers\|intents\|devices\|archetypes}` | Motion taxonomy |
| `motion://house-style/saas-video` | SaaS / product video house style (labelled opinion) |
| `motion://typography/legibility`, `motion://rubric/contact-sheet` | Legibility rules and the critique rubric |
| `motion://measured-facts` | Numbers measured on real deliveries (with method and provenance) that gates cite instead of copying |
| `ae://sdk`, `ae://sdk/{object}` | ExtendScript API reference per object (AE 26.0; `data/sdk`, from pushREC/after-effects-sdk-kb, MIT) |

Named eases live in `src/motion/eases.ts`; the build regenerates the `__EASE_PRESETS` block in `dist/jsx/helpers.jsx` from it.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `AE_MCP_TARGET` | `auto` | `2026`, `26`, `26.3` or `auto` (freshest live listener) |
| `AE_MCP_TEMP_DIR` | `<os tmp>/ae-mcp-bridge` | Bridge root (per-version `v<major>` subdirs) |
| `AE_MCP_TRANSPORT` | `auto` | `cep`, `poller` (headless fallback), `auto` |
| `AE_MCP_TIMEOUT_MS` | `30000` | Default command timeout |
| `AE_MCP_ALLOW_RAW` | off | `1` enables `ae_execute_extendscript` and un-promoted library scripts |
| `AE_MCP_CAPABILITIES` | `inspect,edit,export,filesystem` | Authority profile; add `unsafe-script` for raw scripting |
| `AE_MCP_DATA_DIR` | `~/.ae-mcp` | Jobs, checkpoints, library, scratch frames, `brand.json` |
| `AE_MCP_BRAND_FILE` | — | Explicit brand profile path |
| `AE_MCP_DEBUG` | off | Verbose stderr |

## CLI

`--install-cep [--unsigned]`, `--diagnose-cep`, `--uninstall-cep`, `--sign-cep` (macOS and Windows, needs ZXPSignCmd), `--install-poller [--ae 2026] [--startup]`, `--enable-scripting-pref --ae 26.3`, `--seed-library [--force]`, `--doctor [--json]`, `--print-mcp-config`, `--version`, `--help`.

## Development

```bash
npm run build        # tsc + copy jsx
npm test             # unit tests (no AE needed; vitest, tests/unit)
npm run test:live    # integration against a running AE (AE_MCP_LIVE=1)
```

Lessons that cost time (verified on AE 2026):

- `ShapeLayer`/`TextLayer` fail `instanceof AVLayer` in the shared engine: duck-type.
- `app.effects[i]` is very slow to index: snapshot once per engine.
- `comp.saveFrameToPng` writes asynchronously (~100 ms): poll the file size before restoring layers.
- `aerender` hangs at "Launching After Effects…" when spawned with a hidden console or a minimal environment; never render an `.aep` the GUI has open.
- The render engine also loads CEP extensions: the panel disables itself when `app.isRenderEngine`.
- After Effects 2026 enforces the CEP signature: what loads is a self-signed `.zxp` installed with `META-INF/signatures.xml` + `mimetype` intact. `PlayerDebugMode` is still required (Windows: REG_SZ `"1"`, a DWORD is ignored). `--diagnose-cep` reads the *historical* CEP log, so it keeps reporting a failure after a successful fix.
- `exportAsMotionGraphicsTemplate` shows a font-sync warning for non-Adobe fonts; on Windows `ae_dialogs` answers it with an Enter key message (`WM_COMMAND IDOK` is ignored by AE's custom buttons).
- ExtendScript is ES3: no `let`/`const`, arrow functions, template literals, trailing commas, or reserved words (`native`) as object keys — a syntax error comes back as `EMPTY_RESULT`.

## License

MIT. Adapted in part from [`premiere-pro-mcp`](https://github.com/leancoderkavy/premiere-pro-mcp) and the open-source After Effects MCP ecosystem; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
