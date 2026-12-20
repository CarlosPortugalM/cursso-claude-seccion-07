# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Juego estilo Asteroids en HTML5 Canvas + JavaScript ES6 puro. Sin dependencias, sin bundler, sin build, sin tests ni linter configurados. Todo el juego vive en `game.js`; `index.html` solo define un `<canvas id="canvas" width="800" height="600">` y carga el script.

## Cómo correr

Abrir `index.html` en el navegador, o servir el directorio:

```bash
npx serve .   # http://localhost:3000
```

Para verificar cambios hay que ejecutarlo en el navegador; no existe ninguna suite automatizada.

## Arquitectura (`game.js`)

- **Coordenadas**: `W`/`H` (800×600) están hardcodeadas en `game.js` y deben coincidir con el tamaño del canvas en `index.html`. El espacio es toroidal: toda posición que se mueve pasa por `wrap()` (excepto `Particle`, que no envuelve).
- **Entidades** (`Bullet`, `Asteroid`, `Ship`, `Particle`): clases con `update(dt)` y `draw()` que dibujan directamente sobre el `ctx` global. Las entidades efímeras marcan `this.dead = true` y se eliminan con `filter(x => !x.dead)` en `update()`.
- **Física por tiempo**: velocidades en px/s; `dt` se calcula en `loop()` y se limita a 0.05 s. Toda lógica nueva debe escalar con `dt`.
- **Asteroides por tamaño**: `size` 3/2/1 = grande/mediano/pequeño, indexando las tablas `RADII`, `SPEEDS`, `POINTS` (el índice 0 no se usa). `split()` crea dos asteroides de `size - 1`.
- **Estado global**: variables a nivel de módulo (`ship`, `bullets`, `asteroids`, `particles`, `score`, `lives`, `level`, `state`, `deadTimer`). `state` es una máquina de estados `'playing' | 'dead' | 'gameover'` que ramifica `update()`; `'dead'` es la pausa de reaparición de 2 s.
- **Flujo**: `initGame()` reinicia todo; `nextLevel()` se dispara cuando no quedan asteroides y genera `3 + level` asteroides lejos del centro (`SAFE_DIST`); `killShip()` gestiona vidas y transiciones de estado.
- **Input**: `keys[e.code]` para teclas mantenidas (rotar/propulsar); `pressed(code)` consume `justPressed` para acciones de un solo disparo (disparar, reiniciar).
- **Colisiones**: circulares mediante `dist()`; nave vs asteroide usa `a.radius * 0.82` como margen y se omite mientras `ship.invincible > 0`.

## Convenciones

- Comentarios, textos del HUD y overlays en español (`NIVEL`, `PUNTAJE`, etc.).
- Las secciones de `game.js` se separan con cabeceras `// ── Nombre ───…`.
- Estética vectorial: trazos blancos (`strokeStyle '#fff'`, `lineWidth ~1.5`) sobre fondo negro.

## Nota

El README menciona power-ups y asteroides especiales (p. ej. "estrella fugaz") que **no existen** aún en el código.
