# SPEC NN — RANARIA: travesía real con leaderboard

> **Estado:** Borrador.
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-28
> **Objetivo:** Crear el motor de RANARIA, una travesía por autopista y río hasta los nenúfares, para jugarla en `/games/ranaria/play` y competir en su ranking real.

## Por qué existe este spec

RANARIA ya está en el catálogo, pero no tiene motor: el Reproductor simula su puntuación y no la guarda. No hay código de partida. Las reglas se definen aquí desde cero, a partir de lo que promete su descripción: coches, troncos, nenúfares y tiempo límite.

Es la versión fiel y mínima de esa travesía. La única decisión añadida sale de los nenúfares: hay 5, basta con ocupar 3 para pasar de ronda y los de los lados valen más. El jugador elige entre el nenúfar fácil del centro y los de las orillas, donde un tronco puede sacarlo de la pantalla.

El motor sigue el contrato de SPEC 05 y el ranking reutiliza el de SPEC 06. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

## Alcance

**Dentro:**

- Motor `ranaria` en `games/ranaria/`, registrado en `games/registry.ts`.
- Pantalla fija de 11 filas de 50 px, más una franja inferior de 50 px para el tiempo.
- Rana que salta 50 px con las cuatro flechas, un salto por pulsación.
- 4 carriles de autopista, con 3 vehículos cada uno.
- 4 carriles de río, con 3 troncos cada uno, que arrastran a la rana.
- 5 nenúfares con valor ×3, ×2, ×1, ×2 y ×3. Se ocupan 3 para completar la ronda.
- Tiempo límite por travesía: de 30 s a 12 s.
- Puntos solo al llegar: 10 × nivel × valor del nenúfar × segundos restantes.
- Nivel nuevo en cada ronda, con carriles hasta 2,5 veces más rápidos.
- 3 vidas, sin vidas extra.
- Dibujo vectorial con la paleta neón de la plataforma.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.

**Fuera de alcance (para specs futuros):**

- Sonido.
- Controles táctiles, ratón y teclas alternativas.
- Animación del salto y partículas.
- Enemigos en el río, troncos que se hunden, objetos que recoger y power-ups.
- Carriles aleatorios o distintos en cada nivel.
- Vidas extra.
- Cambios en los textos, la portada o la posición del catálogo.
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

## Reglas del juego

### Controles

| Tecla          | Acción                                             |
| -------------- | -------------------------------------------------- |
| `↑`            | Salta a la fila de arriba.                         |
| `↓`            | Salta a la fila de abajo.                          |
| `←`            | Salta 50 px a la izquierda, en la misma fila.      |
| `→`            | Salta 50 px a la derecha, en la misma fila.        |
| `Espacio`      | Empieza la partida. Durante el juego no hace nada. |
| `P` / `Escape` | Pausa y reanuda.                                   |

- Cada pulsación es un salto. Se ignora `event.repeat`: mantener la tecla no repite.
- El salto es instantáneo. No hay animación ni espera entre saltos.
- `↑` y `↓` conservan la X de la rana.
- `←` y `→` se ignoran si el centro de la rana quedaría por debajo de X = 25 o por encima de X = 775.
- `↓` se ignora en la fila de salida.
- En `ready` y en `paused`, las flechas no hacen nada.

Cola de saltos:

- Guarda 2 saltos como máximo. Con la cola llena, los nuevos se descartan.
- Cada actualización gasta uno. Así, dos pulsaciones en el mismo frame no se saltan la comprobación de la fila intermedia.
- Se vacía al llegar a un nenúfar, al perder una vida, al pausar, en `detach` y en `restart()`.
- Durante las esperas de llegada y de muerte, las flechas se ignoran.

### Filas

`Y` es el borde superior de la fila. Todas miden 50 px de alto y 800 px de ancho.

| Fila | Y   | Contenido                                 |
| ---- | --- | ----------------------------------------- |
| 0    | 0   | Orilla de meta, con los 5 nenúfares       |
| 1    | 50  | Río                                       |
| 2    | 100 | Río                                       |
| 3    | 150 | Río                                       |
| 4    | 200 | Río                                       |
| 5    | 250 | Mediana, sin peligros                     |
| 6    | 300 | Autopista                                 |
| 7    | 350 | Autopista                                 |
| 8    | 400 | Autopista                                 |
| 9    | 450 | Autopista                                 |
| 10   | 500 | Acera de salida, sin peligros             |
| —    | 550 | Franja del tiempo. La rana no puede pisar |

La rana sale siempre con el centro en X = 400, en la fila 10. Una travesía recta son 10 saltos.

### Carriles

Las velocidades son las del nivel 1. "Separación" es la distancia entre el borde izquierdo de un elemento y el del siguiente. "Recorrido" es separación × 3.

| Fila | Y   | Elemento | Dirección | Velocidad | Velocidad máxima | Largo  | Separación | Hueco  | N.º | Recorrido | Desfase inicial |
| ---- | --- | -------- | --------- | --------- | ---------------- | ------ | ---------- | ------ | --- | --------- | --------------- |
| 1    | 50  | Tronco   | derecha   | 60 px/s   | 150 px/s         | 150 px | 320 px     | 170 px | 3   | 960 px    | 60 px           |
| 2    | 100 | Tronco   | izquierda | 70 px/s   | 175 px/s         | 200 px | 340 px     | 140 px | 3   | 1020 px   | 240 px          |
| 3    | 150 | Tronco   | derecha   | 60 px/s   | 150 px/s         | 150 px | 320 px     | 170 px | 3   | 960 px    | 120 px          |
| 4    | 200 | Tronco   | izquierda | 50 px/s   | 125 px/s         | 200 px | 340 px     | 140 px | 3   | 1020 px   | 0 px            |
| 6    | 300 | Coche    | derecha   | 150 px/s  | 375 px/s         | 60 px  | 300 px     | 240 px | 3   | 900 px    | 50 px           |
| 7    | 350 | Camión   | izquierda | 120 px/s  | 300 px/s         | 100 px | 320 px     | 220 px | 3   | 960 px    | 200 px          |
| 8    | 400 | Coche    | derecha   | 110 px/s  | 275 px/s         | 60 px  | 320 px     | 260 px | 3   | 960 px    | 100 px          |
| 9    | 450 | Coche    | izquierda | 80 px/s   | 200 px/s         | 60 px  | 320 px     | 260 px | 3   | 960 px    | 0 px            |

Cada carril guarda un solo número: su desfase. Las posiciones se calculan, no se almacenan:

- `desfase = mod(desfase + dirección × velocidad × dt, recorrido)`, con dirección 1 o -1.
- `borde izquierdo del elemento i = mod(desfase + i × separación, recorrido) - largo`, con i de 0 a 2.
- `mod` devuelve siempre un valor de 0 a menos que el recorrido, también con números negativos.
- Un elemento que sale por un lado vuelve a entrar por el contrario. El recorrido es siempre mayor o igual que 800 + largo, así que el cambio ocurre fuera de la pantalla.
- La separación nunca varía y no hay azar.

### Colisiones

Solo se comprueba la fila de la rana, y solo en horizontal. `x` es el centro de la rana.

- **Vehículo:** hay choque si `|x - centro del vehículo| < largo / 2 + 12`. La rana se dibuja de 36 px de ancho, pero su caja mide 24 px: se perdonan 6 px por lado.
- **Tronco:** la rana está a salvo si `x` está entre `borde izquierdo - 8` y `borde derecho + 8` de algún tronco de su fila. Si no, cae al agua.
- **Bordes en el río:** la rana se pierde si `x < 0` o `x > 800`.
- **Nenúfar:** la rana entra si está libre y `|x - centro del nenúfar| ≤ 30`. Saltar a cualquier otro punto de la fila 0, o a un nenúfar ocupado, cuesta una vida.

En el río, la rana se mueve con la velocidad del carril. Su posición respecto al tronco no cambia, así que nunca se cae por quedarse quieta.

### Nenúfares

| Nenúfar | Centro X | Entrada válida | Valor |
| ------- | -------- | -------------- | ----- |
| 1       | 50       | de 20 a 80     | ×3    |
| 2       | 200      | de 170 a 230   | ×2    |
| 3       | 400      | de 370 a 430   | ×1    |
| 4       | 600      | de 570 a 630   | ×2    |
| 5       | 750      | de 720 a 780   | ×3    |

- Los valores son fijos y se ven escritos sobre cada nenúfar libre.
- Un nenúfar ocupado muestra una rana y no se puede volver a usar en esa ronda.
- La ronda termina al ocupar 3, sean cuales sean.
- Perder una vida no vacía los nenúfares ocupados.

Por qué los de los lados son más arriesgados:

- El 3 está en la columna de salida. Los otros exigen desplazarse, y cada segundo resta puntos.
- Al 5 se llega sobre un tronco que va hacia la derecha. Entre el final de su entrada (780) y la muerte (800) hay 20 px: 0,33 s en el nivel 1 y 0,13 s a velocidad máxima.
- Al 1 se llega desde la fila 2, que empuja hacia la izquierda, y la fila 1 aleja de él en cuanto se pisa.

### Orden de cada actualización

Con la fase `playing`, cada frame hace esto, en este orden:

1. Si hay una espera activa, se descuenta `dt`. Si termina, se aplica su final. En los dos casos se acaba la actualización.
2. Se toma un salto de la cola, si lo hay, y se aplica.
3. Si la rana está en la fila 0, se resuelve la llegada con su `x` actual y se acaba la actualización.
4. Avanzan los 8 carriles.
5. Si la rana está en el río, su `x` avanza lo mismo que el carril.
6. Se descuenta `dt` del tiempo.
7. Se comprueban vehículo, tronco, bordes del río y tiempo agotado. Si falla alguno, se pierde una sola vida.

Consecuencias que hacen justas las colisiones:

- El salto se aplica antes de mover los carriles. Quien sale de un carril en un frame ya no puede ser golpeado en él.
- La llegada se resuelve con la posición y los segundos del último frame dibujado, antes de descontar tiempo.
- Tras la comprobación se dibuja ese mismo estado. En un atropello siempre se ven al menos 6 px de contacto.
- Con `dt` máximo de 0,05 s, el vehículo más rápido avanza 18,75 px. El choque más corto abarca 84 px (60 + 24), así que ningún vehículo atraviesa a la rana sin tocarla.

### Llegada, muerte y reaparición

Las dos usan la misma espera, con distinta duración. Durante ella, los carriles, la rana y el tiempo se detienen.

**Llegada (0,5 s):**

1. Se suman los puntos y el nenúfar queda ocupado.
2. Se ve `+N` bajo el nenúfar, con los puntos ganados.
3. Al terminar, si hay 3 ocupados, se vacían los 5 y sube el nivel.
4. La rana vuelve a la salida con el tiempo completo del nivel.

**Muerte (0,8 s):**

1. Se resta una vida en el momento del golpe.
2. La rana se ve gris, con una cruz, donde murió.
3. Al terminar, vuelve a la salida con el tiempo completo del nivel. Conserva puntos, nivel y nenúfares.
4. Si era la última vida, no hay espera: la partida termina en ese frame y la rana gris queda visible detrás del modal.

- Los carriles siguen desde donde estaban. Sus desfases solo vuelven al valor inicial con `restart()`.
- La salida no tiene peligros, así que no hace falta protección al reaparecer.
- Si la rana muere fuera de la pantalla, se dibuja en el borde, con la `x` limitada de 18 a 782.

### Puntuación, vidas y nivel

| Acción                        | Puntos                                         |
| ----------------------------- | ---------------------------------------------- |
| Llegar a un nenúfar           | 10 × nivel × valor × segundos restantes        |
| Avanzar, retroceder o esperar | 0                                              |
| Completar una ronda           | 0. Sube el nivel, que multiplica lo que sigue. |

- **Segundos restantes:** `ceil(tiempo)`, el mismo número que se ve en la franja inferior. Siempre es 1 o más.
- **Nivel aplicado:** el de la travesía. El tercer nenúfar se paga con el nivel anterior a la subida.
- **Ejemplos:**

| Nivel | Nenúfar | Segundos | Puntos |
| ----- | ------- | -------- | ------ |
| 1     | ×1      | 18       | 180    |
| 1     | ×3      | 15       | 450    |
| 2     | ×2      | 20       | 800    |
| 11    | ×3      | 5        | 1.650  |

- La puntuación es siempre entera y se detiene en `MAX_SCORE` (9.999.999).
- **Sin puntos gratis:** solo puntúa llegar, cada nenúfar paga una vez por ronda y el tiempo corre siempre. Ir y venir, o esperar, solo resta.
- **Vidas:** 3, sin vidas extra. Se pierde una por atropello, caída al agua, salida por un lado en el río, salto fallido a la meta o tiempo agotado.
- **Nivel:** sube 1 por ronda completada, sin límite.
  - Factor de velocidad: `min(2,5, 1 + 0,15 × (nivel - 1))`. Multiplica los 8 carriles.
  - Tiempo por travesía: `max(12, 30 - 2 × (nivel - 1))` segundos.
- **Fin de la partida:** se pierde la última vida, o se pulsa FIN.

| Nivel     | Factor | Tiempo |
| --------- | ------ | ------ |
| 1         | 1,00   | 30 s   |
| 2         | 1,15   | 28 s   |
| 3         | 1,30   | 26 s   |
| 5         | 1,60   | 22 s   |
| 10        | 2,35   | 12 s   |
| 11 y sig. | 2,50   | 12 s   |

La dificultad deja de crecer en el nivel 11, para que siempre exista un camino. Desde ahí, lo que acota la partida es que las 3 vidas no se recuperan y cada travesía exige unas 9 decisiones con ventanas de 0,4 s a 1,7 s. No hay un final garantizado para un jugador perfecto. Su puntuación tampoco desborda, porque se detiene en `MAX_SCORE`.

### Cuentas: siempre se puede cruzar

**Autopista.** Una columna queda libre `(hueco - 24) / velocidad` segundos y bloqueada `(largo + 24) / velocidad`. A velocidad máxima:

| Fila | Libre  | Bloqueada |
| ---- | ------ | --------- |
| 9    | 1,18 s | 0,42 s    |
| 8    | 0,86 s | 0,31 s    |
| 7    | 0,65 s | 0,41 s    |
| 6    | 0,58 s | 0,22 s    |

Se puede subir recto, sin moverse a los lados, si en cada fila el tiempo libre supera la suma de los bloqueos de las filas que faltan:

- Fila 7: 0,65 s libres frente a 0,22 s.
- Fila 8: 0,86 s libres frente a 0,41 + 0,22 = 0,64 s (0,637 sin redondear).
- Fila 9: 1,18 s libres frente a 0,31 + 0,41 + 0,22 = 0,94 s.

Las tres se cumplen, con al menos 0,22 s de margen en el peor desfase posible. Entrando en la fila 9 cuando se abre su hueco, siempre hay camino. Como todas las velocidades comparten factor, la comparación vale en todos los niveles. El hueco de la fila 9 se abre cada 1,6 s, así que la autopista se cruza en 1,6 + 1,18 = 2,78 s como mucho.

**Río.** Las filas alternan dirección, y la espera depende de la suma de las dos velocidades. El agua sin apoyo entre troncos mide `hueco - 16`. A velocidad máxima:

| Salto       | Espera máxima | Ventana para saltar | Arrastre en la espera |
| ----------- | ------------- | ------------------- | --------------------- |
| Mediana → 4 | 0,99 s        | 1,73 s              | 0 px                  |
| Fila 4 → 3  | 0,56 s        | 0,60 s              | 70 px a la izquierda  |
| Fila 3 → 2  | 0,38 s        | 0,66 s              | 57 px a la derecha    |
| Fila 2 → 1  | 0,47 s        | 0,51 s              | 83 px a la izquierda  |
| Fila 1 → 0  | según destino | 0,40 s              | hacia la derecha      |

- Las esperas suman 2,41 s. El arrastre no depende del nivel, porque espera y velocidad se compensan.
- Saliendo de la mediana 50 px a la izquierda de un nenúfar, la rana llega a la fila 1 entre 203 px a su izquierda y 7 px a su derecha. Después, el tronco la lleva hasta la entrada en `(203 - 30) / 150` = 1,15 s como mucho.
- Eso vale para los nenúfares 3, 4 y 5 sin ningún salto lateral ni riesgo de salir de la pantalla. Como al empezar una travesía hay 2 ocupados como mucho, siempre queda libre al menos uno de esos tres.
- Los nenúfares 1 y 2 pueden necesitar un salto lateral sobre un tronco. Para el 1, basta con pisar la fila 1 con X entre 70 y 130 y saltar a la izquierda.

**Tiempo.** En el peor caso, con el nenúfar 5 como destino, a velocidad máxima y con 0,15 s por salto:

| Tramo                                      | Tiempo |
| ------------------------------------------ | ------ |
| 6 saltos laterales en la salida, hasta 700 | 0,90 s |
| 10 saltos hacia arriba                     | 1,50 s |
| Autopista                                  | 2,78 s |
| Río                                        | 2,41 s |
| Último tronco hasta el nenúfar             | 1,15 s |
| **Total**                                  | 8,74 s |

El límite más bajo es de 12 s. Quedan 3,26 s para dudar o dejar pasar un hueco.

### Constantes

| Constante                       | Valor                             |
| ------------------------------- | --------------------------------- |
| Mundo                           | 800×600                           |
| Fila y salto                    | 50 px                             |
| Salida                          | centro en X = 400, fila 10        |
| Límites del salto lateral       | X de 25 a 775                     |
| Rana dibujada                   | 36×36 px                          |
| Semiancho de la caja de la rana | 12 px                             |
| Tolerancia del tronco           | 8 px por lado                     |
| Tolerancia del nenúfar          | 30 px por lado                    |
| Saltos en cola                  | 2                                 |
| Elementos por carril            | 3                                 |
| Nenúfares por ronda             | 3 de 5                            |
| Vidas                           | 3                                 |
| Puntos base                     | 10                                |
| Tiempo                          | 30 s, -2 s por nivel, 12 s mínimo |
| Factor de velocidad             | +0,15 por nivel, 2,5 máximo       |
| Espera de llegada               | 0,5 s                             |
| Espera de muerte                | 0,8 s                             |
| Aviso de poco tiempo            | últimos 5 s                       |

### Aspecto

| Elemento                    | Color                              |
| --------------------------- | ---------------------------------- |
| Autopista y franja inferior | `#0a0a0f` (`--bg`)                 |
| Líneas entre carriles       | `#8a8fb5` con opacidad 0,3         |
| Salida, mediana y orilla    | `#0d2a1c`                          |
| Río y entradas de la meta   | `#001f2a`                          |
| Rana                        | verde `#00ff88`                    |
| Ojos                        | `#0a0a0f`                          |
| Rana muerta                 | `#8a8fb5`, con una cruz `#ffffff`  |
| Coches de la fila 9         | amarillo `#f5ff00`                 |
| Coches de la fila 8         | cian `#00f5ff`                     |
| Camiones de la fila 7       | violeta `#d040ff`                  |
| Coches de la fila 6         | magenta `#ff006e`                  |
| Troncos                     | naranja `#ff7700`                  |
| Nenúfar libre               | borde verde `#00ff88`              |
| Valor del nenúfar y `+N`    | amarillo `#f5ff00`                 |
| Barra de tiempo             | cian, y magenta en los últimos 5 s |
| Textos de la franja         | `#e6e9ff` (`--ink`)                |

- **Rana:** cuadrado de 36×36 px con 2 ojos de 6×6 px en la parte superior. No gira.
- **Vehículos:** rectángulos llenos de 34 px de alto, centrados en su fila. No llevan faros ni luces.
- **Troncos:** rectángulos de 38 px de alto, con relleno de opacidad 0,35 y borde de 2 px.
- **Meta:** orilla verde oscuro con 5 entradas de agua de 60 px de ancho. En cada una hay un círculo de 22 px de radio con `×1`, `×2` o `×3`, o una rana si está ocupada.
- **Líneas entre carriles:** discontinuas de 2 px, en Y = 350, 400 y 450.
- **Glow:** `shadowBlur` de 8 px en la rana y los vehículos. El resto no lleva.
- **Textos:** `monospace` de 16 px en negrita.
- **`+N`:** centrado en la X del nenúfar, limitada de 40 a 760, en Y = 75.

Franja inferior, de Y = 550 a Y = 600:

- `TIEMPO 30` desde X = 20, con los segundos restantes.
- Barra de 440×20 px desde (160, 565). Se vacía hacia la izquierda, en proporción al tiempo del nivel.
- `NENÚFARES 0/3` desde X = 620, con los ocupados en la ronda.

Vidas, puntuación y nivel los pinta React en el HUD.

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
ranaria: {
  load: () => import("./ranaria/engine").then((m) => m.createRanariaEngine),
  meta: {
    controls: "← ↑ ↓ → SALTAR · LLENA 3 NENÚFARES · LOS DE LOS LADOS VALEN MÁS",
    lives: 3,
  },
},
```

La entrada `ranaria` del catálogo no cambia. No hay migración. Sus textos hablan de coches, troncos, nenúfares y tiempo, y el juego cumple las cuatro cosas. La portada `cover-rana`, una figura verde entre franjas, también encaja.

Estado del motor:

```ts
// games/ranaria/entities.ts
type Lane = {
  row: number;
  kind: "car" | "log";
  dir: 1 | -1;
  speed: number; // px/s en el nivel 1
  length: number;
  spacing: number;
  start: number; // desfase inicial
  color: string;
};
type Frog = { x: number; row: number };
type Hop = "up" | "down" | "left" | "right";
type Wait = { kind: "arrived" | "dead"; timeLeft: number };
```

- Los 8 `Lane` son una constante de solo lectura en `constants.ts`. Los camiones son `car` con otro largo.
- El estado de los carriles es un array de 8 desfases, creado dentro de `createRanariaEngine`.
- Los nenúfares son un array de 5 booleanos.
- `wait` es `Wait | null`. Hacia fuera, la fase sigue siendo `playing`.

Tiempo:

- El tiempo de la travesía, los carriles y las esperas avanzan con `dt` y solo en `playing`.
- En pausa todo conserva su valor, también una espera a medias. Al reanudar, el primer `dt` es 0.
- En `ready` se ven los carriles quietos, la rana en la salida, los 5 nenúfares libres y el tiempo a 30.
- La puntuación y las vidas se emiten al llegar o al morir. El nivel se emite al terminar la espera de llegada.

## Archivos

Nuevos:

- `games/ranaria/constants.ts`: dimensiones, tiempos, puntos, los 8 carriles, los 5 nenúfares y `PALETTE`.
- `games/ranaria/entities.ts`: tipos y funciones puras de posiciones, saltos, colisiones, nivel, tiempo y puntos.
- `games/ranaria/engine.ts`: `createRanariaEngine: CreateEngine`.

Modificados:

- `games/registry.ts`: entrada `ranaria`.

## Plan de implementación

Las pruebas se hacen con las variables públicas de Supabase vacías, como explica la guía de integración. Así ninguna partida a medias llega al ranking público.

1. Leer las dos guías citadas arriba y `games/serpentina/engine.ts`. Crear `constants.ts` con los valores de este spec. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. Crear `entities.ts` con los tipos, la posición de los elementos, el salto con sus límites, las colisiones, la entrada en nenúfares, el factor, el tiempo y los puntos. Verificación: lint y tipos pasan, y la aplicación no cambia.
3. Crear `engine.ts` con el ciclo de vida, las fases, el escalado del canvas y el dibujo de la escena quieta. Registrarlo en `games/registry.ts`. Verificación: en `/games/ranaria/play` se puede empezar, pausar y terminar con FIN.
4. Añadir el avance de los carriles y los saltos con su cola. Verificación: los 8 carriles se mueven en su dirección, los elementos vuelven a entrar por el lado contrario y las 4 flechas mueven la rana.
5. Añadir el atropello, el agua, el arrastre, la salida por los lados, las 3 vidas y la espera de muerte. Verificación: un tronco arrastra a la rana, y morir 3 veces abre el modal.
6. Añadir el tiempo, la muerte por tiempo agotado y la franja inferior con la barra. Verificación: sin tocar nada, la rana pierde una vida a los 30 s.
7. Añadir la llegada, los nenúfares ocupados, los puntos con su límite y el rótulo `+N`. Verificación: llegar al centro con 18 s en pantalla suma 180 puntos.
8. Añadir el fin de ronda, el nivel, el factor de velocidad y el tiempo por nivel. Verificación: tras ocupar 3 nenúfares, el HUD muestra nivel 02, los 5 quedan libres y el tiempo empieza en 28.

## Criterios de aceptación

Saltos:

- [ ] Cada flecha mueve la rana 50 px en su dirección. Mantenerla pulsada da un solo salto.
- [ ] En la fila de salida, `↓` no hace nada. Junto a los lados, un salto que saque a la rana de la pantalla no hace nada.
- [ ] Pulsar `↑` dos veces muy seguidas sube dos filas.
- [ ] `Espacio` no hace nada una vez empezada la partida. WASD no mueve la rana.

Autopista y río:

- [ ] Hay 3 vehículos o troncos por carril, y las filas vecinas de cada zona van en direcciones contrarias.
- [ ] Los elementos salen enteros por un lado y entran por el otro sin aparecer de golpe.
- [ ] Tocar un vehículo resta una vida. La mediana y la salida son seguras.
- [ ] Sobre un tronco, la rana se mueve con él y no se cae si no salta.
- [ ] Saltar al agua resta una vida.
- [ ] Quedarse en un tronco hasta salir de la pantalla resta una vida.
- [ ] Tras morir, la rana gris se ve 0,8 s y reaparece en la salida, con el tiempo completo y los mismos puntos, nivel y nenúfares.
- [ ] Al perder la tercera vida se abre el modal con la misma puntuación que el HUD.

Nenúfares, puntos y tiempo:

- [ ] Los nenúfares muestran ×3, ×2, ×1, ×2 y ×3, de izquierda a derecha.
- [ ] Llegar al del centro en el nivel 1 con 18 s en pantalla suma 180 puntos y muestra `+180`.
- [ ] Llegar a uno de los extremos en el nivel 1 con 15 s en pantalla suma 450 puntos.
- [ ] Llegar a un nenúfar ×2 en el nivel 2 con 20 s en pantalla suma 800 puntos.
- [ ] Saltar a la orilla entre nenúfares, o a uno ocupado, resta una vida y no suma puntos.
- [ ] Avanzar, retroceder y esperar no cambian la puntuación.
- [ ] La franja inferior muestra los segundos, la barra y `NENÚFARES N/3`. La barra pasa a magenta en los últimos 5 s.
- [ ] Al llegar el tiempo a 0 se pierde una vida.

Niveles:

- [ ] Tras ocupar 3 nenúfares cualesquiera, el HUD muestra nivel 02, los 5 quedan libres, el tiempo empieza en 28 y los carriles van un 15 % más rápido.
- [ ] El tercer nenúfar se paga con el nivel anterior a la subida.
- [ ] Con el nivel inicial cambiado de forma temporal a 11 en el código, el tiempo empieza en 12, el coche de la fila 6 cruza los 800 px en unos 2,1 s y se puede llegar a un nenúfar. El cambio se deshace después.
- [ ] En esa misma prueba, con el nivel a 12, la velocidad y el tiempo son los mismos que en el 11.

Plataforma:

- [ ] Al entrar en `/games/ranaria/play` se ve RANARIA, sus controles y "PULSA ESPACIO PARA EMPEZAR", y nada se mueve.
- [ ] El HUD empieza con puntuación 0, nivel 01 y 3 vidas.
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, nada salta de posición y el tiempo sigue donde estaba, también si se pausó durante una espera.
- [ ] Las flechas pulsadas en pausa no producen saltos al reanudar.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con puntuación 0, nivel 01, 3 vidas y los carriles en su posición inicial.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal no afecta al juego.
- [ ] La imagen ocupa toda la CRT sin deformarse y se ve nítida con `devicePixelRatio` 2.
- [ ] Ningún texto visible usa el nombre comercial de otro juego.

Leaderboard y catálogo:

- [ ] Guardar una partida real, con permiso del usuario porque escribe en el ranking público, crea una fila en `scores` con `game_id = 'ranaria'` y la puntuación del modal.
- [ ] La siguiente visita a `/games/ranaria`, `/salon?juego=ranaria` y `/games` ya incluye esa marca.
- [ ] Tras JUGAR DE NUEVO, la siguiente partida se guarda como otra fila.
- [ ] `/salon` sin parámetros sigue abriendo BLOQUE BUSTER.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores en `/games/ranaria/play`.
- [ ] `/games/rocas/play`, `/games/caida/play`, `/games/bloque-buster/play` y `/games/serpentina/play` funcionan igual que antes y no descargan el chunk de este motor.
- [ ] Ningún archivo de `games/ranaria/` declara `let` a nivel de módulo.

## Decisiones

- **Sí:** definición rápida, sin aclaraciones detalladas. El spec nació en una game jam y sus reglas las fijó el diseñador; el usuario las revisa antes de aprobarlo.

Mecánicas:

- **Sí:** 3 nenúfares de 5 por ronda, con más valor a los lados. Si hubiera que llenar los 5, elegir uno solo cambiaría el orden.
- **Sí:** puntos por segundos restantes, multiplicados por el valor del nenúfar. Une las dos presiones en una sola fórmula: ir lejos y llegar pronto.
- **No:** puntos por cada fila avanzada. Obligan a recordar la fila máxima para que nadie sume yendo y viniendo. A cambio, una partida sin llegadas termina con 0 puntos.
- **Sí:** saltar a la orilla cuesta una vida. Si solo se bloqueara, bastaría con pulsar `↑` sin parar hasta alinearse.
- **Sí:** tiempo por travesía, no por ronda. Cada intento empieza en igualdad.
- **Sí:** carriles fijos y sin azar. El ranking mide habilidad, y los huecos se pueden demostrar con cuentas.
- **Sí:** topes de velocidad y de tiempo en los niveles 11 y 10. Sin ellos llegaría un nivel imposible de cruzar.
- **Sí:** 3 vidas sin extras, como los demás juegos con vidas. Es lo que acaba con las partidas en el nivel máximo.
- **No:** bonus por pasar cerca de los coches. Añade un sistema, y aquí el riesgo está en los nenúfares.

Implementación:

- **Sí:** salto instantáneo. Evita comprobar a la rana entre dos filas.
- **Sí:** un desfase por carril y posiciones calculadas. No hay listas de entidades que crear ni borrar.
- **Sí:** mover la rana con la velocidad del carril, sin guardar en qué tronco va. El resultado es el mismo.
- **Sí:** una sola espera para llegada y muerte.
- **No:** repetir el salto al mantener la tecla. Con saltos sueltos, cada fila es una decisión.
- **No:** WASD. El encargo pide cuatro teclas.

Plataforma:

- **Sí:** reutilizar la entrada `ranaria` sin tocar textos ni portada. No contradicen el juego y se evita una migración.

Ideas descartadas:

- **No:** banco de tiempo. Los segundos sobrantes pasaban a la travesía siguiente y se podían cobrar o guardar. Exigía un momento para decidir, con otra tecla u otra pantalla.
- **No:** troncos que pagan más cuanto más tiempo se viaja en ellos. Premiaba esperar, lo contrario de calcular el momento de cruzar.

## Riesgos

| Riesgo                                                                             | Mitigación                                                                                                                           |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Un jugador experto va siempre a los nenúfares ×3 y la elección se vuelve rutina    | Solo hay dos por ronda, y su margen de error baja con la velocidad. Si al probarlo domina, se ajustan los valores en `constants.ts`. |
| Desde el nivel 11 la dificultad no crece y una partida perfecta podría no terminar | Se acepta. No hay vidas extra y la puntuación se detiene en `MAX_SCORE`.                                                             |
| Los carriles no tienen azar y se pueden memorizar los primeros segundos            | Se acepta. Los desfases dependen del tiempo real de cada travesía, y en cuanto dos partidas se separan dejan de coincidir.           |
| Quien empieza puede terminar con 0 puntos y no poder guardar                       | El nivel 1 da 30 s y ventanas de 1 s o más en todos los saltos.                                                                      |
| La puntuación crece con el nivel y puede ocupar "TOP JUGADORES · HOY"              | Se acepta. Es un límite conocido de SPEC 06 y no afecta al ranking propio.                                                           |

## Lo que **no** está en este spec

- Sonido, animación del salto y partículas.
- Controles táctiles, ratón y teclas alternativas.
- Enemigos en el río, troncos que se hunden, objetos y power-ups.
- Carriles aleatorios o distintos por nivel.
- Vidas extra.
- Cambios en los textos, la portada o la posición del catálogo.
- Cambios en el contrato `GameEngine`, el Reproductor o las tablas.

Cada uno, si llega, va en su propio spec.
