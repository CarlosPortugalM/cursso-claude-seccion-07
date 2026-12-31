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
  meta: {
    controls: "← → MOVER · ESPACIO LANZAR",
    lives: 3,
    touch: {
      buttons: [
        { code: "ArrowLeft", text: "◀", label: "Mover a la izquierda", zone: "left", col: 1, row: 2 },
        { code: "ArrowRight", text: "▶", label: "Mover a la derecha", zone: "left", col: 3, row: 2 },
        { code: "Space", text: "LANZAR", label: "Lanzar la pelota", zone: "right", col: 2, row: 1 },
      ],
    },
  },
},
```

- `controls` es la línea de la pantalla de inicio. Va en mayúsculas y separada por `·`.
- `lives` son las vidas iniciales. Con `null`, el HUD no muestra "Vidas" y el motor emite siempre `lives: 0`.
- `touch` es obligatorio: todo juego debe poder jugarse en móvil. Ver "Controles táctiles".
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

- **`press(code)` y `release(code)`** equivalen a pulsar y soltar una tecla. Los usan los botones táctiles. No hacen nada en `over`, y un `release` sin pulsación previa tampoco.
- **`setDisplay({ touch, narrow })`** cambia los textos y la vista, y fuerza un dibujo. Se puede llamar antes de `attach`, así que solo guarda el valor si aún no hay canvas.
- **`sound`** es obligatorio si el juego suena: es lo que muestra el botón SONIDO en móvil. Avisa también de los cambios hechos con `M`.

## Tiempo

- `dt` en segundos, limitado a 0,05. La velocidad del juego no depende de los fps.
- Al reanudar y al hacer `attach`, `lastTime` vuelve a `null` y el primer `dt` es 0.
- Los `setTimeout`, `setInterval` y comparaciones con `performance.now()` del original se convierten en contadores que avanzan con `dt`. Si no, los efectos y power-ups seguirían corriendo en pausa.
- Los objetos rápidos pueden atravesar a otros en un frame. Si velocidad × 0,05 supera el grosor de lo que golpean, el movimiento se divide en pasos.

## Teclado

- `onKeydown` solo filtra el evento y delega en `press(event.code)`; `onKeyup`, en `release`. Así el teclado y los botones siguen el mismo camino.
- `keydown` y `keyup` en `window`, comparando `event.code`.
- Se ignoran los eventos con `ctrl`, `meta` o `alt`, los que vienen de `input`, `textarea` o `contentEditable`, y todos en la fase `over`. En el modal se escribe el nombre del jugador.
- `preventDefault` de `Espacio` y las flechas, para que la página no haga scroll.
- Las teclas pulsadas se vacían al pausar y en `detach`.
- Las acciones de un solo golpe (disparar, rotar una pieza, caída instantánea) ignoran `event.repeat`. Si mantener la tecla debe repetir el movimiento, se usan contadores propios con `dt`: la repetición del sistema cambia en cada equipo.

## Controles táctiles

Con `(pointer: coarse)`, el Reproductor muestra una consola portátil: cruceta a la izquierda y botones redondos a la derecha. El motor no la dibuja ni registra eventos táctiles; solo declara `meta.touch`.

- **Cruceta (`zone: "left"`):** las cuatro direcciones de una rejilla de 3×3. Arriba es `col: 2, row: 1`; izquierda, `1, 2`; derecha, `3, 2`; abajo, `2, 3`. Los brazos sin uso se ven, pero no responden.
- **Botones redondos (`zone: "right"`):** una rejilla de 2×2. La acción principal va en `col: 2, row: 1` y la segunda en `col: 1, row: 2`. Con más de dos se juega mal con un solo pulgar.
- **`text`** es la acción escrita bajo el botón, en mayúsculas y corta. **`label`** la describe para lectores de pantalla.
- Mantener un botón equivale a mantener su tecla, y se pueden pulsar varios a la vez.
- Toda acción necesaria para jugar tiene botón. Una tecla alternativa, como `Z` en CAÍDA, no lo necesita.
- EMPEZAR envía `Space`. PAUSA, REANUDAR, FIN, el sonido y las skins ya los pone el Reproductor.
- **`readyOption`** añade una fila `◀ TEXTO ▶` al panel de inicio, que envía `ArrowLeft` y `ArrowRight`. Es para juegos con algo que elegir antes de empezar, como la fruta de SERPENTINA.
- Con `display.touch`, el canvas no nombra teclas: ni la línea de controles, ni "PULSA ESPACIO". Si un aviso hace falta, nombra el botón: "PULSA SACAR PARA CONTINUAR".
- Un motor que use el ratón escucha eventos de puntero e ignora los de `pointerType` `touch`.

### Vista estrecha

En vertical, un mundo de 800×600 queda pequeño. Si los laterales no son parte del juego, el motor puede mostrar solo una zona:

- `touch.narrow: { w, h }` declara su tamaño, y el Reproductor da esa proporción a la pantalla.
- Con `display.narrow`, `resizeCanvas` ajusta el buffer a esa zona y desplaza el origen con `setTransform`. El tamaño debe coincidir con el declarado.
- Solo cambia lo que se ve. Las reglas, las coordenadas y las velocidades son las mismas.
- La información imprescindible de los laterales se recoloca dentro de la zona, como el panel derecho de CAÍDA. La autoría de los gráficos va en `credit`, en la skin, y la muestra el Reproductor.
- Los modelos son `games/caida/` (tablero y panel) y `games/bloque-buster/` (solo el campo). Los juegos que usan todo el mundo, como ROCAS, no la declaran.

## Canvas

- El mundo lógico es siempre `W = 800` y `H = 600`, porque `.crt-screen` es 4:3. Con otras proporciones la imagen se deformaría. La única excepción es la vista estrecha.
- Un tablero vertical se escala y se centra dentro de ese mundo. Por ejemplo, uno de 10×20 celdas cabe con celdas de 28 px (280×560). Los laterales sirven para información del juego, como la siguiente pieza.
- El buffer se escala por `Math.min(devicePixelRatio, 2)` con `setTransform`, y se rehace si cambia la densidad.
- En pausa la imagen queda congelada. Tras `attach` se fuerza un dibujo.
- El canvas no pinta puntuación, vidas, nivel, pausa ni fin de partida: eso es de React. Sí puede pintar indicadores propios del juego, como "TRIPLE 4s" en ROCAS.
- El canvas no lee variables CSS. `PALETTE` repite los hex de `app/globals.css`, con un comentario que lo diga.
- El glow usa `shadowBlur` de unos 8 px en los objetos principales, no en las partículas. En tableros con muchas celdas se aplica solo a lo que se mueve.
- Durante la partida, fuera del canvas solo se animan `transform` y `opacity`. Otras propiedades, como `background-position` o `box-shadow`, obligan a repintar en cada frame. Por eso el fondo de la web se detiene en el Reproductor (SPEC 12).
- Si se usan imágenes, van en `public/games/<id>/`. El motor las carga y dibuja sin fallar mientras no estén listas.

## Qué se descarta al portar

- HUD, menús, pantallas de inicio y de fin.
- Récords, nombres y cualquier `localStorage`. Los sustituye el leaderboard.
- Temas, skins y selector de nivel inicial, salvo que el spec diga lo contrario. Empezar en un nivel alto altera el ranking.
- Acceso al DOM con `getElementById` y botones propios.
- El nombre comercial del original, también en comentarios visibles para el jugador.
