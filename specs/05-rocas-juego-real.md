# SPEC 05 — ROCAS: primer juego real de la plataforma

> **Estado:** Aprobado.
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-21
> **Objetivo:** Portar a TypeScript el juego de `references/started-games/02-claude-asteroids-main/` y hacerlo jugable en `/juegos/rocas/jugar`, dentro del Reproductor existente, mediante un contrato genérico de motor de juego.

## Por qué existe este spec

Hasta ahora el Reproductor de SPEC 01 (`components/game-player.tsx`) es una simulación: la puntuación sube sola cada 220 ms. Este spec conecta el primer juego real. El juego de referencia es un único `game.js` con estado global, listeners en `window` y un `requestAnimationFrame` que nunca se detiene. Eso no encaja con `<Activity>`, que oculta las rutas sin desmontarlas y vuelve a ejecutar los efectos. Por eso se porta a un motor encapsulado con ciclo de vida explícito.

En `references/started-games/` esperan además Tetris y Arkanoid. El contrato `GameEngine` y el registro se diseñan aquí para que esos juegos se enchufen después sin tocar el Reproductor.

En la plataforma el juego se llama **ROCAS**, la entrada que ya existe en `lib/games.ts`. Tiene paleta neón propia y en ningún sitio se presenta como un juego de terceros.

## Alcance

**Dentro:**

- Contrato genérico `GameEngine` en `games/types.ts`.
- Registro `games/registry.ts` que asocia un id con un motor cargado con `import()` dinámico.
- Port a TypeScript de `game.js` en `games/rocas/`, fiel 1:1 en jugabilidad:
  - Física por tiempo con `dt` limitado a 0,05 s.
  - Espacio toroidal.
  - Asteroides de 3 tamaños: 20, 50 y 100 puntos.
  - 3 vidas, invencibilidad de 3 s al reaparecer y pausa de reaparición de 2 s.
  - Niveles con `3 + nivel` asteroides.
  - Power-up de disparo triple.
- Paleta neón de la plataforma en el canvas, con glow (`shadowBlur`).
- Hook `games/use-game-engine.ts` que carga el motor, lo conecta al canvas y respeta `<Activity>`.
- `GamePlayer`:
  - Usa el motor si el juego tiene uno registrado y conserva la simulación para los demás.
  - Pinta el HUD de React (puntuación, vidas, nivel) con el estado del motor.
  - Abre el modal "FIN DEL JUEGO" al perder la última vida.
- Pantalla de inicio en la CRT: los controles y "PULSA ESPACIO PARA EMPEZAR".
- Pausa con el botón PAUSA/REANUDAR, con las teclas `P` o `Escape`, y automática al ocultarse la pestaña o la ruta.
- El botón FIN termina la partida y abre el modal con la puntuación actual.
- JUGAR DE NUEVO reinicia el motor y lo devuelve a la pantalla de inicio.
- Controles de teclado: `←` `→` rotar, `↑` propulsar, `Espacio` disparar.
- Nueva descripción larga de ROCAS en `lib/games.ts`, sin la mención a OVNIs.

**Fuera de alcance (para specs futuros):**

- Persistencia de puntuaciones. GUARDAR PUNTUACIÓN sigue siendo mock y solo muestra "▸ PUNTUACIÓN GUARDADA_".
- Rankings reales. El leaderboard y el Salón siguen usando `seededScores`.
- Controles táctiles y botones en pantalla para móvil.
- WASD u otros esquemas de teclas.
- Enemigos OVNI o cualquier mecánica que no esté en `game.js`.
- Sonido.
- Portar Tetris y Arkanoid (`references/started-games/03-tetris`, `04-arkanoid`).
- Cambiar los tags del detalle ("TECLADO / TÁCTIL", "RETRO 1985"), que son comunes a todos los juegos.
- Cambiar `best` y `plays` mock de ROCAS.

## Modelo de datos

No hay persistencia. Se introduce el contrato de motor y el registro:

```ts
// games/types.ts
export type EnginePhase = "ready" | "playing" | "paused" | "over";

export type EngineState = {
  phase: EnginePhase;
  score: number;
  lives: number;
  level: number;
};

export type EngineCallbacks = {
  onState: (state: EngineState) => void; // solo cuando cambia algún campo, nunca por frame
  onGameOver: (finalScore: number) => void;
};

export interface GameEngine {
  attach(canvas: HTMLCanvasElement): void; // registra listeners y arranca el rAF. Idempotente.
  detach(): void; // pausa si está en "playing", cancela el rAF y quita los listeners. Idempotente.
  pause(): void; // "playing" → "paused"
  resume(): void; // "paused" → "playing"
  end(): void; // cualquier fase salvo "over" → "over" + onGameOver
  restart(): void; // reinicia la partida y vuelve a "ready"
}

export type CreateEngine = (callbacks: EngineCallbacks) => GameEngine;
```

```ts
// games/registry.ts
export function hasEngine(id: string): boolean;
export function loadEngine(id: string): Promise<CreateEngine> | null; // null si el juego no tiene motor
// Interno: { rocas: () => import("./rocas/engine").then((m) => m.createRocasEngine) }
```

```ts
// games/use-game-engine.ts ("use client")
export function useGameEngine(
  id: string,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  callbacks: EngineCallbacks,
): GameEngine | null; // null mientras carga o si el juego no tiene motor
```

Constantes de ROCAS (`games/rocas/constants.ts`), con los mismos valores que `game.js`:

- Mundo lógico: `W = 800`, `H = 600`.
- Tablas por tamaño: `RADII = [0, 16, 30, 50]`, `SPEEDS = [0, 85, 55, 32]`, `POINTS = [0, 100, 50, 20]`.
- Power-up: `TRIPLE_CHANCE = 0.06`, `TRIPLE_MIN = 5`, `TRIPLE_MAX = 10`, `TRIPLE_SPREAD = 0.2`, `PICKUP_TTL_MIN = 5`, `PICKUP_TTL_MAX = 10`.
- Resto de valores de la nave, las balas y las partículas, idénticos a `game.js`.

Paleta neón (`PALETTE` en `games/rocas/constants.ts`). Son los mismos hex que `app/globals.css`, porque el canvas no lee variables CSS:

| Elemento            | Color                      |
| ------------------- | -------------------------- |
| Fondo               | `#000`                     |
| Nave                | cian `#00f5ff`             |
| Llama del propulsor | magenta `#ff006e`          |
| Asteroides          | amarillo `#f5ff00`         |
| Balas               | `#e6e9ff` (`--ink`)        |
| Power-up            | verde `#00ff88`            |
| Partículas          | amarillo, alfa decreciente |
| Texto "TRIPLE Ns"   | verde, `monospace`         |

Convenciones:

- Las entidades (`Bullet`, `Asteroid`, `Ship`, `Particle`, `PowerUp`) reciben el `ctx` en `draw(ctx)`. No hay `ctx` global.
- Todo el estado vive en la instancia que devuelve `createRocasEngine`. No hay variables de módulo mutables.
- La pausa de reaparición de 2 s es un estado interno del motor (`respawning`). No es una `EnginePhase`: hacia fuera la fase sigue siendo `"playing"`.
- El canvas tiene un tamaño lógico de 800×600. El buffer se escala por `Math.min(devicePixelRatio, 2)` con `ctx.setTransform`, y el CSS lo estira al 100 % de `.crt-screen`, que ya es 4:3.
- El canvas no dibuja puntuación, vidas, nivel ni overlays: eso es del HUD y la CRT de React. La única excepción es el indicador "TRIPLE Ns".
- Teclas del motor: `ArrowLeft`, `ArrowRight`, `ArrowUp`, `Space`, `KeyP`, `Escape`.
- El motor ignora las teclas cuyo `event.target` sea `input`, `textarea` o `contentEditable`.
- El motor hace `preventDefault` de `Space` y de las flechas solo cuando procesa la tecla y la fase no es `"over"`.
- Transiciones de fase:
  - `ready` + `Space` → `playing`.
  - `playing` + `P`/`Esc`/`pause()` → `paused`.
  - `paused` + `P`/`Esc`/`resume()` → `playing`. `Space` no reanuda.
  - Última vida perdida o `end()` → `over`.
  - `restart()` → `ready`.
- `document.visibilitychange` con `hidden` y `detach()` pausan si la fase es `"playing"`.
- Al reanudar se descarta el tiempo transcurrido: el primer `dt` es 0.

## Archivos

Nuevos:

- `games/types.ts` (contrato `GameEngine` y tipos asociados).
- `games/registry.ts` (`hasEngine`, `loadEngine`).
- `games/use-game-engine.ts` (`"use client"`, hook `useGameEngine`).
- `games/rocas/constants.ts` (dimensiones, tablas, power-up, `PALETTE`).
- `games/rocas/entities.ts` (`Bullet`, `Asteroid`, `Ship`, `Particle`, `PowerUp` y utilidades `wrap`, `dist`, `rand`, `randInt`).
- `games/rocas/engine.ts` (`createRocasEngine: CreateEngine`).

Modificados:

- `components/game-player.tsx`: rama de motor real frente a simulación, canvas, overlays y conexión del HUD.
- `lib/games.ts`: nuevo `long` de ROCAS.

No se modifica `app/globals.css`. El canvas usa utilidades Tailwind (`absolute inset-0 block h-full w-full`) y los overlays reutilizan `.crt-content`.

## Plan de implementación

1. Leer en `node_modules/next/dist/docs/` la guía de `cacheComponents` y `<Activity>`, para confirmar cómo se ejecutan los efectos al ocultar y mostrar la ruta. Crear `games/types.ts` y `games/registry.ts` con el mapa vacío. Verificación: `npx next typegen && npx tsc --noEmit` pasa y el Reproductor no cambia.
2. Crear `games/rocas/constants.ts` y `games/rocas/entities.ts`: port tipado de las clases de `game.js`, con `draw(ctx)` y la paleta neón (`shadowBlur` ≈ 8 con `shadowColor` igual al trazo). Nadie las importa todavía. Verificación: `tsc` y `npm run lint` pasan.
3. Crear `games/rocas/engine.ts` con `createRocasEngine`:
   - Estado de partida encapsulado.
   - `update`/`draw` portados.
   - Bucle rAF con `dt` limitado.
   - Entrada con `keys` y `justPressed`.
   - Fases, transiciones y emisión de `onState` solo cuando hay cambios.
   - `attach`/`detach` idempotentes. `detach` cancela el rAF y quita los listeners de `window` y `document`.
   - Escalado por `devicePixelRatio`.
     Registrarlo en `games/registry.ts` como `rocas`.
4. Crear `games/use-game-engine.ts`:
   - El motor se crea una sola vez por montaje del componente y se guarda en un `ref`.
   - El efecto llama a `loadEngine(id)` la primera vez y a `attach(canvas)` en cada setup.
   - El cleanup llama a `detach()`.
   - Una bandera `cancelled` evita el `attach` si el cleanup ocurre antes de que termine el `import()`.
   - Los callbacks se leen desde un `ref` para no recrear el motor.
5. Modificar `components/game-player.tsx` para la rama con motor (`hasEngine(game.id)`):
   - `<canvas>` dentro de `.crt-screen`, en lugar de `.game-arena`.
   - HUD con `score`, `lives` y `level` de `EngineState`.
   - Overlay de inicio en fase `ready`: título ROCAS, controles y "PULSA ESPACIO PARA EMPEZAR".
   - Overlay "EN PAUSA" en fase `paused`, con el texto "PULSA REANUDAR O P PARA CONTINUAR".
   - `onGameOver` abre el modal.
     La rama de simulación queda intacta para los otros 7 juegos. Verificación: ROCAS se juega en `/juegos/rocas/jugar` y `/juegos/caida/jugar` sigue simulado.
6. Conectar los botones en la rama con motor:
   - PAUSA/REANUDAR llama a `pause()`/`resume()`. Su texto sale de la fase.
   - FIN llama a `end()`.
   - JUGAR DE NUEVO llama a `restart()` y cierra el modal.
   - Los botones del HUD hacen `blur()` tras el clic, para que `Space` no vuelva a activarlos.
7. Cambiar el `long` de ROCAS en `lib/games.ts` por: "Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Atrapa el núcleo de disparo triple antes de que se desvanezca."

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` y `npx next typegen && npx tsc --noEmit` terminan sin errores.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación en `/juegos/rocas/jugar`.
- [ ] Al entrar en `/juegos/rocas/jugar` se ve la pantalla de inicio con los controles y "PULSA ESPACIO PARA EMPEZAR". Los asteroides no se mueven y el HUD muestra puntuación 0, 3 vidas y nivel 01.
- [ ] Pulsar `Espacio` empieza la partida con 4 asteroides grandes y la nave cian en el centro, parpadeando.
- [ ] `←` `→` rotan la nave, `↑` la propulsa con llama magenta y `Espacio` dispara. Las flechas y el espacio no hacen scroll en la página.
- [ ] Destruir un asteroide grande suma 20 puntos en el HUD de React; uno mediano, 50; uno pequeño, 100.
- [ ] Al chocar con un asteroide el HUD pasa a 2 vidas. La nave reaparece a los 2 s y es invulnerable 3 s.
- [ ] Al vaciar el nivel 1, el HUD muestra nivel 02 y aparecen 5 asteroides grandes.
- [ ] Recoger el power-up verde muestra "TRIPLE Ns" en el canvas, y cada disparo sale en abanico de 3 balas mientras dura.
- [ ] Perder la tercera vida abre el modal "FIN DEL JUEGO" con la misma puntuación que mostraba el HUD.
- [ ] Escribir iniciales con espacios en el input del modal no dispara ni altera la partida.
- [ ] GUARDAR PUNTUACIÓN muestra "▸ PUNTUACIÓN GUARDADA_" y no escribe ninguna clave nueva en `localStorage`.
- [ ] JUGAR DE NUEVO cierra el modal y vuelve a la pantalla de inicio con puntuación 0, 3 vidas y nivel 01.
- [ ] El botón PAUSA, `P` y `Escape` muestran "EN PAUSA" y congelan el canvas. REANUDAR, `P` y `Escape` lo reanudan sin que los objetos salten de posición.
- [ ] Tras pulsar PAUSA con el ratón, pulsar `Espacio` no reanuda ni vuelve a pausar.
- [ ] FIN durante la partida abre el modal con la puntuación actual.
- [ ] Cambiar de pestaña del navegador durante la partida la deja en "EN PAUSA" al volver.
- [ ] Navegar a `/games` durante la partida y volver con "atrás" muestra la misma partida (misma puntuación) en "EN PAUSA".
- [ ] Con la ruta oculta por `<Activity>`, el Performance panel de DevTools no registra frames de rAF del motor y pulsar `Espacio` en `/games` no altera la partida oculta.
- [ ] `/juegos/caida/jugar` y los otros 6 juegos sin motor siguen con la simulación de SPEC 01.
- [ ] El bundle JavaScript de `/juegos/caida/jugar` no descarga el chunk de `games/rocas/engine.ts`. Se comprueba en la pestaña Network.
- [ ] El canvas ocupa toda la `.crt-screen`, mantiene 4:3 y sus trazos se ven nítidos en una pantalla con `devicePixelRatio` 2.
- [ ] El detalle `/juegos/rocas` muestra la nueva descripción, sin la palabra "OVNIs".
- [ ] Ningún archivo de `games/` declara variables de módulo mutables (`let` a nivel de módulo).

## Decisiones

- **Sí:** reutilizar la entrada `rocas` de `lib/games.ts`. Ya tiene portada, color y categoría coherentes; solo se corrige la descripción.
- **No:** una entrada nueva en el catálogo. Dejaría ROCAS simulado y duplicaría el mismo concepto.
- **Sí:** port a TypeScript con estado encapsulado en una instancia. Es necesario para `<Activity>`, Strict Mode y para tener varias partidas sin fugas.
- **No:** iframe con `game.js` en `public/`. El HUD y el modal de React no conocerían la puntuación.
- **Sí:** HUD y fin de partida en React; el canvas solo dibuja el juego. Mantiene el diseño del Reproductor de SPEC 01.
- **No:** HUD y overlay "GAME OVER" dentro del canvas. Duplicaría información con estilos distintos.
- **Sí:** excepción del indicador "TRIPLE Ns" en el canvas. Es específico de ROCAS y no justifica ampliar el contrato genérico.
- **Sí:** paleta neón de la plataforma. Coherente con la CRT y da identidad propia al juego.
- **No:** trazos blancos del original. Desentonan con el resto del Vault.
- **Sí:** contrato mínimo `GameEngine` + registro. Tetris y Arkanoid se podrán añadir sin tocar `GamePlayer`.
- **No:** caso especial `id === "rocas"` en `GamePlayer`. Habría que rehacerlo al llegar el segundo juego.
- **Sí:** `attach`/`detach` en lugar de crear y destruir el motor en cada efecto. `<Activity>` vuelve a ejecutar los efectos al mostrar la ruta, y así la partida se conserva.
- **Sí:** `onState` solo cuando cambia algún campo. Evita 60 renders por segundo del HUD.
- **Sí:** la fase vive en el motor y React la refleja. Una sola fuente de verdad para la pausa, venga del botón o del teclado.
- **Sí:** pausa con botón, `P`/`Esc` y automática al ocultarse la pestaña o la ruta. El jugador no pierde vidas sin estar mirando.
- **Sí:** pantalla "PULSA ESPACIO PARA EMPEZAR". Evita perder vidas mientras carga la página o se leen los controles.
- **No:** arranque inmediato como el original.
- **Sí:** FIN termina la partida y abre el modal. Mismo comportamiento que en la simulación.
- **Sí:** JUGAR DE NUEVO vuelve a `ready`. Es coherente con la pantalla de inicio.
- **Sí:** solo teclado con flechas + espacio. Son los controles del original.
- **No:** táctil ni WASD. Amplían el alcance; van en otro spec si hacen falta.
- **Sí:** jugabilidad fiel 1:1, sin OVNIs. La descripción se ajusta al juego, no al revés.
- **Sí:** GUARDAR PUNTUACIÓN sigue siendo mock. La persistencia real llegará con Auth y la tabla de puntuaciones de Supabase.
- **No:** mejor marca en `localStorage`. Sería código temporal.
- **Sí:** `import()` dinámico en el registro. Los demás juegos no cargan el motor y el servidor nunca evalúa código de canvas.
- **Sí:** carpeta `games/` en la raíz para los motores. Separa la lógica de juego de `components/` y de `lib/`. No choca con la ruta `app/games/` porque está fuera de `app/`.
- **Sí:** escalado por `devicePixelRatio` (máx. 2). Los trazos vectoriales con glow se ven borrosos sin él.

## Riesgos

| Riesgo                                                                          | Mitigación                                                                                                                     |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `<Activity>` oculta la ruta pero el rAF y los listeners de teclado siguen vivos | El cleanup del efecto llama a `detach()`, que cancela el rAF y quita los listeners. Hay criterio de aceptación sobre `/games`. |
| Strict Mode ejecuta el efecto dos veces en desarrollo                           | `attach` y `detach` son idempotentes y el motor se crea una sola vez en un `ref`.                                              |
| El cleanup ocurre antes de que termine el `import()` dinámico                   | Bandera `cancelled` en el efecto: si está activa, no se hace `attach`.                                                         |
| `Space` activa el último botón enfocado (PAUSA, FIN) además de disparar         | `preventDefault` en el motor y `blur()` tras el clic en los botones del HUD.                                                   |
| Las teclas llegan al motor mientras se escriben las iniciales                   | El motor ignora eventos con target `input`, `textarea` o `contentEditable`, y en la fase `over` no procesa teclas.             |
| Un `dt` enorme al reanudar hace que los objetos salten                          | Al reanudar o hacer `attach` se reinicia `lastTime`, y `dt` sigue limitado a 0,05 s.                                           |
| `shadowBlur` es caro en canvas con muchas partículas                            | El glow se aplica a nave, asteroides, balas y power-up, no a las partículas. Si baja de 60 fps, se reduce `shadowBlur`.        |
| Los hex de `PALETTE` se desincronizan de `app/globals.css`                      | Comentario en `constants.ts` que apunta a los tokens de `globals.css`.                                                         |
| El Reproductor importa `useGameEngine` en Server Components                     | `GamePlayer` ya es `"use client"` y el hook también lo es. El registro solo hace `import()` dentro del efecto.                 |

## Lo que **no** está en este spec

- Persistencia de puntuaciones y rankings reales.
- Controles táctiles y WASD.
- OVNIs, sonido u otras mecánicas nuevas.
- Tetris y Arkanoid.
- Cambios en los tags, `best` o `plays` del detalle.

Cada uno, si llega, va en su propio spec.
