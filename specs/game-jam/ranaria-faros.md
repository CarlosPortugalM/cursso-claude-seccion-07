# SPEC NN — RANARIA: autopista sin fin, variante Faros

> **Estado:** Borrador.
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-28
> **Objetivo:** Crear el motor de RANARIA, una rana que cruza de noche una autopista sin fin y puntúa más si salta a la luz de los faros, para jugarlo en `/games/ranaria/play` y competir en su ranking real.

## Por qué existe este spec

RANARIA ya está en el catálogo, pero no tiene motor: el Reproductor simula su puntuación y no la guarda. No hay código de partida. Las reglas se definen aquí desde cero, a partir de una idea: cruzar carriles calculando el momento, con cuatro teclas y reglas baratas.

En esta variante el camino no se acaba. Los carriles se generan sin fin y la noche sube desde abajo, así que no se puede esperar para siempre. Cada coche proyecta una luz por delante. Caer dentro de esa luz da más puntos, pero deja 0,35 s como máximo para salir de ahí.

La descripción larga del catálogo habla de un río, nenúfares y un tiempo límite que esta variante no tiene, así que se corrige.

El motor sigue el contrato de SPEC 05 y el ranking reutiliza el de SPEC 06. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

## Alcance

**Dentro:**

- Motor `ranaria` en `games/ranaria/`, registrado en `games/registry.ts`.
- Rana que salta de celda en celda con las 4 flechas, con una cola de 2 saltos.
- Dos tipos de carril: hierba, que es segura, y autopista, con coches en un solo sentido.
- Carriles generados sin fin, con un paso garantizado entre cada dos seguidos.
- Cámara que sube sola, cada vez más rápido, y alcanza a la rana que se queda atrás.
- 10 puntos por cada carril nuevo.
- Salto a los faros: de 10 a 50 puntos más, según la racha.
- Nivel nuevo cada 25 carriles: coches más rápidos, huecos más cortos y cámara más rápida.
- Sin vidas: un atropello o quedarse atrás termina la partida.
- Indicador de racha y rótulo con los puntos de cada salto a los faros.
- Paleta neón de la plataforma, con dibujo vectorial.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.
- Corrección del texto largo del catálogo, con su migración.

**Fuera de alcance (para specs futuros):**

- Río, troncos, nenúfares, trenes y cualquier otro tipo de carril.
- Vidas, reaparición, power-ups y objetos que recoger.
- Coches de varios tamaños.
- Animación del salto, partículas y sacudidas.
- Sonido.
- Controles táctiles, ratón y teclas alternativas a las flechas.
- Cambios en el título, el texto corto, la portada o la posición del catálogo.
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

## Reglas del juego

### Controles

| Tecla          | Acción                                               |
| -------------- | ---------------------------------------------------- |
| `Espacio`      | Empieza la partida. Durante el juego no hace nada.   |
| `↑`            | Salta al carril siguiente.                           |
| `↓`            | Vuelve al carril anterior.                           |
| `←` / `→`      | Saltan una celda a un lado, dentro del mismo carril. |
| `P` / `Escape` | Pausa y reanuda.                                     |

- Cada pulsación es un salto. Se ignora `event.repeat`: mantener la tecla no repite.
- Para qué sirve cada una: `↑` avanza y puntúa, `←` y `→` buscan el hueco del carril siguiente o huyen de un coche, y `↓` permite retirarse cuando el carril siguiente está tapado.
- En `ready`, `paused` y `over`, las flechas no mueven la rana.

Cola de saltos:

- Guarda 2 pulsaciones como máximo. Con la cola llena, las nuevas se descartan.
- Entre dos saltos pasan al menos 0,1 s. Una pulsación que llega antes espera en la cola.
- Cada frame ejecuta un salto como máximo.
- La cola se vacía al pausar, en `detach` y en `restart()`.

### Mundo y rana

- Las celdas miden 40×40 px: 20 columnas, de 0 a 19, y 15 carriles visibles.
- Los carriles se numeran desde 0 hacia arriba, sin límite. El carril `n` ocupa las alturas de `n × 40` a `(n + 1) × 40`.
- `cámara` es la altura del mundo, en px, que coincide con el borde inferior del canvas. La Y de pantalla del borde superior del carril `n` es `600 - ((n + 1) × 40 - cámara)`.
- La rana está siempre en el centro de una celda: X = `columna × 40 + 20`.
- El salto es instantáneo. La posición dibujada y la que choca son siempre la misma.
- La rana empieza en el carril 4 y la columna 9, con la cámara en 0.

Límites:

- **Lados:** la rana solo pisa las columnas de 3 a 16. Las 3 de cada lado son arcenes: por ahí se ven llegar los coches. Un salto hacia un arcén se descarta.
- **Abajo:** un salto `↓` a un carril que ya está entero fuera de la pantalla se descarta. La condición es `n × 40 <= cámara`, siendo `n` el carril actual.
- Un salto descartado gasta su pulsación, pero no inicia la espera de 0,1 s.

### Carriles

Los carriles 0 a 5 son hierba. Desde el 6 se repite este ciclo:

1. Un bloque de carriles de autopista seguidos. Su tamaño es `máximo - 1` o `máximo`, con la misma probabilidad, y `máximo = min(5, nivel + 1)`. El nivel es el del primer carril del bloque.
2. Un carril de hierba.

| Nivel     | Carriles de autopista por bloque |
| --------- | -------------------------------- |
| 1         | 1 o 2                            |
| 2         | 2 o 3                            |
| 3         | 3 o 4                            |
| 4 o mayor | 4 o 5                            |

El nivel de un carril es `floor(max(0, n - 4) / 25) + 1`. Se fija al crearlo, y no cambia aunque la rana suba de nivel.

Cada carril de autopista elige sus valores al azar una sola vez:

| Valor          | Fórmula                                                                             |
| -------------- | ----------------------------------------------------------------------------------- |
| Sentido        | Derecha o izquierda, con la misma probabilidad.                                     |
| Velocidad `v`  | `min(240, 90 + 15 × (nivel - 1)) × azar(0,8 a 1,2)` px/s.                           |
| Hueco          | `max(208, 328 - 12 × (nivel - 1)) + azar(0 a 80)` px entre un coche y el siguiente. |
| Separación `S` | `80 + hueco` px, de un coche al siguiente.                                          |
| Desplazamiento | `azar(0 a S)` px: borde izquierdo de uno de los coches.                             |

- Todos los coches miden 80 px de largo. En un mismo carril, todos llevan la misma velocidad y la misma separación.
- Los coches no son una lista. Sus bordes izquierdos son `desplazamiento + i × S`, para todo entero `i`. El carril entero se mueve cambiando un solo número, que se mantiene entre 0 y `S` con el módulo.
- Así los coches entran y salen de la pantalla sin aparecer de golpe.

Creación y retirada:

- Se crean carriles hasta cubrir la altura `cámara + 640`, un carril por encima de la pantalla.
- Se retiran los carriles con `(n + 1) × 40 <= cámara`, después de comprobar si la rana se ha quedado atrás.
- Los coches de todos los carriles creados se mueven, también los que aún no se ven.

### Choque y luz de los faros

El cuerpo de la rana mide 24 px de ancho a efectos de choque, centrado en su celda. Solo se comprueba el carril en el que está.

Con `r = (X de la rana - desplazamiento) mod S`, siempre positivo:

- **Atropello:** `r < 92` o `r > S - 12`. Son 104 px tapados por cada coche: 80 del coche y 24 de la rana.
- **Distancia al coche que llega:** `r - 92` si el carril va a la derecha, y `S - 12 - r` si va a la izquierda.
- **Luz de los faros:** ocupa `v × 0,35` px por delante de cada coche, de 25 a 101 px según la velocidad. La rana está en la luz si no hay atropello y la distancia es menor o igual que ese valor.

La luz se dibuja con su tamaño exacto. Lo que se ve es lo que puntúa: tocarla con el cuerpo de 24 px equivale a que el coche llegue en 0,35 s o menos.

Rozar el borde exacto de un coche no es un atropello.

### Cámara

En cada frame:

`cámara = max(cámara + empuje × dt, min(cámara + 400 × dt, carril × 40 - 280))`

- **Empuje:** `14 + 3 × (nivel - 1)` px/s, con el nivel del HUD y sin tope.
- **Seguimiento:** si la rana avanza deprisa, la cámara la sigue hasta dejarla 7 carriles por encima del borde inferior. Siempre quedan 7 carriles visibles por delante cuando la alcanza.
- La cámara nunca baja.
- **Quedarse atrás:** la partida termina cuando el carril de la rana queda entero fuera, es decir, con `(carril + 1) × 40 <= cámara`.

### Orden de cada actualización

Solo en la fase `playing`:

1. Se descuenta `dt` de la espera entre saltos y del rótulo.
2. Se mueven los coches de todos los carriles.
3. Si la espera ha terminado y hay saltos en la cola, se ejecuta uno.
4. Se comprueba el atropello en el carril de la rana. Si lo hay, la partida termina y el resto no se ejecuta.
5. Si el salto ha llevado a un carril nuevo, se suman sus puntos, se actualiza la racha y se recalcula el nivel.
6. Se mueve la cámara y se crean los carriles que falten.
7. Se comprueba si la rana se ha quedado atrás. Si no, se retiran los carriles que han salido.
8. Se emite el estado, si ha cambiado.

Este orden favorece al jugador. Un salto pulsado antes del frame del choque se ejecuta antes de comprobarlo, si la espera de 0,1 s ha terminado. El salto que acaba en atropello no puntúa.

### Puntuación, vidas y nivel

| Acción                                             | Puntos                     |
| -------------------------------------------------- | -------------------------- |
| Llegar a un carril nuevo, de hierba o de autopista | 10                         |
| Llegar a un carril de autopista nuevo en plena luz | 10 × racha más, de 10 a 50 |

- **Carril nuevo:** el que supera el carril más alto alcanzado en la partida. Cada carril puntúa una sola vez.
- **Racha:** empieza en 0 y llega hasta 5.
  - Entrar en un carril de autopista nuevo dentro de la luz la sube en 1. Después se suman los puntos con la racha ya subida.
  - Entrar en un carril de autopista nuevo fuera de la luz la pone a 0.
  - La hierba, los saltos laterales, retroceder y volver a un carril ya pisado no la cambian.
- **Ejemplo:** 5 carriles de autopista seguidos a la luz suman `5 × 10 + 10 + 20 + 30 + 40 + 50 = 200` puntos. Sin luz suman 50.
- La puntuación se detiene en `MAX_SCORE` (9.999.999).
- **Vidas:** sin vidas. El HUD no las muestra y el motor emite siempre `lives: 0`.
- **Nivel:** `floor((carril más alto - 4) / 25) + 1`, sin límite. El primer cambio llega en el carril 29, tras 25 carriles nuevos.
- **Fin de la partida:** la rana es atropellada, se queda atrás o se pulsa FIN.

No se puede puntuar sin riesgo:

- Ir y volver no suma, porque los carriles ya alcanzados no cuentan.
- Quedarse en la hierba no suma y acaba la partida: 14,3 s al empezar y 7,3 s en el nivel 11 con la rana en su punto más alto.
- Cada carril da 60 puntos como máximo.

**La decisión del jugador** es cuánto esperar. En una misma columna, la luz vuelve cada 4,5 a 5,4 s a la velocidad media del nivel 1, y la cámara pide un carril cada 2,9 s. En el nivel 11 son de 1,2 a 1,5 s frente a 0,9 s. Quien espera siempre la luz se queda atrás. Quien no la espera pierde la racha.

### Comprobaciones de que se puede jugar

| Nivel | Velocidad media | Rango     | Hueco mínimo | Empuje  | Tiempo por carril que da la cámara | Peor caso por carril |
| ----- | --------------- | --------- | ------------ | ------- | ---------------------------------- | -------------------- |
| 1     | 90 px/s         | 72 a 108  | 328 px       | 14 px/s | 2,86 s                             | 1,79 s               |
| 5     | 150 px/s        | 120 a 180 | 280 px       | 26 px/s | 1,54 s                             | 1,22 s               |
| 8     | 195 px/s        | 156 a 234 | 244 px       | 35 px/s | 1,14 s                             | 1,02 s               |
| 11    | 240 px/s        | 192 a 288 | 208 px       | 44 px/s | 0,91 s                             | 0,89 s               |

El peor caso es esperar desde la hierba, sin moverse de columna, a que pase el coche más lento del nivel: `104 / velocidad mínima`, más 0,25 s de reacción y 0,1 s entre saltos.

**Siempre hay paso.** En cualquier instante, y entre dos carriles de autopista seguidos cualesquiera, existe una columna libre en los dos:

1. El centro de la rana se mueve entre X = 140 y X = 660: 520 px.
2. Cada coche tapa 104 px y deja libres `hueco - 24` px, 184 como mínimo.
3. Si la zona contiene parte de dos coches, el hueco entre ellos está entero dentro y mide al menos 184 px. Si solo hay uno, uno de sus lados mide al menos `(520 - 104) / 2 = 208` px.
4. En esos 184 px, un coche del otro carril tapa como mucho 104. Quedan 80 px, repartidos en dos trozos como máximo, y uno mide al menos 40. Si dos coches lo recortan, el hueco entre ellos ya mide 184.
5. Las columnas están cada 40 px, así que en ese trozo cabe una.

**Da tiempo a reaccionar a la velocidad máxima, 288 px/s:**

- En la columna más cercana al borde, el coche se ve desde 128 px antes de tocar a la rana: 0,44 s.
- Con la rana quieta en una columna, un hueco dura al menos `184 / 288 = 0,64 s`. Reaccionar y saltar cuesta unos 0,35 s.
- La rana puede correr delante de un coche: `40 px / 0,1 s = 400` px/s, más que los 288.
- Saltar a la luz deja entre 0 y 0,35 s. Es un riesgo elegido: la segunda pulsación se puede dejar en la cola.

**Nada se atraviesa.** Un coche avanza 14,4 px como máximo por frame (`288 × 0,05`) y la rana, 40 px por salto lateral. Las dos medidas son menores que los 104 px que tapa un coche.

**La partida acaba.** Desde el nivel 11, los coches ya no cambian, pero la cámara sigue acelerando. La espera media de un carril en ese punto es `104² / (2 × 328 × 240) = 0,07 s`. Con la reacción y el salto son 0,42 s por carril, unos 95 px/s, que es el empuje del nivel 28. A partir de ahí hasta un jugador excelente pierde terreno. Llegar a él exige 675 carriles, entre 5 y 11 minutos.

### Constantes

| Constante                       | Valor                        |
| ------------------------------- | ---------------------------- |
| Mundo                           | 800×600                      |
| Celda                           | 40 px                        |
| Columnas de la rana             | de 3 a 16                    |
| Salida                          | carril 4, columna 9          |
| Último carril de hierba inicial | 5                            |
| Ancho de la rana al chocar      | 24 px                        |
| Largo del coche                 | 80 px                        |
| Espera entre saltos             | 0,1 s                        |
| Saltos en cola                  | 2                            |
| Luz de los faros                | 0,35 s de recorrido          |
| Carriles por nivel              | 25                           |
| Velocidad inicial               | 90 px/s                      |
| Aumento de velocidad por nivel  | 15 px/s                      |
| Velocidad media máxima          | 240 px/s                     |
| Variación de velocidad          | de 0,8 a 1,2                 |
| Hueco inicial                   | 328 px                       |
| Reducción del hueco por nivel   | 12 px                        |
| Hueco mínimo                    | 208 px                       |
| Hueco extra al azar             | de 0 a 80 px                 |
| Autopista máxima por bloque     | 5 carriles                   |
| Empuje inicial y por nivel      | 14 y 3 px/s                  |
| Seguimiento de la cámara        | 400 px/s, a 280 px de altura |
| Puntos por carril               | 10                           |
| Puntos por luz                  | 10 × racha                   |
| Racha máxima                    | 5                            |
| Duración del rótulo             | 0,6 s                        |

### Aspecto

| Elemento                     | Color                                |
| ---------------------------- | ------------------------------------ |
| Fondo y autopista            | `#0a0a0f` (`--bg`)                   |
| Hierba                       | verde `#00ff88` con opacidad 0,12    |
| Separación entre carriles    | `#8a8fb5` con opacidad 0,25          |
| Velo de los arcenes          | negro `#000` con opacidad 0,35       |
| Líneas de los arcenes        | cian `#00f5ff` con opacidad 0,3      |
| Coche hacia la derecha       | cian `#00f5ff`                       |
| Coche hacia la izquierda     | naranja `#ff7700`                    |
| Parabrisas y ojos de la rana | `#0a0a0f`                            |
| Luz de los faros             | amarillo `#f5ff00` con opacidad 0,22 |
| Rana                         | verde `#00ff88`                      |
| Rana atropellada             | magenta `#ff006e`                    |
| Franja de la noche           | magenta `#ff006e` con opacidad 0,25  |
| Racha y rótulo               | amarillo `#f5ff00`                   |

- **Rana:** cuadrado de 28×28 px centrado en su celda, con 2 ojos de 6×6 px en el lado superior. Es 4 px más ancho que su cuerpo de choque, a favor del jugador.
- **Coche:** rectángulo de 80×28 px centrado en la altura del carril. Lleva una franja vertical de 8 px, el parabrisas, a 16 px de su parte delantera.
- **Luz:** rectángulo de `v × 0,35` px de largo y 28 px de alto, pegado a la parte delantera del coche.
- **Separación entre carriles:** línea discontinua de 1 px, con trazos de 16 px y espacios de 24 px, solo entre dos carriles de autopista.
- **Arcenes:** de X = 0 a 120 y de X = 680 a 800, con una línea vertical de 2 px en su límite interior.
- **Franja de la noche:** los 40 px inferiores del canvas, encima de los carriles y debajo de los textos. No parpadea.
- **Glow:** `shadowBlur` de 8 px solo en la rana.
- **Racha:** "RACHA ×N" centrado en (400, 28), en `monospace` de 20 px y negrita. Solo se ve si la racha es 1 o mayor.
- **Rótulo:** `+N`, con los puntos de la luz, en `monospace` de 18 px y negrita, 30 px por encima del centro de la celda en la que cayó la rana. Se mueve con los carriles y dura 0,6 s. Uno nuevo sustituye al anterior.

Orden de dibujo: fondo, carriles, velo y líneas de los arcenes, luces, coches, rana, franja de la noche, rótulo y racha.

En `ready` se ven los carriles iniciales, con los coches quietos, y la rana en la salida. En `over` la imagen se queda congelada detrás del modal.

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
ranaria: {
  load: () => import("./ranaria/engine").then((m) => m.createRanariaEngine),
  meta: {
    controls: "FLECHAS SALTAR · CAE EN LA LUZ DE LOS FAROS PARA PUNTUAR MÁS",
    lives: null,
  },
},
```

En la entrada `ranaria` del catálogo solo cambia `long`:

```ts
long: "Salta de carril en carril por una autopista que no se acaba. Cae justo en la luz de los faros para encadenar más puntos. No te pares demasiado: la noche sube desde abajo.",
```

El texto corto, "Cruza la autopista de pixeles.", y la portada `cover-rana`, una rana entre franjas, siguen siendo ciertos y no cambian.

Estado del motor:

```ts
// games/ranaria/entities.ts
type Hop = "up" | "down" | "left" | "right";
type Frog = { lane: number; col: number };
type Lane =
  | { index: number; kind: "grass" }
  | {
      index: number;
      kind: "road";
      direction: 1 | -1;
      speed: number; // px/s
      spacing: number; // px entre los bordes izquierdos de dos coches
      offset: number; // de 0 a spacing
    };
type Label = { lane: number; col: number; points: number; timeLeft: number };
```

- Los carriles creados forman una lista ordenada por `index`.
- El generador guarda un solo número: los carriles de autopista que faltan en el bloque actual.
- El resto del estado son la cámara, el carril más alto, la racha, la cola, la espera entre saltos y si la rana fue atropellada.
- No hay estados internos distintos de las fases de `EnginePhase`.

Tiempo y pausa:

- Los coches, la cámara, la espera entre saltos y el rótulo avanzan con `dt` y solo en `playing`.
- Al pausar se vacía la cola. Los demás valores se conservan.
- Al reanudar, el primer `dt` es 0: ningún coche se mueve en ese frame.
- `restart()` vuelve a la salida, pone todo a cero y crea carriles nuevos.

## Archivos

Nuevos:

- `games/ranaria/constants.ts`: dimensiones, velocidades, puntos y `PALETTE`.
- `games/ranaria/entities.ts`: tipos y funciones puras de nivel, creación y avance de carriles, atropello, luz y cámara.
- `games/ranaria/engine.ts`: `createRanariaEngine: CreateEngine`.
- `supabase/migrations/<versión>_update_ranaria_texts.sql`. La versión la asigna Supabase al aplicarla.

Modificados:

- `games/registry.ts`: entrada `ranaria`.
- `lib/games.ts`: campo `long` de `ranaria`.

## Plan de implementación

Las pruebas se hacen con las variables públicas de Supabase vacías, como explica la guía de integración. Así ninguna partida a medias llega al ranking público.

1. Leer las dos guías citadas arriba y `games/serpentina/engine.ts`, que ya resuelve la cola de giros. Crear `constants.ts` con los valores de este spec. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. Crear `entities.ts` con los tipos, el nivel, el generador de carriles, el avance de los coches, el atropello, la luz y la cámara. Verificación: lint y tipos pasan, y la aplicación no cambia.
3. Crear `engine.ts` con el ciclo de vida, las fases, el escalado del canvas y el dibujo de los carriles, los arcenes, los coches quietos y la rana. Registrarlo en `games/registry.ts`. Verificación: en `/games/ranaria/play` se ve la autopista, y se puede empezar, pausar y terminar con FIN.
4. Añadir el movimiento de los coches, los saltos con su cola y sus límites, y el atropello. Verificación: la rana salta en los 4 sentidos, no entra en los arcenes y un coche abre el modal.
5. Añadir la cámara, la creación y retirada de carriles, la franja de la noche y el final por quedarse atrás. Verificación: se puede avanzar más de 30 carriles sin que falte ninguno, y quedarse quieto en la salida termina la partida a los 14,3 s.
6. Añadir los 10 puntos por carril nuevo y el nivel. Verificación: 25 carriles nuevos muestran nivel 02 en el HUD, y retroceder no suma.
7. Añadir la luz de los faros, la racha, su indicador y el rótulo. Verificación: el primer salto a la luz suma 20 puntos y muestra "+10" y "RACHA ×1".
8. Cambiar `long` en `lib/games.ts` y preparar la migración `update_ranaria_texts` con `update public.games set long = '…' where id = 'ranaria';` y el texto completo de este spec. Enseñar el SQL al usuario y esperar su confirmación antes de aplicarla. Guardar el archivo con la versión que asigne Supabase. Verificación: la fila coincide con `GAMES`.

## Criterios de aceptación

Rana y controles:

- [ ] `↑`, `↓`, `←` y `→` mueven la rana una celda por pulsación. Mantener una tecla no repite el salto.
- [ ] Pulsar `↑` dos veces muy seguidas avanza 2 carriles.
- [ ] La rana no pasa de las columnas 3 y 16. Pulsar hacia el arcén no hace nada.
- [ ] En la salida, `↓` lleva hasta el carril más bajo que se ve y no saca a la rana de la pantalla.
- [ ] `Espacio`, WASD y las demás teclas no hacen nada durante la partida.

Carriles y cámara:

- [ ] Los 6 primeros carriles son de hierba, y el séptimo, de autopista.
- [ ] En el nivel 1, cada bloque de autopista tiene 1 o 2 carriles y termina en un solo carril de hierba.
- [ ] En un mismo carril, todos los coches van en el mismo sentido, a la misma velocidad y con la misma separación.
- [ ] Los coches entran y salen por los bordes sin aparecer ni desaparecer de golpe.
- [ ] Al avanzar deprisa, la rana queda a 7 carriles del borde inferior y la autopista sigue apareciendo por arriba.
- [ ] Sin tocar nada tras empezar, la cámara alcanza a la rana y se abre el modal a los 14,3 s, con 1 décima de margen.
- [ ] Con la función de nivel cambiada de forma temporal para devolver siempre 11, se pueden cruzar 10 carriles seguidos. El cambio se deshace después.

Choque:

- [ ] Si un coche toca a la rana, esta se vuelve magenta y se abre el modal con la misma puntuación que el HUD.
- [ ] Saltar encima de un coche termina la partida y no suma los puntos de ese carril.
- [ ] En la hierba, la rana nunca es atropellada.

Puntos, racha y nivel:

- [ ] Llegar a un carril nuevo de hierba, o de autopista fuera de la luz, suma 10 puntos.
- [ ] El primer salto a la luz en un carril nuevo suma 20 puntos en total y muestra "+10" y "RACHA ×1".
- [ ] El segundo seguido suma 30 en total y muestra "+20" y "RACHA ×2".
- [ ] Desde el quinto salto seguido a la luz, cada uno suma 60 puntos en total y el indicador se queda en "RACHA ×5".
- [ ] Entrar en un carril de autopista nuevo fuera de la luz quita el indicador de racha. Pisar hierba lo conserva.
- [ ] Retroceder y volver a un carril ya alcanzado no suma puntos ni cambia la racha, tampoco dentro de la luz.
- [ ] Moverse a los lados no suma puntos.
- [ ] Tras 25 carriles nuevos, el HUD muestra nivel 02. Sin ningún salto a la luz, la puntuación es 250.

Plataforma:

- [ ] Al entrar en `/games/ranaria/play` se ve RANARIA, sus controles y "PULSA ESPACIO PARA EMPEZAR", y nada se mueve.
- [ ] El HUD empieza con puntuación 0, nivel 01 y sin el apartado "Vidas".
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, los coches, la cámara y la rana siguen desde el mismo punto.
- [ ] Una flecha pulsada en pausa no produce un salto al reanudar.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con todo a cero y carriles nuevos.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal no afecta al juego.
- [ ] La imagen ocupa toda la CRT sin deformarse y se ve nítida con `devicePixelRatio` 2.
- [ ] Ningún texto visible usa el nombre comercial de otro juego.

Leaderboard y catálogo:

- [ ] Guardar una partida real, con permiso del usuario porque escribe en el ranking público, crea una fila en `scores` con `game_id = 'ranaria'` y la puntuación del modal.
- [ ] La siguiente visita a `/games/ranaria`, `/salon?juego=ranaria` y `/games` ya incluye esa marca.
- [ ] Tras JUGAR DE NUEVO, la siguiente partida se guarda como otra fila.
- [ ] La fila `ranaria` de `games` coincide con `GAMES`, y el archivo de migración tiene la versión aplicada.
- [ ] `/salon` sin parámetros sigue abriendo BLOQUE BUSTER.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores en `/games/ranaria/play`.
- [ ] `/games/rocas/play`, `/games/caida/play`, `/games/bloque-buster/play` y `/games/serpentina/play` funcionan igual que antes y no descargan el chunk de este motor.
- [ ] Ningún archivo de `games/ranaria/` declara `let` a nivel de módulo.

## Decisiones

- **Sí:** definición rápida, sin aclaraciones detalladas. El spec nació en una game jam y sus reglas las fijó el diseñador; el usuario las revisa antes de aprobarlo.

Mecánicas:

- **Sí:** premiar el salto a la luz de los faros. Calcular el momento deja de ser solo sobrevivir y pasa a ser la forma de puntuar.
- **Sí:** medir la luz en tiempo y no en px. La ventana es de 0,35 s en todos los carriles, y su largo dibujado avisa de la velocidad del coche.
- **Sí:** racha con tope de 5, que se pierde al entrar sin luz. Obliga a elegir entre esperar el momento y huir de la cámara.
- **No:** racha sin tope. Una sola cadena larga decidiría el ranking.
- **Sí:** solo dos tipos de carril y un único coche de 80 px. Es lo mínimo que mantiene la decisión, y permite demostrar que siempre hay paso.
- **No:** río con troncos. Añade arrastre y otra forma de morir.
- **Sí:** coches calculados con un módulo en lugar de una lista. Mover un carril es cambiar un número, y el choque es una comparación.
- **Sí:** sin vidas. No hace falta reaparición, y empezar de nuevo cuesta un botón y una tecla.
- **No:** 3 vidas. Obligan a buscar una zona segura para reaparecer y a mover la cámara hacia atrás.
- **Sí:** puntos fijos, sin multiplicar por el nivel. Los niveles altos ya dan más ocasiones de saltar a la luz.
- **Sí:** cámara sin tope de velocidad. Acaba con cualquier partida sin acercar los coches hasta cerrar el paso.
- **No:** ventaja por ir por delante de la cámara. Seguir a la rana evita que salga por arriba.

Controles:

- **Sí:** solo las 4 flechas. Es una condición del usuario.
- **Sí:** cola de 2 saltos con 0,1 s entre ellos. Permite entrar en la luz y salir con dos pulsaciones rápidas.
- **No:** repetir el salto al mantener la tecla. Quita precisión.
- **Sí:** arcenes que la rana no pisa. Junto al borde, un coche a 288 px/s aparecería encima de la rana sin tiempo de verlo.

Aspecto y sonido:

- **Sí:** salto instantáneo, sin animación. Evita dudas sobre en qué carril está la rana al chocar.
- **Sí:** color del coche según su sentido. Se lee de un vistazo sin añadir nada.
- **No:** sonido. Es otra pieza que implementar y el juego se entiende sin él.

Plataforma:

- **Sí:** reutilizar la entrada `ranaria` y corregir solo `long`. Prometía río, nenúfares y tiempo límite.

Ideas descartadas:

- **No:** moscas repartidas por los carriles que suben un multiplicador. Añade una entidad, y el jugador mira a la mosca en lugar de calcular el tráfico.
- **No:** puntos que se acumulan en la autopista y se cobran al llegar a la hierba. Como siempre hay que llegar a la hierba para seguir, no había una decisión real.

## Riesgos

| Riesgo                                                                              | Mitigación                                                                                                         |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| El jugador cree que la luz es peligrosa y la evita                                  | La línea de controles lo explica, y el rótulo `+N` lo confirma en el primer salto. Evitarla también permite jugar. |
| Sin vidas, las primeras partidas pueden durar segundos                              | El nivel 1 tiene 1 o 2 carriles de autopista entre hierbas y deja 2,8 s libres como mínimo entre dos coches.       |
| En niveles altos la luz ocupa una parte mayor del hueco y se puede acertar por azar | Se acepta. Encadenar 5 al azar es muy improbable, y cualquier entrada fuera de la luz pone la racha a 0.           |
| Pausar permite estudiar el tráfico sin que avance la cámara                         | Se acepta. La cola se vacía al pausar, y la capa de pausa oscurece la imagen.                                      |
| Los valores de la cámara se han comprobado con cuentas, no jugando                  | Están en `constants.ts`. Si al probar el paso 7 no convencen, se ajustan ahí y en este spec.                       |

## Lo que **no** está en este spec

- Río, troncos, nenúfares, trenes y otros carriles.
- Vidas, power-ups, objetos que recoger y coches de varios tamaños.
- Animaciones, partículas y sacudidas.
- Sonido.
- Controles táctiles, ratón y teclas alternativas.
- Cambios en el título, el texto corto, la portada o la posición del catálogo.
- Cambios en el contrato `GameEngine`, el Reproductor o las tablas.

Cada uno, si llega, va en su propio spec.
