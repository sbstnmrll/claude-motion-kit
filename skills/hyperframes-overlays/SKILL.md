---
name: hyperframes-overlays
description: Cómo construir overlays nativos de motion graphics en HyperFrames sobre footage de presentador (talking head), destilado de una construcción completa de 12 cards — reveals sincronizados por palabra, el componente de cards en abanico, tipografía letra por letra, transiciones zoom-cut — y su entrega a Premiere Pro. Úsala siempre que añadas cards gráficas estilo SaaS sobre footage real con HyperFrames. Léela antes de escribir una sola línea de la composición: cada error que lista costó un ciclo completo de depuración la primera vez. Para construir en After Effects en lugar de HyperFrames, usa `ae-motion`.
---

# Overlays de motion graphics estilo SaaS (HyperFrames)

El proceso convergido de construir un overlay de 39 s / 12 cards para un video de presentador, más cada error que costó un ciclo de depuración llegar ahí.

Esta skill asume que la CLI de HyperFrames está instalada y funcionando (`hyperframes doctor` todo en verde, Chrome Headless Shell descargado con `hyperframes browser ensure`) y que, una vez renderizado el overlay, se coloca en una timeline real a través del MCP de Premiere Pro — construyes el overlay aquí y lo aterrizas allí.

Si tu equipo tiene un canon de marca (la skill `brand-motion-template` rellenada) o un documento de lenguaje de motion (lista de componentes, easings), léelos primero. Si no, ancla cada componente en material de referencia real que te dé el usuario — ver §1. Los números genéricos de duración, easing y stagger están en `motion-intelligence`.

## 1. Ancla antes de diseñar nada

No inventes motivos genéricos de "mood board de IA" — esferas como decoración, anillos de partículas, glassmorphism por todas partes. Cada componente tiene que salir de:

- una lista documentada de componentes de la casa, si el usuario la tiene, o
- un frame de referencia real que te dio el usuario (un contact sheet en `references/*.jpg`, un screenshot que pegó, un video que adjuntó).

Si el usuario dice que una construcción "no encaja con el canal", eso significa **abre el material de referencia real y míralo** — no rediseñes de memoria a partir de lo que ya construiste. Adivinar dos veces seguidas es el modo de fallo que este paso evita.

## 2. Sincronía por palabra, no stagger genérico

Lee `work/transcript.json` — un array plano de palabras, campos `text`/`start`/`end`, sin envoltorio `segments`. Cronometra cada reveal (pop-in de card, reveal de texto, golpe de cruz/tachado) a la palabra exacta que se está diciendo en ese instante, no con un stagger uniforme. Eso es lo que hace que un overlay se lea como "escuchando la voz en off" en vez de "sonando al lado". Re-deriva los tiempos de cada beat directamente del transcript; no calcules duraciones a ojo.

## 3. Construye DOM nativo, nunca una imagen aplanada

La generación de imágenes con IA sirve para **fijar una dirección visual** — genera un frame de referencia, consigue la aprobación y luego desecha la imagen. La composición que se entrega siempre es texto, logos e iconos reales en HTML/CSS/SVG, porque solo los elementos DOM reales se pueden sincronizar por palabra, partir en letras y ordenar en z de forma independiente. Una card horneada en un PNG solo puede aparecer con un fundido, como un bloque.

## 4. El componente de cards en abanico

El patrón más reutilizado al que convergió esta construcción — una "mano de cartas" para listas de rechazo, secuencias de pasos, listas de negaciones, cualquier cosa con 2–4 ítems cortos:

```
.card{ margin: 0 -18px; }               /* solape */
.card#n1{ z-index:1; } #n2{ z-index:2; } #n3{ z-index:3; }   /* ascendente, según el orden de delante a atrás que quiera el usuario */
tl.set('#n1', { rotation: -8 }, 0);     /* inclinación del abanico, se fija una vez en t=0 */
tl.set('#n2', { rotation: 0 }, 0);
tl.set('#n3', { rotation: 8 }, 0);
```

**Las cards tienen que ser opacas**, no `.glass`/translúcidas. Una card translúcida deja que la de detrás se transparente en el borde del solape — se lee como un contorno fantasma, la queja visual más común de aquella construcción. Usa un gradiente sólido casi opaco (en aquella paleta, `rgba(24,9,10,.97)` → `rgba(8,4,5,.99)`), nunca una clase "glass" translúcida compartida, para cualquier cosa que vaya a solaparse con una hermana.

Para beats de "no X / X no": una X roja grande que entra con un golpe de escala directamente sobre el logo/icono (escala con `back.out`, aterrizando justo cuando termina la palabra) se lee mucho mejor que una línea de tachado fina animada — se probaron las dos, y la línea de tachado se rechazó dos veces antes de llegar a la X.

## 5. Logos reales en vez de inventados

Usa iconos reales de las apps en vez de dibujar formas que parezcan logos. Para extraer el icono de una app instalada:

- **macOS**: el icono vive en el bundle (`/Applications/<App>.app/Contents/Resources/*.icns`); conviértelo con `sips -s format png <icono>.icns --out logo.png`.
- **Windows**: con PowerShell (y ImageMagick o cualquier conversor ico→png si hace falta):

```powershell
[System.Drawing.Icon]::ExtractAssociatedIcon("C:\Path\To\App.exe").ToBitmap().Save("logo.png", [System.Drawing.Imaging.ImageFormat]::Png)
```

o descarga el SVG/PNG oficial de la marca desde su web o kit de prensa cuando la app no está instalada — cualquiera de las dos es preferible a inventar una forma tipo logo.

Para un concepto sin logo real (p. ej. "keyframing"), diseña un icono propio con el mismo peso visual de "icono de app" en cuadrado redondeado — y toma la descripción literal del usuario ("un cuadrado redondeado inclinado", "una timeline con un playhead") en vez de inventar tu propia metáfora.

## 6. Tipografía cinética letra por letra

El stagger por palabra se lee plano una vez que has visto el de letras. Parte el texto una sola vez, de forma determinista, antes de construir la timeline de GSAP (es seguro: es una transformación fija del DOM, no lógica por frame, así que sigue siendo seek-safe):

```js
document.querySelectorAll('.word').forEach(function (w) {
  var text = w.textContent; w.textContent = '';
  text.split('').forEach(function (ch) {
    var span = document.createElement('span');
    span.className = 'letter';
    span.textContent = ch === ' ' ? ' ' : ch;
    w.appendChild(span);
  });
});
```

Luego escalona cada `.letter` ~32 ms con un giro tipo barril, no con una subida plana:

```js
tl.fromTo(letter, { y: 26, rotationX: -75, opacity: 0, filter: 'blur(7px)', transformPerspective: 400 },
  { y: 0, rotationX: 0, opacity: 1, filter: 'blur(0px)', duration: 0.32, ease: 'power3.out' }, t);
```

`transformPerspective` se tiene que fijar **por letra** — no confíes en el contexto 3D de un ancestro; el giro no se renderiza bien si lo haces.

## 7. Transiciones zoom-cut + deriva ambiente persistente

Un `zoomCutFlash(t)` disparado en cada corte seco: una estela de luz diagonal barre el escenario (~0.22 s) mientras la cámara hace un golpe de escala sincronizado (`scale: 1 → 1.09 → 1`, ~0.33 s en total). Esto es lo que hace que los cortes se sientan como un edit de lanzamiento de producto SaaS y no como un slideshow.

Por debajo de todo, mantén tres cosas siempre a la deriva para que ningún frame quede estático: un vaivén sinusoidal sutil de la cámara en `rotationY`/`z`, una rotación lenta y monótona en cualquier anillo decorativo de fondo, y una flotación idle por card durante los holds. **Nunca uses `repeat: -1`** en ninguna de estas — HyperFrames lo marca en el lint (`gsap_infinite_repeat`) porque rompe el seek determinista. Usa un número de repeticiones finito y grande (15–20 sobra para una composición de 30–40 s).

## 8. Usa los assets reales del usuario, no aproximaciones en CSS

Cuando el usuario te da una carpeta de fondos animados, footage real o imágenes de referencia, usa los archivos reales — re-codificados para que HyperFrames pueda hacer seek con seguridad:

```bash
ffmpeg -y -i src.mp4 -vf "scale=1920:1080" -an -g 30 -keyint_min 30 -pix_fmt yuv420p out.mp4
```

Si un beat dice "puedo tomar footage real como este clip", corta el clip incrustado del **rango exacto de tiempo que se está narrando** (cruza con `transcript.json`), no de un momento arbitrario de b-roll — un clip no relacionado se lee como "fuera de sincronía" aunque técnicamente nada esté desincronizado.

Video de fondo ambiente: úsalo a opacidad completa o casi, sin `mix-blend-mode: screen` (el modo screen se compone con el brillo en pantalla y puede quemar el texto de forma impredecible según qué frame del loop se esté viendo) y sin un scrim oscuro encima (el usuario rechazará un scrim como "me estás oscureciendo los fondos" aunque esté protegiendo la legibilidad). Confía en **fondos opacos por card** para el contraste del texto en vez de atenuar todo el fondo.

## 9. Gotchas de HyperFrames que costaron un ciclo completo de depuración cada uno

| Síntoma | Causa | Qué hacer |
| --- | --- | --- |
| El video se congela en el render y el lint dice `video_nested_in_timed_element` | Un `<video data-start>` está dentro de *cualquier* ancestro que también lleva `data-start` (incluido un envoltorio `.clip`) | Haz que el ancestro sea un div plano sin tiempo (sin `class="clip"`, sin `data-start`) y controla su visibilidad con tu propio `tl.set(...opacity)`. Solo el `<video>` lleva el timing. |
| Un icono/elemento nunca aparece, aunque su padre claramente entra con fundido | `opacity:0` puesto en el padre *y* en el hijo, pero solo el padre se anima de vuelta a 1 | Da el estado base temporizado a un solo nivel (normalmente el padre); los hijos son visibles por defecto salvo que los escalones individualmente. |
| El texto con gradiente se renderiza corrupto / duplicado | `background-clip:text; color:transparent` declarado en un div envoltorio que no tiene un nodo de texto directo — el texto vive en spans hijos | Declara el gradient-clip directamente en el elemento hoja que contiene los glifos (el span `.letter`/`.word`), nunca en un ancestro. |
| El borde/contorno de un SVG se renderiza como una mancha sólida | `stroke-width` puesto con números del tamaño de píxeles de pantalla dentro de un `viewBox` pequeño (p. ej. `stroke-width:5` en una caja `0 0 24 24`) | Escala el stroke-width a las unidades del propio viewBox — para un borde fino en un icono de 24 unidades, algo como `0.15–0.25` es lo correcto, no 5. |
| El texto de dos cards se solapa durante un frame en un corte | Un solape intencional de match-cut entre la card que sale y la que entra, pero el texto de la que sale nunca se ocultó explícitamente | Funde a 0 la opacidad del texto de la card *que sale* en los últimos ~0.15 s antes de que aterrice el texto de la que entra. |
| El render se cuelga para siempre, cero frames, sin error | Renderizar en un disco lento/de red, o muy poca RAM disponible (`hyperframes doctor` avisa "Low memory" cuando la RAM disponible baja de unos pocos GB) | Renderiza en un disco local rápido, cierra otras apps para liberar RAM y vuelve a comprobar con `hyperframes doctor` antes de re-renderizar. |
| Las cards apiladas aterrizan unos px desplazadas y tapan la cabecera de la card de abajo, aunque las cuentas del layout están bien | `offsetHeight` se midió con la fuente de respaldo: `await document.fonts.ready` se resolvió antes de que existieran los nodos de texto, así que la fuente web nunca se pidió al medir | Construye primero el DOM, luego `await document.fonts.load('400 26px "Family"')` (uno por cada peso/tamaño que se use de verdad), y después mide y posiciona. |
| Una inclinación copiada de Figma se inclina al revés | En Figma `rotation` es positiva en sentido antihorario; en CSS/GSAP `rotation` es positiva en sentido horario | Niega el valor de Figma al portarlo (`Figma +12` → `gsap rotation: -12`). |
| `check` reporta docenas de errores `content_overlap`/`text_occluded` en una pila de cards intencional, y marcar la card con `data-layout-allow-overlap` no cambia nada | Los marcadores solo aplican al bloque de texto marcado y no se heredan | Pon `data-layout-allow-overlap` y `data-layout-allow-occlusion` en cada nodo de texto (`.avatar`, `.nombre`, `.mensaje`, las líneas de título por las que pasan las cards), más `data-layout-allow-overflow` en los elementos que empiezan fuera del lienzo. |

## 10. Verifica antes de darlo por terminado

Después de cada edición no trivial:

1. `hyperframes check <proyecto>` — tiene que dar 0 errores (los warnings/info se triagean, no bloquean).
2. `hyperframes snapshot <proyecto> --at <t>` en el tiempo concreto que acabas de tocar, y luego **lee de verdad el PNG resultante**. Que el lint pase es necesario pero no suficiente — iconos invisibles, texto con gradiente corrupto y strokes de SVG sobredimensionados pasaron el lint limpios y aun así estaban rotos visualmente.

Renderiza el clip completo solo cuando el snapshot puntual se vea bien — un render completo es el paso caro, gástalo al final.

**Abrir la composición cruda con `file://` no es una comprobación válida** — según el entorno, los scripts pueden estar deshabilitados en esa vista, así que no se ejecutan ni el runtime de visibilidad de clips de HyperFrames ni la timeline de GSAP; todas las cards se renderizarían a la vez en su estado por defecto sin animar, lo que parece un caos total pero no es un bug real. Confía solo en `hyperframes preview` (el Studio en vivo) o en frames/video renderizados.

## 11. Entrega a Premiere

Una vez que el render completo del overlay pasa una comprobación de snapshot y se ve bien:

1. `hyperframes render --composition <ruta> --fps <fps>` para producir el MP4 con soporte de alfa (ver `renders/` en el proyecto).
2. Usa las tools del MCP de Premiere Pro para importar ese MP4, crear una secuencia nueva (o una pista de overlay nueva en la existente — nunca sobrescribas la edición activa del usuario sin preguntar) y colocar el clip alineado con el footage que cubre.
3. Confirma la colocación con `get_full_sequence_info` o con un `capture_frame`/screenshot antes de darlo por terminado.
