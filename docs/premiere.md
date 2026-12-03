# Premiere Pro con Claude

Premiere lo maneja [`premiere-pro-mcp`](https://github.com/leancoderkavy/premiere-pro-mcp) (npm, MIT, de terceros). No está vendorizado aquí: se instala desde npm (ver [`instalacion.md`](instalacion.md#2-premiere-pro-mcp-de-terceros-de-npm)). Probado con la v1.18.2 en Premiere 2025 y 2026, Mac y Windows.

**Cómo funciona:** el servidor escribe comandos en una carpeta temporal compartida y el panel CEP dentro de Premiere los lee y ejecuta. **Sin Premiere abierto y con el panel cargado (Window > Extensions > MCP for Adobe Premiere Pro), ninguna llamada funciona.** Primera llamada de cada sesión: `verify_premiere_connection`. `ACTIVE_SEQUENCE_MISSING` no es un error: solo falta abrir una secuencia.

Tiene cientos de tools. Para encontrar la que necesitas, `get_capabilities` con `tool_query` y unas palabras clave.

Diagnóstico sin tocar nada: `premiere-pro-mcp --diagnose-cep`, `premiere-pro-mcp --doctor`, y `premiere-pro-mcp --doctor --plan-fixes` para que proponga la reparación.

## La regla: el conector reporta éxitos que no hizo

No te fíes de la respuesta de una escritura. **Verifica el estado resultante**, normalmente con `get_full_sequence_info` (y su campo `sourceMediaPath`).

| Síntoma | Qué hacer |
|---|---|
| `replace_clip_media` devuelve `replaced: true` y no cambia nada | Quita el clip (`remove_from_timeline`, video y audio), colócalo de nuevo con `overwrite_clip` y confirma `sourceMediaPath` con `get_full_sequence_info` |
| `delete_multiple_project_items` devuelve `deleted: 0` y no borra | Bórralos a mano en el panel de proyecto |
| El audio siempre cae en A1 | Pasa el parámetro no documentado `audio_track_index`; `track_index` se ignora para audio |
| `move_clip_to_track` falla | La API QE lo rechaza en Premiere 26. Quita el clip y colócalo directo en la pista correcta |
| `set_clip_position` manda el clip a cualquier lado | Usa coordenadas **normalizadas 0–1**, no píxeles |
| No se pueden mover o borrar las carpetas `media/` y `renders/` del proyecto | Premiere retiene los archivos aun tras `close_project`: sal de la app |
| `add_transition` no encuentra el corte | Pasa el tiempo con precisión completa (`17.0333333333333`, no `17.0333`) |
| Un Morph Cut exportado lleva el banner naranja "Analyzing in background" | Se exportó antes de terminar el análisis y la exportación dice que salió bien. Revisa con `export_frame` a mitad de cada transición hasta que el banner desaparezca |
| Morph Cut deja manos y ropa en bloques | Falla con gestos de manos. Juzga cada corte por su frame central y vuelve a corte seco si se mancha; nunca lo apliques a ciegas |
| `import_fcp_xml` abre el proyecto en la carpeta temporal (`$TMPDIR` en Mac) como `<nombre>_N.prproj` e ignora `project_path` | Ver el procedimiento de abajo |
| Al cerrar un proyecto, Premiere activa otro que estaba abierto | Antes de escribir, confirma con `get_project_info` cuál es el proyecto activo |

### Importar un FCP XML sin perder el proyecto

`import_fcp_xml` deja además una **carpeta vacía** con el nombre del `.prproj` en `project_path`, y un `save_project_as` justo después puede escribir un esqueleto vacío de ~100 bytes. Lo que funciona:

1. Borra esa carpeta vacía.
2. Busca el `.prproj` más nuevo en la carpeta temporal con el nombre del XML (`<nombre>_N.prproj`) y compruébalo buscando el nombre de un clip dentro (`gunzip -c archivo.prproj | grep <clip>`).
3. Cópialo a la carpeta del proyecto y ábrelo con `open_project`.

## Armar secuencias

Lo más fiable es **construir la secuencia como FCP XML** con entradas y salidas de fuente exactas, importarla y leerla de vuelta con `get_full_sequence_info`. Es mucho más seguro que colocar clips uno por uno.

## Recibir trabajo de After Effects o HyperFrames

- **Desde AE**: `ae_mogrt action=export` o un render con alfa, y después `ae_handoff`, que devuelve la llamada exacta para este MCP.
- **Desde HyperFrames**: el MP4 renderizado (con alfa si la composición lo tiene) se importa y se coloca alineado al metraje.
- **Siempre** en una pista nueva o en una secuencia nueva. Nunca sobrescribir la secuencia activa sin preguntar.
- **Siempre** verificar con `get_full_sequence_info` o con un frame exportado.
