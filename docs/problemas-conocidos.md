# Problemas conocidos

Todo lo de aquí pasó de verdad en After Effects 2025 y 2026 (Mac y Windows) y costó al menos un ciclo de depuración. Antes de improvisar, corre el diagnóstico y lee los `problems`:

```bash
cd ae-mcp && node dist/index.js --doctor
```

Dice qué versiones de AE hay instaladas, si el puente está copiado, el estado de `PlayerDebugMode`, cuántos *listeners* vivos hay y si ffmpeg/ffprobe están en el PATH.

**Dónde mirar cuando el doctor no basta**

| Archivo | Mac | Windows | Qué cuenta |
|---|---|---|---|
| Log del puente | `$TMPDIR/ae-mcp-bridge/v26/panel.log` | `%TEMP%\ae-mcp-bridge\v26\panel.log` | Comandos recibidos, errores de ExtendScript |
| Log de CEP | `~/Library/Logs/CSXS/CEP12-AEFT.log` | `%TEMP%\CEP12-AEFT.log` | Por qué AE cargó o rechazó la extensión (busca `com.aemcp.bridge`) |
| Renders | `~/.ae-mcp/jobs/` | `%USERPROFILE%\.ae-mcp\jobs\` | Línea de comando de `aerender`, log y verificación |

---

## El puente no conecta

| Síntoma | Causa | Qué hacer |
|---|---|---|
| `ae_status` devuelve `connected: false` | Por orden de probabilidad: AE no está abierto; no se reinició AE después de instalar el puente; el puente no está instalado | Abrir/reiniciar AE. `Window > Extensions > AE MCP Bridge` es la confirmación visual. `--doctor` dice si falta la instalación |
| El log de CEP dice `Signature verification failed` | AE 2026 rechaza bundles sin firma desde septiembre de 2026 | Con AE cerrado: `node dist/index.js --install-cep` (instala el `.zxp` firmado). Si cambiaste `cep-plugin/`: `--sign-cep` y luego `--install-cep` |
| `--diagnose-cep` sigue reportando el fallo después de arreglarlo | Lee el log **histórico** de CEP | Mueve el log a otro lado antes de volver a creerle, o confía en `ae_status` |
| El puente funcionaba y un día desapareció | La preferencia `PlayerDebugMode` se borró sola (pasó en Windows) | `--install-cep` la repone (en Windows tiene que ser **REG_SZ "1"**, un DWORD se ignora; en Mac, string con `defaults write`). Reinicia AE |
| AE ofrece "Crash Repair Options" | — | **Continue**. Nunca Safe Mode: desactiva las extensiones |
| Tienes 2025 y 2026 y las llamadas van a la que no quieres | Con `AE_MCP_TARGET=auto` gana el listener más fresco | Fija `AE_MCP_TARGET=2026` (o `26`) en el registro del MCP. Cada versión mayor tiene su propio directorio de puente |
| Las tools `ae_*` no aparecen en Claude | El servidor no está registrado o Claude no se reinició | `claude mcp list`. Ruta absoluta a `dist/index.js` y al `node` real |
| `npm ci` falla con `sharp` | Node de 32 bits, o muy viejo/nuevo para los binarios precompilados | `node -v` (20.19+) y `node -p "process.arch"` |

## Operación

| Síntoma | Causa | Qué hacer |
|---|---|---|
| Todas las llamadas devuelven `ENGINE_BUSY` | Un **diálogo modal** abierto en AE bloquea el motor de scripting | Windows: `ae_dialogs action=list` → leer → `ok`/`cancel`. Mac: `ae_dialogs` no existe; cierra el diálogo a mano. Los avisos informativos (fuentes al exportar MOGRT, efectos faltantes al abrir) los contesta el servidor solo en Windows |
| Un script propio devuelve `EMPTY_RESULT` | Error de sintaxis ES3: `let`/`const`, arrow function, template literal, coma final, palabra reservada como clave (`native`) | Reescribir en ES3 |
| La fuente que sale no es la pedida | AE sustituye en silencio | El read-back trae `warnings` con la sustitución. Instala la fuente y repite. `ae_text action=fonts regex=<nombre>` para ver el nombre PostScript real |
| Un contact sheet mezcla tiempos o trae bordes negros raros | `saveFrameToPng` escribe asíncrono y bajo carga devuelve frames de otros tiempos | Repite con `ae_frame action=capture` individuales **antes** de "arreglar" una animación que probablemente está bien |
| Una comp creada desaparece después de renderizar | El render devolvió el proyecto al último guardado | `ae_project action=save` después de cada cambio estructural |

La lista larga de comportamientos raros de tools concretas (parámetros que se ignoran en silencio, `duplicate` que no duplica, presets de ease que rebotan en tramos descendentes, keyframes que `set` añade en vez de reemplazar…) está en la skill [`ae-motion`](../skills/ae-motion/SKILL.md), tabla de gotchas. Léela antes de una construcción larga.

## Renders

| Síntoma | Causa | Qué hacer |
|---|---|---|
| `ae_render` se queda en `running` sin avanzar | `aerender` se cuelga con consola oculta, entorno mínimo o sobre un `.aep` abierto en la interfaz | El servidor ya lo evita (copia byte a byte del proyecto). Si reaparece: `ae_render action=list` y mata `aerender` |
| El render muere con "out of disk space" (6662) y deja un MP4 de 24 bytes | La caché de disco de AE se llena: ~8.3 MB por frame a 1080×1920. Un render de 60 s a 60 fps pide ~30 GB libres | Purga la caché de disco de AE (Preferencias > Media & Disk Cache, o un script de librería), comprueba espacio (`df -h` / `Get-PSDrive C`) y relanza |
| Los renders salen sin verificar | Falta `ffprobe` en el PATH | Instala ffmpeg. El archivo se genera igual, pero nadie comprueba duración, fps, alfa ni el negro inicial |
| Una secuencia PNG en bucle ping-pong parpadea en la cima | La expresión pide el frame N y van de 0 a N−1 | `d = (N−1)/fps`. Verifícalo mirando píxeles, no el valor de la expresión |

## Transporte alternativo (rara vez hace falta)

Si el puente CEP no carga de ninguna manera, hay un transporte de respaldo sin extensión: un *poller* lanzado dentro de AE (`AfterFX -r` en Windows, AppleScript `DoScriptFile` en Mac). Necesita activar *Allow Scripts to Write Files and Access Network* (`--enable-scripting-pref`, con AE cerrado) y luego `--install-poller --ae 2026 --startup`. Es más frágil y más lento; en Mac no está probado en vivo.

## Lo que no funciona (todavía)

- **`ae_dialogs` en Mac.** No hay una API limpia para enumerar ventanas modales. Si un diálogo bloquea AE, el servidor devuelve `ENGINE_BUSY` sin poder decir cuál es.
- **Firmar el puente en Mac sin `ZXPSignCmd`.** Hace falta la herramienta de Adobe para volver a firmar si modificas `cep-plugin/`.
- **`--unsigned` en AE 2026.** Ya no carga.
- **El MCP `adobe-premiere-pro-mcp`** (otro paquete con nombre parecido). Su puente no carga en Premiere 2025/2026: se probaron y descartaron una por una todas las vías.
- **`AfterFX -noui -r script.jsx` para renderizar.** Devuelve estado 3018 y no escribe archivo. Sirve para inspeccionar proyectos; para renderizar, `aerender`.
- **Animaciones hechas con expresiones en la crítica automática.** `ae_frame action=critique` lee keyframes; lo que es expresión se juzga en las imágenes.
- Para Premiere y HyperFrames, ver [`premiere.md`](premiere.md) y [`hyperframes.md`](hyperframes.md).
