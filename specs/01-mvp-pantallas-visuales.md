# SPEC 01 — MVP visual: las cinco pantallas de Arcade Vault

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-13
> **Objetivo:** Implementar en Next.js las cinco pantallas de `references/templates/` (Biblioteca, Detalle, Reproductor, Acceso y Salón de la Fama) con datos mock y sin ningún juego real.

## Por qué existe este spec

La plantilla de `references/templates/` es un prototipo SPA (React UMD + Babel + router por hash). Este spec la traslada a la arquitectura real del proyecto (App Router, `cacheComponents`, Server/Client Components) para tener una base navegable sobre la que añadir después juegos, puntuaciones y autenticación reales.

El tema visual ya está portado: `app/globals.css` contiene todas las clases de `styles.css` y `app/layout.tsx` carga las fuentes con `next/font`. Este spec no rehace estilos; los consume.

## Alcance

**Dentro:**

- Rutas App Router para las cinco pantallas:
  - `/` → Biblioteca (hero, buscador, chips de categoría, grilla de tarjetas con efecto tilt, estado "NO HAY RESULTADOS").
  - `/juegos/[id]` → Detalle (portada, tags, descripción, stat-strip, acciones, leaderboard de 10 filas).
  - `/juegos/[id]/jugar` → Reproductor (HUD, pantalla CRT decorativa, puntuación simulada, pausa, modal "FIN DEL JUEGO").
  - `/acceso` → Acceso (pestañas Iniciar sesión / Crear cuenta, formulario, invitado, botones sociales inertes).
  - `/salon` → Salón de la Fama (pestañas por juego vía `?juego=`, podio, tabla de 12 filas, fila "TU MEJOR MARCA" si hay sesión).
- Nav global (escritorio + panel móvil con hamburguesa) y footer en `app/layout.tsx`.
- Datos mock tipados en `lib/games.ts` (8 juegos, categorías, `seededScores` determinista).
- Sesión mock en `localStorage` (`av_user`): iniciar sesión, crear cuenta, cerrar sesión, jugar como invitado.
- Simulación visual del Reproductor tal como la plantilla: puntuación que sube cada 220 ms, nivel que sube, PAUSA/REANUDAR, FIN, JUGAR DE NUEVO, SALIR.
- Ids de juego inexistentes en `/juegos/[id]` y `/juegos/[id]/jugar` devuelven 404 con `notFound()`.

**Fuera de alcance (para specs futuros):**

- Cualquier juego real (canvas, bucle de juego, controles de teclado/táctil).
- Persistencia de puntuaciones: "GUARDAR PUNTUACIÓN" solo cambia el estado visual a "PUNTUACIÓN GUARDADA_".
- Autenticación real (backend, contraseñas, validación, OAuth de Google/GitHub).
- Rankings reales: todas las tablas usan `seededScores`.
- Contador de créditos funcional (se muestra fijo "CRÉDITOS · 03").
- Menú desplegable de usuario.
- Página 404 personalizada (se usa la de Next por defecto).
- Reescritura de estilos a utilidades Tailwind.

## Modelo de datos

```ts
// lib/games.ts
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export type Game = {
  id: string;          // slug, p. ej. "bloque-buster"
  title: string;       // "BLOQUE BUSTER"
  short: string;       // descripción de tarjeta
  long: string;        // descripción de detalle
  cat: Category;
  cover: string;       // clase CSS: "cover-bricks", "cover-tetro", …
  color: GameColor;
  best: number;        // mejor puntuación global mock
  plays: string;       // "12.4K"
};

export type ScoreRow = { rank: number; name: string; score: number; date: string }; // date "DD/MM/2026"

export const GAMES: Game[];                       // los 8 juegos de data.jsx, mismos textos
export const CATS: ("TODOS" | Category)[];        // ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"]
export function getGame(id: string): Game | undefined;
export function seededScores(seed: number, count?: number): ScoreRow[]; // mismo algoritmo que data.jsx
```

```ts
// lib/user.ts  ("use client")
export type User = { name: string };              // name en mayúsculas, máx. 10 caracteres
// Clave localStorage: "av_user" → JSON de User o ausente.
export function useUser(): User | null;           // useSyncExternalStore; null en servidor
export function signIn(user: User): void;         // escribe av_user y notifica suscriptores
export function signOut(): void;                  // borra av_user y notifica suscriptores
```

Convenciones:

- Semillas: Detalle usa `seededScores(id.length * 17 + 3, 10)`; Salón usa `seededScores(id.length * 23 + 7, 12)`. Idénticas a la plantilla.
- Números formateados con `toLocaleString("es-ES")`.
- Fila "TU MEJOR MARCA" del Salón: rango `8 + (id.length % 4)`, puntuación `rows[5].score - 2400`, fecha fija `11/05/2026` (mock de la plantilla).

## Archivos

Nuevos:

- `lib/games.ts`, `lib/user.ts`
- `components/nav.tsx` (client), `components/footer.tsx`
- `components/game-card.tsx` (client), `components/library.tsx` (client)
- `components/game-player.tsx` (client)
- `components/auth-form.tsx` (client)
- `components/hall-of-fame.tsx` (client, por la fila del usuario)
- `app/juegos/[id]/page.tsx`, `app/juegos/[id]/jugar/page.tsx`
- `app/acceso/page.tsx`, `app/salon/page.tsx`

Modificados:

- `app/layout.tsx` (Nav + footer), `app/page.tsx` (Biblioteca).

## Plan de implementación

1. Crear `lib/games.ts` con tipos, `GAMES`, `CATS`, `getGame` y `seededScores`. Verificación: `npx next typegen && npx tsc --noEmit` pasa.
2. Crear `lib/user.ts` con `useUser`, `signIn`, `signOut` sobre `localStorage["av_user"]` (con `try/catch` y `getServerSnapshot` → `null`).
3. Crear `components/nav.tsx` (logo, enlaces con `<Link>`, estado activo con `usePathname`, contador de créditos fijo, botón Iniciar sesión / `NOMBRE ▾` que cierra sesión, hamburguesa + panel móvil) y `components/footer.tsx`. Montarlos en `app/layout.tsx`. Verificación: la Nav aparece en `/` sin errores de hidratación.
4. Crear `components/game-card.tsx` (tilt con `onMouseMove`, botón JUGAR con color por juego) y `components/library.tsx` (buscador + chips + grilla + vacío). Reemplazar `app/page.tsx` por hero + `<Library />`. Las tarjetas navegan a `/juegos/[id]`.
5. Crear `app/juegos/[id]/page.tsx` como Server Component: `await params`, `getGame` o `notFound()`, `generateStaticParams` con los 8 ids, leaderboard con `seededScores`. Botones a `/juegos/[id]/jugar` y `/`.
6. Crear `components/game-player.tsx` con HUD, CRT decorativa, intervalo de puntuación (limpiado en el cleanup del efecto), subida de nivel, overlay de pausa y modal de fin (iniciales, GUARDAR sin persistir, JUGAR DE NUEVO, VOLVER AL VAULT). Nombre inicial desde `useUser()` o `INVITADO`. Crear `app/juegos/[id]/jugar/page.tsx` con `notFound()` y `generateStaticParams`.
7. Crear `components/auth-form.tsx` y `app/acceso/page.tsx`. Enviar llama a `signIn({ name })` y navega a `/` con `router.push`; INVITADO llama a `signOut()` y navega a `/`. Botones sociales sin acción.
8. Crear `components/hall-of-fame.tsx` y `app/salon/page.tsx`. La página lee `searchParams.juego` dentro de un límite `<Suspense>`; si falta o no existe, usa `GAMES[0]`. Las pestañas son `<Link href="/salon?juego=…">`. La fila del usuario se renderiza solo si `useUser()` devuelve sesión.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` y `npx next typegen && npx tsc --noEmit` terminan sin errores.
- [ ] La consola del navegador no muestra errores ni avisos de hidratación en ninguna de las cinco rutas.
- [ ] `/` muestra 8 tarjetas; escribir "ca" en el buscador deja solo CAÍDA.
- [ ] El chip SHOOTER deja exactamente INVASORES y ROCAS; buscar "zzz" muestra "NO HAY RESULTADOS".
- [ ] Clic en una tarjeta lleva a `/juegos/<id>` con título, descripción larga y 10 filas de leaderboard.
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` responden 404.
- [ ] "▶ JUGAR AHORA" lleva a `/juegos/<id>/jugar` y la puntuación del HUD aumenta sola.
- [ ] PAUSA detiene la puntuación y muestra "EN PAUSA"; REANUDAR la reactiva.
- [ ] FIN abre el modal con la puntuación final; GUARDAR PUNTUACIÓN muestra "▸ PUNTUACIÓN GUARDADA_" y no escribe ninguna clave nueva en `localStorage`.
- [ ] JUGAR DE NUEVO reinicia puntuación a 0, vidas a 3 y nivel a 01.
- [ ] Tras salir del Reproductor con SALIR, React DevTools/consola no registra más actualizaciones de puntuación (el efecto limpió su `setInterval`).
- [ ] En `/acceso`, la pestaña CREAR CUENTA muestra el campo de correo; INICIAR SESIÓN lo oculta.
- [ ] Enviar el formulario con usuario "px_kai" guarda `{"name":"PX_KAI"}` en `av_user`, redirige a `/` y la Nav muestra "PX_KAI ▾".
- [ ] Clic en "PX_KAI ▾" borra `av_user` y la Nav vuelve a mostrar "Iniciar Sesión".
- [ ] Recargar la página con sesión iniciada mantiene el nombre en la Nav.
- [ ] `/salon` muestra BLOQUE BUSTER por defecto; `/salon?juego=caida` marca CAÍDA y cambia podio y tabla.
- [ ] `/salon?juego=inexistente` muestra BLOQUE BUSTER sin error.
- [ ] La fila "▸ TU MEJOR MARCA EN …" aparece en el Salón solo con sesión iniciada.
- [ ] El enlace activo de la Nav es "Biblioteca" en `/`, `/juegos/*` y `/juegos/*/jugar`, y "Salón de la Fama" en `/salon`.
- [ ] Con viewport < 900 px aparece la hamburguesa; abre y cierra el panel móvil, y elegir un enlace lo cierra.

## Decisiones

- **Sí:** rutas reales de App Router (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/acceso`, `/salon`). URLs compartibles, `notFound()` y prefetch de `<Link>`.
- **No:** SPA con router por hash como la plantilla. Desaprovecha Next y rompe con `partialPrefetching`.
- **Sí:** simulación completa del Reproductor (contador, pausa, modal). Permite revisar todos los estados visuales antes del juego real.
- **Sí:** sesión mock en `localStorage["av_user"]` leída con `useSyncExternalStore`. Muestra los estados con y sin sesión sin backend.
- **No:** persistir puntuaciones (`av_scores`). Nadie las leería todavía; la persistencia merece su propio spec.
- **Sí:** reutilizar las clases ya portadas en `app/globals.css`; Tailwind solo sustituye los `style={{}}` inline de la plantilla cuando sea sencillo.
- **No:** reescribir el CSS a utilidades Tailwind. Riesgo de diferencias visuales sin beneficio en el MVP.
- **Sí:** datos mock en `lib/games.ts` con tipos. Importable desde Server Components.
- **No:** JSON en `data/`. Capa extra sin beneficio aún.
- **Sí:** pestaña activa del Salón en `?juego=`. Compartible y compatible con el botón atrás.
- **No:** estado local para la pestaña del Salón. Se pierde al recargar.
- **Sí:** el botón `NOMBRE ▾` cierra sesión directamente, como la plantilla.
- **No:** menú desplegable de usuario. No existe diseño en la plantilla.
- **Sí:** `/acceso` como ruta de autenticación (en español, coherente con `/salon` y `/juegos`).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Desajuste de hidratación por leer `localStorage` en el render | `useSyncExternalStore` con `getServerSnapshot` que devuelve `null`; nada de `localStorage` fuera de efectos o del store. |
| `searchParams` en `/salon` bloquea el prerender con `cacheComponents` | Leer `searchParams` dentro de un componente envuelto en `<Suspense>`. |
| El intervalo del Reproductor sigue vivo cuando `<Activity>` oculta la ruta | El efecto devuelve `clearInterval`; `<Activity>` ejecuta el cleanup al ocultar. |
| `seededScores` con < 3 filas rompería el podio | Siempre se llama con `count` 10 o 12; el algoritmo garantiza `count` filas. |

## Lo que **no** está en este spec

- Juegos jugables.
- Persistencia de puntuaciones y rankings reales.
- Autenticación real y OAuth.
- Créditos funcionales.
- Página 404 personalizada.

Cada uno, si llega, va en su propio spec.
