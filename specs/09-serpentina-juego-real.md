# SPEC 09 — SERPENTINA: serpiente real con leaderboard

> **Estado:** Implementado.
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-27
> **Objetivo:** Crear el motor de SERPENTINA con las frutas de `references/snake-assets/`, para jugarlo en `/games/serpentina/play` y competir en su ranking real.

## Por qué existe este spec

SERPENTINA ya está en el catálogo, pero no tiene motor: el Reproductor simula su puntuación y no la guarda. La carpeta `references/snake-assets/` no trae código de juego. Solo contiene una hoja de sprites (`fruits.png`) y un atlas de recortes (`sprites.js`). Las reglas se definen aquí desde cero.

El atlas no se puede usar tal cual. Sus coordenadas son válidas, pero los 22 nombres están mal: `banana` recorta la manzana y `orange`, el plátano. Además, solo cubre una de las tres filas de la hoja. Este spec incluye los recortes medidos de las tres.

El motor sigue el contrato de SPEC 05 y el ranking reutiliza el de SPEC 06. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

## Alcance

**Dentro:**

- Motor `serpentina` en `games/serpentina/`, registrado en `games/registry.ts`.
- Tablero de 20×15 celdas de 40 px, que ocupa todo el canvas.
- Serpiente de 3 segmentos iniciales, controlada con flechas o WASD.
- Cola de hasta 2 giros.
- Bordes que se atraviesan: la serpiente aparece por el lado opuesto.
- Fruta normal: 10 × nivel puntos y 1 segmento más.
- Fruta extra cada 5 frutas normales: dura 6 s y vale 50 × nivel puntos.
- Nivel nuevo cada 5 frutas normales, de 220 ms a 60 ms por celda.
- 3 vidas. Al morderse se pierde una y la serpiente reaparece con la misma longitud.
- Final al perder la última vida o al llenar el tablero.
- 3 estilos de fruta, con 22 frutas cada uno: Píxel, Plano y Realista. Se eligen con `←` y `→` en la pantalla de inicio.
- Serpiente neón verde, dibujada por código.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.
- Corrección del texto largo del catálogo, con su migración.
- Portada nueva, acorde con el juego.

**Fuera de alcance (para specs futuros):**

- Sonido.
- Controles táctiles y ratón.
- Aceleración voluntaria.
- Obstáculos, muros y power-ups.
- Estilos para la serpiente.
- Guardar el estilo elegido en el navegador.
- Cambios en el título o el texto corto del catálogo.
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

## Reglas del juego

### Controles

| Tecla                | Acción                                                   |
| -------------------- | -------------------------------------------------------- |
| `Espacio`            | Empieza la partida. Durante el juego no hace nada.       |
| `←` y `→` en `ready` | Pasan al estilo de fruta anterior o siguiente, en bucle. |
| `↑` / `W`            | Gira hacia arriba.                                       |
| `↓` / `S`            | Gira hacia abajo.                                        |
| `←` / `A`            | Gira hacia la izquierda.                                 |
| `→` / `D`            | Gira hacia la derecha.                                   |
| `P` / `Escape`       | Pausa y reanuda.                                         |

- Se comparan los códigos `KeyW`, `KeyA`, `KeyS` y `KeyD`.
- Los giros y el cambio de estilo ignoran `event.repeat`.
- En `ready`, `↑`, `↓` y WASD no hacen nada.
- En `paused`, las teclas de giro no hacen nada.

Cola de giros:

- Guarda 2 giros como máximo. Con la cola llena, los nuevos se descartan.
- Cada giro se compara con el último de la cola, o con la dirección actual si está vacía. Si es la misma dirección o la contraria, se descarta.
- Cada avance de la serpiente gasta un giro.
- La cola se vacía al morderse, al pausar, en `detach` y en `restart()`.
- Desde la mordida hasta que reaparece, los giros se ignoran. Mientras espera en la salida sí se aceptan.

### Tablero y movimiento

- Las celdas se numeran desde 0: columnas de 0 a 19 y filas de 0 a 14.
- La serpiente empieza hacia la derecha, con la cabeza en (9, 7) y el cuerpo en (8, 7) y (7, 7).
- Avanza una celda entera cada intervalo. No hay animación entre celdas.
- Al salir por un borde, entra por el opuesto en la misma fila o columna.

Cada avance sigue este orden:

1. Se toma el siguiente giro de la cola, si lo hay.
2. Se calcula la celda nueva de la cabeza, atravesando el borde si hace falta.
3. Si en esa celda hay un segmento, la serpiente se muerde, pierde una vida y no avanza. La celda del último segmento solo cuenta si la serpiente crece en ese avance. Si no, queda libre.
4. La cabeza ocupa la celda nueva.
5. Si había fruta, se come y el último segmento se conserva. También se conserva si quedan segmentos por desplegar tras reaparecer. Si no, el último segmento se quita.

Al morderse con vidas restantes:

1. La serpiente se queda quieta y magenta 0,8 s.
2. Reaparece en la salida, hacia la derecha, con 3 segmentos visibles. Conserva la longitud, los puntos y el nivel.
3. Espera 1 s en la salida antes de avanzar.
4. Los segmentos que faltan salen de uno en uno, en cada avance. Si come mientras se despliega, ese segmento también queda pendiente.

- Las frutas que estén en las celdas de salida pasan a otra celda libre.
- El tiempo de la fruta extra se detiene durante las dos esperas.

### Frutas

**Normal:**

- Siempre hay una en el tablero, también en `ready`.
- Aparece en una celda libre al azar. Una celda es libre si no tiene serpiente ni otra fruta.
- Al comerla aparece otra en el mismo avance.

**Extra:**

- Aparece al comer las frutas normales 5, 10, 15 y siguientes, después de colocar la nueva fruta normal.
- Dura 6 s. El tiempo avanza con `dt` y se detiene en pausa.
- En los últimos 2 s parpadea: se alternan 0,2 s visible y 0,2 s oculta. Mientras está oculta también se puede comer.
- Alarga la serpiente 1 segmento, como la normal. No cuenta para subir de nivel.
- Si al tocar una nueva todavía queda la anterior, la anterior sigue en su celda y su tiempo vuelve a 6 s.
- Si no hay celdas libres, no aparece.
- Si la fruta normal no tiene sitio porque la única celda sin serpiente es la de la extra, la extra se retira y la normal ocupa su celda.

El dibujo de cada fruta se elige al azar entre las 22 del estilo, sin repetir el de la última que apareció. Todas valen lo mismo.

### Puntuación, vidas y nivel

| Acción                | Puntos     |
| --------------------- | ---------- |
| Comer la fruta normal | 10 × nivel |
| Comer la fruta extra  | 50 × nivel |

- Se usa el nivel anterior al bocado. La quinta fruta normal vale 10 puntos y después sube el nivel.
- La puntuación se detiene en `MAX_SCORE` (9.999.999).
- **Vidas:** 3, sin vidas extra. Cada mordida quita una.
- **Nivel:** `floor(frutas normales / 5) + 1`, sin límite.
- **Velocidad:** `max(60, 220 - (nivel - 1) × 15)` ms por celda. Nivel 1: 220. Nivel 2: 205. Nivel 6: 145. Desde el nivel 12: 60.
- **Fin de la partida:** la serpiente se muerde sin más vidas, llega a 300 segmentos (contando los que falten por desplegar) o se pulsa FIN. Los puntos de la última fruta se suman antes de terminar.

### Constantes

| Constante            | Valor                      |
| -------------------- | -------------------------- |
| Mundo                | 800×600                    |
| Celda                | 40 px                      |
| Columnas y filas     | 20 y 15                    |
| Longitud inicial     | 3                          |
| Longitud máxima      | 300                        |
| Giros en cola        | 2                          |
| Vidas                | 3                          |
| Pausa al morderse    | 0,8 s                      |
| Espera al reaparecer | 1 s                        |
| Intervalo inicial    | 220 ms                     |
| Reducción por nivel  | 15 ms                      |
| Intervalo mínimo     | 60 ms                      |
| Frutas por nivel     | 5                          |
| Frutas para la extra | 5                          |
| Duración de la extra | 6 s                        |
| Parpadeo de la extra | últimos 2 s, cada 0,2 s    |
| Puntos por fruta     | 10 la normal y 50 la extra |

### Aspecto

| Elemento                 | Color                                   |
| ------------------------ | --------------------------------------- |
| Fondo                    | `#0a0a0f` (`--bg`)                      |
| Rejilla                  | cian `#00f5ff` con opacidad 0,06        |
| Cabeza                   | verde `#00ff88`                         |
| Cuerpo                   | verde `#00ff88` con opacidad 0,75       |
| Ojos                     | `#0a0a0f`                               |
| Serpiente al morderse    | magenta `#ff006e`                       |
| Marco de la fruta extra  | amarillo `#f5ff00`                      |
| Texto del selector       | blanco `#ffffff`                        |
| Fruta normal, sin imagen | círculo magenta `#ff006e`, radio 12 px  |
| Fruta extra, sin imagen  | círculo amarillo `#f5ff00`, radio 12 px |

- **Rejilla:** líneas de 1 px entre celdas.
- **Segmentos:** cuadrados de 36×36 px, centrados en su celda.
- **Ojos:** 2 cuadrados de 6×6 px en el lado de la cabeza que mira hacia la dirección actual.
- **Fruta extra:** un marco de 2 px alrededor de su celda. Parpadea con la fruta.
- **Glow:** `shadowBlur` de 8 px en la cabeza y en el marco de la fruta extra. El cuerpo y las frutas no llevan.
- **Al morderse:** la serpiente entera pasa a magenta hasta que reaparece. En la última vida se queda así, visible detrás del modal. Con FIN o con el tablero lleno sigue verde.

El tablero no tiene laterales ni indicadores propios durante la partida.

### Estilos de fruta

| Orden | Estilo   | Texto      | Tamaño en el tablero                                     | Suavizado |
| ----- | -------- | ---------- | -------------------------------------------------------- | --------- |
| 1     | Píxel    | `PÍXEL`    | Recorte × 0,2. Cada píxel del dibujo ocupa 2 px exactos. | No        |
| 2     | Plano    | `PLANO`    | El lado mayor mide 34 px. Se conserva la proporción.     | `high`    |
| 3     | Realista | `REALISTA` | El lado mayor mide 34 px. Se conserva la proporción.     | `high`    |

- Las frutas se centran en su celda. En Píxel, la posición se redondea a un entero.
- Píxel es el estilo por defecto.
- El estilo solo se cambia en `ready`. La fruta que ya está en el tablero cambia de aspecto al momento.
- El estilo se conserva con JUGAR DE NUEVO y al volver con "atrás". Una recarga vuelve a Píxel.
- El estilo no cambia puntos, velocidad ni posiciones.

**Franja del selector.** Solo se dibuja en `ready`, por encima del tablero:

- Panel de fondo `#0a0a0f` opaco, de X = 160 a X = 640 y de Y = 440 a Y = 580.
- Texto `◀ PÍXEL ▶`, con el nombre del estilo activo, en `monospace` de 24 px y negrita, centrado en (400, 470).
- Las 8 primeras frutas del estilo, centradas en Y = 530 y separadas 56 px. La primera está en X = 204. Su tamaño es 1,5 veces el del tablero.

La capa de inicio de React cubre el canvas con un velo negro del 60 %, así que la franja se ve atenuada. Es lo esperado.

### Recortes de los sprites

Coordenadas `x, y, w, h` en `fruits.png` (3790×442 px). Sustituyen a las de `references/snake-assets/sprites.js`.

| N.º | Fruta           | Píxel               | Plano              | Realista            |
| --- | --------------- | ------------------- | ------------------ | ------------------- |
| 1   | Manzana         | 34, 146, 110, 140   | 23, 11, 88, 112    | 10, 317, 118, 117   |
| 2   | Plátano         | 186, 146, 150, 150  | 137, 5, 115, 119   | 139, 315, 111, 121  |
| 3   | Piña            | 378, 136, 110, 160  | 289, 3, 76, 122    | 291, 312, 70, 125   |
| 4   | Uvas            | 540, 146, 130, 150  | 409, 12, 96, 113   | 410, 316, 93, 124   |
| 5   | Calabaza        | 712, 146, 130, 140  | 542, 19, 90, 104   | 529, 324, 114, 110  |
| 6   | Nabo            | 894, 146, 110, 150  | 674, 9, 86, 119    | 673, 312, 86, 128   |
| 7   | Berenjena       | 1066, 136, 110, 160 | 807, 5, 80, 119    | 804, 313, 84, 125   |
| 8   | Fresa           | 1228, 146, 130, 150 | 934, 12, 86, 114   | 926, 318, 98, 118   |
| 9   | Cerezas         | 1400, 146, 130, 140 | 1055, 7, 104, 111  | 1055, 315, 102, 115 |
| 10  | Zanahorias      | 1582, 136, 110, 160 | 1194, 5, 90, 123   | 1186, 312, 98, 128  |
| 11  | Seta            | 1734, 146, 150, 150 | 1317, 23, 100, 101 | 1305, 338, 123, 98  |
| 12  | Brócoli         | 1906, 146, 150, 150 | 1447, 18, 100, 106 | 1434, 324, 122, 110 |
| 13  | Sandía          | 2068, 166, 170, 120 | 1570, 27, 110, 88  | 1563, 326, 126, 100 |
| 14  | Pimiento        | 2250, 146, 140, 150 | 1710, 11, 95, 109  | 1707, 312, 98, 128  |
| 15  | Kiwi            | 2432, 156, 130, 130 | 1842, 21, 93, 94   | 1836, 329, 102, 99  |
| 16  | Limón           | 2604, 166, 130, 110 | 1963, 25, 108, 86  | 1957, 332, 118, 89  |
| 17  | Naranja         | 2786, 146, 110, 150 | 2104, 12, 88, 111  | 2092, 324, 106, 110 |
| 18  | Melocotón       | 2948, 146, 130, 150 | 2226, 15, 104, 104 | 2218, 325, 114, 105 |
| 19  | Cacahuete       | 3110, 146, 150, 150 | 2352, 13, 110, 108 | 2351, 321, 109, 113 |
| 20  | Frambuesa       | 3302, 146, 110, 150 | 2496, 11, 83, 112  | 2619, 327, 96, 107  |
| 21  | Tomate          | 3454, 156, 150, 130 | 2614, 21, 108, 92  | 2740, 320, 112, 104 |
| 22  | Bol / Arándanos | 3637, 175, 130, 100 | 2744, 30, 106, 87  | 2863, 317, 119, 109 |

- La número 22 es un bol de fruta en Píxel y Plano, y unos arándanos en Realista.
- La fila realista repite el cacahuete en X = 2481. Ese recorte no se usa.

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
serpentina: {
  load: () => import("./serpentina/engine").then((m) => m.createSerpentinaEngine),
  meta: {
    controls: "FLECHAS O WASD GIRAR · ANTES DE EMPEZAR, ← → CAMBIAN LA FRUTA",
    lives: 3,
  },
},
```

En la entrada `serpentina` del catálogo solo cambia `long`:

```ts
long: "Una serpiente de luz recorre la grilla en busca de fruta. Cada bocado la alarga y cada cinco la hacen más veloz. Los bordes se atraviesan; su propia cola, no.",
```

Estado del motor:

```ts
// games/serpentina/entities.ts
type Cell = { col: number; row: number };
type Direction = "up" | "down" | "left" | "right";
type Fruit = Cell & { sprite: number }; // índice de 0 a 21, común a los 3 estilos
type BonusFruit = Fruit & { timeLeft: number }; // segundos
type FruitStyle = "pixel" | "flat" | "real";
```

- La serpiente es una lista de `Cell`, con la cabeza en la posición 0.
- Tres variables internas controlan la reaparición: `bitten` (mordida), `wait` (segundos de espera) y `folded` (segmentos por desplegar). Hacia fuera la fase sigue siendo `playing`.

Tiempo:

- Un contador acumula `dt` y descuenta un intervalo por cada avance. El sobrante se conserva.
- Empieza en 0, así que el primer avance llega 220 ms después de pulsar `Espacio`.
- El contador de avance y el de la fruta extra solo corren en `playing`. En pausa conservan su valor.
- En cada frame se descuenta primero el tiempo de la fruta extra y después se avanza la serpiente.

Imagen (`games/serpentina/sprites.ts`), con las mismas normas que BLOQUE BUSTER:

- Se carga la primera vez que se llama a `attach` y se conserva en la instancia del motor.
- Las 3 filas están en el mismo archivo. Cambiar de estilo no descarga nada.
- Mientras no esté lista, o si falla, se dibujan los círculos de respaldo y el juego se puede jugar igual.
- Si termina de cargar con la partida en pausa, se fuerza un único dibujo.

## Archivos

Nuevos:

- `games/serpentina/constants.ts`: dimensiones, tiempos, puntos y `PALETTE`.
- `games/serpentina/entities.ts`: tipos y funciones puras de avance, giros, celdas libres, nivel y velocidad.
- `games/serpentina/sprites.ts`: recortes de los 3 estilos, carga de la imagen y dibujo de frutas, con su respaldo.
- `games/serpentina/engine.ts`: `createSerpentinaEngine: CreateEngine`.
- `public/games/serpentina/fruits.png`: copia exacta de `references/snake-assets/fruits.png`.
- `supabase/migrations/<versión>_update_serpentina_texts.sql`. La versión la asigna Supabase al aplicarla.

Modificados:

- `games/registry.ts`: entrada `serpentina`.
- `lib/games.ts`: campo `long` de `serpentina`.
- `app/globals.css`: portada `.cover-snake`.

## Plan de implementación

Las pruebas se hacen con las variables públicas de Supabase vacías, como explica la guía de integración. Así ninguna partida a medias llega al ranking público.

1. Leer las dos guías citadas arriba, `games/rocas/engine.ts` y `games/bloque-buster/sprites.ts`. Crear `constants.ts` con los valores de este spec. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. Crear `entities.ts` con los tipos, el avance con bordes, la cola de giros, la elección de celda libre, el nivel y el intervalo. Verificación: lint y tipos pasan, y la aplicación no cambia.
3. Crear `engine.ts` con el ciclo de vida, las fases, el escalado del canvas y el dibujo de la rejilla y la serpiente quieta. Registrarlo en `games/registry.ts`. Verificación: en `/games/serpentina/play` se puede empezar, pausar y terminar con FIN.
4. Añadir el avance por intervalos, los giros, los bordes y el final al morderse. Para probar la mordida, usar de forma temporal una longitud inicial de 6 y deshacer el cambio. Verificación: la serpiente gira, cruza los 4 bordes y al morderse abre el modal.
5. Añadir la fruta normal con su círculo de respaldo, el crecimiento, la puntuación, el nivel, la velocidad y el final por tablero lleno. Verificación: 5 frutas suman 50 puntos y el HUD pasa a nivel 02.
6. Añadir la fruta extra, su tiempo, su marco y su parpadeo. Verificación: aparece tras la quinta fruta, desaparece a los 6 s y la pausa detiene su tiempo.
7. Copiar la imagen a `public/games/serpentina/` y crear `sprites.ts` con los recortes de los 3 estilos. Citar el origen de la hoja en un comentario. Dibujar las frutas en Píxel. Verificación: se ven los sprites, y bloquear la imagen en las herramientas del navegador deja el juego jugable con círculos.
8. Añadir el cambio de estilo con `←` y `→` en `ready` y la franja del selector. Verificación: los 3 estilos se recorren en bucle, y durante la partida las flechas solo giran.
9. Cambiar `long` en `lib/games.ts` y preparar la migración `update_serpentina_texts` con `update public.games set long = '…' where id = 'serpentina';`. Enseñar el SQL al usuario y esperar su confirmación antes de aplicarla. Guardar el archivo con la versión que asigne Supabase. Verificación: la fila coincide con `GAMES`.
10. Añadir las 3 vidas y la reaparición, y ajustar la velocidad a 220 ms iniciales y 15 ms menos por nivel. Verificación: tras la primera mordida el HUD muestra 2 vidas y la serpiente recupera su longitud, y la tercera abre el modal.
11. Redibujar `.cover-snake` solo con CSS: serpiente por celdas, que cruza el borde, y una fruta. Sus medidas escalan con el ancho de la portada. Verificación: se ve bien en la tarjeta, el detalle y la landing.

## Criterios de aceptación

Movimiento:

- [ ] La serpiente empieza con 3 segmentos hacia la derecha y avanza de celda en celda.
- [ ] Las flechas y WASD la giran en las 4 direcciones.
- [ ] Pulsar la dirección contraria a la actual no hace nada.
- [ ] Pulsar `↑` y `←` muy seguidas, yendo hacia la derecha, hace un giro en U de dos avances sin que la serpiente se muerda.
- [ ] Al salir por cada uno de los 4 bordes, entra por el opuesto en la misma fila o columna.
- [ ] La cabeza puede entrar en la celda que deja libre el último segmento, si la serpiente no crece en ese avance.
- [ ] Al chocar con su cuerpo con vidas restantes, la serpiente se vuelve magenta, el HUD resta una vida y reaparece en la salida con los mismos puntos y nivel.
- [ ] Tras reaparecer, espera 1 s y recupera su longitud, un segmento por avance.
- [ ] Al perder la última vida, se queda magenta y se abre el modal con la misma puntuación que el HUD.
- [ ] `Espacio` no hace nada una vez empezada la partida.

Frutas, puntos y nivel:

- [ ] Comer una fruta normal en el nivel 1 suma 10 puntos y alarga la serpiente 1 segmento.
- [ ] Ninguna fruta aparece encima de la serpiente ni de otra fruta.
- [ ] Tras la quinta fruta normal, el HUD muestra nivel 02, la puntuación por frutas normales es 50 y aparece la fruta extra con su marco amarillo.
- [ ] Comer esa fruta extra en el nivel 2 suma 100 puntos, alarga la serpiente 1 segmento y no cambia el nivel.
- [ ] Sin comerla, la fruta extra parpadea en los últimos 2 s y desaparece a los 6 s.
- [ ] La serpiente avanza más rápido en cada nivel, hasta el 12.
- [ ] Con la longitud máxima cambiada de forma temporal a 10 en el código, la partida termina al llegar a 10 segmentos, con los puntos de la última fruta sumados y la serpiente en verde. El cambio se deshace después.

Estilos:

- [ ] Tras cargar la página, el selector muestra "◀ PÍXEL ▶" con 8 frutas de ese estilo.
- [ ] `→` recorre Píxel, Plano, Realista y otra vez Píxel. `←` hace el recorrido contrario.
- [ ] La fruta del tablero cambia de aspecto al cambiar de estilo.
- [ ] Al empezar, el selector desaparece y `←` y `→` solo giran la serpiente.
- [ ] JUGAR DE NUEVO conserva el estilo. Recargar la página vuelve a Píxel.
- [ ] En los 3 estilos, cada fruta se ve completa, sin trozos de las vecinas, y no se deforma.
- [ ] Con la imagen bloqueada, el juego se puede jugar con círculos de color.
- [ ] El juego no escribe nada en `localStorage`.

Plataforma:

- [ ] Al entrar en `/games/serpentina/play` se ve SERPENTINA, sus controles y "PULSA ESPACIO PARA EMPEZAR", y la serpiente no se mueve.
- [ ] El HUD empieza con puntuación 0, nivel 01 y 3 vidas.
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, la serpiente sigue desde la misma celda y la fruta extra conserva su tiempo.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con la puntuación a 0, 3 vidas y 3 segmentos.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal, incluidas W, A, S, D y P, no afecta al juego.
- [ ] La imagen ocupa toda la CRT sin deformarse y se ve nítida con `devicePixelRatio` 2.
- [ ] Ningún texto visible usa el nombre comercial de otro juego.

Leaderboard y catálogo:

- [ ] Guardar una partida real, con permiso del usuario porque escribe en el ranking público, crea una fila en `scores` con `game_id = 'serpentina'` y la puntuación del modal.
- [ ] La siguiente visita a `/games/serpentina`, `/salon?juego=serpentina` y `/games` ya incluye esa marca.
- [ ] Tras JUGAR DE NUEVO, la siguiente partida se guarda como otra fila.
- [ ] La fila `serpentina` de `games` coincide con `GAMES`, y el archivo de migración tiene la versión aplicada.
- [ ] La portada muestra la serpiente por celdas y la fruta, sin deformarse, en `/games`, `/games/serpentina` y `/`.
- [ ] `/salon` sin parámetros sigue abriendo BLOQUE BUSTER.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores en `/games/serpentina/play`.
- [ ] `/games/rocas/play`, `/games/caida/play` y `/games/bloque-buster/play` funcionan igual que antes y no descargan el chunk ni la imagen de este motor.
- [ ] Ningún archivo de `games/serpentina/` declara `let` a nivel de módulo.

## Decisiones

Mecánicas:

- **Sí:** tablero de 20×15 con celdas de 40 px. Llena el canvas 4:3 sin laterales y las frutas se ven grandes.
- **No:** 32×24, con frutas pequeñas, ni 15×15, con menos espacio.
- **Sí:** los bordes se atraviesan. Decisión del usuario, aunque se propuso que chocar terminara la partida.
- **Sí:** fruta extra que caduca. Como dar vueltas esperando no tiene riesgo, obliga a arriesgar para puntuar más.
- **Sí:** nivel cada 5 frutas, con un mínimo de 60 ms por celda. Más rápido no sería jugable.
- **No:** subir la velocidad con cada fruta, ni nivel cada 10.
- **Sí:** puntos multiplicados por el nivel. Premian jugar a más velocidad y evitan empates.
- **No:** puntos fijos ni bono por rapidez.
- **Sí:** 3 vidas y velocidad inicial de 220 ms. Es un cambio hecho al terminar la implementación: el spec aprobado no tenía vidas y empezaba en 160 ms.
- **Sí:** reaparecer con la misma longitud. Volver a 3 segmentos convertiría un choque en una ventaja.
- **Sí:** terminar al llenar el tablero. No queda sitio para otra fruta.
- **No:** volver a 3 segmentos y seguir.

Controles:

- **Sí:** cola de 2 giros. Sin ella, un giro en U rápido pierde una pulsación.
- **No:** acelerar con `Espacio`. No daba puntos y complicaba el control.

Aspecto y sonido:

- **Sí:** los 3 estilos de la hoja, elegibles al iniciar. Lo pidió el usuario.
- **Sí:** elegir con `←` y `→` solo en `ready`. No añade teclas ni exige cambiar el Reproductor.
- **No:** cambiar de estilo con `K` durante la partida, como en CAÍDA.
- **No:** recordar el estilo en `localStorage`. Decisión del usuario, aunque se propuso guardarlo.
- **Sí:** las 22 frutas, incluidas verduras, seta y cacahuete. Dan variedad y todas valen lo mismo.
- **Sí:** serpiente por celdas en verde neón. Casa con la portada y con los sprites Píxel.
- **No:** cuerpo continuo con interpolación. Obligaba a resolver el cruce de bordes a medias.
- **Sí:** recortes propios en lugar de los del atlas. Sus nombres están mal y solo cubre una fila.
- **No:** sonido. La carpeta no trae audios.

Plataforma:

- **Sí:** reutilizar la entrada `serpentina` y corregir `long`. Hablaba de núcleos magenta y de acelerar con cada bocado.
- **Sí:** usar los sprites y anotar el riesgo de licencia. Decisión del usuario.
- **No:** crédito visible en el juego, ni dibujar las frutas por código.

## Riesgos

| Riesgo                                                                                   | Mitigación                                                                                                        |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Los sprites proceden de un juego de Google, según `sprites.js`, y no consta una licencia | El origen se cita en un comentario de `sprites.ts`. El usuario confirma las condiciones de uso antes de publicar. |
| El velo de la pantalla de inicio atenúa el selector                                      | Texto blanco de 24 px en negrita y frutas 1,5 veces mayores. La línea de controles, sin velo, explica las teclas. |
| A 60 ms por celda, un frame lento puede retrasar un avance                               | `dt` se limita a 0,05 s, así que nunca hay más de un avance por frame. El sobrante se conserva.                   |
| Con el tablero casi lleno, elegir celdas al azar hasta acertar puede tardar mucho        | Se elige directamente de la lista de celdas libres.                                                               |
| Una partida puede alargarse sin límite dando vueltas                                     | Se acepta. Esperar no da puntos.                                                                                  |

## Lo que **no** está en este spec

- Sonido.
- Controles táctiles y ratón.
- Aceleración voluntaria, obstáculos, muros y power-ups.
- Estilos para la serpiente y estilo guardado en el navegador.
- Cambios en el título o el texto corto del catálogo.
- Cambios en el contrato `GameEngine`, el Reproductor o las tablas.

Cada uno, si llega, va en su propio spec.
