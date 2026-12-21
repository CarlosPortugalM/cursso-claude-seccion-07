Spec 05 — ROCAS: primer juego real de la plataforma

**Status:** Aprobado

**Objective:** Portar a TypeScript el juego de `references/started-games/02-claude-asteroids-main/` y hacerlo jugable en `/juegos/rocas/jugar`, dentro del Reproductor existente, mediante un contrato genérico de motor de juego.

**Scope:**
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

**Implementation Plan (from spec):**

1. Leer guía `cacheComponents` y `<Activity>` - Verificar que `npx next typegen && npx tsc --noEmit` pasa.
2. Crear `games/rocas/constants.ts` y `games/rocas/entities.ts` - Port tipado de clases `game.js`.
3. Crear `games/rocas/engine.ts` con `createRocasEngine`:
   - Estado de partida encapsulado.
   - `update`/`draw` portados.
   - Bucle rAF con `dt` limitado.
   - Entrada con `keys` y `justPressed`.
   - Fases, transiciones y emisión de `onState` solo cuando hay cambios.
   - `attach`/`detach` idempotentes.
   - Escalado por `devicePixelRatio`.
4. Crear `games/use-game-engine.ts`:
   - Motor creado una sola vez por montaje del componente, guardado en un `ref`.
   - Efecto llama a `loadEngine(id)` primera vez y a `attach(canvas)` en cada setup.
   - Cleanup llama a `detach()`.
   - Bandera `cancelled` evita `attach` si cleanup ocurre antes de que termine el `import()`.
   -Callbacks leídos desde un `ref` para no recrear el motor.
5. Modificar `components/game-player.tsx` para la rama con motor:
   - `<canvas>` dentro de `.crt-screen`, en lugar de `.game-arena`.
   - HUD con `score`, `lives` y `level` de `EngineState`.
   - Overlay de inicio en fase `ready`: título ROCAS, controles y "PULSA ESPACIO PARA EMPEZAR".
   - Overlay "EN PAUSA" en fase `paused`.
   - `onGameOver` abre el modal.
6. Conectar los botones en la rama con motor:
   - PAUSA/REANUDAR llama a `pause()`/`resume()`.
   - FIN llama a `end()`.
   - JUGAR DE NUEVO llama a `restart()` y cierra el modal.
   - Botones del HUD hacen `blur()` tras el clic.
7. Cambiar el `long` de ROCAS en `lib/games.ts`.

**Acceptance Criteria (selected key items):**
- `npm run build` termina sin errores.
- `npm run lint` y typecheck terminan sin errores.
- La consola del navegador no muestra errores en `/juegos/rocas/jugar`.
- Al entrar en `/juegos/rocas/jugar` se ve la pantalla de inicio con los controles y "PULSA ESPACIO PARA EMPEZAR".
- Pulsar `Espacio` empieza la partida con 4 asteroides grandes y la nave cian en el centro.
- `←` `→` rotan la nave, `↑` la propulsa, `Espacio` dispara. Las flechas y el espacio no hacen scroll.
- Destruir un asteroide grande suma 20 puntos; mediano, 50; pequeño, 100.
- Al chocar con un asteroide el HUD pasa a 2 vidas. La nave reaparece a los 2 s y es invulnerable 3 s.
- Al vaciar el nivel 1, el HUD muestra nivel 02 y aparecen 5 asteroides grandes.
- Recoger el power-up verde muestra "TRIPLE Ns" y cada disparo sale en abanico de 3 balas.
- Perder la tercera vida abre el modal "FIN DEL JUEGO" con la misma puntuación.
- Escribir iniciales con espacios en el input del modal no dispara ni altera la partida.
- GUARDAR PUNTUACIÓN muestra "▸ PUNTUACIÓN GUARDADA_" y no escribe clave nueva en `localStorage`.
- JUGAR DE NUEVO cierra el modal y vuelve a la pantalla de inicio con puntuación 0, 3 vidas y nivel 01.
- El botón PAUSA, `P` y `Escape` muestran "EN PAUSA" y congelan el canvas. REANUDAR los reanuda sin que los objetos salten.
- Tras pulsar PAUSA con el ratón, pulsar `Espacio` no reanuda ni vuelve a pausar.
- FIN durante la partida abre el modal con la puntuación actual.
- Cambiar de pestaña del navegador durante la partida la deja en "EN PAUSA" al volver.
- Navegar a `/games` durante la partida y volver con "atrás" muestra la misma partida (misma puntuación) en "EN PAUSA".
- Con la ruta oculta por `<Activity>`, el Performance panel no registra frames de rAF del motor.
- `/juegos/caida/jugar` y los otros 6 juegos sin motor siguen con la simulación de SPEC 01.
- El canvas ocupa toda la `.crt-screen`, mantiene 4:3 y sus trazos se ven nítidos en `devicePixelRatio` 2.
- El detalle `/juegos/rocas` muestra la nueva descripción, sin la palabra "OVNIs".
- Ningún archivo de `games/` declara variables de módulo mutables (`let` a nivel de módulo).

**Files modified so far (commits):**
- `e09d22f` - Spec 05: Paso 01. Created `games/types.ts` and `games/registry.ts`
- `d5d0150` - Spec 05: Paso 2. Created `games/rocas/constants.ts` and `games/rocas/entities.ts`

**Current working tree:** Has modifications on top of these commits (uncommitted changes from steps 3-7 in progress).
