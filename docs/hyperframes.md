# HyperFrames con Claude

[HyperFrames](https://github.com/heygen-com/hyperframes) es una CLI de código abierto (npm `hyperframes`, sin cuenta) que renderiza composiciones HTML/CSS/GSAP/canvas/WebGL con un Chrome headless que avanza **cuadro a cuadro**, y entrega MP4, WebM, MOV, GIF o secuencia PNG. **No es un MCP**: Claude la llama desde la terminal. Usada desde la v0.8.86 hasta la 0.9.9.

Instalación: [`instalacion.md`](instalacion.md#4-hyperframes-overlays-en-html-renderizados-a-video). Patrones de diseño para overlays (tarjetas en abanico, letra por letra, cortes con zoom): skill [`hyperframes-overlays`](../skills/hyperframes-overlays/SKILL.md).

## El ciclo de trabajo

```bash
hyperframes check <proyecto>              # lint: runtime, layout, motion, contraste. Debe dar 0 errores
hyperframes snapshot <proyecto> --at 12.5 # PNG del instante que tocaste: ábrelo y míralo
hyperframes preview <proyecto>            # Studio en vivo, para ajustar timing
hyperframes render <proyecto> -q delivery --fps 30 -o /ruta/absoluta/out.mp4
```

**Que el lint pase no significa que se vea bien.** Texto con gradiente corrupto, un SVG convertido en mancha, un icono invisible o un halo recortado en cuadrado pasaron el lint sin queja. Siempre: `check` → `snapshot` del instante exacto → mirar el PNG → recién ahí `render`, que es el paso caro.

Abrir el HTML con `file://` **no sirve como prueba**: ahí no corre el runtime de HyperFrames y todo se ve a la vez, en su estado inicial. Valida solo con `preview`, `snapshot` o el render.

## Estructura de una composición

- La raíz: `<div id="root" data-composition-id="main" data-start="0" data-duration="…" data-width="…" data-height="…" data-fps="…">`.
- La timeline de GSAP va **pausada** y se registra en `window.__timelines["main"]`.
- **Todo asset vive dentro de la carpeta del proyecto** (copia o symlink a `assets/`), fuentes incluidas, con `@font-face` y `font-display: block`.
- Vendoriza GSAP en `assets/` en vez de cargarlo de un CDN: el render queda reproducible y no depende de la red.
- **Todo tiene que ser función pura del tiempo.** El render *busca* cada cuadro, no reproduce. Nada de `Date.now()`, `Math.random()`, `performance.now()` ni `repeat: -1`.
- Anima **transforms** (`x`, `y`, `scale`, `rotation`, `opacity`), nunca `top`/`left`: las propiedades de layout se redondean a píxel y tiemblan.

## Recetas de salida

| Necesitas | Cómo |
|---|---|
| MP4 opaco | `hyperframes render <dir> -q delivery --fps 30 -o out.mp4` |
| Grabaciones de pantalla o UI nítidas | agrega `--video-frame-format png` |
| **Con alfa** | `--format mov` (ProRes 4444, `yuva444p12le`), `--format webm`, o `--format png-sequence`. Pon `html,body{background:transparent !important}`. **Un MP4 nunca lleva alfa** |
| Variantes de una misma pieza | `--variables '{"variant":"A"}'` en un loop. Cuatro variantes de una animación de logo salieron en minutos |
| Audio | El render sale **mudo**. Muxea el de la fuente: `ffmpeg -i render.mp4 -i fuente.mp4 -map 0:v -map 1:a -c copy -shortest out.mp4` |

Tiempos medidos: 14 s de rótulos con alfa, ~10 s de render; 3 min de demo de pantalla a 1080p30, ~1 min 20 s; 3 min con un shader WebGL, 3–5 min.

Antes de llevar un overlay con alfa a Premiere, compruébalo superponiéndolo sobre el clip real con `ffmpeg -filter_complex overlay`.

## Shader WebGL → secuencia PNG con alfa para After Effects

Para un elemento generativo (un shader animado, un fondo vivo) que tiene que entrar en AE como footage, el patrón que funcionó es un script de Node que reutiliza las piezas de HyperFrames:

- Importa `puppeteer-core` desde `$(npm root -g)/hyperframes/node_modules` y lanza el `chrome-headless-shell` que dejó `hyperframes browser ensure` (en `~/.cache/hyperframes/chrome/`), resolviendo la ruta del binario **por plataforma**.
- Flags de WebGL por software, determinista: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
- **Un solo navegador y una sola instancia del shader.** Apaga el loop de `requestAnimationFrame` y calcula el tiempo del shader como función del frame: `t = t0 + f / fps * velocidad`. Así cada frame es reproducible.
- Extrae cada frame con `canvas.toDataURL()` a `nombre_00000.png` (5 dígitos, base 0). AE lo importa como secuencia `nombre_[00000-00599].png`.
- `--fps` del script = fps de la comp de AE donde va a vivir.
- Deja **aire en el lienzo** (el elemento ≈ lado / 1.45) para que un halo o un glow no se corte en cuadrado.
- Dos resoluciones con el mismo `t0` y la misma velocidad dan la misma imagen: puedes cambiar de una a otra sin que se note.
- Mejor renderizar la duración completa que hacer un bucle. Si no queda otra, ping-pong con time remap en AE: `d = (N-1)/fps; t = time % (2*d); t > d ? 2*d - t : t`. Con `N/fps` la cima pide un frame que no existe y parpadea.
- Para que reaccione a una voz: precalcula la envolvente RMS del audio (ventanas de 10 ms) a un archivo JS y que el shader la lea por frame. No hace falta micrófono.
- Rinde ~25 fps a 1024×1024.

Desde la v0.9.9, `hyperframes render --format png-sequence` entrega RGBA directo y podría reemplazar este script si el shader se maneja por la timeline. No lo hemos probado.

## Problemas conocidos

| Síntoma | Causa | Qué hacer |
|---|---|---|
| `command not found: hyperframes` | La terminal no interactiva de Claude no carga nvm | `export PATH=~/.nvm/versions/node/<v>/bin:$PATH` en el mismo comando |
| `npm i -g` avisa de un postinstall de esbuild bloqueado | — | Inofensivo |
| `doctor` marca Docker o MusicGen en rojo | Son opcionales | Ignorar |
| El render dura 60 s en vez de lo que debería | La CLI lee `data-start`/`data-duration` **escritos en el HTML**, no los que pone el JS | Genera el HTML con los tiempos ya escritos |
| Un video embebido sale congelado; lint `video_nested_in_timed_element` | El `<video data-start>` está dentro de un ancestro que también tiene timing, o no tiene `id` | Ancestro sin `data-start` (visibilidad con tu propio `tl.set`) e `id` en el `<video>` |
| Lint `gsap_non_transform_motion` | Se anima `top`/`left` | Anima `x`/`y`/`scale`/`opacity` |
| Lint `gsap_css_transform_conflict` | `transform` en CSS + tween de GSAP en el mismo eje | Que GSAP sea el dueño: `fromTo` con `xPercent`/`yPercent` |
| Avisos de `fromTo`/`immediateRender` o tweens que se pisan | Estados iniciales metidos dentro de la timeline | `gsap.set()` para el estado inicial, o `immediateRender:false` |
| Lint `gsap_infinite_repeat` | `repeat: -1` rompe la búsqueda de frames | Repetición finita grande (15–20 alcanza para 30–40 s) |
| Lint `missing_local_asset` | Comillas mal cerradas en un `src`, o asset fuera de la carpeta | Revisa el atributo y la ruta |
| `check` da decenas de `content_overlap`/`text_occluded` en una pila de tarjetas intencional | Los atributos de permiso no se heredan | `data-layout-allow-overlap` y `data-layout-allow-occlusion` en **cada nodo de texto**, y `data-layout-allow-overflow` en lo que arranca fuera del cuadro |
| Tarjetas desplazadas unos píxeles | Se midió con la fuente de respaldo | Construye el DOM, `await document.fonts.load('400 26px "Familia"')` por peso y tamaño, y después mide |
| Un elemento nunca aparece aunque su padre sí | `opacity:0` en padre e hijo, y solo se anima el padre | El estado inicial en un solo nivel |
| Texto con gradiente corrupto o duplicado | `background-clip:text` en un contenedor sin texto directo | Decláralo en el elemento hoja que tiene los glifos |
| Un trazo de SVG sale como una mancha | `stroke-width` en píxeles dentro de un `viewBox` chico | Escala el trazo a las unidades del viewBox (en un icono de 24 unidades, 0.15–0.25) |
| Una inclinación copiada de Figma va al revés | Figma: antihorario positivo; GSAP: horario positivo | Cambia el signo |
| `snapshot` no elige la composición (0.8.x) | Solo toma `index.html` | Una carpeta por pieza, assets por symlink |
| `snapshot` llama a un modelo de visión (0.8.x) | `--describe` activo si hay una API key | `--describe false` |
| Un render en segundo plano falla con "Not a directory" | Arranca en otro directorio | Rutas absolutas siempre |
| La terminal de Claude corta a los 10 min | Renders largos | Correrlo en segundo plano |
| Render colgado, cero frames, sin error | Disco lento o de red, o poca RAM | Disco local, cierra apps, `hyperframes doctor` |
| `xfade` de ffmpeg falla con "timebase do not match" | El MP4 sale con base de tiempo 1/15360 | `settb=1/30000` en las dos entradas |
| El script de frames dice "require is not defined" | `package.json` con `"type":"module"` | Renombra el script a `.cjs` |
| La Mac se pone lenta al escribir miles de PNG | Spotlight los indexa | Carpeta de salida con sufijo `.noindex` |
| Avisos "drawElement blank-frame suspect" o "static-dedup" | Captura rápida y deduplicación | Informativos |

## ¿HyperFrames o After Effects?

**HyperFrames** cuando: el MCP de AE va lento para la pieza (bloques grandes de keyframes de texto tardaban 40–70 s por llamada, y más con AE abierto por días); overlays sincronizados palabra por palabra desde una transcripción; piezas largas generadas por datos; explorar variantes baratas; shaders.

**After Effects** cuando: la pieza vive en una comp con recetas ya hechas, necesita keying, tracking o efectos de AE, o alguien la va a abrir y retocar. Si una variante explorada en HyperFrames necesita algo de AE, se rehace en AE.

Las dos se combinan: el shader entra a AE como secuencia PNG, no como efecto.
