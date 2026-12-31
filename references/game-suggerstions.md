# Sugerencias de juegos

Registro de lo que ha sugerido el agente `@game-planner`. Las entradas no se borran: solo cambian de estado.

**Estados**

- `Propuesta`: sugerida, a la espera de la decisión del usuario.
- `Aceptada`: el usuario quiere hacerla.
- `Descartada`: el usuario la ha rechazado. El motivo está en su detalle.
- `Implementada`: ya tiene motor en `games/registry.ts`.

## Resumen

| Fecha | Juego | Id | Tipo | Categoría | Encaje (/30) | Estado |
| ----- | ----- | -- | ---- | --------- | ------------ | ------ |
| 2026-12-28 | RANARIA | `ranaria` | Frogger | ARCADE | 27 | Implementada |
| 2026-12-28 | FUSIÓN | `fusion` | 2048 | PUZZLE | 26 | Propuesta |
| 2026-12-28 | TRAMPOLÍN | `trampolin` | Doodle Jump | ARCADE | 26 | Propuesta |
| 2026-12-28 | GLOTÓN | `gloton` | Pac-Man | ARCADE | 25 | Propuesta |
| 2026-12-28 | TERRITORIO | `territorio` | Qix | ARCADE | 25 | Propuesta |
| 2026-12-28 | ALUNIZAJE | `alunizaje` | Lunar Lander | ARCADE | 25 | Propuesta |
| 2026-12-28 | TORRE | `torre` | Stack | ARCADE | 25 | Propuesta |
| 2026-12-28 | ECO | `eco` | Simon | PUZZLE | 25 | Propuesta |
| 2026-12-28 | TUBERÍAS | `tuberias` | Pipe Mania | PUZZLE | 24 | Propuesta |
| 2026-12-28 | BARRA LIBRE | `barra-libre` | Tapper | ARCADE | 24 | Propuesta |
| 2026-12-28 | ESCUDO | `escudo` | Missile Command | SHOOTER | 24 | Propuesta |
| 2026-12-28 | VELOCISTA | `velocista` | Canabalt | ARCADE | 24 | Propuesta |
| 2026-12-28 | INVASORES | `invasores` | Space Invaders | SHOOTER | 23 | Propuesta |
| 2026-12-28 | GEMAS | `gemas` | Bejeweled | PUZZLE | 23 | Propuesta |
| 2026-12-28 | ANDAMIO | `andamio` | Donkey Kong | ARCADE | 23 | Propuesta |
| 2026-12-28 | NITRO | `nitro` | Road Fighter | ARCADE | 22 | Propuesta |
| 2026-12-28 | CÚSPIDE | `cuspide` | Q*bert | ARCADE | 22 | Propuesta |
| 2026-12-28 | EXCAVADOR | `excavador` | Dig Dug | ARCADE | 22 | Propuesta |
| 2026-12-28 | COMPÁS | `compas` | Guitar Hero | ARCADE | 22 | Propuesta |
| 2026-12-28 | PINBALL | `pinball` | Pinball | ARCADE | 22 | Propuesta |

## Detalle

### RANARIA (`ranaria`)

- **Motivo:** aporta una mecánica que falta (cruzar carriles calculando el momento) con cuatro teclas y reglas baratas de implementar. Ya tiene textos y portada en el catálogo.
- **Alternativas descartadas en esta ronda:** GLOTÓN (25): puntúa mejor, pero el laberinto y la IA de los cuatro fantasmas lo encarecen. INVASORES (23): barato, pero sería otro juego de disparos cercano a ROCAS.
- **Veredicto del usuario:** aceptada; implementada con el spec 11 (2026-12-30).

### Ronda de 20 juegos (2026-12-28)

El usuario pidió 20 juegos. Son RANARIA y los 19 siguientes, que comparten estas alternativas descartadas: BURBUJAS (23): agrupa colores como GEMAS. MINAS (21): su ranking natural es por tiempo. DUELO PIXEL (20): solo cabe contra la CPU, y rebotar una pelota ya está en BLOQUE BUSTER.

### FUSIÓN (`fusion`)

- **Motivo:** puzzle de planificación sin prisa, con cuatro teclas y reglas muy baratas.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### TRAMPOLÍN (`trampolin`)

- **Motivo:** aporta ascenso vertical sin fin; la altura da una puntuación clara.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### GLOTÓN (`gloton`)

- **Motivo:** persecución en laberinto con una puntuación que separa muy bien a los jugadores. Ya está en el catálogo; lo encarece la IA de los fantasmas.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### TERRITORIO (`territorio`)

- **Motivo:** conquistar área asumiendo riesgo es una mecánica inédita y muy competitiva. Lo encarece el cálculo de zonas.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### ALUNIZAJE (`alunizaje`)

- **Motivo:** premia la precisión y el ahorro de combustible, sin disparos.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### TORRE (`torre`)

- **Motivo:** juego de ritmo y precisión con una sola tecla, de los más baratos.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### ECO (`eco`)

- **Motivo:** primer juego de memoria, con cuatro teclas y muy barato.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### TUBERÍAS (`tuberias`)

- **Motivo:** puzzle de construir un camino contrarreloj, distinto de encajar piezas.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### BARRA LIBRE (`barra-libre`)

- **Motivo:** aporta gestión de varias filas a la vez bajo presión.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### ESCUDO (`escudo`)

- **Motivo:** disparo de defensa por puntería y anticipación, distinto de ROCAS.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### VELOCISTA (`velocista`)

- **Motivo:** carrera automática con saltos; partidas muy cortas y fáciles de repetir.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### INVASORES (`invasores`)

- **Motivo:** barato y ya está en el catálogo, aunque es otro juego de disparos.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### GEMAS (`gemas`)

- **Motivo:** puzzle de intercambios y cadenas, en versión con tiempo limitado.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### ANDAMIO (`andamio`)

- **Motivo:** primer plataformas del catálogo. Lo encarecen los saltos, las escaleras y el diseño de niveles.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### NITRO (`nitro`)

- **Motivo:** primer juego de conducción. Puntúa por distancia y adelantamientos, no por tiempo.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### CÚSPIDE (`cuspide`)

- **Motivo:** recorrer y pintar una pirámide isométrica aporta movimiento en diagonal.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### EXCAVADOR (`excavador`)

- **Motivo:** el jugador crea su propio laberinto al cavar. Lo encarece la IA enemiga.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### COMPÁS (`compas`)

- **Motivo:** primer juego musical. Lo encarecen la música propia y la sincronización con la pausa.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.

### PINBALL (`pinball`)

- **Motivo:** muy competitivo por puntos, pero con la física más cara de la lista.
- **Alternativas descartadas en esta ronda:** las de la ronda de 20 juegos.
- **Veredicto del usuario:** pendiente.
