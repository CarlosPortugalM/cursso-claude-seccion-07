# Guía del motor

Cómo se escribe un motor de juego para Arcade Vault. La usan `/spec-juego`, al redactar el spec, y quien lo implementa.

El contrato está en `games/types.ts` y el ejemplo completo en `games/rocas/`. Si esta guía y el código no coinciden, manda el código.

## Archivos

| Archivo                   | Contenido                                                 |
| ------------------------- | --------------------------------------------------------- |
| `games/<id>/constants.ts` | Dimensiones, valores de juego y `PALETTE`.                |
| `games/<id>/entities.ts`  | Entidades y funciones puras. El `ctx` llega a `draw(ctx)`. |
| `games/<id>/engine.ts`    | `create<Nombre>Engine: CreateEngine`.                     |

- `<id>` es el mismo id que en `lib/games.ts`.
- Todo el estado vive dentro de `create<Nombre>Engine`. No hay `let` a nivel de módulo, ni objetos o arrays de módulo que se modifiquen.
- No se importa código entre juegos. Si dos motores necesitan lo mismo, se decide en el spec si se extrae a `games/`.

## Registro

Cada juego añade una entrada en `games/registry.ts`:

```ts
<id>: {
  load: () => import("./<id>/engine").then((m) => m.create<Nombre>Engine),
  meta: { controls: "← → MOVER · ESPACIO LANZAR", lives: 3 },
},
```

- `controls` es la línea de la pantalla de inicio. Va en mayúsculas y separada por `·`.
- `lives` son las vidas iniciales. Con `null`, el HUD no muestra "Vidas" y el motor emite siempre `lives: 0`.
- El `import()` tiene que ser dinámico. El registro también se carga en el servidor y en los juegos sin motor.

`components/game-player.tsx` toma el título del catálogo y lo demás de `meta`. No necesita cambios ni casos especiales por id.

## Fases

| Desde     | Evento                                                             | Hasta     |
| --------- | ------------------------------------------------------------------ | --------- |
| `ready`   | `Espacio`                                                          | `playing` |
| `playing` | `P`, `Escape`, `pause()`, `detach()` o pestaña oculta              | `paused`  |
| `paused`  | `P`, `Escape` o `resume()`                                         | `playing` |
| no `over` | Fin de partida o `end()`                                           | `over`    |
| cualquiera | `restart()`                                                       | `ready`   |

- La pulsación de `Espacio` que empieza la partida no ejecuta además su acción de juego.
- `Espacio` no reanuda desde `paused`.
- Los estados propios del juego (reaparecer, sacar la pelota, animar una línea) son internos. Hacia fuera la fase sigue siendo `playing`.
- No hay fase de victoria. Tras el último nivel, el juego continúa con más dificultad o termina con `end()`. Se decide en el spec.

## Contrato

- **`attach(canvas)` y `detach()`** son idempotentes. `<Activity>` oculta la ruta sin desmontarla y Strict Mode repite los efectos, así que se llaman varias veces sobre la misma partida. `detach` cancela el rAF y quita todos los listeners.
- **`onState`** se llama solo si cambia fase, puntuación, vidas o nivel. Nunca una vez por frame.
- **`onGameOver`** se llama una sola vez por partida, después de emitir la fase `over`.
- **Estado inicial:** puntuación 0, nivel 1 y las vidas de `meta`. El Reproductor lo supone y lo pinta antes de que el motor emita nada.
- **Puntuación:** entero entre 0 y `MAX_SCORE` (`lib/scores.ts`). Si la fórmula usa decimales, se redondea al sumar. Si una partida larga puede superar el máximo, se limita: `saveScore` rechaza cualquier otro valor.

## Tiempo

- `dt` en segundos, limitado a 0,05. La velocidad del juego no depende de los fps.
- Al reanudar y al hacer `attach`, `lastTime` vuelve a `null` y el primer `dt` es 0.
- Los `setTimeout`, `setInterval` y comparaciones con `performance.now()` del original se convierten en contadores que avanzan con `dt`. Si no, los efectos y power-ups seguirían corriendo en pausa.
- Los objetos rápidos pueden atravesar a otros en un frame. Si velocidad × 0,05 supera el grosor de lo que golpean, el movimiento se divide en pasos.

## Teclado

- `keydown` y `keyup` en `window`, comparando `event.code`.
- Se ignoran los eventos con `ctrl`, `meta` o `alt`, los que vienen de `input`, `textarea` o `contentEditable`, y todos en la fase `over`. En el modal se escribe el nombre del jugador.
- `preventDefault` de `Espacio` y las flechas, para que la página no haga scroll.
- Las teclas pulsadas se vacían al pausar y en `detach`.
- Las acciones de un solo golpe (disparar, rotar una pieza, caída instantánea) ignoran `event.repeat`. Si mantener la tecla debe repetir el movimiento, se usan contadores propios con `dt`: la repetición del sistema cambia en cada equipo.

## Canvas

- El mundo lógico es siempre `W = 800` y `H = 600`, porque `.crt-screen` es 4:3. Con otras proporciones la imagen se deformaría.
- Un tablero vertical se escala y se centra dentro de ese mundo. Por ejemplo, uno de 10×20 celdas cabe con celdas de 28 px (280×560). Los laterales sirven para información del juego, como la siguiente pieza.
- El buffer se escala por `Math.min(devicePixelRatio, 2)` con `setTransform`, y se rehace si cambia la densidad.
- En pausa la imagen queda congelada. Tras `attach` se fuerza un dibujo.
- El canvas no pinta puntuación, vidas, nivel, pausa ni fin de partida: eso es de React. Sí puede pintar indicadores propios del juego, como "TRIPLE 4s" en ROCAS.
- El canvas no lee variables CSS. `PALETTE` repite los hex de `app/globals.css`, con un comentario que lo diga.
- El glow usa `shadowBlur` de unos 8 px en los objetos principales, no en las partículas. En tableros con muchas celdas se aplica solo a lo que se mueve.
- Si se usan imágenes, van en `public/games/<id>/`. El motor las carga y dibuja sin fallar mientras no estén listas.

## Qué se descarta al portar

- HUD, menús, pantallas de inicio y de fin.
- Récords, nombres y cualquier `localStorage`. Los sustituye el leaderboard.
- Temas, skins y selector de nivel inicial, salvo que el spec diga lo contrario. Empezar en un nivel alto altera el ranking.
- Acceso al DOM con `getElementById` y botones propios.
- El nombre comercial del original, también en comentarios visibles para el jugador.
