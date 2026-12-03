# Mejoras pendientes e ideas

Lo que sabemos que falta, ordenado de más a menos útil. Si te animas con alguna, abre un issue o un PR.

## En el MCP de After Effects

| Idea | Por qué | Esfuerzo |
|---|---|---|
| Arreglar los bugs de tools documentados en la skill `ae-motion` (en vez de solo documentarlos) | `duplicate` invalida la referencia y no duplica; `delete` con varias capas borra solo la primera; `ae_layer_transform` sin `action` resetea la capa; los presets de ease calculan la tangente sin signo y rebotan en tramos que bajan; `set_time_remap` no crea las dos keys; parámetros mal nombrados se ignoran en silencio en vez de dar error | M |
| Validar parámetros desconocidos y devolver error | Hoy `in`/`out` en vez de `in_point`/`out_point`, o `property` en vez de `path`, se ignoran en silencio y la tool "sale bien" | S |
| Read-backs más livianos en `ae_shape` | Cada uno pesa ~7 k tokens porque devuelve el árbol completo | S |
| Recargar tools de librería sin reiniciar | `ae_tool_library action=update` no re-registra la tool viva; hoy hay que guardar con otro nombre | S |
| `ae_dialogs` en Mac | Detectar y responder diálogos modales también en macOS (Accessibility API / AppleScript) | M |
| Firma del puente en Mac de punta a punta | `--sign-cep` con `ZXPSignCmd` para macOS, probado | S |
| Importar SVG nativo de AE 2026 (`ae_items action=import_svg`) | Figma → AE con capas de forma editables sin plugins | S |
| `ae_figma_import`: SVG + nodos de texto de Figma → capas de forma y texto reales | El paso que hoy se hace a mano con el volcado del board | L |
| Captions desde SRT/VTT y desde el JSON de alineación de ElevenLabs | Hoy lee JSON de palabras (Whisper) y un formato de turnos propio | S |
| Registro de presets `.ffx` y `ae_effect apply_preset` | Usar packs de presets gratuitos desde Claude | M |
| `ae_render action=to_prores4444` | Secuencia PNG/TIFF con alfa → ProRes 4444 con ffmpeg | M |
| Exportar Lottie (Bodymovin) | Llevar animaciones de AE a web/app | L |
| `ae_comp dump_json` + diff de checkpoints | Ver exactamente qué cambió entre dos estados | M |
| Pruebas en vivo de la crítica (`critique`, `keyframe_dump`, `legibility`) en AE | Hoy están cubiertas con pruebas unitarias, no contra AE real | M |
| Transporte `poller` probado en Mac | Plan B si CEP deja de cargar | S |

## En el flujo de trabajo

- **Un tool de Figma que guarde el volcado del board directo en disco**, en vez de pegar `figma-dump.js` en `use_figma` y copiar la respuesta. Hoy las respuestas grandes se cortan a 20 kb: hay que volcar 1–3 frames por llamada.
- **Un script de alineación texto curado ↔ tiempos de Whisper ↔ energía del audio** empaquetado como CLI, en vez de un script por proyecto.
- **Plantillas de proyecto** (carpetas `work/`, `renders/`, `BRIEF.md`, `GATES.md`, `PLAN-ANIMACION.md`) que se creen con un comando.
- **Compuerta de audio por nivel, no solo por alineación.** Ya pasó que una compuerta verificaba que el audio estuviera alineado y dejó pasar una entrega inaudible en el teléfono.

## Cosas que probamos y no funcionaron

- **`adobe-premiere-pro-mcp`**: su puente no carga en Premiere 2025/2026. Se descartaron, una por una: `PlayerDebugMode`, flags de Node en CEF, el modo desarrollador de UXP, permisos de archivos, y un `.zxp` firmado a mano. Por eso usamos `premiere-pro-mcp`.
- **El puente de AE sin firma en AE 2026**: funcionó hasta septiembre de 2026; desde entonces AE exige firma.
- **Renderizar con `AfterFX -noui -r`**: no escribe archivo.
- **Animadores de texto con selector para efecto máquina de escribir**: frágiles. Lo robusto es keyframes HOLD de *source text*, un carácter por key.
- **Juzgar el easing solo con frames**: no alcanza. Lo que funciona es combinar contact sheet + *onion skin* + un volcado numérico de keyframes con una rúbrica binaria (es lo que hace `ae_frame action=critique`).
- **Keylight con despill para presentadores**: deja filos azulados en sombras. Mejor: Keylight solo para el alfa y el color del video original con Spill Suppressor.
- **Imágenes generadas como tarjetas finales en overlays**: sirven para fijar una dirección visual, no para entregar. Solo el DOM real se puede sincronizar palabra por palabra.
