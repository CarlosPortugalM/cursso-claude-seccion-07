# SPEC 02 — Animación de explosión al romper bloques

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-03
> **Objetivo:** Al romper un bloque se reproduce en su posición la animación de explosión del spritesheet (`EXPLOSION_FRAMES[color]`, 4 frames), en lugar de desaparecer sin más.

## Alcance

**Dentro:**

- Al romper un bloque se crea una explosión en la posición y con el tamaño del bloque (`BLOCK_W`×`BLOCK_H`).
- La explosión se dibuja exclusivamente con los sprites de `assets/spritesheet-breakout.png`: recorre los 4 frames de `EXPLOSION_FRAMES[color]` con `drawFrame()` (ambos de `assets/spritesheet.js`) en `EXPLOSION_DURATION` (150 ms totales, unos 37,5 ms por frame) y después desaparece.
- El bloque deja de ser sólido en el mismo frame del golpe. La explosión es solo visual.
- Varias explosiones pueden reproducirse a la vez.
- El tiempo de cada explosión avanza con el `dt` del bucle principal.
- Nuevo estado `'clearing'` tras romper el último bloque: pelota y paleta quietas, solo avanzan las explosiones. Cuando terminan, el estado pasa a `'won'` y aparece el overlay "¡Ganaste!".
- `resetGame()` vacía las explosiones en curso.
- Perder una vida no toca las explosiones en curso.

**Fuera de alcance (para futuras specs):**

- Sonido de rotura (`break-sound.mp3`) y de rebote (`ball-bounce.mp3`). Van juntos en una spec de audio.
- Partículas, sacudida de pantalla u otros efectos además de los frames del spritesheet.
- Bloques grises o de varios golpes (aunque `EXPLOSION_FRAMES.gray` exista).
- Animaciones de la paleta, de la pelota o al perder una vida.
- Cambios en la física, la puntuación o el HUD de la SPEC 01.

## Modelo de datos

Todo vive en `game.js`. Constante nueva, derivada del global de `spritesheet.js` (que está en milisegundos):

```js
const EXPLOSION_SECONDS = EXPLOSION_DURATION / 1000; // 0.15 s, duración total
```

Cambios en el estado de la partida:

```js
const game = {
  status: 'serve',      // 'serve' | 'playing' | 'clearing' | 'gameover' | 'won'
  // ...resto igual que en la SPEC 01
  explosions: [],       // { x, y, color, elapsed }
};
```

- `x`, `y`: esquina superior izquierda del bloque roto, en píxeles del canvas.
- `color`: el color del bloque, que es también la clave de `EXPLOSION_FRAMES`.
- `elapsed`: segundos transcurridos desde que se rompió el bloque.
- Frame a dibujar: `Math.min(3, Math.floor(elapsed / EXPLOSION_SECONDS * 4))`.
- Una explosión se elimina de la lista cuando `elapsed >= EXPLOSION_SECONDS`.

Convenciones:

- Se mantienen las de la SPEC 01: coordenadas con origen arriba a la izquierda y tiempos en segundos.
- `EXPLOSION_SECONDS` y `explosions` no repiten ningún global de `assets/spritesheet.js`.

## Plan de implementación

1. Explosiones visibles. Añadir `EXPLOSION_SECONDS` y `game.explosions`. En `collideBlocks`, al poner `block.alive = false`, añadir `{ x, y, color, elapsed: 0 }` a `game.explosions`. Crear `updateExplosions(dt)`, que suma `dt` a cada explosión y elimina las terminadas. Llamarla al principio de `update(dt)`, antes del `return` de los estados detenidos, para que avance en todos los estados. Crear `renderExplosions()`, que dibuja cada una con `drawFrame(ctx, EXPLOSION_FRAMES[color][frame], x, y, BLOCK_W, BLOCK_H)`, y llamarla en `render()` justo después de los bloques. `resetGame()` vacía `game.explosions`. Prueba manual: cada bloque roto muestra una breve explosión de su color y la pelota no rebota dos veces en él.
2. Estado `'clearing'`. En `updateBall`, cuando no queda ningún bloque vivo, poner `status = 'clearing'` en lugar de `'won'`. En `update`, si el estado es `'clearing'`, no mover paleta ni pelota y, cuando `game.explosions` esté vacío, poner `status = 'won'`. `handleAction` no hace nada en `'clearing'`. Prueba manual: al romper el último bloque, su explosión se ve completa y después aparece "¡Ganaste!".

## Criterios de aceptación

- [ ] La consola no muestra errores al cargar ni al jugar.
- [ ] Al romper un bloque, en su posición se ven los 4 frames de `EXPLOSION_FRAMES` del mismo color que el bloque, sacados del spritesheet, y después el hueco queda vacío.
- [ ] `game.js` no dibuja la explosión con `fillRect`, `arc` ni ninguna otra primitiva de canvas: solo llama a `drawFrame`.
- [ ] La explosión de cada bloque dura unos 150 ms en total.
- [ ] Las explosiones de las 6 filas usan los frames de su color (rojo, amarillo, cian, magenta, rosa intenso y verde).
- [ ] La pelota no rebota en un bloque que está explotando.
- [ ] La puntuación sube exactamente 10 por bloque, igual que en la SPEC 01.
- [ ] Si se rompen dos bloques en frames seguidos, las dos explosiones se ven a la vez.
- [ ] Al romper el último bloque, la pelota y la paleta se quedan quietas, la explosión termina y entonces aparece "¡Ganaste!" con 540 puntos.
- [ ] Mientras dura ese estado intermedio, `Espacio` o clic no hacen nada.
- [ ] Si se pierde una vida con una explosión en curso, la explosión termina con normalidad.
- [ ] Tras reiniciar desde "Game Over" o "¡Ganaste!" no queda ninguna explosión en pantalla.
- [ ] Ninguna explosión queda congelada bajo el overlay de "Game Over".

## Decisiones

- **Sí:** la animación usa los frames del spritesheet (`EXPLOSION_FRAMES` + `drawFrame`). Los assets ya existen y mantienen el estilo visual de los bloques.
- **No:** dibujar la explosión con primitivas de canvas (`fillRect`, `arc`, cambios de opacidad o escala). Ignoraría los sprites que ya existen y rompería la coherencia visual.
- **Sí:** 150 ms totales para los 4 frames, usando `EXPLOSION_DURATION` tal cual. Es lo que indica el nombre de la constante y no retrasa el juego.
- **No:** 150 ms por frame (600 ms totales). Alarga la explosión más de lo que sugiere el asset.
- **Sí:** el bloque deja de ser sólido al instante. La física de la SPEC 01 no cambia y no hay riesgo de doble rebote.
- **No:** bloque sólido hasta que acaba la animación. La pelota podría rebotar dos veces en el mismo bloque.
- **Sí:** array `game.explosions` separado de `game.blocks`. La animación no se mezcla con la colisión y `buildBlocks()` no cambia.
- **No:** campo de animación dentro de cada bloque. Mezcla física y efecto visual en el mismo objeto.
- **Sí:** el tiempo avanza con `dt`. Respeta `MAX_DT` y se comporta igual que el resto del juego.
- **No:** `performance.now()`. Tendría un reloj distinto al del bucle y no respetaría `MAX_DT`.
- **Sí:** `updateExplosions` se ejecuta en todos los estados. Así ninguna explosión queda congelada bajo el overlay de "Game Over".
- **Sí:** nuevo estado `'clearing'` antes de `'won'`. La última explosión se ve completa y la pelota no puede caer y quitar una vida justo al ganar.
- **No:** seguir en `'playing'` hasta que acabe la explosión. La pelota podría perder una vida tras haber ganado.
- **Sí:** `resetGame()` vacía las explosiones y perder una vida no. Al reiniciar la pantalla queda limpia, y las explosiones en curso al perder una vida terminan solas en 150 ms.
- **No:** sonido de rotura en esta spec. Va en una spec de audio junto al sonido de rebote.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Colisión de nombres con `spritesheet.js` | Los nombres nuevos (`EXPLOSION_SECONDS`, `updateExplosions`, `renderExplosions`) no coinciden con ningún global listado en la SPEC 01. |
| Índice de frame fuera de rango cuando `elapsed` llega justo a `EXPLOSION_SECONDS` | El índice se limita con `Math.min(3, ...)` y la explosión se elimina en ese mismo `update`. |
| El juego se queda en `'clearing'` para siempre | `updateExplosions` avanza en todos los estados, así que `game.explosions` siempre se vacía en 150 ms. |

## Lo que **no** entra en esta spec

- Sonidos de rotura o de rebote.
- Partículas, sacudida de pantalla u otros efectos.
- Bloques grises o de varios golpes.
- Animaciones de la paleta, de la pelota o al perder una vida.
- Cambios en física, puntuación o HUD.

Cada uno de estos, si llega, va en su propia spec.
