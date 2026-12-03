# Claude Motion Kit

[English](README.md) · **Español**

Conecta **tu Claude** con **tu After Effects** (y con Premiere Pro, Figma y HyperFrames) para hacer motion graphics conversando: armar comps y capas, animar con easing correcto, ver los frames renderizados, renderizar en segundo plano y entregar a Premiere. Más el conocimiento de cómo trabajamos así: workflows, números de motion, errores conocidos y lo que todavía no funciona.

No depende de ninguna marca. Los colores, fuentes y formatos de la tuya van en un archivo `brand.json`.

## Qué trae

| Pieza | Qué es | Dónde |
|---|---|---|
| **MCP de After Effects** | Servidor MCP propio (Node + un puente CEP dentro de AE). Mac y Windows, AE 2025/2026. ~45 tools: comps, capas, keyframes, easing con nombre, expresiones, efectos, texto, formas, **ver frames renderizados**, crítica automática del motion, `aerender` verificado con ffprobe, MOGRT y handoff a Premiere, versiones por datos, librería de scripts propios | [`ae-mcp/`](ae-mcp) |
| **Guía del MCP de Premiere** | Cómo instalar `premiere-pro-mcp` (npm, de terceros) y en qué no confiar | [`docs/premiere.md`](docs/premiere.md) |
| **Guía de HyperFrames** | Overlays en HTML/GSAP renderizados a video o PNG con alfa | [`docs/hyperframes.md`](docs/hyperframes.md) |
| **Workflows** | Storyboard en Figma → animación en AE · captions sincronizados a la voz · AE → Premiere · HyperFrames → Premiere · render y entrega · el bucle de mejora | [`docs/workflows.md`](docs/workflows.md) |
| **Skills para Claude** | Cómo operar AE, los números del motion, storyboard → video, revisión del board, auditoría de entrega, overlays en HyperFrames, plantilla de canon de marca | [`skills/`](skills) |
| **Problemas conocidos y mejoras** | Síntoma → causa → arreglo; lo que no funciona; ideas pendientes | [`docs/problemas-conocidos.md`](docs/problemas-conocidos.md) · [`docs/mejoras.md`](docs/mejoras.md) |

## Empezar

1. Clona el repo en una ruta estable (la configuración de Claude va a apuntar ahí):
   ```bash
   git clone https://github.com/sbstnmrll/claude-motion-kit.git
   ```
2. Cierra After Effects y Premiere por completo.
3. Abre **Claude Code dentro de la carpeta** y pídele: *"Instala el kit"*. El [`CLAUDE.md`](CLAUDE.md) le dice el orden y cómo verificar cada paso. Si prefieres hacerlo a mano: [`docs/instalacion.md`](docs/instalacion.md).
4. Abre After Effects y pídele a Claude: *"Llama ae_status, crea una comp de prueba con un texto y enséñame el frame."*

Requisitos: macOS o Windows, After Effects 2025/2026, Node 20.19+, ffmpeg. Opcionales: Premiere Pro 2025/2026, Figma de escritorio, HyperFrames.

`ZXPSignCmd` (la herramienta de firma de Adobe) no viene en el repo: solo hace falta si modificas el puente CEP, y se descarga de [Adobe-CEP/CEP-Resources](https://github.com/Adobe-CEP/CEP-Resources) (carpeta `ZXPSignCMD`). Detalle en [`docs/instalacion.md`](docs/instalacion.md#la-firma-del-puente-léelo-si-usas-ae-2026).

**Limitaciones conocidas:** el `.zxp` incluido está firmado en macOS y no se ha probado en Windows (si falla la firma, vuelve a firmarlo en esa máquina); `ae_dialogs` solo existe en Windows; el transporte alternativo sin CEP no está probado en vivo en Mac. Lista completa en [`docs/problemas-conocidos.md`](docs/problemas-conocidos.md).

## Cómo funciona

```
Claude ──MCP (stdio)──> ae-mcp (Node) ──cmd_<id>.jsx──> carpeta temporal del puente <──lee cada 200 ms── extensión CEP dentro de AE
                                      <──res_<id>.json──                                             (ejecuta el ExtendScript)
```

- **Sin After Effects abierto no funciona nada**: no hay nadie al otro lado.
- Cada tool que cambia algo corre en **un solo paso de deshacer** y devuelve una **lectura de lo que quedó**.
- Las propiedades se direccionan por *matchName* (`ADBE Transform Group/ADBE Position`), que no depende del idioma de AE.
- Los renders van por `aerender` en segundo plano: nunca bloquean la interfaz.

## Cómo pedirle cosas a Claude

Algunos ejemplos que funcionan bien:

- *"Arma una comp vertical 1080×1920 a 30 fps con un lower third para 'Ana Pérez, Directora' que entre en el segundo 2."*
- *"Este es el storyboard en Figma: <link>. Revísalo antes de animar y dime qué no se va a leer en el teléfono."*
- *"Pasa estas palabras con tiempos (`palabras.json`) a captions palabra por palabra sobre la comp MASTER."*
- *"Critica la animación de la capa 'Título' como product video y aplica solo los arreglos numéricos."*
- *"Renderiza la comp con alfa y colócala en una pista nueva de la secuencia activa de Premiere."*

La regla que le vas a ver aplicar todo el tiempo: **construir → leer el read-back → mirar el frame → recién ahí seguir.**

## Créditos y licencia

MIT. El MCP de After Effects adapta partes de [`premiere-pro-mcp`](https://github.com/leancoderkavy/premiere-pro-mcp) (MIT) y la referencia de ExtendScript de [`pushREC/after-effects-sdk-kb`](https://github.com/pushREC/after-effects-sdk-kb) (MIT). Las tablas de easing y duraciones citan Carbon (Apache-2.0), Material (CC BY), Polaris y easings.net (MIT) y otras fuentes; detalle en [`ae-mcp/THIRD_PARTY_NOTICES.md`](ae-mcp/THIRD_PARTY_NOTICES.md) y en `skills/motion-intelligence/LICENSES.md`.

No está afiliado con Adobe, Figma, HeyGen ni Anthropic.
