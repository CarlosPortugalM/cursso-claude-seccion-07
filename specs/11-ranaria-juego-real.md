# SPEC 11 — RANARIA: autopista y río con leaderboard

> **Estado:** Implementado.
> **Depende de:** SPEC 05, SPEC 06, SPEC 10
> **Fecha:** 2026-12-30
> **Objetivo:** Crear el motor de RANARIA, una rana que cruza una autopista y un río hasta cinco nenúfares, para jugarlo en `/games/ranaria/play` y competir en su ranking real.

## Por qué existe este spec

RANARIA ya está en el catálogo, pero no tiene motor: el Reproductor simula su puntuación y no la guarda.

Las reglas salen de `specs/game-jam/frogger/01-forgger-core.md`, ya aprobado. Aquel spec estaba escrito para otra arquitectura y tenía medidas contradictorias. Este conserva sus reglas, adapta la parte técnica y lo sustituye para la implementación.

El motor sigue el contrato de SPEC 05, el ranking reutiliza el de SPEC 06 y los controles táctiles, los de SPEC 10. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

## Alcance

**Dentro:**

- Motor `ranaria` en `games/ranaria/`, registrado en `games/registry.ts`.
- Mapa de 16×14 celdas de 40 px: 5 carriles de autopista, 6 de río, 2 filas seguras y la fila de metas.
- Rana que salta una celda por pulsación, con una animación de 120 ms.
- Coches y camiones que atropellan.
- Troncos y grupos de tortugas que arrastran a la rana. Las tortugas se sumergen.
- 5 bocas con nenúfar. Al llenarlas se completa la ronda y sube el nivel.
- Temporizador por travesía, de 15 s a 10 s.
- 3 vidas.
- Puntos por avanzar, por llegar, por tiempo sobrante y por ronda.
- Barra de tiempo dibujada en el canvas.
- Dibujo vectorial con la paleta neón de la plataforma.
- Controles táctiles en `meta.touch` y vista estrecha en vertical, con las piezas de SPEC 10.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.

**Fuera de alcance (para specs futuros):**

- Sonido.
- Imágenes y sprites.
- Explosiones y partículas al morir.
- Mosca en las bocas, cocodrilos y otros power-ups o enemigos.
- Vidas extra.
- Cambios en los textos, la portada o la posición del catálogo.
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

Las skins no forman parte del plan. Las añade después `skin-designer`, que lanza `/spec-impl-game`.

## Reglas del juego

### Controles

| Tecla           | Acción                                                    |
| --------------- | --------------------------------------------------------- |
| `↑` `↓` `←` `→` | Salta una celda en esa dirección.                         |
| `Espacio`       | Empieza la partida. Durante el juego, salta hacia arriba. |
| `P` / `Escape`  | Pausa y reanuda.                                          |

En móvil:

| Botón              | Tecla | Texto |
| ------------------ | ----- | ----- |
| Cruceta, arriba    | `↑`   | ▲     |
| Cruceta, izquierda | `←`   | ◀     |
| Cruceta, derecha   | `→`   | ▶     |
| Cruceta, abajo     | `↓`   | ▼     |

- **Opción previa:** no hay.
- **Vista en vertical:** zona de 640×600 desde (80, 0). Contiene el mapa y la barra de tiempo, así que no se recoloca nada.
- Cada pulsación es un salto. Se ignora `event.repeat`: mantener la tecla no repite.
- Una pulsación durante un salto queda pendiente y se ejecuta al terminar. Solo se guarda la última.
- La pulsación pendiente se borra al llegar, al morir, al pausar, en `detach` y en `restart()`.

### Mapa

El mapa mide 640×560 px. Se dibuja desde X = 80, Y = 0 en el mundo de 800×600. Las X de este spec son relativas al mapa, de 0 a 640.

| Fila | Y       | Contenido                           |
| ---- | ------- | ----------------------------------- |
| 0    | 0       | Metas: 5 bocas separadas por orilla |
| 1–6  | 40–240  | Río                                 |
| 7    | 280     | Mediana, sin peligros               |
| 8–12 | 320–480 | Autopista                           |
| 13   | 520     | Salida, sin peligros                |

- **Barra de tiempo:** franja de 40 px bajo el mapa, de Y = 560 a Y = 600.
- **Laterales:** dos bandas de 80 px, sin información.
- **Salida de la rana:** columna 7, centro en X = 300.
- **Bocas:** ocupan las columnas 1–2, 4–5, 7–8, 10–11 y 13–14. Sus centros son X = 80, 200, 320, 440 y 560.

### Carriles

Velocidades del nivel 1. "Separación" es la distancia entre el borde izquierdo de un elemento y el del siguiente. "Recorrido" es separación × número.

| Fila | Elemento            | Dirección | Velocidad | Largo  | Separación | N.º | Recorrido |
| ---- | ------------------- | --------- | --------- | ------ | ---------- | --- | --------- |
| 1    | Tronco              | derecha   | 80 px/s   | 160 px | 280 px     | 3   | 840 px    |
| 2    | Tronco              | izquierda | 110 px/s  | 120 px | 260 px     | 3   | 780 px    |
| 3    | Grupo de 2 tortugas | derecha   | 90 px/s   | 80 px  | 200 px     | 4   | 800 px    |
| 4    | Tronco              | izquierda | 100 px/s  | 160 px | 280 px     | 3   | 840 px    |
| 5    | Tronco              | derecha   | 60 px/s   | 120 px | 260 px     | 3   | 780 px    |
| 6    | Grupo de 3 tortugas | izquierda | 70 px/s   | 120 px | 260 px     | 3   | 780 px    |
| 8    | Coche               | izquierda | 240 px/s  | 40 px  | 360 px     | 2   | 720 px    |
| 9    | Coche largo         | derecha   | 180 px/s  | 80 px  | 280 px     | 3   | 840 px    |
| 10   | Camión              | izquierda | 100 px/s  | 120 px | 280 px     | 3   | 840 px    |
| 11   | Coche               | derecha   | 120 px/s  | 40 px  | 240 px     | 3   | 720 px    |
| 12   | Coche               | izquierda | 90 px/s   | 40 px  | 240 px     | 3   | 720 px    |

- Un elemento que sale por un lado vuelve a entrar por el contrario. El recorrido es siempre mayor o igual que 640 + largo, así que el cambio no se ve.
- Cada carril guarda solo un desfase. Las posiciones se calculan: `borde izquierdo de i = mod(desfase + i × separación, recorrido) - largo`.
- El desfase inicial es 40 × fila px. No hay azar.
- Los elementos se recortan al borde del mapa: no se ven en los laterales.

**Inmersión de las tortugas:** ciclo de 4,5 s, con 3 s visibles y 1,5 s bajo el agua.

- Cada grupo de un carril va desfasado 4,5 / N.º segundos respecto al anterior.
- En los últimos 0,6 s visibles, el grupo parpadea como aviso.
- El ciclo no se acelera con el nivel.

### Salto

- Dura 0,12 s. La rana se dibuja interpolada entre origen y destino, con las patas extendidas.
- Durante el salto no se comprueban choques ni agua. Todo se resuelve al caer.
- `←` y `→` se ignoran si el centro de destino queda por debajo de X = 20 o por encima de X = 620.
- `↓` se ignora en la fila 13.
- En el río, la X es continua. Un salto lateral se suma al arrastre del carril; uno vertical conserva la X.
- Al caer en una fila que no es de río ni de metas, la X se ajusta al centro de la columna en la que está.

### Colisiones

`x` es el centro de la rana. Solo se comprueba su fila, en cada frame en que no salta.

- **Vehículo:** hay choque si `|x - centro del vehículo| < largo / 2 + 12`.
- **Apoyo:** la rana está a salvo si `x` está entre `borde izquierdo - 8` y `borde derecho + 8` de un tronco o de un grupo de tortugas visible. Si no, cae al agua.
- **Bordes del río:** la rana muere si el arrastre la lleva a `x < 0` o `x > 640`.
- **Meta:** al caer en la fila 0, entra en una boca si `x` está a menos de 40 px de su centro y la boca está libre. En la orilla o en una boca ocupada, muere.

Orden de cada actualización en `playing`:

1. Si hay una espera de llegada o de muerte, se descuenta `dt` y no se hace nada más.
2. Avanzan los carriles, el ciclo de las tortugas y el arrastre de la rana.
3. Avanza el salto en curso o empieza el pendiente.
4. Si el salto acaba en la fila 0, se resuelve la llegada y termina la actualización.
5. Se descuenta `dt` del tiempo.
6. Se comprueban vehículo, apoyo, bordes y tiempo agotado. Se pierde una vida como mucho.

### Llegada y muerte

- **Llegada (0,4 s):** se suman los puntos y la boca muestra una rana. Después, la rana vuelve a la salida con el tiempo completo.
- **Fin de ronda:** al llenar la quinta boca se suman 200 puntos. Tras la espera, se vacían las bocas y sube el nivel.
- **Muerte (0,8 s):** se resta una vida en el momento del golpe y la rana se ve gris, con una cruz. Después, vuelve a la salida con el tiempo completo.
- Morir conserva la puntuación, el nivel y las bocas llenas.
- Al morir en la última vida no hay espera: la partida termina en ese frame.
- Durante las esperas, los carriles y el tiempo se detienen.
- Los carriles no se reinician al morir ni al cambiar de nivel. Solo con `restart()`.

### Puntuación, vidas y nivel

| Acción                                     | Puntos                  |
| ------------------------------------------ | ----------------------- |
| Pisar una fila más alta que las anteriores | 10                      |
| Ocupar una boca                            | 50                      |
| Tiempo sobrante al ocupar una boca         | 10 × segundos restantes |
| Completar las 5 bocas                      | 200                     |

- **Avance:** la fila más alta se cuenta por travesía y vuelve a cero al llegar o al morir. Una travesía completa son 13 filas: 130 puntos. La fila de metas solo cuenta si la rana entra en una boca.
- **Segundos restantes:** `ceil(tiempo)`.
- **Ejemplo:** llegar con 8 s da 130 + 50 + 80 = 260 puntos.
- La puntuación se detiene en `MAX_SCORE`.
- **Vidas:** 3. Se pierde una por atropello, agua, inmersión de la tortuga, borde del río, meta fallida o tiempo agotado.
- **Nivel:** sube 1 por ronda.
  - Factor de velocidad: `min(2, 1 + 0,15 × (nivel - 1))`, para los 11 carriles.
  - Tiempo por travesía: `max(10, 15 - (nivel - 1))` segundos.
- **Fin de la partida:** se pierde la última vida o se pulsa FIN.

| Nivel    | Factor | Tiempo |
| -------- | ------ | ------ |
| 1        | 1,00   | 15 s   |
| 2        | 1,15   | 14 s   |
| 4        | 1,45   | 12 s   |
| 6        | 1,75   | 10 s   |
| 8 y sig. | 2,00   | 10 s   |

**Comprobación:** estos carriles se simularon en los niveles 1 a 10, con 60 arranques al azar por nivel y 0,2 s de pausa tras cada salto. Las 5 bocas se alcanzaron siempre. El peor caso tardó 9,6 s en el nivel 1, con 15 s de límite, y 8,1 s con el límite de 10 s.

### Aspecto

| Elemento                      | Color                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| Autopista, franja y laterales | `#0a0a0f` (`--bg`)                                                                              |
| Líneas entre carriles         | `#8a8fb5` con opacidad 0,3                                                                      |
| Salida, mediana y orilla      | `#0d2a1c`                                                                                       |
| Río y bocas                   | `#001f2a`                                                                                       |
| Rana                          | verde `#00ff88`, ojos `#ffffff` y `#0a0a0f`                                                     |
| Rana muerta                   | `#8a8fb5`, con una cruz `#ffffff`                                                               |
| Coches de las filas 8 y 12    | magenta `#ff006e`                                                                               |
| Coches de la fila 11          | amarillo `#f5ff00`                                                                              |
| Coches largos de la fila 9    | cian `#00f5ff`                                                                                  |
| Camiones                      | violeta `#d040ff`                                                                               |
| Troncos                       | naranja `#ff7700`                                                                               |
| Tortugas                      | cian `#00f5ff`; sumergidas, solo contorno con opacidad 0,25                                     |
| Nenúfar de una boca libre     | borde verde `#00ff88`                                                                           |
| Barra de tiempo               | verde `#00ff88`, amarillo `#f5ff00` por debajo del 50 % y magenta `#ff006e` por debajo del 25 % |
| Texto                         | `#e6e9ff` (`--ink`)                                                                             |

- **Rana:** elipse de 28×24 px con 2 ojos y 4 patas. Mira hacia el último salto.
- **Vehículos:** rectángulos de 28 px de alto con ruedas. El camión distingue la cabina.
- **Troncos:** rectángulos de 30 px de alto con vetas.
- **Tortugas:** un caparazón redondo de 30 px por celda.
- **Glow:** `shadowBlur` de 8 px en la rana y los vehículos.
- **Franja inferior:** `TIEMPO` en X = 100 del mundo y una barra de 440×16 px desde (220, 572), proporcional al tiempo restante.

Puntuación, vidas y nivel los pinta React en el HUD.

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
ranaria: {
  load: () => import("./ranaria/engine").then((m) => m.createRanariaEngine),
  meta: {
    controls: "FLECHAS O ESPACIO SALTAR · LLENA LOS 5 NENÚFARES",
    lives: 3,
    touch: {
      buttons: [
        { code: "ArrowUp", text: "▲", label: "Saltar hacia arriba", zone: "left", col: 2, row: 1 },
        { code: "ArrowLeft", text: "◀", label: "Saltar a la izquierda", zone: "left", col: 1, row: 2 },
        { code: "ArrowRight", text: "▶", label: "Saltar a la derecha", zone: "left", col: 3, row: 2 },
        { code: "ArrowDown", text: "▼", label: "Saltar hacia abajo", zone: "left", col: 2, row: 3 },
      ],
      // El mapa y la barra de tiempo.
      narrow: { w: 640, h: 600 },
    },
  },
},
```

La entrada `ranaria` del catálogo no cambia, así que no hay migración. Sus textos hablan de coches, troncos, nenúfares y tiempo, y el juego cumple las cuatro cosas.

```ts
// games/ranaria/entities.ts
type Lane = {
  row: number;
  kind: "car" | "truck" | "log" | "turtle";
  dir: 1 | -1;
  speed: number; // px/s en el nivel 1
  length: number;
  spacing: number;
  count: number;
};
type Direction = "up" | "down" | "left" | "right";
type Hop = {
  fromX: number;
  fromRow: number;
  toX: number;
  toRow: number;
  time: number;
};
type Wait = { kind: "arrived" | "dead"; timeLeft: number };
```

- Los 11 carriles son una constante de solo lectura. Los desfases viven dentro de `createRanariaEngine`.
- Las esperas y el salto son estados internos: hacia fuera, la fase sigue siendo `playing`.
- Todos los contadores avanzan con `dt` y solo en `playing`.

## Archivos

Nuevos:

- `games/ranaria/constants.ts`: dimensiones, tiempos, puntos, carriles, bocas y `PALETTE`.
- `games/ranaria/entities.ts`: tipos, funciones puras de posición, colisión y nivel, y funciones de dibujo.
- `games/ranaria/engine.ts`: `createRanariaEngine: CreateEngine`.

Modificados:

- `games/registry.ts`: entrada `ranaria`.
- `references/implemented-games.md`: fila de RANARIA.

## Plan de implementación

Las pruebas se hacen con las variables públicas de Supabase vacías. Así ninguna partida a medias llega al ranking público.

1. Leer las dos guías y `games/serpentina/engine.ts`. Crear `constants.ts` y la parte pura de `entities.ts`: posiciones, inmersión, colisiones, bocas, factor y tiempo. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. Crear `engine.ts` con el ciclo de vida, las fases, la vista estrecha y el dibujo del mapa quieto. Registrarlo con sus botones táctiles. Verificación: en `/games/ranaria/play` se puede empezar, pausar y terminar con FIN.
3. Añadir el movimiento de los 11 carriles, la inmersión y el dibujo de vehículos, troncos y tortugas. Verificación: cada carril va en su dirección y sus elementos vuelven a entrar por el otro lado.
4. Añadir la rana, sus saltos animados y la pulsación pendiente. Verificación: cada flecha mueve una celda y no se sale por los lados.
5. Añadir el atropello, el agua, el arrastre, las vidas y la espera de muerte. Verificación: un tronco arrastra a la rana, y morir 3 veces abre el modal.
6. Añadir el temporizador y su barra. Verificación: sin tocar nada, se pierde una vida a los 15 s.
7. Añadir las bocas, los puntos, el fin de ronda y el nivel. Verificación: al llenar las 5 bocas, el HUD muestra nivel 02 y el tiempo baja a 14 s.
8. Añadir RANARIA a `references/implemented-games.md`. Verificación: `npm run build` termina sin errores.

## Criterios de aceptación

Juego:

- [ ] Se distinguen la autopista, el río, las filas seguras y las 5 bocas.
- [ ] La rana empieza en la fila inferior, en la columna 7.
- [ ] Cada pulsación la mueve exactamente 40 px en 0,12 s. Mantener la tecla no repite.
- [ ] La rana no puede saltar fuera de los lados del mapa.
- [ ] Vehículos, troncos y tortugas salen por un lado y vuelven a entrar por el otro.
- [ ] Las tortugas pasan 3 s visibles y 1,5 s sumergidas, y parpadean antes de hundirse.
- [ ] Un vehículo, el agua, una tortuga que se sumerge, el borde del río y el tiempo agotado cuestan una vida cada uno.
- [ ] Caer en la orilla de la fila 0 o en una boca ocupada cuesta una vida.
- [ ] Llegar a una boca libre con 8 s suma 260 puntos en total, contando el avance.
- [ ] Bajar y volver a subir no suma puntos.
- [ ] Llenar las 5 bocas suma 200 puntos, las vacía y sube el nivel.
- [ ] En el nivel 2, los carriles van un 15 % más rápido y el tiempo empieza en 14 s.
- [ ] Al perder la tercera vida se abre el modal con la misma puntuación que el HUD.

Plataforma:

- [ ] Al entrar en `/games/ranaria/play` se ve RANARIA, sus controles y "PULSA ESPACIO PARA EMPEZAR", y nada se mueve.
- [ ] El HUD empieza con puntuación 0, nivel 01 y 3 vidas, y se actualiza al momento.
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, nada salta de posición y los contadores siguen donde estaban.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con todo a cero.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal no afecta al juego.
- [ ] La imagen ocupa toda la CRT sin deformarse y se ve nítida con `devicePixelRatio` 2.
- [ ] Ningún texto visible usa el nombre comercial del juego original.

Móvil (ventana de 360×740 y de 844×390, con pantalla táctil):

- [ ] Una partida entera se juega solo con los botones: empezar, saltar, pausar, reanudar y terminar.
- [ ] Ningún texto del canvas nombra teclas.
- [ ] En vertical se ven el mapa y la barra de tiempo enteros, sin deformarse.
- [ ] Girar el dispositivo pausa la partida y conserva su estado.

Leaderboard:

- [ ] Guardar una partida real, con permiso del usuario porque escribe en el ranking público, crea una fila en `scores` con `game_id = 'ranaria'` y la puntuación del modal.
- [ ] El botón de guardar no permite un segundo envío de la misma partida.
- [ ] La siguiente visita a `/games/ranaria`, `/salon?juego=ranaria` y `/games` ya incluye esa marca.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores en `/games/ranaria/play`.
- [ ] `/games/rocas/play` funciona igual que antes y no descarga el chunk de este motor.
- [ ] Ningún archivo de `games/ranaria/` declara `let` a nivel de módulo.

## Decisiones

Del usuario:

- **Sí:** adaptar el spec original a la arquitectura del proyecto. Un componente y una página propios quedarían fuera del registro de motores, los rankings y las skins.
- **Sí:** nombre RANARIA e id `ranaria`. El nombre comercial no puede verse, y la entrada ya existe en el catálogo.

Conservadas del spec original:

- **Sí:** cuadrícula de 16×14, salto de 120 ms, 3 vidas, 5 bocas, tortugas que se sumergen y la misma tabla de puntos.
- **No:** sprites, power-ups ni enemigos en el río. Van en otro spec.

Cambiada tras la implementación, a petición del usuario:

- **Sí:** `Espacio` salta hacia arriba durante el juego. La pulsación que empieza la partida no salta.

Cambiadas respecto al original:

- **Sí:** mapa de 640×560 dentro del mundo de 800×600. El original decía también 480×640, y el Reproductor exige 4:3.
- **Sí:** barra de tiempo bajo el mapa. En la fila 0 taparía las metas.
- **No:** puntuación, vidas y nivel en el canvas. Los pinta React en todos los juegos.
- **Sí:** velocidades en px/s, no por frame. Así no dependen de los fps.
- **Sí:** controles táctiles. Son obligatorios desde SPEC 10.
- **No:** `insert` en `games`. La fila ya existe, con color `green`; `lime` no es un valor válido.
- **No:** inserción abierta en Supabase. Solo escribe `saveScore`.

Añadidas porque el original no las concretaba:

- **Sí:** velocidad máxima ×2 y tiempo mínimo de 10 s. Sin tope, los niveles altos serían imposibles.
- **Sí:** el avance puntúa por travesía. Por ronda, solo la primera de las cinco daría puntos.
- **Sí:** esperas de 0,4 s y 0,8 s, y parpadeo antes de la inmersión. El jugador entiende qué ha pasado y puede reaccionar.
- **Sí:** 12 px de caja y 8 px de tolerancia en los apoyos. Perdona los roces.

## Riesgos

| Riesgo                                                 | Mitigación                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Un vehículo rápido atraviesa a la rana en un frame.    | A 480 px/s y con `dt` de 0,05 s avanza 24 px. El choque más corto abarca 64 px. |
| La rana cruza un carril sin peligro mientras salta.    | Es intencionado: dura 0,12 s y la caída sí se comprueba.                        |
| Las tortugas se hunden justo al caer y parece injusto. | Parpadean 0,6 s antes. Un salto dura 0,12 s.                                    |
| Un jugador muy bueno alarga la partida.                | No hay vidas extra y la puntuación se detiene en `MAX_SCORE`.                   |

## Lo que **no** está en este spec

- Sonido, sprites y partículas.
- Power-ups, enemigos en el río y vidas extra.
- Las tres propuestas `ranaria-*` de `specs/game-jam/`.
- Cambios en el catálogo, el Reproductor o Supabase.

Cada uno, si llega, va en su propio spec.
