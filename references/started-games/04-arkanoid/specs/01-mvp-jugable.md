# SPEC 01 — MVP jugable de Arkanoid

> **Estado:** Implementado
> **Depende de:** Ninguna
> **Fecha:** 2026-12-03
> **Objetivo:** Un Arkanoid de un solo nivel, jugable en el navegador, con paleta, pelota, muro de bloques, 3 vidas y puntuación.

## Alcance

**Dentro:**

- Página `index.html` en la raíz con un canvas fijo de 480×640 centrado en la ventana.
- Paleta controlada con teclado (`ArrowLeft`/`ArrowRight` y `a`/`d`) y con el ratón (la paleta sigue la X del cursor sobre el canvas).
- Pelota que empieza pegada a la paleta y se lanza con `Espacio` o clic.
- Rebote en las paredes izquierda, derecha y superior.
- Rebote en la paleta con ángulo según el punto de impacto (centro = vertical, extremos = hasta 60°).
- Un único muro fijo de 6 filas × 9 columnas de bloques de colores. Todos se rompen de 1 golpe.
- 10 puntos por bloque roto, mostrados en un HUD superior.
- 3 vidas, mostradas en el HUD. Si la pelota cae por debajo de la paleta se pierde una vida y la pelota vuelve a pegarse a la paleta.
- Game over con 0 vidas: overlay con "Game Over" y la puntuación final.
- Victoria al romper los 54 bloques: overlay con "¡Ganaste!" y la puntuación final.
- Reinicio completo de la partida con `Espacio` o clic desde game over o victoria.
- Velocidad de la pelota constante durante toda la partida.

**Fuera de alcance (para futuras specs):**

- Sonidos (`ball-bounce.mp3`, `break-sound.mp3` ya existen, pero no se usan aquí).
- Animación de explosión de bloques (`EXPLOSION_FRAMES`). El bloque simplemente desaparece.
- Pausa.
- Varios niveles o regeneración del muro.
- Bloques de varios golpes y puntos según color o fila.
- Aumento progresivo de velocidad.
- Pantalla de inicio o menú.
- Controles táctiles y canvas responsive.
- Récords o cualquier persistencia.
- Power-ups.

## Modelo de datos

Todo vive en `game.js`. Constantes de diseño:

```js
const CANVAS_W = 480;
const CANVAS_H = 640;
const HUD_H = 40;                 // franja superior para puntos y vidas

const BLOCK_W = 48;               // sprite 32×16 escalado ×1.5
const BLOCK_H = 24;
const BLOCK_COLS = 9;
const BLOCK_ROWS = 6;
const BLOCK_TOP = 60;             // Y de la primera fila
const BLOCK_LEFT = 24;            // (480 - 9×48) / 2
const ROW_COLORS = ['red', 'yellow', 'cyan', 'magenta', 'hotpink', 'green'];
const BLOCK_POINTS = 10;

const PADDLE_W = 104;             // proporción del sprite 162×14
const PADDLE_H = 9;
const PADDLE_Y = 600;
const PADDLE_SPEED = 480;         // px/s con teclado

const BALL_SIZE = 12;
const BALL_SPEED = 360;           // px/s, constante
const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° respecto a la vertical

const START_LIVES = 3;
const MAX_DT = 1 / 30;            // tope del delta de tiempo por frame
```

Estado de la partida:

```js
const game = {
  status: 'serve',      // 'serve' | 'playing' | 'gameover' | 'won'
  score: 0,
  lives: START_LIVES,
  paddle: { x: 0 },     // borde izquierdo; Y fija en PADDLE_Y
  ball: { x: 0, y: 0, vx: 0, vy: 0 }, // esquina superior izquierda, velocidad en px/s
  blocks: [],           // { x, y, color, alive }
};

const input = { left: false, right: false, mouseX: null };
```

Convenciones:

- Coordenadas con origen arriba a la izquierda del canvas.
- Velocidades en píxeles por segundo, multiplicadas por `dt` (segundos) en cada frame.
- En `serve`, la pelota se coloca centrada sobre la paleta y se mueve con ella.
- Los nombres de nivel superior de `game.js` no pueden repetir los globales de `assets/spritesheet.js` (`SPRITES`, `EXPLOSION_FRAMES`, `EXPLOSION_DURATION`, `ssImg`, `ssLoaded`, `ssCallbacks`, `loadSpritesheet`, `drawFrame`, `drawSprite`).

## Plan de implementación

1. Crear `index.html`, `style.css` y `game.js`. `index.html` carga `style.css`, luego `<script src="assets/spritesheet.js">` y después `<script src="game.js">`. `style.css` centra un `<canvas id="game" width="480" height="640">` sobre fondo oscuro. `game.js` llama a `loadSpritesheet` y arranca un bucle con `requestAnimationFrame` que calcula `dt` (con tope `MAX_DT`) y pinta el fondo. Prueba manual: con `python3 -m http.server` se ve el canvas centrado y la consola no muestra errores.
2. Paleta: dibujarla con `drawSprite(ctx, 'paddle', ...)` y moverla con flechas, `a`/`d` y el ratón, limitada a los bordes del canvas. `ArrowLeft`, `ArrowRight` y `Espacio` llaman a `preventDefault`. Prueba manual: la paleta se mueve con los tres controles y no sale del canvas.
3. Pelota en estado `serve` pegada a la paleta. `Espacio` o clic la lanzan hacia arriba (`status = 'playing'`). Movimiento y rebote en las paredes izquierda, derecha y superior (`HUD_H` cuenta como techo). Si cae por debajo de `CANVAS_H`, vuelve a `serve`, todavía sin restar vidas. Prueba manual: la pelota rebota en tres paredes y vuelve a la paleta al caer.
4. Rebote en la paleta solo cuando `vy > 0`. El ángulo se calcula con el punto de impacto relativo al centro, normalizado entre −1 y 1, y multiplicado por `MAX_BOUNCE_ANGLE`. La velocidad se recompone con módulo `BALL_SPEED`. Prueba manual: golpear con el centro devuelve la pelota casi vertical y golpear con un extremo la devuelve inclinada hacia ese lado.
5. Muro: `buildBlocks()` crea 54 bloques con `ROW_COLORS[fila]` y se dibujan con `drawSprite(ctx, 'block_' + color, ...)`. Colisión pelota-bloque por AABB, con un máximo de un bloque por frame. Se invierte `vy` o `vx` según el eje de menor solapamiento y el bloque pasa a `alive = false`. Prueba manual: la pelota rompe bloques y rebota de forma coherente.
6. HUD y vidas: cada bloque roto suma `BLOCK_POINTS`. El HUD pinta "Puntos: N" a la izquierda y "Vidas: N" a la derecha dentro de la franja `HUD_H`. Al caer la pelota se resta una vida y, con 0 vidas, `status = 'gameover'`. Prueba manual: tras perder 3 pelotas el juego se detiene.
7. Fin de partida: cuando no queda ningún bloque vivo, `status = 'won'`. En `gameover` y `won` se pinta un overlay semitransparente con "Game Over" o "¡Ganaste!", la puntuación y "Pulsa Espacio o haz clic para reiniciar". Esa entrada llama a `resetGame()`, que restaura puntos, vidas, muro y el estado `serve`. Prueba manual: se reinicia desde los dos overlays.

## Criterios de aceptación

- [ ] Abrir `http://localhost:8000` con `python3 -m http.server` muestra un canvas de 480×640 centrado y la consola no muestra errores.
- [ ] Se ven 6 filas × 9 columnas de bloques (54), cada fila de un color distinto, en el orden rojo, amarillo, cian, magenta, rosa intenso y verde, de arriba abajo.
- [ ] La paleta se mueve con `ArrowLeft`/`ArrowRight`, con `a`/`d` y siguiendo el ratón, y nunca sale del canvas.
- [ ] Pulsar flechas o `Espacio` no hace scroll en la página.
- [ ] Al cargar, la pelota está pegada a la paleta y la acompaña al moverla.
- [ ] `Espacio` o clic lanzan la pelota hacia arriba.
- [ ] La pelota rebota en las paredes izquierda, derecha y superior, y no entra en la franja del HUD.
- [ ] Golpear la pelota con el centro de la paleta la devuelve casi vertical. Golpearla con un extremo la devuelve inclinada hacia ese lado, a no más de 60° de la vertical.
- [ ] Un bloque golpeado desaparece al instante y la puntuación sube exactamente 10.
- [ ] El HUD muestra "Vidas: 3" al empezar.
- [ ] Si la pelota cae por debajo de la paleta, las vidas bajan en 1 y la pelota vuelve a pegarse a la paleta.
- [ ] Al perder la tercera vida aparece "Game Over" con la puntuación final y el juego deja de moverse.
- [ ] Al romper los 54 bloques aparece "¡Ganaste!" con 540 puntos.
- [ ] Desde "Game Over" o "¡Ganaste!", `Espacio` o clic reinician con 0 puntos, 3 vidas, 54 bloques y la pelota pegada a la paleta.
- [ ] La velocidad de la pelota es la misma al principio y al final de la partida.
- [ ] La pelota no atraviesa bloques ni la paleta, tampoco tras cambiar de pestaña y volver.

## Decisiones

- **Sí:** tres archivos en la raíz (`index.html`, `style.css`, `game.js`), con `game.js` como script clásico. Encaja con `spritesheet.js`, que también es un script clásico con globales.
- **No:** ES modules en `src/`. Es más estructura de la que necesita un MVP de un nivel.
- **No:** todo dentro de `index.html`. Mezclar estilos, marcado y lógica complica las revisiones de diff.
- **Sí:** canvas fijo de 480×640 en vertical. Es la proporción clásica del género y en él caben 9 bloques de 48×24 por fila.
- **No:** canvas responsive. Añade escalado de coordenadas del ratón y no aporta al MVP.
- **Sí:** teclado y ratón. Cubren el escritorio con poco código.
- **No:** controles táctiles. Van en otra spec, junto al canvas responsive.
- **Sí:** la pelota espera pegada a la paleta y se lanza con `Espacio` o clic. El jugador decide cuándo empieza y no hace falta pantalla de inicio.
- **Sí:** el ángulo de rebote depende del punto de impacto en la paleta. Así el jugador puede apuntar.
- **No:** reflexión simple en la paleta. El jugador no tendría control sobre la dirección.
- **Sí:** 10 puntos por bloque, todos de 1 golpe. Es trivial de verificar (54 × 10 = 540).
- **No:** bloques grises de varios golpes ni puntos por color. Van en otra spec.
- **Sí:** velocidad constante y movimiento basado en `dt` (px/s). Se comporta igual a 60 Hz que a 120 Hz.
- **Sí:** tope de `dt` en `MAX_DT`. Evita saltos enormes, y que la pelota atraviese objetos, al volver de otra pestaña.
- **Sí:** mensaje "¡Ganaste!" al vaciar el muro, en el mismo overlay que el game over. Sin él no existe un final definido.
- **No:** regenerar el muro. Implica progresión, que queda fuera del MVP.
- **No:** sonidos, animación de explosión ni pausa. Son pulido y quedan para una spec posterior, aunque los assets ya existan.
- **Sí:** un máximo de un bloque roto por frame. Evita dobles inversiones de velocidad al golpear entre dos bloques.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Colisión de nombres globales con `spritesheet.js` (dos `const` iguales en scripts clásicos lanzan `SyntaxError`) | `game.js` no redeclara ninguno de los globales listados en el modelo de datos. |
| Efecto túnel: la pelota atraviesa un bloque o la paleta en un frame lento | Con `MAX_DT = 1/30`, la pelota avanza como mucho 12 px por frame, menos que `BLOCK_H` (24). |
| La pelota se queda "pegada" dentro de la paleta rebotando varias veces | Solo se rebota en la paleta si `vy > 0`, y la pelota se recoloca encima de ella al rebotar. |
| Abrir con `file://` falla al cargar el spritesheet en algunos navegadores | El README y `CLAUDE.md` indican usar `python3 -m http.server`. |

## Lo que **no** entra en esta spec

- Sonidos.
- Animación de explosión de bloques.
- Pausa.
- Varios niveles, regeneración del muro o aumento de velocidad.
- Bloques de varios golpes o puntos por color.
- Pantalla de inicio, menús, controles táctiles o canvas responsive.
- Récords o persistencia.
- Power-ups.

Cada uno de estos, si llega, va en su propia spec.
