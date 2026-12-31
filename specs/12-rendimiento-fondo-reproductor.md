# SPEC 12 — Rendimiento: fondo quieto en el Reproductor

> **Estado:** Aprobado.
> **Depende de:** SPEC 05, SPEC 10
> **Fecha:** 2026-12-30
> **Objetivo:** Parar el fondo animado de la web mientras el Reproductor está abierto, para que los 5 juegos con motor vayan a 60 fps estables en el Mac y en el móvil del usuario.

## Por qué existe este spec

El usuario nota tirones en todos los juegos y con cualquier skin, en un Mac con Chrome y en el móvil. Los abre con `npm run dev`.

La rejilla del fondo (`.av-bg::before`, en `app/globals.css`) anima `background-position` sin parar. Esa propiedad obliga al navegador a repintar en cada frame, también durante la partida.

Mediciones del 2026-12-30 con Chromium en un Mac con Apple M1 y el servidor de desarrollo. Son milisegundos de trabajo por cada segundo de partida, en 3 s por caso. El rango cubre los 5 juegos:

| Escenario                                    | Trabajo             | Fondo animado | Fondo quieto |
| -------------------------------------------- | ------------------- | ------------- | ------------ |
| Escritorio, 1728×1117 a densidad 2           | GPU                 | 166–202       | 57–92        |
| Escritorio, 1728×1117 a densidad 2           | Repintado (`Paint`) | 14–15         | 0–2          |
| Móvil emulado, 390×844 a densidad 3, CPU ÷ 4 | GPU                 | 67–93         | 13–35        |
| Móvil emulado, 390×844 a densidad 3, CPU ÷ 4 | Repintado (`Paint`) | 31–34         | 0            |

- En móvil, el fondo se repinta aunque la consola portátil lo tapa entero.
- Quitar la mezcla de la CRT (`.crt-screen::after`) no redujo el trabajo en ROCAS.
- El código de los motores ocupa entre 15 y 58 ms por segundo.

**Los tirones no se reprodujeron:** todos los casos dieron 100 fps estables. El fondo es el mayor coste común, pero falta confirmar que sea la causa. Por eso el plan empieza y termina midiendo en los equipos del usuario.

## Alcance

**Dentro:**

- Fondo quieto en `/games/[id]/play` en escritorio, también en los juegos simulados.
- Fondo sin pintar en `/games/[id]/play` en modo táctil, donde no se ve.
- Fondo animado de nuevo al salir del Reproductor.
- Medición antes y después, en el Mac y en el móvil, con `npm run dev` y con el build.
- Una norma sobre animaciones en la guía de motores de `spec-juego`.

**Fuera de alcance (para specs futuros):**

- Optimizar el dibujo de los motores: capas en caché, resplandor precalculado o menos resolución.
- Reescribir la animación del fondo con `transform` en el resto de páginas.
- Cambiar la CRT, las skins o cualquier otro aspecto visible.
- Cambiar el límite de `dt` de los motores.
- Un contador de fps en la interfaz o telemetría de rendimiento.
- Mejorar los tiempos de carga.

## Modelo de datos

No hay datos nuevos ni cambios en Supabase. Solo se añade un atributo temporal en `<html>`:

```html
<html data-player-open></html>
```

Existe mientras el Reproductor está visible. No se guarda en ningún sitio.

## Comportamiento

| Situación                          | `.av-bg::before` | `.av-bg` y `.av-noise`        |
| ---------------------------------- | ---------------- | ----------------------------- |
| Cualquier página sin Reproductor   | Animado          | Se pintan                     |
| Reproductor en escritorio          | En pausa         | Se pintan, con la misma forma |
| Reproductor en `(pointer: coarse)` | —                | `display: none`               |

- El fondo está quieto en todas las fases: inicio, partida, pausa y fin.
- Se usa `animation-play-state: paused`, así que la rejilla se queda donde estaba, sin saltos.
- `GamePlayer` pone el atributo en un efecto y lo quita en su limpieza. Con `cacheComponents`, `<Activity>` oculta la ruta sin desmontarla, pero sí limpia sus efectos.
- Hasta que React hidrata la página, el fondo sigue animado.

## Archivos

Modificados:

- `components/game-player.tsx`: efecto que pone y quita `data-player-open`.
- `app/globals.css`: reglas para el fondo con ese atributo.
- `.claude/skills/spec-juego/references/motor.md`: norma sobre animaciones durante la partida.
- Este spec: sección "Resultados", con las mediciones.

## Cómo se mide

1. Abrir `/games/<id>/play`, empezar una partida y ejecutar este código en la consola del navegador. En el móvil, con depuración remota desde el Mac: `chrome://inspect` en Android o el inspector web de Safari en iOS.

   ```js
   (() => {
     const times = [];
     const step = (now) => {
       times.push(now);
       if (now - times[0] < 30000) return requestAnimationFrame(step);
       const gaps = times.slice(1).map((t, i) => t - times[i]);
       gaps.sort((a, b) => a - b);
       console.log({
         fps: (1000 * gaps.length) / (now - times[0]),
         p95: gaps[Math.floor(gaps.length * 0.95)],
         max: gaps[gaps.length - 1],
       });
     };
     requestAnimationFrame(step);
   })();
   ```

2. Jugar los 30 s siguientes sin pausar ni cambiar de pestaña.
3. Anotar `fps`, `p95` y `max` con el juego, el equipo, el navegador y el modo (`dev` o build).

**Objetivo:** `p95` por debajo de 20 ms.

Las partidas de prueba no se guardan, porque llegarían al ranking público. El equipo debe estar enchufado y sin modo de bajo consumo, que puede limitar los fps.

## Plan de implementación

1. Medir los 5 juegos antes de cambiar nada, en el Mac y en el móvil, con `npm run dev` y con el build (`npm run build` y `npm run start`). Las mediciones en el móvil las hace el usuario. Anotarlas en "Resultados". Verificación: la tabla tiene la columna "Antes" completa.
2. Añadir el efecto en `components/game-player.tsx`. Verificación: `<html>` tiene `data-player-open` en el Reproductor y lo pierde al salir, también con "atrás". Nada cambia a la vista.
3. Añadir las reglas en `app/globals.css`. Verificación: el fondo se queda quieto en el Reproductor y se mueve en las demás páginas.
4. Repetir las mediciones del paso 1 y completar la columna "Después". Verificación: cada caso queda marcado como cumplido o no cumplido.
5. Añadir la norma a `motor.md`: durante la partida, fuera del canvas solo se animan `transform` y `opacity`. Verificación: `npm run build` termina sin errores.

Si algún caso no cumple el objetivo en el build tras el paso 4, los motores no se tocan aquí. Se anota qué juego y qué equipo fallan, y eso va en un spec nuevo. Si solo falla con `npm run dev`, se anota como coste del modo desarrollo.

## Criterios de aceptación

Fondo:

- [ ] En `/games/rocas/play`, en escritorio, la rejilla del fondo no se mueve en ninguna fase.
- [ ] En un juego simulado, como `/games/gloton/play`, tampoco se mueve.
- [ ] En modo táctil, `.av-bg` y `.av-noise` tienen `display: none` en el Reproductor.
- [ ] Al salir con SALIR, con la Nav o con "atrás", la rejilla vuelve a moverse y `<html>` no tiene `data-player-open`.
- [ ] Al volver al Reproductor con "adelante", el fondo queda quieto y la partida sigue en "EN PAUSA".
- [ ] En escritorio, una captura del Reproductor solo se diferencia de la anterior en la posición de la rejilla y en el contenido del juego.
- [ ] `/`, `/games`, `/salon` y `/about` se ven y se animan igual que antes.

Rendimiento:

- [ ] Con las mismas condiciones de la tabla inicial, `Paint` queda por debajo de 3 ms por segundo en los 5 juegos.
- [ ] Con el build, los 5 juegos tienen un `p95` por debajo de 20 ms durante 30 s en el Mac del usuario con Chrome.
- [ ] Con el build, los 5 juegos tienen un `p95` por debajo de 20 ms durante 30 s en el móvil del usuario.
- [ ] El usuario confirma que ya no nota tirones.
- [ ] La sección "Resultados" recoge las mediciones de antes y después, en `dev` y en el build.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores, tampoco de hidratación, en `/games/rocas/play`.
- [ ] Ningún archivo de `games/` cambia.

## Resultados

Se completa en los pasos 1 y 4.

| Juego         | Equipo y navegador                | Modo  | `p95` antes | `p95` después | ¿Cumple? |
| ------------- | --------------------------------- | ----- | ----------- | ------------- | -------- |
| ROCAS         | Mac M1, Chromium 158 automatizado | dev   | 10,7 ms     | 11,6 ms       | Sí       |
| CAÍDA         | Mac M1, Chromium 158 automatizado | dev   | 10,7 ms     | 12,0 ms       | Sí       |
| BLOQUE BUSTER | Mac M1, Chromium 158 automatizado | dev   | 11,0 ms     | 11,1 ms       | Sí       |
| SERPENTINA    | Mac M1, Chromium 158 automatizado | dev   | 11,0 ms     | 10,9 ms       | Sí       |
| RANARIA       | Mac M1, Chromium 158 automatizado | dev   | 11,3 ms     | 11,0 ms       | Sí       |
| ROCAS         | Mac M1, Chromium 158 automatizado | build | 11,3 ms     | 11,0 ms       | Sí       |
| CAÍDA         | Mac M1, Chromium 158 automatizado | build | 11,6 ms     | 11,0 ms       | Sí       |
| BLOQUE BUSTER | Mac M1, Chromium 158 automatizado | build | 11,6 ms     | 11,0 ms       | Sí       |
| SERPENTINA    | Mac M1, Chromium 158 automatizado | build | 11,3 ms     | 11,0 ms       | Sí       |
| RANARIA       | Mac M1, Chromium 158 automatizado | build | 11,4 ms     | 11,0 ms       | Sí       |
| ROCAS         | Mac del usuario, Chrome           | dev   | Pendiente   |               |          |
| CAÍDA         | Mac del usuario, Chrome           | dev   | Pendiente   |               |          |
| BLOQUE BUSTER | Mac del usuario, Chrome           | dev   | Pendiente   |               |          |
| SERPENTINA    | Mac del usuario, Chrome           | dev   | Pendiente   |               |          |
| RANARIA       | Mac del usuario, Chrome           | dev   | Pendiente   |               |          |
| ROCAS         | Mac del usuario, Chrome           | build | Pendiente   |               |          |
| CAÍDA         | Mac del usuario, Chrome           | build | Pendiente   |               |          |
| BLOQUE BUSTER | Mac del usuario, Chrome           | build | Pendiente   |               |          |
| SERPENTINA    | Mac del usuario, Chrome           | build | Pendiente   |               |          |
| RANARIA       | Mac del usuario, Chrome           | build | Pendiente   |               |          |
| ROCAS         | Móvil del usuario                 | dev   | Pendiente   |               |          |
| CAÍDA         | Móvil del usuario                 | dev   | Pendiente   |               |          |
| BLOQUE BUSTER | Móvil del usuario                 | dev   | Pendiente   |               |          |
| SERPENTINA    | Móvil del usuario                 | dev   | Pendiente   |               |          |
| RANARIA       | Móvil del usuario                 | dev   | Pendiente   |               |          |
| ROCAS         | Móvil del usuario                 | build | Pendiente   |               |          |
| CAÍDA         | Móvil del usuario                 | build | Pendiente   |               |          |
| BLOQUE BUSTER | Móvil del usuario                 | build | Pendiente   |               |          |
| SERPENTINA    | Móvil del usuario                 | build | Pendiente   |               |          |
| RANARIA       | Móvil del usuario                 | build | Pendiente   |               |          |

Mediciones automáticas del 2026-12-30, a 1728×1117 y densidad 2, con partidas de 30 s jugadas por un script:

- Los 10 casos dieron 100 fps, con un `max` de 12,1 ms y ningún frame por encima de 20 ms.
- Los tirones tampoco se reprodujeron aquí, así que estas filas no sustituyen a las del Chrome y el móvil del usuario.
- Si la partida terminaba, el script la reiniciaba: 1 vez en BLOQUE BUSTER y 4 en RANARIA, en cada modo.

Mediciones automáticas del 2026-12-31, con el fondo quieto y las mismas condiciones:

- Los 10 casos dieron 100 fps, con un `max` de 12,2 ms y ningún frame por encima de 20 ms. El cambio no se nota en los fps de este equipo, que ya eran estables.
- Las series de `dev` y del build se solaparon unos segundos.
- El script reinició la partida 3 veces en BLOQUE BUSTER y 5 en RANARIA, en cada modo.

Coste del fondo el 2026-12-31, en `dev`, con 3 s por caso. Son milisegundos de trabajo por segundo y el rango cubre los 5 juegos:

| Escenario                                    | Trabajo             | Fondo animado | Fondo quieto |
| -------------------------------------------- | ------------------- | ------------- | ------------ |
| Escritorio, 1728×1117 a densidad 2           | GPU                 | 175–214       | 57–113       |
| Escritorio, 1728×1117 a densidad 2           | Repintado (`Paint`) | 12,5–13,7     | 0–0,6        |
| Móvil emulado, 390×844 a densidad 3, CPU ÷ 4 | GPU                 | 59–82         | 10–31        |
| Móvil emulado, 390×844 a densidad 3, CPU ÷ 4 | Repintado (`Paint`) | 21,5–31,1     | 0–1,4        |

Cambio de orden acordado con el usuario el 2026-12-31: las filas "Pendiente" se miden después de los pasos 2 y 3, no antes. Para medir el "antes", se ejecuta `document.documentElement.removeAttribute("data-player-open")` en la consola del Reproductor, que recupera el fondo animado hasta recargar o salir. Así, el antes y el después se miden en la misma sesión.

## Decisiones

Del usuario:

- **Sí:** parar el fondo solo en el Reproductor. El resto de la web conserva su animación.
- **Sí:** solo cambios de aspecto imperceptibles.
- **Sí:** objetivo de 60 fps estables, con el 95 % de los frames por debajo de 20 ms durante 30 s.
- **No:** optimizar los motores en este spec. Se decide con las mediciones del paso 4.

Técnicas:

- **Sí:** atributo en `<html>` desde un efecto. El fondo está en `app/layout.tsx`, fuera del Reproductor, y así el layout no cambia.
- **No:** `body:has(.av-player)`. Con `<Activity>`, el Reproductor sigue en el DOM al salir y el fondo se quedaría parado en otras páginas.
- **No:** `usePathname` en un componente de fondo. Convertiría en componente de cliente algo que solo necesita CSS.
- **Sí:** `animation-play-state: paused` en lugar de `animation: none`, que devolvería la rejilla a su posición inicial de golpe.
- **Sí:** `display: none` en modo táctil. La consola tapa el fondo, así que pintarlo no aporta nada.
- **No:** quitar la mezcla de la CRT. En la medición no redujo el trabajo.
- **Sí:** exigir el objetivo en el build y no en `dev`. El modo desarrollo añade trabajo que el jugador no tendrá.

## Riesgos

| Riesgo                                                                  | Mitigación                                                                                        |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| El fondo no es la causa de los tirones.                                 | Se mide antes y después en los equipos reales. Si no se cumple, los motores van en un spec nuevo. |
| El atributo se queda puesto y el fondo aparece parado en otras páginas. | Lo quita la limpieza del efecto. Un criterio lo comprueba con SALIR, la Nav y "atrás".            |
| Al ocultar el fondo en móvil se ve un parpadeo durante la entrada.      | El `body` ya tiene color de fondo propio. Si se nota, se oculta al terminar `fade-in`.            |
| El móvil limita los fps por ahorro de batería o temperatura.            | Se mide enchufado, sin modo de bajo consumo y tras dejarlo reposar.                               |

## Lo que **no** está en este spec

- Optimización del dibujo de los motores.
- Fondo reescrito con `transform`.
- Cambios en las skins, la CRT o el límite de `dt`.
- Contador de fps y telemetría.
- Tiempos de carga.

Cada uno, si llega, va en su propio spec.
