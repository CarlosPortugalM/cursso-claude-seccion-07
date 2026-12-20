# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla + HTML5 Canvas. Sin dependencias, sin `package.json`, sin build, sin tests ni linter. El README y la UI están en español; mantén ese idioma en textos visibles y documentación.

## Ejecutar

```bash
open index.html                # abrir directamente (macOS)
python3 -m http.server 8000    # o servidor estático → http://localhost:8000
```

No hay suite de tests: la verificación es manual en el navegador.

## Arquitectura

Tres archivos: `index.html` (DOM: canvas `#board`, canvas `#next-canvas`, panel HUD, overlay compartido para PAUSA/GAME OVER), `style.css` y `game.js` (toda la lógica, script clásico no-módulo con `'use strict'`).

Puntos clave de `game.js` que requieren leer varias partes:

- **Estado global mutable**: `board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId`, más `combo, b2b, lastRotate` (bonus), `powerPending, freezeMs` (power-ups) y `banner, flashes, particles, shake, wildFx` (efectos) se declaran a nivel de módulo y `init()` los reinicia todos (también lo usa el botón Reiniciar). Cualquier estado nuevo debe resetearse en `init()`.
- **Tipo de pieza = índice de color**: las matrices en `PIECES` contienen su propio índice (1–7), que es lo que se escribe en `board` al fijar (`merge`) y lo que `drawBlock` usa para buscar en `COLORS`. `0` = celda vacía. Añadir una pieza implica tocar `PIECES`, `COLORS` y el `* 7` de `randomPiece()`.
- **Ciclo de una pieza**: `spawn()` mueve `next` → `current` y genera nueva `next`; si `current` colisiona al aparecer → `endGame()`. Al tocar fondo (por gravedad en `loop`, `softDrop` o `hardDrop`) se llama `lockPiece()` = `isTSpin()` → `merge()` → `applyPower()` (si la pieza tiene `power`) → `clearLines(tspin)` → `spawn()`. `isTSpin()` debe evaluarse antes de `merge()`, y `applyPower()` muta `board` antes de contar líneas para que las filas que complete puntúen con combo/B2B/PC.
- **`collide(shape, ox, oy)`** es la única comprobación de colisión; la usan movimiento, rotación (`tryRotate` con kicks `[0,-1,1,-2,2]`), gravedad y `ghostY()`. Permite `y < 0` (por encima del tablero).
- **Game loop**: `requestAnimationFrame` acumula `dt` en `dropAccum` y baja una fila al superar `dropInterval`. Pausa/Game Over detienen el loop con `cancelAnimationFrame(animId)`; reanudar reinicia `lastTime` para no acumular el tiempo pausado.
- **T-spin**: `lastRotate` se pone a `true` en `tryRotate` y a `false` en cualquier movimiento lateral o descenso (gravedad, soft drop, hard drop con distancia > 0, `spawn`). T-spin = pieza T + `lastRotate` + ≥3 de las 4 esquinas de su matriz 3×3 ocupadas (paredes/suelo cuentan). No hay detección de mini T-spin.
- **Puntuación/nivel** se recalculan solo en `clearLines()`: base `LINE_SCORES[n]` (o `TSPIN_SCORES[n]`), ×`B2B_FACTOR` si es un clear difícil (Tetris o T-spin) encadenado con otro difícil, × `level` × `combo` (limpiezas consecutivas: x1, x2, x3…), + `PC_SCORES[n] * level` si el tablero queda vacío. Fijar sin limpiar pone `combo = 0` pero no rompe el B2B; un clear fácil sí lo rompe. Banner, destello, partículas, sacudida y sonidos (`sfx`, Web Audio sintetizado, se activa en el primer `keydown`; `M` silencia) se disparan desde aquí.
- **Power-ups**: cada `POWERUP_EVERY` (5) líneas, `clearLines` activa `powerPending` y `spawn()` asigna `next.power` (uno de `POWERS`, metadatos en `POWER_INFO`). Una pieza con power es un tetrominó normal: el campo `power` solo afecta a `applyPower()` y al dibujo (`drawPowerMark`). Bomba = borra 3×3 alrededor del centro de la pieza (sin gravedad); Rayo = rellena la fila más baja de la pieza para que `clearLines` la elimine; Tinte = borra todos los bloques del color más frecuente y llama a `compactColumns()`; Gravedad = `compactColumns()`; Congelar = `freezeMs = 5000`, durante el que `loop` no acumula `dropAccum`. Bloques destruidos por Bomba/Tinte: +10 × nivel cada uno.
- Nivel: `floor(lines/10)+1`, `dropInterval = max(100, 1000 - (level-1)*90)`. Soft drop +1/fila, hard drop +2/celda. El HUD se refresca vía `updateHUD()` (también tras cada `keydown`).

## Restricción de dimensiones

`COLS × BLOCK` y `ROWS × BLOCK` deben coincidir con `width`/`height` de `<canvas id="board">` en `index.html` (300×600). El canvas de siguiente pieza asume una rejilla 4×4 de 30px (120×120) en `drawNext()`.
