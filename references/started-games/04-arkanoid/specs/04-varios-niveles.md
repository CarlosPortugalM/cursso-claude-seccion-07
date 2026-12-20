# SPEC 04 — Varios niveles

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02, SPEC 03
> **Fecha:** 2026-12-04
> **Objetivo:** El juego tiene 3 niveles generados por código, con pelota un 10% más rápida en cada uno y bloques grises de 2 golpes en el nivel 3, y muestra "¡Ganaste!" al superar el último.

## Alcance

**Dentro:**

- 3 niveles, cada uno con un layout generado por una función:
  - Nivel 1: filas (el layout actual de 6×9, un color por fila).
  - Nivel 2: pirámide invertida centrada de 5 filas (9, 7, 5, 3 y 1 bloques), un color por fila.
  - Nivel 3: tablero de ajedrez de 6×9 que alterna bloques grises con bloques del color de su fila.
- Al romper el último bloque de los niveles 1 y 2, tras acabar las explosiones, aparece un overlay "¡Nivel N completado!" con la puntuación. Espacio o clic carga el nivel siguiente con la pelota sobre la paleta (estado `serve`).
- Al romper el último bloque del nivel 3, tras acabar las explosiones, aparece el "¡Ganaste!" actual.
- Los puntos y las vidas se conservan entre niveles.
- Al reiniciar desde "Game Over" o "¡Ganaste!" se vuelve al nivel 1 con 0 puntos y 3 vidas.
- La velocidad de la pelota es `BALL_SPEED × (1 + 0.1 × (nivel − 1))`: 360, 396 y 432 px/s.
- Bloques grises (solo en el nivel 3):
  - Necesitan 2 golpes. El primero hace rebotar la pelota, suena `ball-bounce.mp3`, no da puntos, no explota y el bloque pasa a dibujarse semitransparente (`globalAlpha = 0.5`).
  - El segundo lo rompe: suena `break-sound.mp3`, explota (con los frames de `EXPLOSION_FRAMES.gray`, que son rojos) y da 20 puntos.
  - Cuentan para completar el nivel.
- El HUD muestra "Nivel N" centrado. "Silencio" pasa a la derecha, a la izquierda de "Vidas: X".
- La tecla `M` funciona también en el nuevo estado `levelclear`.

**Fuera de alcance (para futuras specs):**

- Más de 3 niveles o niveles en bucle.
- Paleta más corta según el nivel.
- Layouts definidos como datos (matrices de strings) o en un archivo `levels.js` separado.
- Selector de nivel o empezar desde un nivel distinto del 1.
- Persistir el progreso o récords (localStorage).
- Bloques indestructibles.
- Sprite propio para el bloque gris dañado.
- Sonido específico al completar un nivel.
- Vida extra al pasar de nivel.

## Modelo de datos

Todo vive en `game.js`. Constantes nuevas o cambiadas:

```js
const LEVEL_SPEED_STEP = 0.1;     // +10% de velocidad de pelota por nivel
const GRAY_HITS = 2;              // golpes que aguanta un bloque gris
const BLOCK_POINTS = { default: 10, gray: 20 }; // sustituye al número 10 actual

// Generadores de layout, en orden. LEVEL_COUNT = LEVELS.length (3).
const LEVELS = [buildRowsLevel, buildPyramidLevel, buildCheckerLevel];
```

Cambios en el estado:

```js
const game = {
  status: 'serve',  // 'serve' | 'playing' | 'clearing' | 'levelclear' | 'gameover' | 'won'
  level: 1,         // nuevo: nivel actual, de 1 a LEVELS.length
  // ...resto igual
  blocks: [],       // { x, y, color, alive, hits } — hits: golpes que le quedan (1, o GRAY_HITS si es gris)
};
```

Funciones nuevas:

- `buildRowsLevel()`, `buildPyramidLevel()`, `buildCheckerLevel()` — devuelven el array de bloques del nivel. `buildRowsLevel` es la actual `buildBlocks` renombrada.
  - Pirámide: fila `r` (0–4) con columnas `r` a `8 − r`, color `ROW_COLORS[r]`, mismas `BLOCK_LEFT`, `BLOCK_TOP`, `BLOCK_W`, `BLOCK_H`.
  - Ajedrez: 6×9; si `(row + col) % 2 === 0` el bloque es `gray` con `hits: GRAY_HITS`, si no es `ROW_COLORS[row]`.
- `makeBlock(x, y, color)` — crea `{ x, y, color, alive: true, hits }` con `hits = color === 'gray' ? GRAY_HITS : 1`.
- `buildLevel(n)` — `LEVELS[n − 1]()`.
- `ballSpeed()` — `BALL_SPEED * (1 + LEVEL_SPEED_STEP * (game.level - 1))`. Sustituye a `BALL_SPEED` en `launchBall` y `bounceOffPaddle`.
- `startNextLevel()` — `game.level += 1`, carga sus bloques, vacía `explosions`, pasa a `serve` y coloca la pelota sobre la paleta. La paleta conserva su posición.

Transiciones nuevas:

- `clearing` → `levelclear` si `game.level < LEVELS.length`, o `won` si es el último, cuando `explosions` queda vacío.
- `levelclear` → `serve` (vía `startNextLevel`) con Espacio o clic.
- `resetGame` pone además `game.level = 1` y carga `buildLevel(1)`.

## Plan de implementación

1. Infraestructura de niveles. Añadir `game.level`, `makeBlock`, `LEVELS = [buildRowsLevel]` (renombrando `buildBlocks`) y `buildLevel`; usarlo al arrancar y en `resetGame`. `renderHud` pinta "Nivel N" centrado y mueve "Silencio" a la izquierda de "Vidas: X" (usando `ctx.measureText`). Prueba manual: el juego se comporta como antes, el HUD muestra "Nivel 1" y `M` muestra "Silencio" sin solaparse con nada.
2. Transición entre niveles. Añadir `buildPyramidLevel` a `LEVELS`, el estado `levelclear`, `startNextLevel`, la transición desde `clearing`, la acción en `handleAction` y el overlay "¡Nivel N completado!" en `renderOverlay` (con "Puntuación: X" y "Pulsa Espacio o haz clic para continuar"). Prueba manual: al limpiar el nivel 1 aparece el overlay; al continuar se ve la pirámide con "Nivel 2"; al limpiarla aparece "¡Ganaste!"; reiniciar vuelve al nivel 1.
3. Velocidad por nivel. Añadir `LEVEL_SPEED_STEP` y `ballSpeed()`, y usarla en `launchBall` y `bounceOffPaddle`. Prueba manual: la pelota es visiblemente más rápida en el nivel 2.
4. Bloques grises y nivel 3. Añadir `GRAY_HITS`, `BLOCK_POINTS` por color y `buildCheckerLevel` a `LEVELS`. En `collideBlocks`, restar un `hit`; si quedan golpes, rebotar con `playSound('bounce')` y salir sin explosión ni puntos; si no, romper como ahora sumando `BLOCK_POINTS[color] ?? BLOCK_POINTS.default`. En `render`, dibujar con `globalAlpha = 0.5` los grises con `hits < GRAY_HITS` (restaurando `globalAlpha = 1`). Prueba manual: en el nivel 3 un gris aguanta un golpe, se vuelve semitransparente y al segundo explota en rojo y suma 20.

## Criterios de aceptación

- [ ] La consola no muestra errores al cargar ni al jugar los 3 niveles.
- [ ] El HUD muestra "Nivel 1", "Nivel 2" o "Nivel 3" centrado según el nivel en curso.
- [ ] Con el silencio activo, "Silencio" aparece a la izquierda de "Vidas: X" y no se solapa con "Nivel N" ni con "Vidas: X".
- [ ] El nivel 1 tiene el layout de 6 filas × 9 columnas de la SPEC 01.
- [ ] El nivel 2 es una pirámide invertida centrada de 9, 7, 5, 3 y 1 bloques.
- [ ] El nivel 3 es un tablero de ajedrez de 6×9 donde los grises ocupan las casillas con `(fila + columna)` par.
- [ ] Al romper el último bloque del nivel 1 o 2, el overlay "¡Nivel N completado!" aparece solo cuando acaba la última explosión.
- [ ] En el overlay de nivel completado, Espacio o clic carga el nivel siguiente con la pelota sobre la paleta, sin lanzarla.
- [ ] Puntos y vidas son los mismos antes y después de pasar de nivel.
- [ ] Al romper el último bloque del nivel 3 aparece "¡Ganaste!" con la puntuación total.
- [ ] Reiniciar desde "Game Over" o "¡Ganaste!" vuelve al nivel 1 con 0 puntos y 3 vidas.
- [ ] Perder la última vida en el nivel 2 o 3 muestra "Game Over".
- [ ] La velocidad de la pelota es 360 px/s en el nivel 1, 396 en el 2 y 432 en el 3, también tras rebotar en la paleta.
- [ ] El primer golpe a un bloque gris lo hace rebotar, suena `ball-bounce.mp3`, no suma puntos, no explota y el bloque se ve semitransparente.
- [ ] El segundo golpe a un bloque gris lo rompe, suena `break-sound.mp3`, explota en rojo y suma 20 puntos.
- [ ] Los bloques de color siguen rompiéndose al primer golpe y sumando 10 puntos.
- [ ] El nivel 3 no se completa mientras quede algún bloque gris vivo.
- [ ] `M` alterna el silencio también en el overlay de nivel completado.
- [ ] La física, las explosiones y los sonidos se comportan igual que en las SPEC 01, 02 y 03 salvo por lo descrito aquí.

## Decisiones

- **Sí:** 3 niveles y "¡Ganaste!" al final. Conjunto cerrado, fácil de probar, y reutiliza la pantalla de victoria existente.
- **No:** niveles en bucle. Sin final la partida no tiene objetivo claro.
- **Sí:** layouts generados por funciones. Elección del usuario; tres patrones geométricos se expresan en pocas líneas.
- **No:** matrices de strings ni `levels.js` separado. Para 3 patrones regulares, los datos explícitos ocupan más que las funciones, y `index.html` no necesita cambiar.
- **Sí:** filas → pirámide → ajedrez con grises. La dificultad sube por forma y por resistencia.
- **Sí:** velocidad +10% por nivel. Se nota sin hacer que la pelota atraviese bloques con `MAX_DT` de 1/30 (432 px/s × 1/30 s ≈ 14 px por frame, menos que `BLOCK_H`).
- **No:** +15% o +20%. A 504 px/s el desplazamiento por frame (≈17 px) se acerca demasiado al tamaño de la pelota y del bloque.
- **No:** paleta más corta por nivel. Se descarta para no acumular tres fuentes de dificultad a la vez.
- **Sí:** grises de 2 golpes, 20 puntos y obligatorios para completar el nivel. Usa el sprite gris que ya existe y premia el golpe extra.
- **No:** grises indestructibles. Obligaría a cambiar la condición de nivel completado y puede dejar bloques de color inaccesibles.
- **Sí:** gris dañado semitransparente. Da feedback visual sin assets nuevos.
- **Sí:** el primer golpe al gris suena `ball-bounce.mp3`. Es un rebote, no una rotura; coherente con la SPEC 03.
- **Sí:** grises solo en el nivel 3. Dificultad progresiva: cada nivel añade una sola novedad.
- **Sí:** overlay de nivel completado que espera Espacio o clic, como nuevo estado `levelclear`. Sigue el patrón de overlays existente y deja respirar al jugador.
- **No:** pausa automática o paso directo a `serve`. Menos control para el jugador y, en el caso del temporizador, más estado.
- **Sí:** puntos y vidas se arrastran; Game Over reinicia desde el nivel 1. Comportamiento clásico del género.
- **No:** reponer vidas por nivel ni reintentar el nivel actual. Quita tensión y añade casos al reinicio.
- **Sí:** "Nivel N" centrado y "Silencio" junto a "Vidas". El nivel es información permanente y merece la posición central.
- **Sí:** la paleta conserva su posición al pasar de nivel. Evita un salto brusco si el jugador está usando el ratón.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Probar los niveles 2 y 3 obliga a limpiar los anteriores a mano | Durante el desarrollo, reordenar `LEVELS` temporalmente o iniciar con otro `game.level`. No se deja en el código final. |
| La pelota atraviesa un bloque a velocidades altas | La velocidad máxima (432 px/s) da ≈14 px por frame con `MAX_DT`, menos que `BLOCK_H` (24) y `BLOCK_W` (48). |
| `globalAlpha` queda en 0.5 y afecta al resto del render | Restaurar `globalAlpha = 1` justo después de dibujar cada gris dañado (o usar `ctx.save()`/`ctx.restore()`). |
| Un gris dañado y uno sano se golpean en el mismo frame | `collideBlocks` sigue procesando como mucho un bloque por frame, así que solo uno pierde un golpe. |
| El nivel 3 tiene 27 grises y se hace largo | Aceptado: es el nivel final. Si resulta excesivo se ajusta en otra spec. |

## Lo que **no** entra en esta spec

- Más de 3 niveles, niveles en bucle o selector de nivel.
- Paleta más corta por nivel.
- Layouts como datos o en un archivo `levels.js`.
- Persistencia de progreso o récords.
- Bloques indestructibles o sprite de gris dañado.
- Sonido al completar un nivel o vida extra por nivel.

Cada uno de estos, si llega, va en su propia spec.
