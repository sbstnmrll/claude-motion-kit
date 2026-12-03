# Tu marca

El kit no trae ninguna marca. Hay dos lugares donde pones la tuya, y conviene usar los dos.

## 1. `brand.json`: los números que leen las tools

Las tools `motion_*` (comps con formato, lower thirds, títulos, captions, push 2.5D, grade) leen colores, fuentes, formatos, duraciones, escala tipográfica y patrones de movimiento de un archivo JSON. Lo buscan, en este orden:

1. La ruta de la variable `AE_MCP_BRAND_FILE` (si la pones, el archivo tiene que existir).
2. `~/.ae-mcp/brand.json`.
3. Si no hay ninguno, valores neutros (los mismos de `ae-mcp/brand.example.json`).

Para empezar, copia la plantilla y cámbiale lo que necesites:

```bash
mkdir -p ~/.ae-mcp && cp ae-mcp/brand.example.json ~/.ae-mcp/brand.json
```

Qué trae:

| Clave | Qué es |
|---|---|
| `colors` | `accent`, `secondary`, `tertiary`, `background`, cada uno con su color de texto (`accentText`, `secondaryText`, `tertiaryText`, `text`), y `danger`, `success`, `warning`. En hex |
| `fonts` | `body`, `heading`, `fallback`, con el **nombre PostScript** (pídele a Claude `ae_text action=fonts regex=<nombre>` para ver cómo la llama After Effects) |
| `formats` | Las comps que usas: `{ "v1080x1920p30": { "width": 1080, "height": 1920, "fps": 30, "safeMargin": 72 } }`. Puedes agregar las tuyas con cualquier nombre |
| `durations` | `xs` a `xl`, en segundos |
| `typeScale` | Tamaño, interlineado y tracking por rol (`title_l`, `body_m`, `caption`…), en px a 1080 de alto |
| `patterns` | Los movimientos de la casa: entrada confirmada, salida, viaje de tarjeta, zoom punch, letra por letra, palabra por palabra, push 2.5D. Cada uno con duración y nombre de ease |
| `rules` | Reglas de tu marca en una línea cada una ("El texto sobre el acento siempre en negro"). Claude las ve junto a las genéricas |

Todo es opcional: lo que no pongas sale del default. El servidor relee el archivo cuando cambia. Si tiene un error, las tools `motion_*` se niegan a correr y dicen qué campo está mal; `node ae-mcp/dist/index.js --doctor` y `ae_status` también lo reportan.

## 2. Una skill de canon de marca: el criterio

`brand.json` tiene números. Lo que no cabe ahí (cómo entra tu highlight, qué nunca se hace, cómo se ve tu outro, cómo suena) va en una skill. Hay una plantilla en [`skills/brand-motion-template/`](../skills/brand-motion-template/SKILL.md) con la estructura por componente y los huecos para llenar.

1. Copia la carpeta con el nombre de tu marca: `skills/<tu-marca>-motion/`, y cambia el `name:` del encabezado.
2. Llénala con **números exactos** sacados de piezas que ya aprobaste, no con adjetivos. Si un número también está en `brand.json`, que coincida.
3. Cópiala a `~/.claude/skills/`.

Cuando la skill existe, Claude la carga antes del primer keyframe y **gana sobre los defaults genéricos** de `ae-motion` y `motion-intelligence`.

## Fuentes

Las fuentes de tu marca tienen licencia: no las subas al repo. Instálalas en el sistema de cada máquina y verifica en AE con `ae_text action=fonts regex=<nombre>`. Si AE sustituye una fuente, el read-back de las tools trae un `warnings` con la sustitución.
