# SPEC 07 — CAÍDA: puzle de piezas real con leaderboard

> **Estado:** Implementado.
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-26
> **Objetivo:** Portar a TypeScript el juego de `references/started-games/03-tetris/` como motor de CAÍDA, para jugarlo en `/games/caida/play` y competir en su ranking real.

## Por qué existe este spec

CAÍDA ya está en el catálogo, pero no tiene motor: el Reproductor simula su puntuación y no la guarda. El juego de partida es un único `game.js` con estado global, HUD en el DOM, récords en `localStorage` y efectos medidos con `performance.now()`. Nada de eso encaja con `<Activity>`, con el HUD de React ni con el leaderboard, así que se porta a un motor encapsulado.

El motor sigue el contrato de SPEC 05 y el ranking reutiliza el de SPEC 06. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

CAÍDA es además el primer juego de la plataforma con sonido. Las guías no lo cubren, así que sus normas están en este spec.

## Alcance

**Dentro:**

- Motor `caida` en `games/caida/`, registrado en `games/registry.ts`.
- Tablero de 10×20, 7 piezas, giro en los dos sentidos, pieza fantasma y vista de la pieza siguiente.
- Reparto de piezas con bolsa de 7.
- Repetición propia al mantener `←`, `→` y `↓`.
- Margen de fijado de 0,5 s, con un máximo de 15 reinicios por pieza.
- Puntuación por líneas, combo, giro en T, encadenado y tablero limpio.
- Nivel nuevo cada 10 líneas, con caída de 1000 ms a 100 ms por fila.
- 5 power-ups, uno cada 5 líneas: Bomba, Rayo, Tinte, Gravedad y Congelar.
- Efectos: destello de filas, partículas, sacudida y rótulos.
- Sonido sintetizado con Web Audio, activado al empezar. `M` lo silencia.
- Las 4 skins del original: Neón, Retro, Pastel y Pixel art. `K` las cambia y la elección se guarda en el navegador.
- Paleta neón de la plataforma en la skin por defecto.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.
- Una frase nueva sobre los power-ups en la descripción larga de CAÍDA.

**Fuera de alcance (para specs futuros):**

- El tema claro del original.
- El selector de skins en el DOM. Se cambian solo con `K`.
- El menú de pausa y el nivel inicial configurable.
- Los récords locales, el mejor combo y las líneas máximas.
- Reservar una pieza y ver más de una pieza siguiente.
- Controles táctiles.
- Sonido en ROCAS, control de volumen y preferencia de sonido común a la plataforma.
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

## Reglas del juego

### Controles

| Tecla          | Acción                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `Espacio`      | Empieza la partida. Durante el juego, caída instantánea: la pieza baja y se fija. No se repite. |
| `←` / `→`      | Mueven una columna. Mantenidas, esperan 170 ms y repiten cada 50 ms.                            |
| `↓`            | Baja una fila al pulsarla. Mantenida, repite cada 50 ms.                                        |
| `↑` / `X`      | Giran la pieza a la derecha. No se repiten.                                                     |
| `Z`            | Gira la pieza a la izquierda. No se repite.                                                     |
| `M`            | Activa o silencia el sonido en `ready`, `playing` y `paused`. No se repite.                     |
| `K`            | Pasa a la skin siguiente en `ready`, `playing` y `paused`. No se repite.                        |
| `P` / `Escape` | Pausa y reanuda.                                                                                |

- Con `←` y `→` pulsadas a la vez manda la última. Al soltarla vuelve a mandar la otra, tras esperar 170 ms.
- Las teclas mantenidas siguen activas al aparecer la pieza siguiente.
- `↓` nunca fija la pieza. Si está apoyada, no hace nada.
- Se comparan los códigos `KeyX`, `KeyZ`, `KeyM` y `KeyK`.

### Piezas

- Las formas son las de `PIECES` en `references/started-games/03-tetris/game.js`: I, O, T, S, Z, J y L, con índices del 1 al 7.
- **Bolsa de 7:** las 7 piezas se barajan y salen todas antes de volver a barajar.
- **Aparición:** fila 0 y columna `5 - floor(ancho / 2)`, donde el ancho es el de la matriz de la pieza.
- **Giro:** se gira la matriz 90°. Si choca, se prueban en orden los desplazamientos horizontales `0, -1, 1, -2, 2`. Si ninguno cabe, la pieza no gira.
- **Fantasma:** muestra dónde caerá la pieza, con opacidad 0,2.

### Caída y fijado

- Intervalo de caída: `max(100, 1000 - (nivel - 1) × 90)` ms por fila.
- Una bajada con `↓` y la aparición de una pieza ponen a 0 el contador de caída.
- Una pieza está apoyada cuando no puede bajar una fila más. Mientras lo está, su contador de caída vale 0 y avanza el margen de fijado.
- Al llegar a 0,5 s, la pieza se fija.
- Cada movimiento lateral o giro conseguido con la pieza apoyada reinicia el margen. Cada pieza tiene 15 reinicios y no los recupera.
- Bajar una fila pone el margen a 0 sin gastar un reinicio.
- Si la pieza deja de estar apoyada sin bajar, el margen se detiene y conserva su valor.

Al fijar una pieza se sigue siempre este orden:

1. Comprobar si hay giro en T.
2. Copiar la pieza al tablero.
3. Aplicar su power-up, si lo lleva.
4. Quitar las filas completas y sumar los puntos.
5. Sacar la pieza siguiente.

### Puntuación, vidas y nivel

| Acción                                | Puntos                              |
| ------------------------------------- | ----------------------------------- |
| Bajar una fila con `↓`                | 1                                   |
| Caída instantánea                     | 2 por fila                          |
| 1, 2, 3 o 4 líneas                    | 100, 300, 500 u 800 × nivel × combo |
| Giro en T con 0 líneas                | 400 × nivel                         |
| Giro en T con 1, 2 o 3 líneas         | 800, 1200 o 1600 × nivel × combo    |
| Tablero limpio con 1, 2, 3 o 4 líneas | Suma 800, 1200, 1800 o 2000 × nivel |
| Bloque destruido por Bomba o Tinte    | 10 × nivel                          |

- **Nivel aplicado:** el que había antes de quitar las líneas.
- **Combo:** empieza en 0 y sube 1 con cada pieza que limpia líneas. La primera limpieza multiplica por 1, la segunda seguida por 2, y así sin tope. Fijar una pieza sin limpiar líneas lo pone a 0.
- **Giro en T:** la pieza es la T, su última acción fue un giro y al menos 3 de las 4 esquinas de su matriz de 3×3 están ocupadas. Las paredes y el suelo cuentan como ocupados. Cualquier desplazamiento lateral o bajada posterior al giro lo anula.
- **Encadenado:** una jugada difícil es limpiar 4 líneas o más, o un giro en T con líneas. Si la limpieza anterior también fue difícil, los puntos de líneas se multiplican por 1,5.
  - Una limpieza fácil rompe la cadena.
  - Una pieza que no limpia no la rompe. Un giro en T sin líneas tampoco la inicia ni la rompe.
- **Tablero limpio:** el tablero queda vacío tras quitar líneas. Su bonus no se multiplica por el combo ni por el encadenado. Vaciarlo con un power-up, sin líneas, no da bonus.
- **Más de 4 líneas:** Gravedad y Tinte pueden completar 5 o más filas a la vez. Se usan los puntos de 4 líneas, o los de 3 si es un giro en T. El bonus de tablero limpio usa los de 4. El contador de líneas suma las reales.
- **Redondeo y límite:** los puntos de líneas se redondean al entero más cercano. La puntuación se detiene en `MAX_SCORE` (9.999.999).
- **Vidas:** sin vidas. El HUD no las muestra.
- **Nivel:** `1 + floor(líneas / 10)`, sin límite. Desde el nivel 11 la caída se queda en 100 ms, pero el nivel sigue multiplicando los puntos.
- **Fin de la partida:** la pieza nueva choca con el tablero al aparecer, o se pulsa FIN.

### Power-ups

Cuando el total de líneas alcanza o cruza un múltiplo de 5, la próxima pieza que entra en la vista "SIGUIENTE" lleva un power-up. Se elige al azar entre los 5, con la misma probabilidad. Una limpieza carga como máximo una pieza. El efecto se aplica al fijarla.

| Power-up | Letra | Color              | Efecto                                                                                                                                        |
| -------- | ----- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Bomba    | B     | naranja `#ff7700`  | Destruye un área de 3×3 alrededor del centro de la pieza. El centro es la media de sus celdas, redondeada con `Math.round`. Nada cae después. |
| Rayo     | R     | amarillo `#f5ff00` | Rellena la fila más baja que ocupa la pieza. Se limpia y cuenta como una línea normal.                                                        |
| Tinte    | T     | magenta `#ff006e`  | Destruye todos los bloques del color más abundante. En caso de empate, el de índice menor. Después, cada columna cae y cierra sus huecos.     |
| Gravedad | G     | violeta `#d040ff`  | Cada columna cae y cierra sus huecos.                                                                                                         |
| Congelar | C     | cian `#00f5ff`     | Detiene la caída y el margen de fijado durante 5 s. Otro Congelar vuelve a poner el contador en 5 s.                                          |

- Las piezas recién fijadas cuentan para Bomba y Tinte.
- Mientras dura Congelar se puede mover, girar y bajar la pieza. Solo `Espacio` la fija.

### Constantes

El original usa celdas de 30 px. Aquí son de 28 px, con un factor 28/30 aplicado a las medidas en píxeles del tablero y las partículas.

| Constante                             | Valor                                           |
| ------------------------------------- | ----------------------------------------------- |
| Mundo                                 | 800×600                                         |
| Tablero                               | 10×20 celdas de 28 px: 280×560, desde (260, 20) |
| Espera y repetición lateral           | 0,17 s y 0,05 s                                 |
| Repetición de `↓`                     | 0,05 s                                          |
| Margen de fijado y reinicios          | 0,5 s y 15                                      |
| Líneas entre power-ups                | 5                                               |
| Duración de Congelar                  | 5 s                                             |
| Rótulo                                | 1,4 s                                           |
| Destello de fila                      | 0,3 s, blanco, opacidad inicial 0,7             |
| Desvanecido de los bloques del Tinte  | 0,5 s                                           |
| Vida de una partícula                 | 0,9 s                                           |
| Tamaño de una partícula               | De 2,8 a 6,5 px                                 |
| Velocidad horizontal de una partícula | De -233 a 233 px/s                              |
| Velocidad vertical de una partícula   | De -513 a -93 px/s                              |
| Aceleración vertical                  | 1493 px/s²                                      |

Cada bloque eliminado suelta una partícula de su color.

La sacudida mueve solo el tablero, con una amplitud que baja a 0:

| Causa                                  | Amplitud                     | Duración |
| -------------------------------------- | ---------------------------- | -------- |
| Tablero limpio                         | 8 px                         | 0,5 s    |
| 4 líneas o más, o giro en T con líneas | 5 px                         | 0,3 s    |
| Otra limpieza con combo 3 o mayor      | `2 + min(combo, 6) × 0,5` px | 0,2 s    |
| Bomba                                  | 9 px                         | 0,45 s   |
| Gravedad                               | 4 px                         | 0,3 s    |
| Rayo                                   | 3 px                         | 0,2 s    |

Una sacudida nueva sustituye a la anterior.

### Aspecto

Esta tabla es la de la skin Neón, que se usa por defecto. Las demás solo cambian lo que indica el apartado "Skins".

| Elemento           | Color                               |
| ------------------ | ----------------------------------- |
| Fondo              | negro `#000`                        |
| Rejilla            | azul oscuro `#0d1420`               |
| Borde del tablero  | cian `#00f5ff`                      |
| Pieza I            | cian `#00f5ff`                      |
| Pieza O            | amarillo `#f5ff00`                  |
| Pieza T            | violeta `#d040ff`                   |
| Pieza S            | verde `#00ff88`                     |
| Pieza Z            | magenta `#ff006e`                   |
| Pieza J            | azul `#3d7bff`                      |
| Pieza L            | naranja `#ff7700`                   |
| Etiquetas          | `#8a8fb5` (`--ink-dim`)             |
| Valores y destello | `#e6e9ff` (`--ink`) y blanco `#fff` |

- **Bloque en Neón:** relleno del color con opacidad 0,22, borde de 2 px a 3 px del límite de la celda y un reflejo blanco de 3×3 px.
- **Glow:** solo en Neón. `shadowBlur` de 8 px en la pieza que cae y en la siguiente. Los bloques fijados, el fantasma y las partículas no llevan.
- **Pieza con power-up:** borde de 3 px del color del power-up y su letra en el centro. En la que cae, el borde y la letra laten. Su fantasma lleva un borde discontinuo del mismo color.
- **Textos del canvas:** fuente `monospace`.

Zonas del canvas:

- **Izquierda (x de 20 a 240):** "LÍNEAS" con el total, "COMBO" con `×N` desde 2 o "—", "ENCADENADO" solo si la cadena está activa, "SONIDO SÍ · M" o "SONIDO NO · M", y "SKIN NEÓN · K" con el nombre de la skin activa.
- **Centro:** el tablero. Con Congelar activo, un velo cian con opacidad 0,12 y "CONGELADO 4.2s" arriba.
- **Derecha (x de 560 a 780):** "SIGUIENTE" con la pieza en una rejilla de 4×4, y "CARGA" con uno de estos textos:
  - "HABILIDAD BOMBA ACTIVA", en dos renglones, si la pieza que cae lleva el power-up.
  - "BOMBA SIGUIENTE", si lo lleva la siguiente.
  - "EN N LÍNEAS", o "EN 1 LÍNEA", en otro caso.

Rótulos sobre el tablero, uno por renglón y en este orden:

| Situación           | Texto                              | Tamaño                        |
| ------------------- | ---------------------------------- | ----------------------------- |
| Power-up            | Su nombre, en su color             | 28 px                         |
| Puntos por destruir | `+N`                               | 18 px                         |
| Encadenado          | "ENCADENADO ×1,5"                  | 18 px                         |
| Giro en T           | "GIRO EN T"                        | 28 px                         |
| Líneas              | "1 LÍNEA", "2 LÍNEAS", "3 LÍNEAS"… | 22 px, o 34 px desde 4 líneas |
| Combo desde 2       | "COMBO ×N"                         | `22 + min(N, 8) × 2` px       |
| Tablero limpio      | "TABLERO LIMPIO"                   | 26 px                         |
| Puntos de la jugada | `+N`                               | 20 px                         |

Los textos de una misma pieza se juntan en un solo rótulo. El de la pieza siguiente lo sustituye.

### Skins

`K` las recorre en este orden y vuelve a empezar: Neón, Retro, Pastel, Pixel art.

| Skin     | Texto     | I         | O         | T         | S         | Z         | J         | L         | Rejilla   |
| -------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- | --------- |
| `neon`   | NEÓN      | `#00f5ff` | `#f5ff00` | `#d040ff` | `#00ff88` | `#ff006e` | `#3d7bff` | `#ff7700` | `#0d1420` |
| `retro`  | RETRO     | `#4dd0e1` | `#ffd54f` | `#ba68c8` | `#81c784` | `#e57373` | `#90caf9` | `#ffb74d` | `#22222e` |
| `pastel` | PASTEL    | `#a8e6ef` | `#fff1a8` | `#d7b8f3` | `#b8e6c1` | `#f7b2b7` | `#b9d3f7` | `#ffd3a8` | `#22222e` |
| `pixel`  | PIXEL ART | `#00bcd4` | `#fdd835` | `#8e24aa` | `#43a047` | `#e53935` | `#1e88e5` | `#fb8c00` | `#22222e` |

Dibujo de cada bloque, según `SKINS` en `references/started-games/03-tetris/game.js`:

- **Retro:** relleno plano a 1 px del límite de la celda, con una franja superior de 4 px en blanco con opacidad 0,12.
- **Pastel:** esquinas redondeadas con radio de un cuarto de la celda, borde de 1,5 px un 18 % más oscuro y un brillo blanco con opacidad 0,55 arriba a la izquierda.
- **Pixel art:** patrón de 10×10 de `PIXEL_PATTERN`, con cuatro tonos: el color base, un 35 % más claro, un 40 % más oscuro y un 75 % más claro. Los bordes de cada píxel se redondean a enteros.

Qué cambia y qué no:

- La skin cambia los bloques fijados, la pieza que cae, el fantasma, la siguiente, la rejilla y el color de las partículas nuevas.
- El fondo negro, el borde del tablero, los paneles, los rótulos y los colores de los power-ups son iguales en todas.
- Es solo estética: no altera la partida, la puntuación ni las reglas de Tinte, que compara índices de pieza y no colores.
- La elección se guarda en `localStorage` con la clave `av_caida_skin` y el id de la skin. Se lee al crear el motor.
- Si la clave no existe, no es válida o el almacenamiento falla, se usa `neon` sin errores.

### Sonido

Los tonos se sintetizan con osciladores, sin archivos. "Semitonos" son los que se suman a la frecuencia base: `base × 2^(semitonos / 12)`.

| Evento                 | Onda                  | Volumen     | Notas                                                                                                |
| ---------------------- | --------------------- | ----------- | ---------------------------------------------------------------------------------------------------- |
| 1 a 3 líneas           | `square`              | 0,06        | Una nota por línea: 392 Hz + 0, 4, 8 semitonos, cada 0,05 s, de 0,15 s                               |
| 4 líneas o más         | `square`              | 0,06        | 523 Hz + 0, 4, 7, 12 semitonos, cada 0,07 s, de 0,22 s                                               |
| Giro en T              | `sawtooth`            | 0,05        | De 300 a 900 Hz en 0,25 s                                                                            |
| Líneas de un giro en T | `triangle`            | 0,08        | Una nota por línea, 3 como máximo: 660 Hz + 0, 5, 10 semitonos, desde 0,15 s, cada 0,07 s, de 0,18 s |
| Combo desde 2          | `triangle`            | 0,08        | 440 Hz + `min(combo - 1, 12) × 2` semitonos, a los 0,12 s, de 0,12 s                                 |
| Encadenado             | `sine`                | 0,07 y 0,06 | 1318 Hz a los 0,25 s, de 0,25 s, y 1760 Hz a los 0,32 s, de 0,3 s                                    |
| Tablero limpio         | `triangle`            | 0,08        | 523 Hz + 0, 4, 7, 12, 16, 19, 24 semitonos, cada 0,08 s, de 0,3 s                                    |
| Bomba                  | `sawtooth` y `square` | 0,09 y 0,06 | De 160 a 40 Hz en 0,45 s, y de 90 a 30 Hz en 0,5 s desde los 0,02 s                                  |
| Rayo                   | `sawtooth`            | 0,05        | De 2000 a 300 Hz en 0,25 s                                                                           |
| Tinte                  | `sine`                | 0,07        | 587 Hz + 0, 3, 7, 10, 14 semitonos, cada 0,04 s, de 0,15 s                                           |
| Gravedad               | `triangle`            | 0,08        | De 600 a 120 Hz en 0,4 s                                                                             |
| Congelar               | `sine`                | 0,06        | 523 Hz + 24, 19, 12 semitonos, cada 0,09 s, de 0,35 s                                                |

- Cada nota baja su volumen de forma exponencial hasta 0,0001 al terminar.
- Al limpiar suena uno solo de estos, por prioridad: tablero limpio, giro en T, 4 líneas o más, 1 a 3 líneas. Combo, encadenado y power-up se suman.
- Mover, girar, fijar sin limpiar y terminar la partida no suenan.

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
caida: {
  load: () => import("./caida/engine").then((m) => m.createCaidaEngine),
  meta: {
    controls: "← → MOVER · ↑ Z GIRAR · ↓ BAJAR · ESPACIO SOLTAR · M SONIDO · K SKIN",
    lives: null,
  },
},
```

En la entrada `caida` de `GAMES` solo cambia `long`, al que se añade la última frase:

> Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas. Cada 5 líneas llega una pieza cargada: bomba, rayo, tinte, gravedad o congelación.

Estado del motor:

```ts
// games/caida/entities.ts
type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type Cell = 0 | PieceType;
type Power = "bomb" | "ray" | "tint" | "gravity" | "freeze";
type Piece = {
  type: PieceType;
  shape: Cell[][];
  x: number;
  y: number;
  power: Power | null;
};
```

- El tablero es un `Cell[][]` de 20 filas por 10 columnas. `0` es una celda vacía.
- No hay estados internos con pausa propia: al limpiar líneas, la pieza siguiente aparece en el mismo frame y el destello se dibuja encima.
- Todos los tiempos son contadores que avanzan con `dt` y solo en `playing`: caída, margen, repeticiones, Congelar y efectos. En `over`, los efectos visuales terminan y el resto se detiene.
- El motor emite siempre `lives: 0`.
- En `ready` se ven el tablero vacío, la primera pieza y la siguiente.

Ciclo de vida del sonido (`games/caida/sound.ts`):

- El `AudioContext` se crea la primera vez que la fase pasa a `playing`, que siempre viene de una tecla o un clic. Nunca se crea al cargar el módulo.
- Todas las notas pasan por un nodo de ganancia general. Silenciar lo pone a 0, también para las notas en curso.
- `pause()` suspende el contexto y `resume()` lo reanuda.
- `detach()` lo cierra. Si la partida se reanuda después, se crea otro.
- Si Web Audio no existe o falla, el juego sigue sin sonido y sin errores.
- La elección de `M` vive en la instancia del motor. `restart()` la conserva y una recarga la pierde.
- En `paused`, pulsar `M` o `K` fuerza un único dibujo, sin avanzar ningún contador.

## Archivos

Nuevos:

- `games/caida/constants.ts`: dimensiones, tiempos, tablas de puntos, formas y `PALETTE`.
- `games/caida/entities.ts`: tipos y funciones puras de piezas, bolsa, tablero, puntuación y power-ups.
- `games/caida/effects.ts`: partículas, destellos, sacudida y rótulos.
- `games/caida/skins.ts`: las 4 skins, con sus colores y su dibujo de bloque, y la lectura y escritura de la preferencia.
- `games/caida/sound.ts`: contexto de audio y tonos.
- `games/caida/engine.ts`: `createCaidaEngine: CreateEngine`.
- `supabase/migrations/<versión>_update_caida_texts.sql`, con la versión que asigne Supabase.

Modificados:

- `games/registry.ts`: entrada `caida`.
- `lib/games.ts`: `long` de CAÍDA.

## Plan de implementación

Hasta el paso 11, las pruebas se hacen con las variables públicas de Supabase vacías, como explica la guía de integración. Así ninguna partida a medias llega al ranking público.

1. Leer las dos guías citadas arriba y `games/rocas/engine.ts`. Crear `constants.ts` con las tablas de este spec. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. Crear `entities.ts` con piezas y tablero: tipos, bolsa de 7, colisión, giro con desplazamientos, fantasma, copia al tablero y eliminación de filas. Verificación: lint y tipos pasan, y la aplicación no cambia.
3. Crear `engine.ts` con el ciclo de vida, las fases, el teclado, el escalado del canvas y el dibujo del tablero, las piezas y el fantasma. Incluir la caída automática con fijado inmediato y el fin de partida. Registrarlo en `games/registry.ts`. Verificación: en `/games/caida/play` se puede empezar, pausar y terminar, y las piezas se apilan solas.
4. Añadir los controles: movimiento con repetición, giros, `↓` y caída instantánea con sus puntos. Sustituir el fijado inmediato por el margen de 0,5 s y sus 15 reinicios. Verificación: mantener `←` lleva la pieza a la pared, y una pieza apoyada se puede deslizar antes de fijarse.
5. Añadir líneas, nivel, combo, giro en T, encadenado y tablero limpio, con el límite de `MAX_SCORE`. Verificación: una línea en el nivel 1 suma 100 puntos, además de los de bajada.
6. Dibujar los paneles laterales: "LÍNEAS", "COMBO", "ENCADENADO", "SIGUIENTE" y "CARGA". Verificación: la pieza de "SIGUIENTE" es la que aparece después, y "CARGA" baja con cada línea.
7. Añadir los power-ups: carga cada 5 líneas, los 5 efectos, su marca en la pieza y el aviso de Congelar. Verificación: a las 5 líneas entra en "SIGUIENTE" una pieza marcada, y su efecto se aplica al fijarla.
8. Crear `effects.ts` y conectar destellos, partículas, sacudida, desvanecido del Tinte y rótulos. Verificación: limpiar una línea muestra los efectos, y al pausar se quedan congelados.
9. Crear `skins.ts` con las 4 skins y pasar a él el dibujo del bloque neón. Conectar la tecla `K`, el indicador "SKIN" y la preferencia guardada. Verificación: `K` cambia el aspecto sin alterar la partida, y al recargar se conserva la última skin.
10. Crear `sound.ts`, conectar los tonos, la tecla `M` y el indicador "SONIDO". Verificación: limpiar una línea suena, `M` lo silencia y salir a `/games` corta el sonido.
11. Actualizar el catálogo:
    - Cambiar `long` en `lib/games.ts`.
    - Consultar el estado actual con `list_migrations` y un `select` de la fila `caida`.
    - Escribir el `update` de `long` con `where id = 'caida'`, enseñar el SQL al usuario y esperar su confirmación antes de aplicarlo.
    - Aplicarlo como `update_caida_texts` y guardar el archivo con la versión asignada.
    - Verificación: la fila coincide con `GAMES`.

## Criterios de aceptación

Controles y piezas:

- [ ] `←` y `→` mueven una columna por pulsación. Mantenidas, la pieza llega a la pared sin volver a pulsar.
- [ ] `↑` y `X` giran a la derecha y `Z` a la izquierda. Mantenerlas pulsadas gira una sola vez.
- [ ] Una pieza pegada a la pared gira si cabe con un desplazamiento de 1 o 2 columnas.
- [ ] `Espacio` deja la pieza donde estaba el fantasma y suma 2 puntos por fila. Mantenerlo pulsado suelta una sola pieza.
- [ ] `↓` suma 1 punto por fila y no fija una pieza apoyada.
- [ ] Las 7 primeras piezas de una partida son todas distintas, y las 7 siguientes también.
- [ ] Una pieza apoyada se fija a los 0,5 s si no se toca. Moverla reinicia el margen, y tras 15 reinicios se fija aunque se siga moviendo.

Puntuación y nivel, sin contar los puntos de bajada:

- [ ] En el nivel 1 y sin combo, limpiar 1, 2, 3 y 4 líneas suma 100, 300, 500 y 800 puntos.
- [ ] Limpiar 1 línea con dos piezas seguidas en el nivel 1 suma 100 y después 200, y el rótulo dice "COMBO ×2".
- [ ] Dos limpiezas de 4 líneas en el nivel 1, separadas por piezas que no limpian, suman 800 y después 1200. El segundo rótulo incluye "ENCADENADO ×1,5".
- [ ] Un giro en T sin líneas en el nivel 1 suma 400 puntos y muestra "GIRO EN T".
- [ ] Vaciar el tablero al limpiar 1 línea en el nivel 1, sin combo, suma 900 puntos y muestra "TABLERO LIMPIO".
- [ ] Al llegar a 10 líneas el HUD muestra nivel 02 y la caída pasa de 1000 a 910 ms por fila.
- [ ] La puntuación sigue siendo un número entero cuando Gravedad o Tinte completan 5 filas o más.
- [ ] Cuando una pieza nueva no cabe, se abre el modal con la misma puntuación que el HUD.

Power-ups:

- [ ] Al llegar a 5 líneas, la pieza que entra en "SIGUIENTE" lleva borde y letra, y "CARGA" muestra su nombre.
- [ ] Bomba elimina los bloques de su área de 3×3 y suma 10 puntos × nivel por cada uno.
- [ ] Rayo limpia la fila más baja de la pieza, y "LÍNEAS" sube al menos 1.
- [ ] Tinte elimina todos los bloques del color más abundante, y las columnas quedan sin huecos.
- [ ] Gravedad deja todas las columnas sin huecos.
- [ ] Congelar detiene la caída 5 s, con la cuenta atrás visible. Durante ese tiempo la pieza se mueve con las flechas, y apoyada no se fija sola.

Skins:

- [ ] Sin preferencia guardada, el juego empieza en Neón y el panel muestra "SKIN NEÓN · K".
- [ ] `K` recorre Neón, Retro, Pastel y Pixel art, y vuelve a Neón. Cambian los bloques fijados, la pieza que cae, el fantasma y la siguiente.
- [ ] Cambiar de skin no altera el tablero, la puntuación ni la caída. En pausa, la imagen se actualiza y la partida sigue en pausa.
- [ ] Al recargar la página, o al pulsar JUGAR DE NUEVO, se conserva la última skin.
- [ ] Con un valor no válido en `av_caida_skin`, el juego empieza en Neón sin errores en consola.
- [ ] En las 4 skins se distinguen la letra y el borde de una pieza con power-up.

Efectos y sonido:

- [ ] Limpiar una línea muestra el destello, las partículas y el rótulo con los puntos.
- [ ] Limpiar 4 líneas sacude el tablero y no mueve los paneles laterales.
- [ ] Limpiar una línea suena. Con `M` deja de sonar y el panel muestra "SONIDO NO · M", también si se pulsa en pausa.
- [ ] Tras silenciar y pulsar JUGAR DE NUEVO, el juego sigue silenciado.
- [ ] Pausar o navegar a `/games` corta el sonido.
- [ ] CAÍDA solo escribe la clave `av_caida_skin` en `localStorage`.

Plataforma:

- [ ] Al entrar en `/games/caida/play` se ve CAÍDA, sus controles y "PULSA ESPACIO PARA EMPEZAR", y nada se mueve.
- [ ] El `Espacio` que empieza la partida no suelta la primera pieza.
- [ ] El HUD empieza con puntuación 0, nivel 01 y sin el apartado "Vidas".
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, nada salta de posición y los contadores siguen donde estaban, incluido el de Congelar.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con todo a cero.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal, incluidas X, Z, M, K y P, no afecta al juego.
- [ ] La imagen ocupa toda la CRT sin deformarse y se ve nítida con `devicePixelRatio` 2.
- [ ] Ningún texto visible usa el nombre comercial del juego original.

Leaderboard y catálogo:

- [ ] Guardar una partida real, con permiso del usuario porque escribe en el ranking público, crea una fila en `scores` con `game_id = 'caida'` y la puntuación del modal.
- [ ] La siguiente visita a `/games/caida`, `/salon?juego=caida` y `/games` ya incluye esa marca.
- [ ] Tras JUGAR DE NUEVO, la siguiente partida se guarda como otra fila.
- [ ] `/salon` sin parámetros abre CAÍDA.
- [ ] La fila `caida` de `games` coincide con `GAMES`, y el archivo de migración tiene la versión aplicada.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores en `/games/caida/play`.
- [ ] `/games/rocas/play` funciona igual que antes y no descarga el chunk de este motor.
- [ ] Ningún archivo de `games/caida/` declara `let` a nivel de módulo.

## Decisiones

Mecánicas:

- **Sí:** los 5 power-ups del original. Decisión del usuario, aunque se propuso dejarlos para otro spec porque añaden suerte al ranking.
- **Sí:** todos los bonus de puntuación del original, con el combo sin tope. Premian la habilidad.
- **No:** combo limitado a ×5. Se prefiere la fórmula original.
- **Sí:** bolsa de 7. El ranking depende menos de la suerte.
- **No:** azar puro, como el original. Puede tardar mucho en dar una pieza concreta.
- **Sí:** margen de fijado de 0,5 s con 15 reinicios. Con 100 ms por fila apenas se podría colocar nada sin él.
- **No:** reinicios sin límite. Permitirían sostener una pieza para siempre.
- **Sí:** Congelar detiene también el margen. Equivale al original, donde una pieza congelada no se fija sola.
- **Sí:** tratar 5 líneas o más como 4 al puntuar. En el original, la tabla no tiene ese valor y la puntuación deja de ser un número.
- **Sí:** nivel sin límite y velocidad fija desde el nivel 11, como el original.
- **No:** acelerar hasta 50 ms o detener el nivel en 15.
- **Sí:** sin vidas. La partida acaba al llenarse el tablero.
- **No:** nivel inicial configurable. Empezar en un nivel alto altera el ranking.

Controles:

- **Sí:** `Z` gira a la izquierda. Evita tres pulsaciones para corregir un giro.
- **Sí:** repetición propia de 170 ms y 50 ms. La del sistema cambia en cada equipo.
- **Sí:** `↓` no fija la pieza. Manda el margen de 0,5 s, y `Espacio` ya la fija al momento.
- **No:** reservar pieza ni ver 3 siguientes. No están en el original.

Aspecto y sonido:

- **Sí:** neón vectorial con todos los efectos.
- **Sí:** las 4 skins del original. Decisión del usuario: su lógica ya existe en el juego de partida.
- **Sí:** Neón por defecto, con los colores de la plataforma. El original empieza en Retro, que desentona con la CRT.
- **Sí:** guardar la skin en `localStorage`, como el original. Es una preferencia estética y no afecta al ranking.
- **Sí:** cambiar de skin solo con `K`. Un selector en el DOM exigiría cambiar el Reproductor.
- **No:** tema claro. La plataforma solo tiene tema oscuro.
- **Sí:** letras en lugar de los emojis del original para los power-ups. Los emojis cambian en cada sistema.
- **Sí:** glow solo en la pieza que cae y en la siguiente. Con 200 celdas sería caro.
- **Sí:** rótulos en español y sin el nombre comercial. El original lo muestra al limpiar 4 líneas.
- **Sí:** sonido dentro de este spec. Decisión del usuario, aunque se propuso un spec común para todos los juegos.
- **Sí:** sonido activado al empezar y `M` para silenciar. Es el comportamiento del original.
- **No:** guardar la preferencia de sonido. Corresponde a un ajuste común de la plataforma.
- **Sí:** indicador de sonido dentro del canvas. Un botón en el HUD exigiría cambiar el Reproductor.

Plataforma:

- **Sí:** reutilizar la entrada `caida`. Ya tiene título, portada, color y categoría.
- **Sí:** añadir los power-ups a la descripción larga. Son parte visible del juego.
- **Sí:** conservar la escala de puntos del original.
- **No:** dividir los puntos entre 10. Los puntos de bajada quedarían casi en nada.

## Riesgos

| Riesgo                                                                                  | Mitigación                                                                                                   |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Las puntuaciones de CAÍDA superan a las de ROCAS y ocupan "TOP JUGADORES · HOY"         | Se acepta. Es un límite conocido de SPEC 06 y no afecta al ranking de cada juego.                            |
| Gravedad o Tinte completan más de 4 filas y la tabla de puntos no tiene ese valor       | El índice de las tablas se limita al último valor. Hay criterio de aceptación.                               |
| El navegador bloquea el audio                                                           | El contexto se crea al empezar a jugar, tras una tecla o un clic. Si falla, el juego sigue sin sonido.       |
| Pixel art dibuja 100 rectángulos por bloque, unos 20.000 por frame con el tablero lleno | Si baja de 60 fps, cada bloque se dibuja una vez por color en un canvas auxiliar y se copia con `drawImage`. |
| Los contextos de audio se acumulan al entrar y salir del juego                          | `detach()` cierra el contexto.                                                                               |
| La sacudida y los destellos molestan a algunas personas                                 | Se acepta en este spec. Las amplitudes no pasan de 9 px ni de 0,5 s.                                         |
| La línea de controles es larga y puede partirse en pantallas estrechas                  | La pantalla de inicio centra el texto. Se comprueba que siga legible.                                        |
| `/salon` cambia su juego por defecto de ROCAS a CAÍDA, porque va antes en el catálogo   | Es la regla de SPEC 06. Al principio el ranking estará vacío y mostrará "SÉ EL PRIMERO EN PUNTUAR".          |

## Lo que **no** está en este spec

- Tema claro, selector de skins en el DOM, menú de pausa y nivel inicial configurable.
- Récords locales y estadísticas de combo o líneas.
- Reservar pieza y más de una pieza siguiente.
- Controles táctiles.
- Sonido en otros juegos, volumen y preferencia guardada.
- Cambios en el contrato `GameEngine`, el Reproductor o las tablas.

Cada uno, si llega, va en su propio spec.
