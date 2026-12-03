# Workflows

Cómo trabajamos con Claude + After Effects + Premiere + Figma + HyperFrames, sacado de proyectos reales y despojado de cualquier marca. Cada flujo tiene una skill en [`skills/`](../skills) con el detalle paso a paso; esto es el mapa.

## Principios (valen para todo)

1. **El read-back dice lo que la app tiene; el frame dice lo que pinta.** Cada tool del MCP de AE que cambia algo devuelve una lectura de lo que quedó. Léela. Y antes de dar algo por terminado, **mira el frame** (`ae_frame action=capture` o `contact_sheet`). Un comando que "salió bien" no es evidencia de nada.
2. **Predecir con código, después mirar.** Antes de un snapshot, calcula qué debería verse en ese instante (qué palabras, qué capa, qué posición). Después mira el PNG y compara. Si coinciden, está bien; si no, sabes exactamente qué buscar.
3. **Medir antes de ajustar.** Cuando algo "se ve raro", no muevas tres valores a la vez. Mide: la luma media de una zona, el frame exacto en que entra una palabra, la posición real de un nodo. Varias veces el ojo dijo que algo estaba mal y la medición mostró que el problema era otro.
4. **Una cosa por iteración.** Las buenas rondas cambiaron una cosa y la midieron; las malas cambiaron varias y se juzgaron a ojo.
5. **Checkpoint antes, guardar después.** `ae_checkpoint action=create` antes de cualquier edición de varios pasos sobre un proyecto real. `ae_project action=save` después de cada cambio estructural, no solo al final: un render puede devolver el proyecto al último guardado.
6. **Nunca pisar el trabajo del usuario.** En Premiere, lo nuevo va en una pista nueva o en una secuencia nueva. Nunca sobrescribir la secuencia activa sin preguntar.
7. **Los números viven en código, no en prosa.** Umbrales, tolerancias y duraciones medidas van en el servidor (`ae-mcp/src/motion/`) y se consultan como recursos `motion://…`. La prosa se copia y las copias divergen.

---

## 1. Storyboard en Figma → animación en After Effects

Skill: [`storyboard-to-video`](../skills/storyboard-to-video/SKILL.md) (+ [`storyboard-review`](../skills/storyboard-review/SKILL.md) antes, [`delivery-audit`](../skills/delivery-audit/SKILL.md) después).

```
Figma ──get_metadata──> ids de frames
      ──use_figma + figma-dump.js──> board-dump.json (geometría exacta, 1–3 frames por llamada)
            │
            ├─> motion_board_review  (legibilidad en teléfono, contraste, densidad, ritmo vs. voz)
            │        └─> correcciones en Figma con use_figma → volver a medir
            ├─> PLAN-ANIMACION.md  (lectura del board, conflictos, anclas frame-exactas)
            │
After Effects <── ae_* / motion_*  (construir fila por fila, mirar cada paso)
            ├─> ae_frame critique + ae_text legibility
            ├─> ae_render (aerender en segundo plano, verificado con ffprobe)
            └─> compuertas (GATES.md) → auditoría con ojos frescos → POSTMORTEM.md
```

### Cómo armar el board para que Claude lo lea bien

- **Cada fila es una animación; cada frame de la fila es un paso**, en orden de izquierda a derecha. Claude los lee como secuencia cuadro por cuadro, no como variantes.
- **El orden de capas importa**: lo que está antes del presentador en el árbol va *detrás* (con matte); lo que está después va *delante*.
- Si envuelves cada toma con anotaciones (código de toma, tiempo, notas), nombra el cuadro entregable de forma consistente (por ejemplo `stage`) para que la revisión descarte las anotaciones.
- Sin sombras en el board si no las quieres en el video: Claude copia lo que hay.
- Un texto que se sale del cuadro se trata como **sangrado intencional** y se copia tal cual.

### Leer el board: datos, no capturas

Un screenshot te deja estimando; un script te da los números. `skills/storyboard-to-video/scripts/figma-dump.js` (se pega en `use_figma`) devuelve por frame: posiciones, tamaños, colores en hex, radios, efectos, opacidades, la **caja de tinta real** (`absoluteRenderBounds`), lo que se pinta detrás de cada nodo (para medir contraste) y, en textos, fuente, tamaño, interlineado, tracking y alineación. **Guárdalo en disco** (`work/figma/board-dump.json`): si el board cambia, hay diff.

### Conversiones Figma → After Effects que ya están resueltas

| Figma | After Effects |
|---|---|
| `lineHeight 92 %` | leading = `0.92 × tamaño` |
| `letterSpacing −3 %` | tracking −30 (−5 % → −50) |
| Posición de un texto | AE posiciona por la línea base, no por la caja. Crea la capa, llama `ae_text action=set` y usa el `bounds` que devuelve: `posición = caja_figma − bounds.leftTop`. Centrados: `justify=center` y `x` = centro de la caja |
| Sombra al 8 % | `ADBE Drop Shadow-0002` va de 0 a 255: 8 % = 20.4. Dirección 180° = hacia abajo; suavidad ≈ 2 × blur de Figma |
| Rotación `+12` | Figma gira antihorario positivo; AE/CSS/GSAP horario positivo: usa `−12` |
| Cuadrícula al 20 % | El borde de 1 px se reparte en 2 por antialias: dobla la opacidad (40) y mide el píxel |
| Una imagen (avatar, logo) | `get_screenshot` del **nodo** con `contentsOnly=true` → descargar el PNG (conserva alfa) → `ae_items action=import` |

### Anclas: de la palabra hablada al frame

Con la voz transcrita a nivel palabra (ver flujo 2), cada texto entra **en su palabra**, nunca "en un tiempo cómodo". `frame = round(segundos × fps)`; todos los tiempos se escriben como `frame / fps` para que los keyframes caigan en la rejilla. La regla que no se negocia: **nada en pantalla antes de oírse**.

### Revisar el board antes de animar

Lo que se corrige en el board no se paga animado. `motion_board_review` mide 17 cosas con umbral (tamaño aparente a ancho de teléfono, contraste WCAG, densidad, hold máximo, apertura vacía, elementos cortados o tapados) y propone correcciones numéricas por nodo. Se presentan al usuario, se aplican con `use_figma` y se vuelve a medir: **los fallos tienen que bajar**; si no bajan, se para y se reporta. Conviene correrla como subagente: el valor está en llegar sin haber decidido nada.

---

## 2. Texto sincronizado con la voz (captions, palabra por palabra)

Skills: [`ae-motion`](../skills/ae-motion/SKILL.md) (receta `motion_captions`) y [`hyperframes-overlays`](../skills/hyperframes-overlays/SKILL.md).

1. **Transcribir a nivel palabra.** Con ffmpeg 8+ y su filtro `whisper` (modelo `whisper.cpp`, por ejemplo `ggml-large-v3-turbo.bin`):
   ```bash
   ffmpeg -y -i voz.wav -af "whisper=model=<ruta-al-modelo>:language=es:format=json:max_len=1:destination=work/palabras.json:queue=20" -f null -
   ```
   `max_len=1` es lo que da nivel palabra. La ruta de `destination` va con barras normales (con invertidas falla en silencio). En Windows córrelo desde PowerShell: Git Bash rompe las rutas con dos puntos.
2. **Curar el texto a mano.** Whisper se equivoca con nombres propios y jerga del dominio. Es el único paso manual real y no se automatiza.
3. **Alinear el texto curado con los tiempos** y **corregir la sincronía contra la energía del audio.** Whisper extiende las palabras sobre el silencio previo y le asigna a la última palabra de cada frase el silencio posterior (medido: medio segundo tarde). El desfase no es constante, así que un ajuste global no sirve: ancla los arranques contra la envolvente RMS (ventanas de 10 ms) o contra `ffmpeg -af silencedetect=noise=-50dB`. Criterio: **cero palabras escritas en silencio real y cero frases adelantadas**.
4. **Construir.** En AE: `motion_captions action=preview` (detecta milisegundos vs. segundos y reporta solapes) → `action=build mode=accumulate_turn`. En HyperFrames: cada palabra arranca en `opacity: 0` y aparece ~0.16 s después de empezar a pronunciarse.
5. **La regla de oro: solo existe en pantalla lo que ya se dijo.** Nada de texto futuro tenue, nada de espacio reservado, nada de una línea a altura completa antes de llenarse: todo eso delata que el sistema ya sabe lo que viene.
6. **Legibilidad**: ≤ 42 caracteres por línea, ≤ 2 líneas, ≤ 17 caracteres por segundo. `ae_text action=legibility` lo mide.

---

## 3. After Effects → Premiere

1. **Desde AE**, dos caminos:
   - **MOGRT** (plantilla editable en Premiere): `ae_mogrt action=add` por cada control → `set_template_name` → `validate` → `export`. El aviso de fuentes no-Adobe se responde solo.
   - **Render con alfa**: `ae_render action=start om_template="Lossless with Alpha"` (o `"TIFF Sequence with Alpha"`), en segundo plano con `aerender`.
2. `ae_handoff` devuelve la llamada exacta para el MCP de Premiere (`import_mogrt`, o importar + colocar).
3. **En Premiere**: importar y colocar en una **pista nueva**.
4. **Verificar** con `get_full_sequence_info`. El conector de Premiere reporta éxitos que no ocurrieron (ver [`premiere.md`](premiere.md)).

---

## 4. Overlays en HyperFrames → Premiere

Skill: [`hyperframes-overlays`](../skills/hyperframes-overlays/SKILL.md). Guía: [`hyperframes.md`](hyperframes.md).

Para tarjetas gráficas, tipografía cinética y captions sobre metraje de alguien hablando, a veces es más rápido escribir la composición en HTML/CSS/GSAP que construirla en AE.

```
hyperframes init → escribir la composición (DOM real, no imágenes aplanadas)
  → hyperframes check            (0 errores)
  → hyperframes snapshot --at t  (mirar el PNG del instante que tocaste)
  → hyperframes render           (el paso caro, al final)
  → Premiere: importar y colocar en pista nueva → verificar
```

### ¿After Effects o HyperFrames?

| Usa After Effects cuando… | Usa HyperFrames cuando… |
|---|---|
| El cliente o el equipo va a abrir y retocar el proyecto | La pieza es una plantilla de datos (cambia el texto, nunca el diseño) |
| Hay keying, tracking, matte del presentador, efectos de AE | Son tarjetas, listas, tipografía cinética, UI escenificada |
| Hace falta un MOGRT editable en Premiere | Quieres versionar la animación en git como código |
| Hay que integrar con un proyecto `.aep` existente | Hay un shader o canvas (WebGL) que renderizar a PNG con alfa para usarlo dentro de AE |

Las dos se combinan: un shader animado renderizado con HyperFrames a secuencia PNG con alfa entra en AE como footage.

---

## 5. Armar una secuencia en Premiere

Lo más fiable no es colocar clips uno por uno, sino **escribir la secuencia como FCP XML** (con entradas y salidas de fuente exactas), importarla y leerla de vuelta con `get_full_sequence_info`. Ojo con `import_fcp_xml`: ignora `project_path` y abre el proyecto en la carpeta temporal; el procedimiento que funciona está en [`premiere.md`](premiere.md).

---

## 6. Render y entrega

- **Render**: `ae_render action=start` lanza `aerender` en segundo plano (nunca bloquea AE) y verifica el archivo con ffprobe: duración, fps, tamaño, alfa, negro al inicio, luma. `ae_render_queue action=render` sí bloquea la interfaz.
- **fps exacto**: decide el fps de entrega antes de empezar. Con varias fuentes (59.94, 30, 24), elige el que haga que los conforms sean invisibles; `motion_conform action=analyze` reporta la deriva de cada fuente. Cuenta frames con `ffprobe -count_frames`: un frame de menos corre todo lo que sigue.
- **Loudness**: `loudnorm` **a dos pasadas en modo dinámico** (su limitador sí es true-peak), objetivo típico para redes −14 LUFS y TP −1.5 dBTP para dejar margen al encoder AAC. El modo `linear=true` no limita: entrega un archivo saturado aunque el resumen diga lo contrario. Verifica el archivo final con `astats`.
- **Mirar el archivo, no la comp**: extrae frames del MP4 en los tiempos clave con **seek de salida** (`ffmpeg -i out.mp4 -ss t -frames:v 1 f.png`). El seek de entrada (`-ss` antes de `-i`) en H.264 puede devolver un cuadro de segundos antes.
- **Tamaño de teléfono**: revisa a 390 pt de ancho, no al 100 %. Lo que se ve perfecto en un monitor puede no leerse en el feed.

---

## 7. Versiones por datos

`ae_versions` hace renders por plantilla al estilo nexrender: una comp plantilla, capas que se rellenan con campos (`{{nombre}}`), una lista de variantes y una carpeta de salida. `action=plan` → `run` → `status`.

---

## 8. Hacer crecer el MCP con tus propios scripts

Cuando resuelves algo con ExtendScript que vas a repetir:

1. `ae_execute_extendscript` (requiere `AE_MCP_ALLOW_RAW=1` en el registro del MCP y `confirm=true`; la API está en los recursos `ae://sdk/{objeto}`).
2. Si funciona: `ae_tool_library action=save` y `action=promote` → queda como tool `lib_<nombre>`.
3. Para cambiar una tool ya promovida, guárdala con **otro nombre**: `update` no re-registra la tool viva hasta reiniciar el servidor.

El kit trae una librería inicial en `ae-mcp/library-starter/` (copiar capas entre comps, corner pin desde un track JSON, frame blending, capas activas en un instante, re-montar una línea de tiempo, ripple). ExtendScript es **ES3**: nada de `let`/`const`, arrow functions, template literals ni comas finales.

---

## 9. El bucle de mejora (lo que hace que el siguiente video empiece mejor)

Por pieza: board → revisión del board → plan → construcción → crítica → render → compuertas → **auditoría con ojos frescos** → **postmortem**.

Entre piezas, la **regla de promoción**: cada hallazgo del postmortem termina en **uno** de tres sitios, y se anota en cuál:

| Tipo de hallazgo | Va a | Por qué |
|---|---|---|
| Un número (umbral, tolerancia, duración medida) | El código del servidor (`src/motion/…`) o un ítem de rúbrica | La prosa se copia y diverge |
| Un comportamiento raro de una herramienta | Una fila *Síntoma \| Causa \| Qué hacer* en la skill que toque (y un issue si es un bug) | Documentar un bug no lo arregla |
| Una decisión de oficio | La skill del flujo | Es criterio, no número ni bug |

Y una compuerta que pasó sobre una entrega que después falló **se reescribe**, no se marca como excepción. Antes de confiar en una compuerta, córrela contra algo que sabes que está mal y comprueba que falla.
