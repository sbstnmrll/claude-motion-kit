# Instalación

Todo lo que hace falta para que tu Claude maneje After Effects, Premiere Pro, Figma y HyperFrames. Cada pieza es independiente: instala solo las que vayas a usar. **After Effects es la base**; el resto es opcional.

La forma fácil: abre Claude Code dentro de esta carpeta y dile *"Instala el kit"*. El [`CLAUDE.md`](../CLAUDE.md) de la raíz le dice el orden y cómo verificar cada paso. Esta página es la misma instalación, para leer a mano.

## Requisitos

| Qué | Versión | Cómo comprobar |
|---|---|---|
| macOS o Windows 10/11 | — | — |
| Adobe After Effects | 2025 o 2026 | Verificado en 26.3 (Windows) y 26.5 (macOS arm64) |
| Adobe Premiere Pro (opcional) | 2025 o 2026 | — |
| Node.js | 20.19 o más nuevo | `node -v` |
| ffmpeg y ffprobe | cualquiera reciente (8+ si quieres transcribir con el filtro `whisper`) | `ffprobe -version` |
| Claude Code (o Claude Desktop) | — | `claude --version` |
| Figma de escritorio (opcional) | — | Para leer storyboards |

Instalar ffmpeg:

```bash
brew install ffmpeg
```

```powershell
winget install Gyan.FFmpeg
```

**Node con nvm en Mac:** si `node` vive en `~/.nvm/versions/node/<versión>/bin`, registra los MCP con la **ruta absoluta** a ese `node` (`command -v node`). El cliente MCP arranca los servidores con un entorno mínimo y no ve tu `PATH`.

---

## 1. After Effects (el MCP de este repo)

**Cierra After Effects por completo antes de empezar.** El puente solo carga en un arranque limpio.

| # | Paso | Comando (desde `ae-mcp/`) | Cómo verificar |
|---|---|---|---|
| 1 | Dependencias | `npm ci` | Existe `node_modules/` |
| 2 | Compilar | `npm run build` | Existe `dist/index.js` |
| 3 | Instalar el puente dentro de AE | `node dist/index.js --install-cep` | Dice "Installed". Mac: `~/Library/Application Support/Adobe/CEP/extensions/AeMcpCEP/`. Windows: `%APPDATA%\Adobe\CEP\extensions\AeMcpCEP\` |
| 4 | Diagnóstico | `node dist/index.js --doctor` | `No problems found` (con AE cerrado es normal que no haya *live listeners*) |
| 5 | Registrar en Claude | ver abajo | `claude mcp list` muestra `ae` |
| 6 | Abrir After Effects | — | `Window > Extensions > AE MCP Bridge` aparece en el menú |
| 7 | Prueba real | pídele a Claude que llame `ae_status` | `connected: true` y tu versión de AE |

Registro, una sola vez, en el ámbito de usuario (sirve desde cualquier carpeta):

```bash
claude mcp add ae -s user -e AE_MCP_TARGET=auto -- "$(command -v node)" "$(pwd)/dist/index.js"
```

```powershell
claude mcp add ae -s user -e AE_MCP_TARGET=auto -- "$((Get-Command node).Source)" "$((Get-Location).Path)\dist\index.js"
```

Claude Desktop: `node dist/index.js --print-mcp-config` imprime el bloque JSON para su archivo de configuración.

Después de registrar, **reinicia Claude** para que aparezcan las tools.

### La firma del puente (léelo si usas AE 2026)

Desde septiembre de 2026, After Effects 2026 **rechaza las extensiones CEP sin firma**, aunque actives el modo de depuración. El repo trae el puente ya empaquetado y firmado en `ae-mcp/artifacts/AeMcpCEP.zxp`, y eso es lo que instala `--install-cep`. No tienes que firmar nada salvo que cambies `ae-mcp/cep-plugin/`.

El `.zxp` del repo está firmado en macOS. Adobe recomienda firmar en el mismo sistema donde se va a usar; si en Windows el log de CEP dice `Signature verification failed`, fírmalo en esa máquina con `--sign-cep` (y `ZXPSignCmd.exe`) y vuelve a instalar.

Si cambias el puente, vuelve a firmarlo con AE cerrado (`node dist/index.js --sign-cep`, luego `--install-cep`). Necesitas `ZXPSignCmd` de Adobe ([Adobe-CEP/CEP-Resources](https://github.com/Adobe-CEP/CEP-Resources), carpeta `ZXPSignCMD`) en `ae-mcp/tools/` o en la variable `ZXPSIGNCMD`. La clave privada (`.p12`) nunca se sube al repo.

En After Effects 2025 o anterior también funciona `--install-cep --unsigned`.

### Lo que no hay que hacer

- No instales el puente con After Effects abierto: no carga hasta el siguiente arranque.
- Si AE ofrece **"Crash Repair Options"** al abrir, pulsa **Continue**. Nunca **Safe Mode**: desactiva todas las extensiones y el puente desaparece sin avisar.

---

## 2. Premiere Pro (MCP de terceros, de npm)

Premiere lo maneja un MCP aparte y de código abierto: [`premiere-pro-mcp`](https://github.com/leancoderkavy/premiere-pro-mcp) (MIT). No viene en este repo; se instala desde npm. Guía completa y errores conocidos: [`premiere.md`](premiere.md).

Con **Premiere cerrado del todo** (en Mac, Cmd+Q; comprueba que `pgrep -f "Adobe Premiere Pro"` no devuelva nada):

```bash
npm i -g premiere-pro-mcp
```

```bash
premiere-pro-mcp --install-cep
```

```bash
premiere-pro-mcp --doctor
```

Registro:

```bash
claude mcp add premiere-pro -s user -- "$(command -v node)" "$(npm root -g)/premiere-pro-mcp/dist/index.js"
```

```powershell
claude mcp add premiere-pro -s user -- "$((Get-Command node).Source)" "$(npm root -g)\premiere-pro-mcp\dist\index.js"
```

Abre Premiere, abre **Window > Extensions > MCP for Adobe Premiere Pro** y deja el panel abierto. Primera llamada de cada sesión: `verify_premiere_connection`.

**No uses `adobe-premiere-pro-mcp`** (otro paquete con nombre parecido): su puente no carga en Premiere 2025/2026 por la verificación de firma.

---

## 3. Figma (para leer storyboards)

El flujo storyboard → animación lee el board con el MCP oficial de Figma: `get_metadata` (árbol de nodos), `get_screenshot` (ver un frame) y `use_figma` (ejecutar JavaScript contra la Plugin API para sacar medidas exactas).

La forma más simple es instalar el plugin oficial de Figma para Claude Code, o registrar el servidor remoto de Figma (`https://mcp.figma.com/mcp`) y autenticarte cuando Claude lo pida. Revisa la documentación de Figma sobre su servidor MCP para la variante que te corresponda (cambia seguido). Ten la **app de escritorio de Figma abierta** con el archivo del storyboard.

---

## 4. HyperFrames (overlays en HTML renderizados a video)

[HyperFrames](https://github.com/heygen-com/hyperframes) es una CLI de código abierto que renderiza composiciones HTML/CSS/JS (GSAP, canvas, WebGL) a video o a secuencias de PNG con alfa. **No es un MCP**: Claude la llama por la terminal. Guía y errores conocidos: [`hyperframes.md`](hyperframes.md).

```bash
npm i -g hyperframes
```

```bash
hyperframes browser ensure
```

```bash
hyperframes doctor
```

`doctor` tiene que salir en verde (Chrome Headless Shell descargado, ffmpeg y ffprobe presentes, memoria suficiente).

---

## 5. Skills (el conocimiento de cómo trabajar)

Las skills de [`skills/`](../skills) le dicen a Claude cómo operar AE, qué números usar en el motion y cómo pasar de un storyboard a un video entregado. Cópialas a tu carpeta global para que funcionen desde cualquier proyecto:

```bash
mkdir -p ~/.claude/skills && cp -R skills/* ~/.claude/skills/
```

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.claude\skills"; Copy-Item -Recurse -Force skills\* "$env:USERPROFILE\.claude\skills\"
```

Para actualizar más adelante: `git pull`, `npm run build` dentro de `ae-mcp/`, y vuelve a copiar las skills.

---

## 6. Tu marca (opcional, recomendado)

Las tools `motion_*` (lower thirds, títulos, captions, comps con formato) leen colores, fuentes y formatos de un archivo `brand.json`. Sin él, usan valores neutros. Cómo crear el tuyo: [`tu-marca.md`](tu-marca.md).

---

## Comprobación final

```bash
claude mcp list
```

Deben aparecer `ae` (y `premiere-pro` si lo instalaste). Con After Effects abierto, pídele a Claude: *"Llama ae_status y crea una comp de prueba con un texto; enséñame el frame."* Si ves el PNG con el texto, está todo bien.

Si algo falla: [`problemas-conocidos.md`](problemas-conocidos.md).
