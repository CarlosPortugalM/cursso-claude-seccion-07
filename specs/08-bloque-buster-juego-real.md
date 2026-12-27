# SPEC 08 — BLOQUE BUSTER: rompebloques real con leaderboard

> **Estado:** Implementado.
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-27
> **Objetivo:** Portar a TypeScript el juego de `references/started-games/04-arkanoid/` como motor de BLOQUE BUSTER, para jugarlo en `/games/bloque-buster/play` y competir en su ranking real.

## Por qué existe este spec

BLOQUE BUSTER ya está en el catálogo, pero no tiene motor: el Reproductor simula su puntuación y no la guarda. El juego de partida es un único `game.js` con estado global, un canvas de 480×640, HUD y pantallas de fin propias, y una victoria tras el nivel 3. Hay que adaptarlo al canvas de 800×600, al HUD de React y a `<Activity>`, y darle una partida sin final fijo.

El motor sigue el contrato de SPEC 05 y el ranking reutiliza el de SPEC 06. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

Es el primer juego de la plataforma con ratón, imágenes y archivos de sonido. Sus normas están en este spec.

## Alcance

**Dentro:**

- Motor `bloque-buster` en `games/bloque-buster/`, registrado en `games/registry.ts`.
- Campo de 480×600 centrado en el canvas de 800×600.
- Paleta controlada con teclado y con ratón.
- Saque manual, con `Espacio` o clic.
- Rebote en la paleta con un ángulo de hasta 60°, según el punto de impacto.
- 3 patrones de bloques que se repiten sin fin: filas, pirámide invertida y ajedrez.
- Bloques grises que aguantan 2 golpes.
- Velocidad de la pelota: +10 % de la inicial por nivel, sin tope.
- 3 vidas, sin vidas extra.
- 10 puntos por bloque y 20 por bloque gris.
- Aviso de nivel completado, que espera una pulsación.
- Sprites del original, con su explosión de 4 frames y el crédito a su autor.
- Los 2 sonidos MP3 del original. `M` los silencia.
- Laterales con los bloques restantes y el estado del sonido.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.

**Fuera de alcance (para specs futuros):**

- Patrones de bloques nuevos.
- Power-ups, vidas extra, rachas y multiplicadores.
- Skin neón o selector de skins.
- Controles táctiles.
- Control de volumen y preferencia de sonido guardada.
- Cambios en los textos, la portada o la posición del catálogo.
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

## Reglas del juego

### Controles

| Entrada               | Acción                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Espacio`             | Empieza la partida. Durante el juego, saca la pelota o pasa al nivel siguiente. No se repite al mantenerla. |
| Clic izquierdo        | Sobre el canvas, saca la pelota o pasa al nivel siguiente. No empieza la partida.                           |
| `←` / `A` y `→` / `D` | Mueven la paleta a 480 px/s mientras se mantienen. Con los dos sentidos a la vez, la paleta no se mueve.    |
| Mover el ratón        | Sobre el canvas, lleva el centro de la paleta a la X del puntero, sin límite de velocidad.                  |
| `M`                   | Activa o silencia el sonido en `ready`, `playing` y `paused`. No se repite.                                 |
| `P` / `Escape`        | Pausa y reanuda.                                                                                            |

- Se comparan los códigos `KeyA`, `KeyD` y `KeyM`.
- El `Espacio` que empieza la partida no saca la pelota. Hace falta una segunda pulsación.
- Con la pelota en juego, `Espacio` y el clic no hacen nada.
- La X del ratón se convierte al mundo lógico: `(clientX - rect.left) × 800 / rect.width`.
- Cada movimiento del ratón se aplica una sola vez. Con el ratón quieto, el teclado sigue funcionando.
- La paleta nunca sale del campo, aunque el puntero esté en los laterales.
- El ratón se ignora fuera de `playing`, y también mientras se completa un nivel. La última posición pendiente se descarta al pausar y en `detach`.

### Pelota y paleta

- **Saque:** la pelota está pegada al centro de la paleta y se mueve con ella. Sale recta hacia arriba.
- **Velocidad:** `360 × (1 + 0,1 × (nivel - 1))` px/s, sin tope. Nivel 1: 360. Nivel 2: 396. Nivel 3: 432. Nivel 11: 720.
- **Paredes y techo:** la pelota rebota en los bordes izquierdo, derecho y superior del campo.
- **Paleta:** solo rebota si la pelota está bajando.
  - `golpe = (centro de la pelota - centro de la paleta) / (ancho de la paleta / 2)`, limitado entre -1 y 1.
  - `ángulo = golpe × 60°`, medido desde la vertical.
  - `vx = velocidad × sin(ángulo)` y `vy = -velocidad × cos(ángulo)`.
  - La pelota se recoloca justo encima de la paleta.
- **Caída:** la pelota se pierde cuando su borde superior pasa de Y = 600.

### Bloques

- La colisión usa los rectángulos de la pelota y del bloque. Se invierte el eje con menor solapamiento. Con solapamientos iguales, se invierte `vy`.
- El signo nuevo depende del lado por el que entra la pelota, así que nunca rebota hacia dentro del bloque.
- Cada paso de movimiento golpea un bloque como máximo. Se recorren en el orden en que se crearon: por filas, de izquierda a derecha.
- Un bloque de color se rompe con 1 golpe.
- Un bloque gris se rompe con 2. Tras el primero se dibuja con opacidad 0,5, y la pelota se saca del bloque para que el mismo contacto no cuente dos veces.

### Movimiento por pasos

La velocidad no tiene tope, así que el movimiento de cada frame se divide para que la pelota no atraviese nada:

- Pasos por frame: `max(1, ceil(velocidad × dt / 6))`. Cada paso avanza 6 px como máximo.
- En cada paso se comprueban, en este orden: paredes y techo, bloques, nivel completado, paleta y caída.
- Si se pierde la pelota o se completa el nivel, se descartan los pasos que queden.
- La paleta se mueve una vez por frame, antes que la pelota.

### Niveles

El patrón es `(nivel - 1) % 3`. El nivel 4 vuelve a las filas, el 5 a la pirámide y el 6 al ajedrez.

| Patrón             | Bloques | Forma                                                                                                                           | Puntos |
| ------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Filas              | 54      | 6 filas de 9.                                                                                                                   | 540    |
| Pirámide invertida | 25      | 5 filas centradas de 9, 7, 5, 3 y 1.                                                                                            | 250    |
| Ajedrez            | 54      | 6 filas de 9. Son grises los 27 bloques con `(fila + columna) % 2 = 0`, contando desde 0. Los demás llevan el color de su fila. | 810    |

Colores por fila, de arriba abajo: `red`, `yellow`, `cyan`, `magenta`, `hotpink` y `green`. La pirámide usa los 5 primeros.

Al romper el último bloque:

1. La paleta y la pelota se detienen hasta que termina la última explosión.
2. Aparece el aviso "NIVEL N COMPLETADO" y el juego espera.
3. `Espacio` o un clic cargan el nivel siguiente, con la pelota pegada a la paleta. El HUD cambia de nivel en este momento.
4. Otra pulsación saca la pelota.

La puntuación, las vidas y la posición de la paleta se conservan.

### Puntuación, vidas y nivel

| Acción                        | Puntos |
| ----------------------------- | ------ |
| Romper un bloque de color     | 10     |
| Romper un bloque gris         | 20     |
| Primer golpe a un bloque gris | 0      |

- Los puntos no dependen del nivel. Una vuelta completa de 3 niveles suma 1.600.
- La puntuación se detiene en `MAX_SCORE` (9.999.999).
- **Vidas:** 3. Se pierde una con cada caída de la pelota. Si quedan vidas, la pelota vuelve a la paleta y los bloques siguen como estaban.
- **Nivel:** sube 1 al completar un patrón, sin límite.
- **Fin de la partida:** se pierde la última vida, o se pulsa FIN. No hay pantalla de victoria.

### Constantes

No hay escala: el campo original, sin su franja de HUD de 40 px, mide 480×600. Las posiciones se convierten con `x + 160` e `y - 40`.

| Constante              | Valor                                          |
| ---------------------- | ---------------------------------------------- |
| Mundo                  | 800×600                                        |
| Campo                  | 480×600, de X = 160 a X = 640                  |
| Bloque                 | 48×24 px                                       |
| Primer bloque          | (184, 20)                                      |
| Paleta                 | 104×9 px, en Y = 560                           |
| X inicial de la paleta | 348 (borde izquierdo)                          |
| Velocidad de la paleta | 480 px/s con teclado                           |
| Pelota                 | 12×12 px                                       |
| Velocidad inicial      | 360 px/s                                       |
| Aumento por nivel      | 0,1                                            |
| Ángulo máximo          | 60°                                            |
| Avance máximo por paso | 6 px                                           |
| Explosión              | 0,15 s en total, 4 frames de la misma duración |
| Volumen de los sonidos | 0,5                                            |

### Aspecto

La paleta, la pelota, los bloques y las explosiones usan la hoja de sprites. Los recortes son los de `SPRITES` y `EXPLOSION_FRAMES` en `references/started-games/04-arkanoid/assets/spritesheet.js`. La explosión de un bloque gris usa los frames de `red`, como en el original.

| Elemento            | Color                   |
| ------------------- | ----------------------- |
| Fondo               | negro `#000`            |
| Borde del campo     | cian `#00f5ff`          |
| Etiquetas y crédito | `#8a8fb5` (`--ink-dim`) |
| Valores             | `#e6e9ff` (`--ink`)     |
| Aviso de nivel      | amarillo `#f5ff00`      |
| Velo del aviso      | negro con opacidad 0,7  |

- **Borde:** líneas de 2 px a la izquierda, a la derecha y arriba, dibujadas dentro del campo. Abajo no hay borde, porque por ahí cae la pelota.
- **Glow:** ninguno. Los sprites ya llevan su propio sombreado.
- **Textos:** fuente `monospace`, en mayúsculas.

Zonas del canvas:

- **Izquierda (x de 0 a 160):** "BLOQUES" con los que quedan por romper. Un gris dañado cuenta como 1.
- **Centro:** el campo. Al completar un nivel, el velo cubre solo el campo, con "NIVEL N COMPLETADO" y debajo "ESPACIO O CLIC PARA CONTINUAR".
- **Derecha (x de 640 a 800):** arriba, "SONIDO SÍ · M" o "SONIDO NO · M". Abajo, en pequeño, "SPRITES: PETRAHEIM".

Mientras la imagen no esté lista, o si falla, cada elemento se dibuja como un rectángulo plano y el juego se puede jugar igual:

| Elemento        | Color de respaldo |
| --------------- | ----------------- |
| `red`           | `#ff4d5e`         |
| `yellow`        | `#f5ff00`         |
| `cyan`          | `#00f5ff`         |
| `magenta`       | `#d040ff`         |
| `hotpink`       | `#ff7700`         |
| `green`         | `#00ff88`         |
| `gray`          | `#8a8fb5`         |
| Paleta y pelota | `#e6e9ff`         |

Sin imagen no se dibujan explosiones, pero su tiempo cuenta igual.

### Sonido

| Archivo           | Cuándo suena                                                        |
| ----------------- | ------------------------------------------------------------------- |
| `ball-bounce.mp3` | Rebote en paredes, techo y paleta, y primer golpe a un bloque gris. |
| `break-sound.mp3` | Rotura de un bloque.                                                |

- Los sonidos se pueden solapar.
- Sacar, perder una vida, completar un nivel y terminar la partida no suenan.

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
"bloque-buster": {
  load: () =>
    import("./bloque-buster/engine").then((m) => m.createBloqueBusterEngine),
  meta: {
    controls: "← → O RATÓN MOVER · ESPACIO O CLIC SACAR · M SONIDO",
    lives: 3,
  },
},
```

La entrada `bloque-buster` del catálogo no cambia. No hay migración.

Estado del motor:

```ts
// games/bloque-buster/entities.ts
type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";
type Block = { x: number; y: number; color: BlockColor; hits: number };
type Ball = { x: number; y: number; vx: number; vy: number };
type Explosion = { x: number; y: number; color: BlockColor; elapsed: number };
type Stage = "serve" | "rally" | "clearing" | "cleared";
```

- `x` e `y` son siempre la esquina superior izquierda, en coordenadas del mundo.
- Un bloque roto se quita de la lista.

Estados internos, todos dentro de la fase `playing`:

| Estado     | Qué pasa                                          | Sale con                                  |
| ---------- | ------------------------------------------------- | ----------------------------------------- |
| `serve`    | La paleta se mueve con la pelota pegada.          | `Espacio` o clic → `rally`                |
| `rally`    | La pelota está en juego.                          | Caída → `serve`. Sin bloques → `clearing` |
| `clearing` | Paleta y pelota quietas. Avanzan las explosiones. | Última explosión → `cleared`              |
| `cleared`  | Aviso de nivel completado. No avanza nada.        | `Espacio` o clic → `serve`                |

- Los únicos contadores son los de las explosiones. Avanzan con `dt` en `playing` y en `over`, y se detienen en `paused`.
- En `ready` se ven el primer nivel, la paleta y la pelota pegada.

Ratón:

- `mousemove` y `mousedown` se escuchan en el canvas que recibe `attach`, y `detach` los quita.
- `mousedown` solo atiende el botón principal y llama a `preventDefault`, para que un doble clic no seleccione texto.
- En `ready` y `paused`, la capa de React tapa el canvas y recibe los clics. El motor también los ignora en esas fases.

Imagen (`games/bloque-buster/sprites.ts`):

- Se carga la primera vez que se llama a `attach` y se conserva en la instancia del motor.
- Si termina de cargar con la partida en pausa, se fuerza un único dibujo.

Sonido (`games/bloque-buster/sound.ts`), con las mismas normas que CAÍDA:

- El `AudioContext` se crea la primera vez que la fase pasa a `playing`. Nunca se crea al cargar el módulo.
- Al crearlo se descargan y decodifican los 2 archivos. Los buffers decodificados se conservan para los contextos siguientes. Hasta que están listos, el juego sigue en silencio.
- Cada sonido usa un `AudioBufferSourceNode` nuevo, conectado a un nodo de ganancia general de 0,5. Silenciar pone la ganancia a 0, también para lo que esté sonando.
- `pause()` suspende el contexto y `resume()` lo reanuda. `detach()` lo cierra.
- Si Web Audio no existe, o un archivo falla, el juego sigue sin sonido y sin errores en consola lanzados por el motor.
- La elección de `M` vive en la instancia del motor. `restart()` la conserva y una recarga la pierde.
- En `paused`, pulsar `M` fuerza un único dibujo.

## Archivos

Nuevos:

- `games/bloque-buster/constants.ts`: dimensiones, velocidades, puntos, recortes de los sprites y `PALETTE`.
- `games/bloque-buster/entities.ts`: tipos y funciones puras de niveles, colisiones y rebote.
- `games/bloque-buster/sprites.ts`: carga de la imagen y dibujo, con su respaldo.
- `games/bloque-buster/sound.ts`: contexto de audio y reproducción.
- `games/bloque-buster/engine.ts`: `createBloqueBusterEngine: CreateEngine`.
- `public/games/bloque-buster/spritesheet-breakout.png`.
- `public/games/bloque-buster/ball-bounce.mp3`.
- `public/games/bloque-buster/break-sound.mp3`.

Los 3 archivos de `public/` son copias exactas de los de `references/started-games/04-arkanoid/assets/`.

Modificados:

- `games/registry.ts`: entrada `bloque-buster`.

## Plan de implementación

Las pruebas se hacen con las variables públicas de Supabase vacías, como explica la guía de integración. Así ninguna partida a medias llega al ranking público.

1. Leer las dos guías citadas arriba, `games/rocas/engine.ts` y `games/caida/sound.ts`. Crear `constants.ts` con los valores de este spec. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. Crear `entities.ts` con los tipos, los 3 patrones, la velocidad por nivel, la colisión con bloques y el rebote en la paleta. Verificación: lint y tipos pasan, y la aplicación no cambia.
3. Crear `engine.ts` con el ciclo de vida, las fases, el escalado del canvas y el dibujo del campo con los rectángulos de respaldo. Incluir la paleta con teclado y la pelota pegada a ella. Registrarlo en `games/registry.ts`. Verificación: en `/games/bloque-buster/play` se puede empezar, mover la paleta, pausar y terminar con FIN.
4. Añadir el saque con `Espacio`, el movimiento por pasos, las paredes, la paleta, la caída y las vidas. Verificación: perder 3 pelotas abre el modal.
5. Añadir la colisión con bloques, los grises, la puntuación y las explosiones como contador. Verificación: cada bloque de color suma 10 puntos y desaparece.
6. Añadir el nivel completado, el aviso, la repetición de patrones y la subida de velocidad. Verificación: al limpiar el nivel 1 aparece el aviso, y `Espacio` carga la pirámide con el HUD en nivel 02.
7. Añadir el ratón: movimiento, clic para sacar y clic para continuar. Verificación: la paleta sigue al puntero con la ventana en dos tamaños distintos.
8. Copiar la imagen a `public/games/bloque-buster/` y crear `sprites.ts`. Dibujar los sprites, las explosiones y el crédito. Verificación: se ven los sprites, y bloquear la imagen en las herramientas del navegador deja el juego jugable con rectángulos.
9. Copiar los MP3, crear `sound.ts` y conectar los sonidos y la tecla `M`. Dibujar los laterales "BLOQUES" y "SONIDO". Verificación: rebotar y romper suenan distinto, `M` silencia y salir a `/games` corta el sonido.

## Criterios de aceptación

Controles:

- [ ] `←`, `→`, `A` y `D` mueven la paleta, que se detiene en los bordes del campo.
- [ ] Mover el ratón sobre el canvas centra la paleta en el puntero. Con el ratón quieto, las flechas siguen funcionando.
- [ ] Con el puntero en un lateral del canvas, la paleta se queda en el borde del campo.
- [ ] El `Espacio` que empieza la partida deja la pelota pegada a la paleta. El segundo la saca recta hacia arriba.
- [ ] Un clic en el canvas saca la pelota. En la pantalla de inicio, un clic no empieza la partida.

Pelota, bloques y vidas:

- [ ] La pelota sale vertical si golpea el centro de la paleta, y a unos 60° de la vertical si golpea un extremo.
- [ ] Romper un bloque de color suma 10 puntos y "BLOQUES" baja en 1.
- [ ] Un bloque gris queda semitransparente con el primer golpe, sin sumar puntos. Con el segundo se rompe y suma 20.
- [ ] Perder la pelota resta una vida, conserva los bloques rotos y deja la pelota pegada a la paleta.
- [ ] Al perder la tercera vida se abre el modal con la misma puntuación que el HUD.

Niveles:

- [ ] El nivel 1 empieza con 54 bloques, el 2 con 25 y el 3 con 54, de los que 27 son grises.
- [ ] Limpiar el nivel 1 suma 540 puntos en total, y limpiar los 3 primeros, 1.600.
- [ ] Al romper el último bloque se ve su explosión y después "NIVEL 1 COMPLETADO". Nada avanza hasta pulsar `Espacio` o hacer clic.
- [ ] Tras continuar, el HUD muestra nivel 02, y la puntuación y las vidas no cambian.
- [ ] El nivel 4 repite el patrón de filas, con la pelota a 468 px/s.
- [ ] Con el nivel inicial cambiado de forma temporal a 30 en el código, la pelota no atraviesa bloques ni la paleta. El cambio se deshace después.

Aspecto y sonido:

- [ ] La paleta, la pelota y los bloques se dibujan con los sprites, y cada bloque roto muestra su explosión.
- [ ] El lateral derecho muestra "SPRITES: PETRAHEIM".
- [ ] Con la imagen bloqueada, el juego se puede jugar con rectángulos de color.
- [ ] Rebotar y romper suenan distinto.
- [ ] Con `M` deja de sonar y el lateral muestra "SONIDO NO · M", también si se pulsa en pausa.
- [ ] Tras silenciar y pulsar JUGAR DE NUEVO, el juego sigue silenciado.
- [ ] Pausar o navegar a `/games` corta el sonido.

Plataforma:

- [ ] Al entrar en `/games/bloque-buster/play` se ve BLOQUE BUSTER, sus controles y "PULSA ESPACIO PARA EMPEZAR", y nada se mueve.
- [ ] El HUD empieza con puntuación 0, nivel 01 y 3 vidas.
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, la pelota sigue desde el mismo punto, y la paleta no salta hasta que se mueve el ratón o se pulsa una tecla.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con todo a cero.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal, incluidas A, D, M y P, no afecta al juego.
- [ ] La imagen ocupa toda la CRT sin deformarse y se ve nítida con `devicePixelRatio` 2.
- [ ] Ningún texto visible usa el nombre comercial del juego original.

Leaderboard y catálogo:

- [ ] Guardar una partida real, con permiso del usuario porque escribe en el ranking público, crea una fila en `scores` con `game_id = 'bloque-buster'` y la puntuación del modal.
- [ ] La siguiente visita a `/games/bloque-buster`, `/salon?juego=bloque-buster` y `/games` ya incluye esa marca.
- [ ] Tras JUGAR DE NUEVO, la siguiente partida se guarda como otra fila.
- [ ] `/salon` sin parámetros abre BLOQUE BUSTER.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores en `/games/bloque-buster/play`.
- [ ] `/games/rocas/play` y `/games/caida/play` funcionan igual que antes y no descargan el chunk, la imagen ni los sonidos de este motor.
- [ ] Ningún archivo de `games/bloque-buster/` declara `let` a nivel de módulo.

## Decisiones

Mecánicas:

- **Sí:** campo de 480×600 centrado. Conserva las medidas y velocidades del original sin convertirlas.
- **No:** campo de 800×600. Obligaba a rediseñar los niveles con 15 columnas.
- **Sí:** repetir los 3 patrones. En la plataforma no hay victoria, y así el ranking no tiene techo.
- **No:** terminar tras el nivel 3. Todas las partidas perfectas empatarían.
- **No:** 3 patrones nuevos. Es trabajo de diseño que puede ir en otro spec.
- **Sí:** +10 % por nivel sin tope. Decisión del usuario, aunque se propuso un tope de 720 px/s. La velocidad creciente acaba con cualquier partida.
- **Sí:** puntos fijos de 10 y 20, como el original. Decisión del usuario, aunque se propuso multiplicarlos por el nivel.
- **No:** racha de bloques sin tocar la paleta. No está en el original.
- **Sí:** 3 vidas sin extras, como el original y como ROCAS.
- **Sí:** movimiento en pasos de 6 px. El original mueve la pelota una vez por frame, y sin tope de velocidad acabaría atravesando bloques.

Controles:

- **Sí:** teclado y ratón. Decisión del usuario, aunque se propuso solo teclado: el ratón mueve la paleta al instante y da ventaja en el ranking.
- **Sí:** escuchar el ratón en el canvas que recibe `attach`. No exige cambiar `GameEngine` ni el Reproductor.
- **No:** empezar la partida con un clic. La capa de inicio es de React y pide `Espacio`.
- **Sí:** aviso de nivel completado con pulsación, y otra para sacar, como el original.
- **No:** pasar de nivel o sacar de forma automática.

Aspecto y sonido:

- **Sí:** sprites del original. Decisión del usuario, aunque se propuso dibujo neón como en ROCAS y CAÍDA.
- **Sí:** crédito visible a Petraheim en el lateral. La propia hoja de sprites lo pide.
- **No:** crédito en la página About o solo en el repositorio.
- **Sí:** rectángulos de respaldo. Un fallo de red no debe impedir jugar.
- **Sí:** los 2 MP3 del original, con `M` para silenciar. Decisión del usuario, aunque se propusieron tonos sintetizados.
- **Sí:** reproducirlos con Web Audio en lugar de clonar elementos `Audio`. Permite cortar el sonido al pausar, como en CAÍDA.
- **No:** compartir el módulo de sonido con CAÍDA. Uno sintetiza tonos y el otro reproduce archivos.
- **Sí:** bloques restantes y sonido en los laterales. El HUD no da esa información.

Plataforma:

- **Sí:** reutilizar la entrada `bloque-buster` sin tocar sus textos. No prometen una mecánica concreta, y se evita una migración.

## Riesgos

| Riesgo                                                                                           | Mitigación                                                                                                     |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| La velocidad sin tope hace que la pelota atraviese bloques o la paleta                           | Pasos de 6 px como máximo, menos que el grosor de cualquier objeto. Hay criterio de aceptación en el nivel 30. |
| El ratón da ventaja sobre el teclado en el mismo ranking                                         | Se acepta. Los dos controles están disponibles para todos.                                                     |
| Una partida puede quedarse esperando el saque sin límite de tiempo                               | Se acepta. Esperar no da puntos.                                                                               |
| La escala de puntos es baja y el juego apenas aparecerá en "TOP JUGADORES · HOY" frente a CAÍDA  | Se acepta. Es un límite conocido de SPEC 06 y no afecta al ranking propio.                                     |
| La hoja de sprites pide crédito, pero en la carpeta no consta una licencia                       | Se incluye el crédito. El usuario confirma las condiciones de uso antes de publicar.                           |
| `/salon` cambia su juego por defecto de CAÍDA a BLOQUE BUSTER, porque es el primero del catálogo | Es la regla de SPEC 06. Al principio el ranking estará vacío y mostrará "SÉ EL PRIMERO EN PUNTUAR".            |

## Lo que **no** está en este spec

- Patrones nuevos, power-ups, vidas extra y rachas.
- Skins y aspecto neón.
- Controles táctiles.
- Volumen y preferencia de sonido guardada.
- Cambios en los textos o la portada del catálogo.
- Cambios en el contrato `GameEngine`, el Reproductor o las tablas.

Cada uno, si llega, va en su propio spec.
