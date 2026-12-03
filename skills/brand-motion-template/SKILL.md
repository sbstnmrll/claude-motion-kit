---
name: brand-motion-template
description: PLANTILLA para el canon de motion graphics de TU marca — cómo se ve y se mueve cada componente recurrente (highlight, texto palabra por palabra, letra por letra, elemento héroe, cards/UI, fondos, subtítulos, cámara, presentador, outro, audio) con números exactos, para que cualquier persona (y cualquier Claude) obtenga el mismo resultado. Rellena los `<PLACEHOLDERS>`, renombra la skill (p. ej. `<marca>-motion`) y reescribe esta descripción con tus disparadores ("on-brand", "como lo hacemos en <marca>", "el highlight", "que se vea igual que los otros videos"). Una vez rellenada, úsala SIEMPRE antes del primer keyframe de una pieza de la marca; gana sobre los defaults de `motion-intelligence` y `ae-motion`.
---

# Canon de motion de <MARCA> — PLANTILLA

> **Cómo usar esta plantilla**
>
> 1. Copia esta carpeta a `.claude/skills/<marca>-motion/` en tu proyecto (o en `~/.claude/skills/`), cambia `name:` en el frontmatter para que coincida con el nombre de la carpeta, y reescribe `description:` con los disparadores de tu equipo.
> 2. Rellena cada `<PLACEHOLDER>`. Si un componente no existe en tu marca, borra su sección entera; no la dejes a medias.
> 3. **Los números de este canon tienen que coincidir con el `brand.json` del servidor** (`AE_MCP_BRAND_FILE`, o `~/.ae-mcp/brand.json` por defecto). Las tools `motion_*` leen sus colores, fuentes y defaults de ese archivo, no de esta skill. Después de editar cualquiera de los dos, corre `motion_tokens action=get` y compara: si el canon dice un hex y `brand.json` otro, gana el que se renderiza — y el otro se corrige el mismo día.
> 4. Cada número debería tener detrás una versión anterior que no funcionó. Anota el porqué en la tabla de "errores ya pagados" de su componente: es lo que impide que el siguiente video repita el error.
>
> **Por qué existe:** el canon de marca gana sobre los defaults genéricos. Sin él, Claude decide con `motion-intelligence` (correcto pero genérico) y cada pieza sale un poco distinta. Con él, todas salen iguales.

Este documento fija **cómo se ve y cómo se mueve** cada pieza recurrente de los videos de <MARCA>. Si algo aquí choca con lo que harías por defecto, gana esto.

**Cómo se reparte el conocimiento** (lee en este orden):

| Skill | Qué responde |
|---|---|
| **`<marca>-motion`** (esta) | **Qué** se ve y **cómo** se mueve en <MARCA>: el canon por componente |
| `ae-motion` | Cómo operar el MCP `ae`: sesión, recetas `motion_*`, render y la tabla larga de gotchas |
| `motion-intelligence` | Los números genéricos: registros, duración por distancia, easings, staggers, legibilidad y crítica |
| `storyboard-to-video` | El flujo board de Figma → video terminado: anclas, mattes, compuertas |
| `storyboard-review` / `delivery-audit` | QA antes de animar / después de renderizar, siempre como subagente |
| `hyperframes-overlays` | Overlays en HyperFrames en vez de AE |

**Jerarquía cuando algo choca:** brief del cliente > storyboard de Figma (geometría y color del nodo) > **este canon** > defaults de `motion-intelligence`. Si el board contradice el canon en algo que no es geometría ni color (por ejemplo, el tiempo del highlight), aplica el canon y anótalo como conflicto en el plan.

---

## 1. Principios (no negociables)

Escribe entre 5 y 8. Cada uno tiene que poder verificarse en un frame. Ejemplos de principios genéricos que muchos equipos adoptan (borra los que no apliquen):

1. <PRINCIPIO_1 — p. ej. "Solo existe en pantalla lo que ya se dijo: ningún texto aparece antes de que la voz lo diga. Atrasarse hasta <N> s está bien; adelantarse un cuadro, no.">
2. <PRINCIPIO_2 — p. ej. "El texto narrativo aparece, no se anima (appear puro, opacidad HOLD).">
3. <PRINCIPIO_3 — p. ej. "Un movimiento focal por beat; lo secundario ≤ 30 % de la amplitud.">
4. <PRINCIPIO_4 — p. ej. "El color de acento escasea: <N> usos por pieza, nunca dos highlights a la vez.">
5. <PRINCIPIO_5 — p. ej. "Sin overshoot ni shake; nada escala desde 0 (entra desde 0.96–0.98).">
6. <PRINCIPIO_6 — p. ej. "La geometría y el color salen del nodo de Figma, nunca de un screenshot.">
7. <PRINCIPIO_7 — p. ej. "Nada se da por bueno sin mirarlo en el archivo renderizado.">

Arquetipo de marca (LottieFiles): <Playful | Premium | Corporate | Energetic> → registro por defecto `<product_video | functional_ui>`, easeBias `<EASE_BIAS>`.

---

## 2. Tokens de marca

> Mismos valores que `brand.json`. Compruébalo con `motion_tokens action=get`.

### 2.1 Color

| Token | Hex | Uso |
|---|---|---|
| Acento | `<COLOR_ACENTO>` | <highlight, checks… — el único acento "de marca" en video?> |
| Texto sobre acento | `<COLOR_TEXTO_SOBRE_ACENTO>` | siempre, sin excepción |
| Tinta | `<COLOR_TINTA>` | texto sobre fondo claro |
| Fondo oscuro | `<COLOR_FONDO_OSCURO>` | fondo neutro de las comps `motion_*` |
| Secundario | `<COLOR_SECUNDARIO>` | <qué significa: p. ej. información real que entra> (variant `secondary` de `motion_lower_third`) |
| Terciario | `<COLOR_TERCIARIO>` | <uso> (variant `tertiary`) |
| Texto sobre oscuro | `<COLOR_TEXTO_SOBRE_OSCURO>` | |
| Rejilla | `<COLOR_REJILLA>` al `<OPACIDAD>` % | si tu mundo claro usa rejilla |

- Lo que manda es el color exacto del nodo de Figma. Si el board usa otro tono, va el del board (y se anota como conflicto).
- Tras el códec, el acento mide `<HEX_MEDIDO_EN_MP4>` en el MP4. Mídelo una vez y anótalo, para no confundirlo con un error de token.

### 2.2 Tipografía

- Fuente de video: **<FUENTE_VIDEO>** — pesos `<POSTSCRIPT_PESO_FUERTE>` y `<POSTSCRIPT_PESO_REGULAR>`. <¿Existe Bold? Si no, la jerarquía sale de tamaño y color.>
- Fuentes que **no** se usan en video: <FUENTES_PROHIBIDAS>.
- Antes de crear texto: `ae_text action=fonts regex=<FAMILIA>`. AE sustituye en silencio y el read-back lo avisa en `warnings`.
- Conversión de Figma a AE: letterSpacing −3 % → tracking −30; lineHeight 92 % → leading 0.92 × tamaño; estilo de Figma → nombre PostScript.

| Rol | Cuerpo @ 1080 de ancho | Reglas |
|---|---|---|
| **Punch** (frase protagonista) | <PX_MIN>–<PX_MAX> px <PESO>, tracking <TRACKING>, leading <LEADING> | <¿una sola talla por pieza? máx. caracteres por línea, nº de líneas, cómo se calcula la talla> |
| Número héroe | <PX> px | <un solo número por cuadro?> |
| Subtítulo | <PX> px <PESO>, <COLOR> al <OPACIDAD> % | ≤ <N> líneas |
| Texto de UI | <PX_MIN>–<PX_MAX> px | **Piso <PX_PISO> px** (≈ 11 pt aparentes en un teléfono de 390 pt). Si no cabe, se quita texto; no se achica |
| Etiqueta / meta | <PX> px | Contraste ≥ 4.5:1 medido en píxeles del render |

- Sombras en el texto: <sí / no / solo si el nodo la trae y el cliente la pidió>. Si hay: Drop Shadow con opacidad en escala 0–255 (8 % = 20.4).

### 2.3 Fondos ("mundos")

**Mundo claro** (si aplica):
- Pila de abajo arriba: <fondo `<HEX>`> → <grano al <N> %> → <rejilla> → UI → palabra clave.
- Rejilla: líneas de <N> px `<COLOR_REJILLA>` al <N> %, columnas cada <N> px y filas cada <N> px. En AE pon la opacidad al **doble** de la de Figma (el antialias reparte la línea en 2 px) y mide el píxel resultante. Una sola capa de rejilla continua, nunca una por escena.

**Mundo oscuro** (si aplica):
- Base `<HEX>`; <gradiente / elipses / imagen> con <colores y blur>; grano al <N> %; scrims `<HEX>` de <opacidad> → 0.

**Un fondo nunca está quieto** (receta genérica de "gradiente vivo", ajusta solo si tu marca lo pide):
- `ADBE Turbulent Displace`: Amount 70, Size 700, Complexity 1, Evolution `time*7`, Offset `value+[time*6,time*3]`.
- Deriva de ±28/±22 px y respiración de ±1 % de escala por seno, con periodos de 16/19/23 s. Sin keys, loop infinito.
- Sube la escala base para que la deriva no descubra bordes. Motion blur apagado en el fondo.

---

## 3. Componentes

Cada componente sigue el mismo esquema: **cuándo**, **especificación**, **receta en AE**, **cómo verificarlo** y **errores ya pagados**. Borra los que tu marca no use.

### 3.1 Highlight (el marcador)

**Cuándo:** <sobre qué palabra o frase; dentro de un punch o también en subtítulos; cuántos por pieza>.

**Especificación:**

| | Valor |
|---|---|
| Relleno | `<COLOR_ACENTO>`, <con / sin borde> |
| Texto encima | `<COLOR_TEXTO_SOBRE_ACENTO>` |
| Aire | **Medido sobre la tinta** (`sourceRectAtTime` / `absoluteRenderBounds`), no sobre la caja de texto: **<K_H> × cuerpo** a cada lado y **<K_V> × cuerpo** arriba y abajo. Medir sobre la tinta cubre descendentes |
| Radio | <R> px (<fijo / proporcional al cuerpo>) |
| Dirección | Barrido de <izquierda a derecha>; el borde <izquierdo> no se mueve |
| Arranque | <N> cuadros después de que aparece la última palabra resaltada (con 0 cuadros, la palabra "nace" coloreada) |
| Duración | `frames@<FPS> = round(<K> · √(ancho_px / <W0>))` — o un valor fijo: <N> f |
| Ease | `<EASE_HIGHLIGHT>` |
| Reposo | El marcador completo se sostiene ≥ <N> s antes de que el bloque salga |
| Dos líneas | Un marcador por línea; la segunda arranca <N> f después |

**Receta en AE** (método robusto en ambos mundos; adáptalo si tu marca usa otro):
1. Mide la tinta de la palabra: `ae_text action=set` devuelve `bounds`, o mejor `sourceRectAtTime()` en una expresión sobre una copia oculta con el texto completo (la geometría se adapta sola si cambia el texto).
2. Crea una precomp `MARCADOR_<n>` del tamaño de la comp (posiciones 1:1). Dentro: una shape con un rect de `[w_tinta + 2·<K_H>·cuerpo, h_tinta + 2·<K_V>·cuerpo]`, Roundness <R>, fill `<COLOR_ACENTO>` (configura el `Rectangle Path 1` que la shape trae de nacimiento con `ae_property_set`; no añadas otro path) y, encima, una copia de la palabra en `<COLOR_TEXTO_SOBRE_ACENTO>` en la posición exacta.
3. Coloca la precomp justo encima del texto original, reordenándola `after` **su propio** texto.
4. `ADBE Linear Wipe` sobre la precomp (ángulo 270° para izquierda→derecha, feather ~3 para que la esquina redondeada no estroboscopee). Transition Completion se mide sobre el ancho de la comp: anima solo la banda útil, `c_inicio = 100·(1 − x_izq/ancho_comp)` → `c_fin = 100·(1 − x_der/ancho_comp) − 0.3`.
5. Keys en cuadros enteros con `ae_ease action=preset preset=<EASE_HIGHLIGHT>`.
6. Por qué precomp + wipe y no dos capas sueltas: el texto en color de contraste solo existe donde ya hay acento, así que sirve sobre fondo claro y oscuro.

**Verificar:** frames consecutivos del MP4 midiendo la x del borde (el avance tiene la forma del ease elegido, sin frames con avance 0 dentro del rango); un frame antes del arranque, sin acento; míralo **después de su último keyframe**, nunca a mitad del barrido.

**Errores ya pagados:**

| Síntoma | Causa | Arreglo |
|---|---|---|
| <…> | <…> | <…> |

### 3.2 Texto palabra por palabra (el punch)

**Cuándo:** <en qué cuadros el texto es protagonista y dice lo que dice la voz>.

**Especificación:**
- Cada palabra aparece en el frame de su onset hablado, con <opacidad HOLD / otra entrada: duración, ease>.
- Las palabras ya puestas <no se mueven> cuando entra la siguiente.
- El bloque sale <en el corte / al empezar la frase siguiente>.

**Receta en AE (appear puro, la más robusta):** una capa de texto por línea con el texto completo, colocada según el `rb` de Figma; animador de texto con Opacity 0 y Range Selector Based On **Words** (`ae_text_animator action=set_selector selector={based_on:"words"}`; el preset `word_stagger` lo deja en Lines), Units Index; keys **HOLD** por key en el `Start` del selector (`Start = k` en el onset de la palabra k+1). Onsets desde el JSONL de palabras; ancla los finales de frase con `silencedetect` (Whisper les asigna el silencio posterior).

**Verificar:** capturas a `(f−2)/fps`, `f/fps`, `(f+2)/fps` de cada entrada; frames del MP4 en cada ancla.

### 3.3 Letra por letra (tecleo)

**Cuándo:** <solo cuando el board lo dibuja?>. Tamaño mínimo para teclear: <PX> px (por debajo se lee como ruido).

**Especificación:** <FRAMES_POR_LETRA> cuadros por letra a <FPS> fps; la última letra aterriza en el frame en que se dice la palabra.

**Receta en AE:** una capa por línea con `ae_text action=set_keyframes keyframes=[{time,text:"D"},{time,text:"Dí"},…] clear_existing=true` (HOLD). Cursor (si lo hay): **shape** de <W>×<H> (no un sólido: escalado se ve borroso), posición por expresión con `sourceRectAtTime(time,false).width`, salta con HOLD (<nunca se desliza?>), parpadeo <N> f encendido / <N> f apagado. `ae_text action=legibility` reprueba cada key intermedia por diseño: lee solo el estado final.

### 3.4 Elemento héroe de marca

> El objeto visual propio de tu marca, si lo tienes (mascota, símbolo animado, visualizador, ilustración). Si no existe, borra esta sección.

**Qué es:** <descripción; cómo se produce: capa de AE, secuencia PNG con alfa renderizada aparte, Lottie, video>.

**Variantes / suites de color:** <tabla con nombre, uso, colores — "nunca inventes una variante nueva">.

**Estados:** <nombre → parámetro, p. ej. velocidad interna; cuándo se usa cada uno>.

**Receta:**
1. <Render / import>. Si es una secuencia: renderiza la duración completa en cámara en vez de un loop. Si no queda más remedio, ping-pong por time-remap con **N−1**: `d=(N-1)/fps; t=time%(2*d); t>d ? 2*d-t : t` (con `N/fps` la cima pide un frame que no existe y parpadea).
2. Entrada: <opacidad 0→100 + escala <97>→100 %, <DURACIÓN> ms con `<EASE>`> (como héroe vs como elemento de UI).
3. <¿Respiración? Máximo ±<N> % con periodo de <N> s y keys `{55,55,speed 0}`; verifica muestreando que no rebote.>
4. Halo/glow atado por expresión, no por keys duplicadas: `k=100/<base>; o=thisComp.layer("<capa>").transform.scale[0]; [o*k,o*k,100]`. Glow nunca a 0 (piso 8–10 % o funde la capa).

**No uses:** <versiones obsoletas, placeholders, assets de terceros>.

### 3.5 Cards, superficies y UI escenificada

**Superficie clara:** relleno <COLOR> al <N> %, blur <N>, borde <N> px <COLOR> al <N> %, sombra <COLOR> al <N> % offset <X/Y> blur <N>, radio <R>, padding <N>, <N> px entre bloques.

**Superficie oscura:** escala de opacidades que pase el piso figura/fondo de 1.5:1 (mídelo):

| Superficie | <COLOR> al |
|---|---|
| Card | <N> % |
| Fila seleccionada | <N> % |
| Tiles y campos | <N> % |
| Pills | <N> % |

**Cards apiladas o superpuestas: opacas**, nunca translúcidas (la translucidez muestra bordes fantasma). Solape: <N> px.

**Entrada de un elemento de UI:**

| | Valor |
|---|---|
| Entrada | <opacidad 0→100, escala 97→100 %, Y +<N>→0 · <DURACIÓN> ms (<N> f @<FPS>) `<EASE_ENTRADA>`> |
| Salida | <DURACIÓN> ms `<EASE_SALIDA>` (≈ 0.7× la entrada) |
| Stagger | <N> ms para 2–3 ítems · <N> ms para 4–6 · <N> ms para 7+ |
| Orden | contenedor → cuerpo → datos → acción |
| Motion blur | <on/off> |
| Énfasis entre elementos iguales | <p. ej. zoom_punch 100→109→100 % en 0.33 s> |

- Texto que entra dentro de la UI: <la entrada por defecto de `motion_type` (opacidad + Y +18→0, 0.32 s, `power3_out`) u otra>.
- <Colores con significado: qué significa cada color en la UI.>
- Campos sensibles: <se enmascaran con puntos?>.

### 3.6 Subtítulos

- <¿Cuándo van? Solo donde el texto en pantalla no dice ya lo mismo?>
- Aparición <acumulada por palabra (`motion_captions mode=accumulate_turn`)>, siempre detrás de la voz.
- <PESO> <PX> px, <COLOR> al <N> %, <alineación>, ≤ <N> líneas.
- Posición en vertical: y <Y_MIN>–<Y_MAX>.

### 3.7 Grabaciones de pantalla

- <¿La pantalla es un solo objeto fijo y solo se mueve la cámara dentro?> Tamaño, posición, radio <R>, sombra <…>.
- Magnificación máxima: <N>×. <Disoluciones entre encuadres: sí/no.>
- Para señalar algo: <contorno de <N> px y radio <R> en `<COLOR>`, entra en <N> s desde escala 103 % con `<EASE>`>.

### 3.8 Cámara y transiciones

- Movimientos de cámara por beat: <N>; <¿se deshacen alguna vez?>.
- Push 2.5D sobre un plano: `motion_push_25d amount_pct=<N>`.
- Camera-follow sobre una palabra que entra: escala <100 → 103 → 106> %, <0.40> s por movimiento con `<EASE>`.
- Transición entre actos: <disolvencia de <N> s con `<EASE>`>.
- Recorrido largo de un elemento: `<EASE>`; más de ~<N> s se siente lento.
- Gesto continuo: velocidad continua en los keys intermedios (ver `ae-motion`).

### 3.9 Presentador y mattes

- Texto que cae sobre el presentador: <detrás / delante> salvo que el z-order de Figma diga otra cosa.
- Matte: <herramienta de segmentación> como **luma matte invertido**; verifica la polaridad con un frame y 3 frames seguidos donde una letra cruce el pelo.
- Cortes de toma: <p. ej. alternar planos ×<N> ↔ ×<N> en vez de un zoom digital>.

### 3.10 Outro

- Assets: `<OUTRO_VERTICAL>` (<W×H @ FPS>, <N> s, con **<NEGRO_PROPIO> s de negro propio** — mídelo) y `<OUTRO_HORIZONTAL>`. Úsalos tal cual.
- FPS del master: <FPS_MASTER> (elige uno en el que el outro se duplique exacto: p. ej. 60.000 para un outro a 30).
- Cruce: <N> s. **Regla: negro de relleno + negro propio del outro ≥ cruce.** El número exacto lo da el recurso de hechos medidos (`motion://measured-facts`; el nombre puede variar: lista los recursos con el MCP) → `requiredFillerBlackSec`; no lo copies de otro proyecto.
- Construcción: precomp `OUTRO` = sólido negro de relleno + outro desde el fin del relleno; opacidad 0→100 en el cruce; audio del outro con el mismo retardo, de −60 a 0 dB.
- Logo: <¿solo en el outro? ¿en portada y cierre?>.
- Verifica **mirando** frames a lo largo del cruce (inicio, +0.3, +0.6, +0.9 s). La luma máxima no sirve.

### 3.11 Audio

- Entrega: <−14.0 ±0.5> LUFS integrado, TP ≤ <−1.0> dBTP, <48> kHz. `loudnorm` **dinámico a dos pasadas** (el lineal no limita y clipea), **antes** del `atrim` (su lookahead acorta el stream).
- Cama musical: ~<N> LU bajo la voz, sidechain (ratio <N>, attack <N> ms, release <N> ms), fade-in <N> s / fade-out <N> s. Estilo: <…>.
- SFX:

  | Sonido | Dónde | Pico |
  |---|---|---|
  | <click> | <por letra tecleada> | <−N dBFS> |
  | <pop> | <entrada de componente> | <−N> |
  | <whoosh> | <transición> | <−N> |

- La compuerta de audio mide nivel y LUFS, no solo alineación.

---

## 4. Formatos y zonas seguras

| Formato | Uso | Notas |
|---|---|---|
| <9:16> | <plataforma> | <máster> |
| <4:5> | <plataforma> | <¿recorte del mismo render? franja y <Y_MIN>–<Y_MAX>> |
| <1:1> | <plataforma> | <¿layout propio?> |

- Máster: <W×H @ FPS>, H.264 con faststart.
- Zonas que tapa la interfaz de cada plataforma: <…>. Nada importante ahí.
- Title-safe 80 %: insets 108 / 192 px en vertical y 192 / 108 en horizontal. Elementos a ≥ <N> px entre sí, o a sangre a propósito.
- Ritmo: <N>–<N> s por plano; ningún hold de más de <1.5> s sin que algo cambie (lo verifica `motion_board_review`).

---

## 5. Prohibido (cada línea debería ser un rechazo real)

- <…>
- <…>

---

## 6. El flujo en una línea

**Board de Figma** → `storyboard-review` (subagente) → `PLAN-ANIMACION.md` aprobado (con los conflictos numerados contra este canon) → construir (`ae-motion` + este canon) → `ae_frame action=critique` (dos pasadas como máximo) → render → compuertas (`storyboard-to-video` §6) → `delivery-audit` (subagente) → `POSTMORTEM.md`.

**Cómo cambia este canon.** Cuando alguien corrige algo de marca ("el highlight entra tarde", "el fondo está muerto"), la corrección se escribe **aquí**: la regla nueva en su componente y el porqué en su tabla de errores. Si el cambio afecta a un color, fuente o default de las tools, se actualiza también `brand.json` en el mismo momento. Además se anota en el postmortem del proyecto. Un número que se puede medir va al recurso de hechos medidos (`src/motion/measured-facts.ts` del repo del MCP) y este documento lo cita. Si el cambio no llega aquí, el siguiente video vuelve a cometer el error.

**Si un caso no está cubierto**, decide con `motion-intelligence` (registro y arquetipo de §1), anótalo en el plan como decisión nueva y propón agregarlo aquí.
