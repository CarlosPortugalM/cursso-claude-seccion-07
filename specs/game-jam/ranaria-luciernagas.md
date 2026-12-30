# SPEC NN — RANARIA: luciérnagas de ida y vuelta, con leaderboard

> **Estado:** Borrador.
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-28
> **Objetivo:** Crear el motor de RANARIA, donde una rana cruza carriles de coches para traer luciérnagas a su charca, para jugarlo en `/games/ranaria/play` y competir en su ranking real.

## Por qué existe este spec

RANARIA ya está en el catálogo, pero no tiene motor: el Reproductor simula su puntuación y no la guarda. No hay código de partida, así que las reglas se definen aquí desde cero.

Cruzar es solo la mitad del juego. La rana llega a la otra orilla, se llena la boca de luciérnagas y tiene que volver. Cada luciérnaga vale más que la anterior, pero hace más lentos los saltos. Además, la carga se apaga a los pocos segundos.

El texto largo del catálogo habla de troncos, nenúfares y un río que esta versión no tiene. Se corrige.

El motor sigue el contrato de SPEC 05 y el ranking reutiliza el de SPEC 06. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

## Alcance

**Dentro:**

- Motor `ranaria` en `games/ranaria/`, registrado en `games/registry.ts`.
- Pantalla fija con 6 carriles en 3 parejas, 2 medianas, una orilla y una charca.
- 13 coches de velocidad constante por carril, que dan la vuelta al salir.
- Rana que salta de celda en celda con las cuatro flechas.
- 5 luciérnagas en la orilla, que se recogen al pisarlas.
- Carga que frena los saltos: de 0,12 s a 0,32 s entre uno y otro.
- Carga que se apaga: 22 s en el nivel 1 y 16 s desde el nivel 9.
- Cobro al volver a la charca: 20, 50, 90, 140 o 200 puntos, por el nivel.
- Nivel nuevo cada 2 entregas, con coches hasta 1,8 veces más rápidos.
- 3 vidas. Un atropello quita una y toda la carga.
- Panel superior con la carga, su valor y su tiempo.
- Dibujo vectorial con la paleta neón de la plataforma.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.
- Corrección del texto largo del catálogo, con su migración.

**Fuera de alcance (para specs futuros):**

- Río, troncos, nenúfares y tiempo límite de partida.
- Carriles generados y cámara móvil.
- Otros enemigos, power-ups y vidas extra.
- Animación del salto y orientación de la rana.
- Sonido.
- Controles táctiles.
- Cambios en el título, el texto corto, la portada o la posición del catálogo.
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

## Reglas del juego

### Controles

| Tecla          | Acción                                             |
| -------------- | -------------------------------------------------- |
| `Espacio`      | Empieza la partida. Durante el juego no hace nada. |
| `↑`            | Salta una fila hacia la orilla.                    |
| `↓`            | Salta una fila hacia la charca.                    |
| `←` / `→`      | Salta una columna a ese lado.                      |
| `P` / `Escape` | Pausa y reanuda.                                   |

- No hay más teclas ni alias.
- Cada pulsación es un salto. Se ignora `event.repeat`, así que mantener una flecha no repite.
- El motor guarda un solo salto pendiente. Una flecha nueva sustituye a la anterior.
- El salto pendiente se ejecuta en cuanto termina la espera entre saltos.
- El salto pendiente se borra al ejecutarse, al ser atropellada, al pausar, en `detach`, en `end()` y en `restart()`.
- Las flechas se ignoran fuera de `playing` y mientras la rana está atropellada.

Las cuatro son necesarias: `↑` para ir, `↓` para volver, y `←` y `→` para recorrer las luciérnagas y esquivar.

### Tablero

El mundo es una rejilla de 16 columnas y 12 filas con celdas de 50 px. Se numeran desde 0. El centro de una celda es `(25 + 50 × columna, 25 + 50 × fila)`.

| Fila  | Y         | Zona             | Segura |
| ----- | --------- | ---------------- | ------ |
| 0     | 0 a 50    | Panel            | —      |
| 1     | 50 a 100  | Orilla           | Sí     |
| 2 y 3 | 100 a 200 | Carriles 6 y 5   | No     |
| 4     | 200 a 250 | Mediana          | Sí     |
| 5 y 6 | 250 a 350 | Carriles 4 y 3   | No     |
| 7     | 350 a 400 | Mediana          | Sí     |
| 8 y 9 | 400 a 500 | Carriles 2 y 1   | No     |
| 10    | 500 a 550 | Charca           | Sí     |
| 11    | 550 a 600 | Charca, decorado | —      |

- La rana se mueve por las filas 1 a 10 y las columnas 1 a 14.
- Un salto fuera de esos límites se descarta. No mueve la rana ni gasta espera.
- Las columnas 0 y 15 quedan libres para ver llegar los coches. En la columna del borde, un coche a 270 px/s tarda 0,23 s en alcanzar a la rana desde que asoma. En la siguiente, 0,41 s.
- La rana empieza y reaparece en la columna 8, fila 10.

### Carriles

Es la tabla completa. La velocidad es la del nivel 1.

| Carril | Fila | Y del centro | Dirección | Velocidad | Largo del coche | Coches | Separación entre inicios | Hueco libre | X inicial del primero |
| ------ | ---- | ------------ | --------- | --------- | --------------- | ------ | ------------------------ | ----------- | --------------------- |
| 1      | 9    | 475          | →         | 90 px/s   | 60 px           | 3      | 1000/3 px                | 273 px      | -200                  |
| 2      | 8    | 425          | ←         | 120 px/s  | 100 px          | 2      | 500 px                   | 400 px      | 50                    |
| 3      | 6    | 325          | →         | 110 px/s  | 130 px          | 2      | 500 px                   | 370 px      | -100                  |
| 4      | 5    | 275          | ←         | 130 px/s  | 60 px           | 2      | 500 px                   | 440 px      | 150                   |
| 5      | 3    | 175          | →         | 130 px/s  | 100 px          | 2      | 500 px                   | 400 px      | 0                     |
| 6      | 2    | 125          | ←         | 150 px/s  | 60 px           | 2      | 500 px                   | 440 px      | 200                   |

- La X es la del borde izquierdo del coche. Los demás coches de cada carril se colocan sumando la separación.
- Todos los coches miden 34 px de alto, centrados en su carril.
- **Vuelta:** cada carril es un bucle de 1000 px, de X = -200 a X = 800. Hacia la derecha, un coche que llega a `x >= 800` resta 1000. Hacia la izquierda, uno con `x < -200` suma 1000. En los dos casos el coche está fuera de la vista.
- El sobrante se conserva al dar la vuelta, así que la separación nunca cambia.
- No hay azar. La posición de los coches depende solo del tiempo jugado y del nivel.

### Salto y espera

- El salto es instantáneo: la rana pasa a la celda vecina en un solo frame. No hay posiciones intermedias.
- Tras cada salto hay una espera antes del siguiente: `0,12 + 0,04 × carga` segundos.
- La carga de la fórmula es la que queda después de recoger o entregar en ese salto.

| Carga       | 0    | 1    | 2    | 3    | 4    | 5    |
| ----------- | ---- | ---- | ---- | ---- | ---- | ---- |
| Espera en s | 0,12 | 0,16 | 0,20 | 0,24 | 0,28 | 0,32 |

Si la carga se apaga durante una espera, esa espera no cambia. La siguiente ya usa carga 0.

### Luciérnagas y carga

- Hay 5 luciérnagas en la fila 1, en las columnas 2, 5, 8, 11 y 14.
- La rana recoge una al caer en su celda. La carga máxima es 5.
- Una luciérnaga recogida desaparece de la orilla. No vuelve hasta que la carga queda a 0.
- **Regla única de reposición:** cuando la carga pasa a 0, por entrega, apagado o atropello, las 5 vuelven a su sitio.
- No se puede soltar una luciérnaga por voluntad propia.

Tiempo de la carga:

- Empieza al recoger la primera luciérnaga. Recoger otras no lo reinicia.
- Dura `max(16, 22 - 0,75 × (nivel - 1))` segundos.
- Si llega a 0, las luciérnagas se apagan y la carga queda a 0. La rana sigue donde está y no pierde vida.

### Puntuación, vidas y nivel

Se cobra al caer en la fila 10 con carga, en cualquier columna. Los puntos son `10 × carga × (carga + 3) / 2 × nivel`.

| Carga entregada | Puntos en el nivel 1 | Puntos en el nivel 2 | Puntos en el nivel 9 |
| --------------- | -------------------- | -------------------- | -------------------- |
| 1               | 20                   | 40                   | 180                  |
| 2               | 50                   | 100                  | 450                  |
| 3               | 90                   | 180                  | 810                  |
| 4               | 140                  | 280                  | 1260                 |
| 5               | 200                  | 400                  | 1800                 |

- Se usa el nivel anterior a la entrega. Recoger, avanzar y esperar no dan puntos.
- La puntuación se detiene en `MAX_SCORE` (9.999.999).
- **Nivel:** `floor(entregas / 2) + 1`, sin límite. Cuentan las entregas, no las luciérnagas: un viaje con 1 acerca la dificultad igual que uno con 5.
- **Velocidad de los coches:** la de la tabla por `min(1,8, 1 + 0,1 × (nivel - 1))`. Desde el nivel 9 no sube más.
- El nivel solo cambia en la charca, así que ningún coche acelera con la rana en un carril.
- **Vidas:** 3, sin vidas extra. Cada atropello quita una.
- **Fin de la partida:** se pierde la última vida o se pulsa FIN. La carga sin entregar no se cobra.

| Nivel           | 1    | 2     | 3    | 4     | 5   | 6     | 7    | 8     | 9 o más |
| --------------- | ---- | ----- | ---- | ----- | --- | ----- | ---- | ----- | ------- |
| Factor          | 1,0  | 1,1   | 1,2  | 1,3   | 1,4 | 1,5   | 1,6  | 1,7   | 1,8     |
| Tiempo de carga | 22 s | 21,25 | 20,5 | 19,75 | 19  | 18,25 | 17,5 | 16,75 | 16 s    |

### Colisiones y atropello

- La caja de la rana mide 28 px de ancho, centrada en su columna: de `cx - 14` a `cx + 14`.
- Solo se compara con los coches de su misma fila. No hace falta comparar la Y.
- Hay choque si `coche.x < cx + 14` y `coche.x + largo > cx - 14`. Tocarse justo en el borde no cuenta.
- El dibujo de la rana mide 36 px de ancho, así que la caja perdona 4 px por lado.
- En un frame de 0,05 s, el coche más rápido avanza 13,5 px. Es menos que la caja, así que ninguno la atraviesa.

Al ser atropellada con vidas restantes:

1. Se resta una vida, la carga pasa a 0 y las luciérnagas vuelven a la orilla.
2. La rana se queda magenta en su celda 0,8 s. Los coches siguen y no la vuelven a golpear.
3. Reaparece en la columna 8, fila 10, con espera 0.

Los puntos, el nivel y las entregas se conservan. La charca es segura, así que no hace falta invulnerabilidad.

En la última vida, la partida termina en el mismo frame. La rana queda magenta y los coches se detienen.

### Orden de cada actualización

Solo en `playing`, con `dt` limitado a 0,05 s:

1. Mover todos los coches.
2. Si la rana está atropellada, descontar su contador de 0,8 s. Si llega a 0, reaparece. En los dos casos se termina aquí la actualización de la rana.
3. Descontar la espera entre saltos, sin bajar de 0.
4. Si la espera es 0 y hay un salto pendiente válido, mover la rana. Si no es válido, borrarlo.
5. Comprobar el choque en la fila actual. Si lo hay, aplicar el atropello y terminar.
6. Si la rana ha saltado, recoger la luciérnaga de su celda o entregar la carga en la fila 10. Después, fijar la nueva espera.
7. Si hay carga, descontar su tiempo. Si llega a 0, apagarla.

Al final se avisa del cambio de estado si ha cambiado puntuación, vidas, nivel o fase.

Consecuencias del orden:

- El salto va antes que el choque. Quien salta en el mismo frame en que llega el coche se salva.
- El choque se mide contra la posición dibujada de los coches en ese mismo frame.
- La entrega va antes que el tiempo. Llegar a la charca en el último frame cobra.

### Comprobación de que siempre se puede cruzar

Valores en el nivel 9 o superior, con el factor 1,8. Es el peor caso. Al bajar de nivel, los huecos en segundos solo crecen.

- **Peligro:** segundos en que un coche ocupa una columna, `(largo + 28) / velocidad`.
- **Ventana:** segundos libres entre dos coches, `(separación - largo - 28) / velocidad`.

| Carril | Velocidad | Peligro | Ventana | Ciclo   |
| ------ | --------- | ------- | ------- | ------- |
| 1      | 162 px/s  | 0,543 s | 1,514 s | 2,058 s |
| 2      | 216 px/s  | 0,593 s | 1,722 s | 2,315 s |
| 3      | 198 px/s  | 0,798 s | 1,727 s | 2,525 s |
| 4      | 234 px/s  | 0,376 s | 1,761 s | 2,137 s |
| 5      | 234 px/s  | 0,547 s | 1,590 s | 2,137 s |
| 6      | 270 px/s  | 0,326 s | 1,526 s | 1,852 s |

Cada pareja está entre dos zonas seguras. La rana entra en el primer carril, A, cuando empieza su ventana. Debe esperar `h` antes de poder saltar al segundo, B, y necesita otros `h` libres en B. El peor momento de B la retrasa `peligro de B + h`. Por tanto, siempre hay paso si:

`ventana de A >= peligro de B + 2h`

Con carga 5, `h` es 0,32 s y `2h` es 0,64 s:

| Pareja y sentido | Ventana de A | Peligro de B + 2h | Margen para reaccionar |
| ---------------- | ------------ | ----------------- | ---------------------- |
| 1 → 2, subiendo  | 1,514 s      | 1,233 s           | 0,281 s                |
| 2 → 1, bajando   | 1,722 s      | 1,183 s           | 0,539 s                |
| 3 → 4, subiendo  | 1,727 s      | 1,016 s           | 0,711 s                |
| 4 → 3, bajando   | 1,761 s      | 1,438 s           | 0,323 s                |
| 5 → 6, subiendo  | 1,590 s      | 0,966 s           | 0,624 s                |
| 6 → 5, bajando   | 1,526 s      | 1,187 s           | 0,339 s                |

El margen es positivo en los 6 casos, sin usar `←` ni `→`. Los coches se ven venir, así que el jugador anticipa y no solo reacciona. Lo normal es subir sin carga: con `h` de 0,12 s, el margen de 1 → 2 pasa a 0,681 s.

También da tiempo con la carga máxima. En el nivel 9, el peor caso con las 5 es:

| Tramo                                                  | Tiempo  |
| ------------------------------------------------------ | ------- |
| Ir de la columna 2 a la 14 recogiendo las 5: 12 saltos | 2,64 s  |
| Pareja 6 → 5                                           | 3,68 s  |
| Pareja 4 → 3                                           | 4,22 s  |
| Pareja 2 → 1                                           | 4,14 s  |
| Total                                                  | 14,68 s |

- Recoger cuesta `3 × (0,16 + 0,20 + 0,24 + 0,28)`. El orden bueno es entrar por un extremo, no por el centro.
- Cada pareja cuesta como mucho `ciclo de A + peligro de B + 4h`: esperar la ventana, el retraso de B y los saltos.
- Quedan 1,32 s de los 16 s. En el nivel 1, el mismo cálculo da 21,2 s de los 22 s.
- En general, el peor caso es `14,75 / factor + 6,48` s. Queda por debajo del tiempo de carga en los 9 niveles.

### Sin puntos gratis

- La única fuente de puntos es entregar. Cada entrega exige cruzar los 6 carriles dos veces.
- No se puede entregar dos veces la misma carga: las luciérnagas solo están en la orilla.
- **Esperar con carga** tiene castigo: se apaga, también en las medianas y en la orilla.
- **Esperar sin carga** no lo necesita: no da puntos, no baja la dificultad y el ranking no mide el tiempo.
- **Entregar siempre 1** es la opción prudente, pero vale 10 veces menos que entregar 5 y sube el nivel igual de rápido.

### Constantes

| Constante                        | Valor                     |
| -------------------------------- | ------------------------- |
| Mundo                            | 800×600                   |
| Celda                            | 50 px                     |
| Columnas y filas de la rana      | 1 a 14 y 1 a 10           |
| Salida                           | Columna 8, fila 10        |
| Bucle de los carriles            | 1000 px, desde X = -200   |
| Alto del coche                   | 34 px                     |
| Ancho de la caja de la rana      | 28 px                     |
| Espera entre saltos              | 0,12 s + 0,04 s por carga |
| Columnas de las luciérnagas      | 2, 5, 8, 11 y 14          |
| Tiempo de carga inicial y mínimo | 22 s y 16 s               |
| Reducción del tiempo por nivel   | 0,75 s                    |
| Entregas por nivel               | 2                         |
| Aumento de velocidad por nivel   | 0,1                       |
| Factor máximo de velocidad       | 1,8                       |
| Vidas                            | 3                         |
| Pausa por atropello              | 0,8 s                     |
| Duración del aviso del panel     | 1 s                       |

### Aspecto

| Elemento                      | Color                             |
| ----------------------------- | --------------------------------- |
| Fondo y panel                 | `#0a0a0f` (`--bg`)                |
| Carriles                      | `#15151f` (`--bg-3`)              |
| Línea entre carriles          | `#4a4f70` (`--ink-faint`)         |
| Orilla y medianas             | verde `#00ff88` con opacidad 0,10 |
| Charca                        | cian `#00f5ff` con opacidad 0,15  |
| Rana                          | verde `#00ff88`                   |
| Ojos de la rana               | `#0a0a0f`                         |
| Rana atropellada              | magenta `#ff006e`                 |
| Luciérnagas, carga y su valor | amarillo `#f5ff00`                |
| Coches de 60 px               | cian `#00f5ff`                    |
| Coches de 100 px              | naranja `#ff7700`                 |
| Coches de 130 px              | violeta `#d040ff`                 |
| Faros                         | `#e6e9ff` (`--ink`)               |
| Etiquetas del panel           | `#8a8fb5` (`--ink-dim`)           |
| Tiempo de carga, últimos 5 s  | magenta `#ff006e`                 |

- **Línea entre carriles:** discontinua, de 2 px, con trazos y huecos de 20 px, en Y = 150, 300 y 450.
- **Coches:** rectángulo relleno del color con opacidad 0,25 y borde de 2 px. Los faros son 2 cuadrados de 6×6 px en el extremo hacia el que avanza.
- **Rana:** rectángulo de 36×28 px centrado en la celda, con 2 ojos de 6×6 px arriba. Siempre mira hacia arriba.
- **Carga sobre la rana:** un punto de 3 px de radio por luciérnaga, en `(cx + (i - 2) × 6, cy + 5)`, con `i` de 0 a 4.
- **Luciérnaga:** círculo de 7 px de radio, en el centro de su celda.
- **Glow:** `shadowBlur` de 8 px en la rana y las luciérnagas. Los coches no llevan.
- **Orden de dibujo:** zonas, líneas, luciérnagas, coches, rana y panel.

Panel, en la fila 0, con fuente `monospace` de 16 px, centrada en Y = 25:

- **Izquierda, desde X = 20:** "CARGA" y 5 círculos de 6 px de radio. Los recogidos van rellenos y los demás, solo con borde.
- **Centro, en X = 400:** "VALE N", con los puntos que daría entregar ahora, nivel incluido. Sin carga, "VALE 0".
- **Derecha:** una barra de 200×12 px desde X = 580, proporcional al tiempo de carga. Sin carga, solo su borde.
- **Avisos:** sustituyen al texto central durante 1 s. Son "+N" al entregar y "SE HAN APAGADO" al agotarse el tiempo. Un aviso nuevo sustituye al anterior.

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
ranaria: {
  load: () => import("./ranaria/engine").then((m) => m.createRanariaEngine),
  meta: {
    controls: "← ↑ ↓ → SALTAR · TRAE LUCIÉRNAGAS A LA CHARCA",
    lives: 3,
  },
},
```

En la entrada `ranaria` del catálogo solo cambia `long`:

```ts
long: "Cruza los carriles de coches hasta la otra orilla y llénate la boca de luciérnagas. Cuantas más cargues, más valen y más despacio saltas. Vuelve a tu charca antes de que se apaguen.",
```

El texto corto, "Cruza la autopista de pixeles.", sigue siendo cierto. La portada `cover-rana` muestra franjas y un punto verde, que tampoco contradicen el juego. Los dos se quedan igual.

Estado del motor:

```ts
// games/ranaria/entities.ts
type Lane = {
  row: number;
  dir: 1 | -1;
  speed: number; // px/s en el nivel 1
  length: number;
  count: number;
  startX: number;
};
type Frog = { col: number; row: number };
type Jump = "up" | "down" | "left" | "right";
```

- `LANES` es una constante de 6 `Lane` que no se modifica.
- Las posiciones de los coches son un `number[][]` dentro del motor: una lista de X por carril.
- Las luciérnagas son 5 booleanos, `taken`. La carga es el número de `true`, no una variable aparte.
- El resto son valores sueltos: rana, salto pendiente, espera, tiempo de carga, atropello, entregas y aviso.

Tiempo:

- Todos los contadores avanzan con `dt` y solo en `playing`: espera, carga, atropello y aviso.
- En pausa conservan su valor. Solo se borra el salto pendiente.
- En `ready` se ven los coches en su X inicial, las 5 luciérnagas y la rana en la salida. Nada se mueve.
- En `over` todo queda congelado.
- `restart()` devuelve los coches a su X inicial y pone el resto a cero.

El atropello es un estado interno. Hacia fuera, la fase sigue siendo `playing`.

## Archivos

Nuevos:

- `games/ranaria/constants.ts`: dimensiones, tiempos, puntos, `LANES` y `PALETTE`.
- `games/ranaria/entities.ts`: tipos y funciones puras de avance de coches, choque, salto, espera, puntos, nivel, factor y tiempo de carga.
- `games/ranaria/engine.ts`: `createRanariaEngine: CreateEngine`.
- `supabase/migrations/<versión>_update_ranaria_texts.sql`. La versión la asigna Supabase al aplicarla.

Modificados:

- `games/registry.ts`: entrada `ranaria`.
- `lib/games.ts`: campo `long` de `ranaria`.

## Plan de implementación

Las pruebas se hacen con las variables públicas de Supabase vacías, como explica la guía de integración. Así ninguna partida a medias llega al ranking público.

1. Leer las dos guías citadas arriba y `games/rocas/engine.ts`. Crear `constants.ts` y `entities.ts` con los valores y las funciones puras de este spec. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. Crear `engine.ts` con el ciclo de vida, las fases, el escalado del canvas y el dibujo de las zonas, los coches quietos, las luciérnagas y la rana. Registrarlo en `games/registry.ts`. Verificación: en `/games/ranaria/play` se puede empezar, pausar y terminar con FIN.
3. Añadir el movimiento de los coches con su vuelta, y el salto con las cuatro flechas, sus límites, la espera y el salto pendiente. Verificación: la rana recorre las filas 1 a 10 y las columnas 1 a 14, y los coches mantienen su separación tras dar la vuelta.
4. Añadir el choque, el atropello, las 3 vidas y la reaparición. Verificación: el tercer atropello abre el modal.
5. Añadir la recogida, la carga sobre la rana, la espera según la carga, la entrega, los puntos, el nivel y la velocidad por nivel. Verificación: entregar 1 luciérnaga suma 20 puntos, y la segunda entrega pasa el HUD a nivel 02.
6. Añadir el tiempo de la carga, su apagado, el panel superior y sus avisos. Verificación: esperar en la orilla con carga la apaga a los 22 s y devuelve las luciérnagas, sin perder vida.
7. Cambiar `long` en `lib/games.ts` y preparar la migración `update_ranaria_texts` con `update public.games set long = '…' where id = 'ranaria';`. Enseñar el SQL al usuario y esperar su confirmación antes de aplicarla. Guardar el archivo con la versión que asigne Supabase. Verificación: la fila coincide con `GAMES`.

## Criterios de aceptación

Rana y controles:

- [ ] Cada flecha mueve la rana una celda en su dirección. Mantenerla pulsada mueve una sola.
- [ ] La rana no sale de las filas 1 a 10 ni de las columnas 1 a 14.
- [ ] Pulsar `↑` dos veces muy seguidas da dos saltos: el segundo sale al terminar la espera.
- [ ] Con 5 luciérnagas, la rana salta visiblemente más despacio que sin carga.
- [ ] `Espacio`, `W`, `A`, `S` y `D` no hacen nada durante la partida.

Coches y vidas:

- [ ] Hay 6 carriles con 3, 2, 2, 2, 2 y 2 coches, contando desde la charca. Los sentidos alternan, empezando hacia la derecha.
- [ ] Los coches salen por un lado y vuelven a entrar por el otro, sin saltos visibles y sin juntarse.
- [ ] Un coche que toca la rana la deja magenta 0,8 s, resta una vida y la devuelve a la salida. Los puntos y el nivel no cambian.
- [ ] Un atropello con carga la pierde, y las 5 luciérnagas vuelven a la orilla.
- [ ] En la orilla, las medianas y la charca ningún coche alcanza a la rana.
- [ ] El tercer atropello abre el modal con la misma puntuación que el HUD, sin cobrar la carga.

Carga, puntos y nivel:

- [ ] Pisar una luciérnaga la quita de la orilla, añade un punto sobre la rana y rellena un círculo del panel.
- [ ] En el nivel 1, entregar 1, 2, 3, 4 y 5 luciérnagas suma 20, 50, 90, 140 y 200 puntos. "VALE" muestra esa cifra antes de entregar.
- [ ] Al entregar, el panel muestra "+N" durante 1 s y las 5 luciérnagas vuelven a la orilla.
- [ ] La segunda entrega pasa el HUD a nivel 02, y los coches van más rápido.
- [ ] Entregar 5 luciérnagas en el nivel 2 suma 400 puntos.
- [ ] En el nivel 1, la carga se apaga a los 22 s de recoger la primera. El panel dice "SE HAN APAGADO", no se pierde vida y las 5 vuelven a la orilla.
- [ ] Recoger otra luciérnaga no reinicia la barra de tiempo. En los últimos 5 s la barra es magenta.
- [ ] Volver a la charca sin carga no suma puntos ni entregas.
- [ ] Con el nivel inicial cambiado de forma temporal a 9 en el código, se puede volver a la charca con 5 luciérnagas antes de los 16 s. El cambio se deshace después.
- [ ] Con ese mismo cambio a 20, los coches van igual de rápido que en el nivel 9. El cambio se deshace después.

Plataforma:

- [ ] Al entrar en `/games/ranaria/play` se ve RANARIA, sus controles y "PULSA ESPACIO PARA EMPEZAR", y nada se mueve.
- [ ] El HUD empieza con puntuación 0, nivel 01 y 3 vidas.
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, los coches siguen desde el mismo punto, la carga conserva su tiempo y la rana no salta sola.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con todo a cero.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal, incluida la P, no afecta al juego.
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
- [ ] `/games/rocas/play` funciona igual que antes y no descarga el chunk de este motor.
- [ ] Ningún archivo de `games/ranaria/` declara `let` a nivel de módulo.

## Decisiones

- **Sí:** definición rápida, sin aclaraciones detalladas. El spec nació en una game jam y sus reglas las fijó el diseñador; el usuario las revisa antes de aprobarlo.

Ideas descartadas:

- **No:** renacuajos repartidos dentro de los carriles, que la rana recoge uno a uno. Exigía decidir dónde aparecen y comprobar que cada sitio fuera alcanzable.
- **No:** llevar agua en la boca, que se derrama con cada salto. Premiaba dar pocos saltos, no elegir el momento, y casi siempre había una única ruta buena.

Mecánicas:

- **Sí:** cobrar solo en la charca. El viaje de vuelta es donde se gana o se pierde todo.
- **Sí:** cada luciérnaga vale más que la anterior: 20, 30, 40, 50 y 60 puntos. "Una más" siempre tienta.
- **No:** puntos al cuadrado de la carga. Llevar 5 sería la única opción sensata.
- **Sí:** la carga alarga la espera entre saltos. Es una suma, y se nota justo al calcular el momento.
- **No:** carga como cola detrás de la rana. Ocuparía celdas y repetiría SERPENTINA.
- **Sí:** nivel por entregas y no por luciérnagas. Así cada viaje pequeño también cuesta.
- **Sí:** tiempo solo para la carga. Castiga esperar con botín y no mete prisa al planear la ida.
- **No:** tiempo límite de partida ni castigo por esperar sin carga. Esperar así no da nada.
- **Sí:** apagarse no quita vida. Perder la carga ya es el castigo.
- **Sí:** carriles en parejas separadas por medianas. Permite demostrar que siempre hay paso con carga 5.
- **No:** 3 o más carriles seguidos. Obligaban a dejar muchos menos coches para garantizar el paso.
- **Sí:** tope de velocidad en 1,8. Con 2,0, el margen de la pareja 1 → 2 con carga 5 bajaría de 0,281 a 0,189 s, menos que un tiempo de reacción normal.
- **Sí:** tráfico sin azar. Es más barato, y todos compiten con los mismos carriles.
- **Sí:** 3 vidas sin extras, como ROCAS, BLOQUE BUSTER y SERPENTINA.

Controles y aspecto:

- **Sí:** cuatro flechas sin alias. Es una condición del usuario.
- **Sí:** un salto por pulsación, con uno pendiente. Sin él se perderían pulsaciones rápidas con la espera de 0,32 s.
- **Sí:** salto instantáneo, sin animación. Lo que se ve es siempre lo que choca.
- **Sí:** panel dentro del canvas. El HUD no conoce la carga, y mostrarla allí exigiría cambiar el Reproductor.
- **No:** sonido ni imágenes. El usuario pidió reglas baratas de implementar.

Plataforma:

- **Sí:** reutilizar la entrada `ranaria` y corregir solo `long`. Es el único texto que promete algo que no existe.

## Riesgos

| Riesgo                                                                                    | Mitigación                                                                                                                         |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Los jugadores buenos descubren que llevar siempre 5 compensa, y la decisión se apaga      | Los puntos crecen poco a poco y la espera se nota desde la tercera. Si al probarlo ocurre, se ajusta solo la fórmula de puntos.    |
| Desde el nivel 9 la dificultad no sube, y un experto puede alargar la partida             | Cada entrega exige 12 pasos por carriles con márgenes de unas décimas y solo hay 3 vidas. La puntuación se detiene en `MAX_SCORE`. |
| Los puntos se multiplican por un nivel sin límite y pueden acaparar "TOP JUGADORES · HOY" | Se acepta. Es un límite conocido de SPEC 06 y no afecta al ranking propio.                                                         |
| Los márgenes calculados son justos, pero el juego puede resultar difícil para algunos     | El cálculo supone la carga máxima. Con menos carga hay más margen, y elegir cuánta llevar es parte del juego.                      |
| El jugador no entiende que debe volver                                                    | La línea de controles lo dice, el panel muestra "VALE N" al recoger la primera y la barra de tiempo empieza a bajar.               |

## Lo que **no** está en este spec

- Río, troncos, nenúfares y tiempo límite de partida.
- Carriles generados y cámara móvil.
- Otros enemigos, power-ups y vidas extra.
- Animación del salto, orientación de la rana y sonido.
- Controles táctiles.
- Cambios en el título, el texto corto, la portada o la posición del catálogo.
- Cambios en el contrato `GameEngine`, el Reproductor o las tablas.

Cada uno, si llega, va en su propio spec.
