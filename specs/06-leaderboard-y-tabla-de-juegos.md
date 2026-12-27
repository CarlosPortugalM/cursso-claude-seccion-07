# SPEC 06 — Leaderboard real y tabla de juegos

> **Estado:** Implementado.
> **Depende de:** SPEC 05
> **Fecha:** 2026-12-21
> **Objetivo:** Guardar en Supabase el catálogo de juegos y las puntuaciones de los juegos con motor, y mostrar rankings reales en el Salón, el detalle, la biblioteca y la landing.

## Por qué existe este spec

ROCAS ya es un juego real, pero GUARDAR PUNTUACIÓN no guarda nada y todos los rankings salen de `seededScores`. SPEC 04 dejó listos los clientes de Supabase, sin tablas. Este spec crea las primeras tablas (`games` y `scores`) y sustituye los datos inventados.

Todavía no hay cuentas reales: el login de `/acceso` sigue siendo mock. Por eso las puntuaciones se guardan con un nombre escrito por el jugador, sin verificar.

## Alcance

**Dentro:**

- Tabla `games` con el catálogo completo y sus 8 juegos.
- Tabla `scores` con todas las partidas guardadas.
- Vistas `leaderboard`, `game_stats` y `top_players_24h`.
- RLS: lectura pública y ninguna escritura pública.
- Migraciones SQL versionadas en `supabase/migrations/` y aplicadas al proyecto remoto con el MCP de Supabase.
- Catálogo leído de Supabase, con la constante `GAMES` de `lib/games.ts` como respaldo.
- Server Action `saveScore`, que valida e inserta con una clave secreta de servidor.
- Modal de fin de partida que guarda de verdad en los juegos con motor.
- Ranking por juego con la mejor marca de cada nombre, en `/salon` y `/games/[id]`.
- Fila "TU MEJOR MARCA" del Salón con datos reales, buscados por el nombre de `av_user`.
- "Partidas" y "Mejor global" del detalle, y "MEJOR PUNTUACIÓN" de las tarjetas, calculadas desde `scores`.
- "ÚLTIMAS PUNTUACIONES" y "TOP JUGADORES · HOY" de la landing con datos reales.
- Estados vacío y "SIN SEÑAL" en cada ranking.
- Nuevo texto de la FAQ "¿NECESITO CREAR CUENTA?".

**Fuera de alcance (para specs futuros):**

- Supabase Auth, tabla `profiles` y propiedad verificada de los nombres.
- Guardar puntuaciones de los 7 juegos simulados.
- Límite de frecuencia por IP, moderación de nombres y verificación de partidas en servidor.
- Actualización en tiempo real con Supabase Realtime.
- Panel de administración del catálogo.
- Paginación del ranking y filtros por fecha.
- CLI de Supabase y base de datos local con Docker.
- Las cifras de `HOME_STATS` ("MILES DE PARTIDAS"), que siguen siendo texto fijo.

## Modelo de datos

### Tablas

```sql
create table public.games (
  id text primary key,
  title text not null,
  short text not null,
  long text not null,
  cat text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover text not null,
  color text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  sort_order integer not null unique,
  created_at timestamptz not null default now()
);

create table public.scores (
  id uuid primary key, -- id de partida generado en el navegador
  game_id text not null references public.games (id) on delete restrict,
  player_name text not null
    check (player_name ~ '^[A-Z0-9_]{3,10}$' and player_name <> 'INVITADO'),
  score integer not null check (score between 1 and 9999999),
  created_at timestamptz not null default now()
);

create index scores_ranking_idx
  on public.scores (game_id, player_name, score desc, created_at);
create index scores_recent_idx on public.scores (created_at desc);
```

### Vistas

Todas se crean con `security_invoker = true`, para que respeten RLS.

| Vista             | Columnas                                                | Contenido                                                                                |
| ----------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `leaderboard`     | `game_id`, `player_name`, `score`, `created_at`, `rank` | Una fila por nombre y juego, con su mejor partida.                                       |
| `game_stats`      | `game_id`, `best`, `plays`                              | Puntuación máxima y número de partidas guardadas. Sin fila si el juego no tiene ninguna. |
| `top_players_24h` | `player_name`, `game_id`, `score`, `created_at`         | La mejor partida de cada nombre en las últimas 24 horas, en cualquier juego.             |

Orden y desempate, iguales en las tres pantallas: `score` descendente, `created_at` ascendente e `id` ascendente. `rank` se calcula con `row_number()` por juego, así que no hay puestos repetidos.

### Permisos

- RLS activado en `games` y `scores`.
- Una política `select` con `using (true)` para `anon` y `authenticated` en cada tabla.
- Ninguna política de `insert`, `update` ni `delete`.
- `revoke all` sobre tablas y vistas a `anon` y `authenticated`, seguido de `grant select`.
- `grant select, insert on public.scores` y `grant select on public.games` a `service_role`.

### Variables de entorno

```bash
# .env.template (se añade al bloque de Supabase)
# Secreta: solo servidor. Nunca le pongas el prefijo NEXT_PUBLIC_.
# Sin ella los rankings se leen, pero no se pueden guardar puntuaciones.
SUPABASE_SECRET_KEY=sb_secret_xxxxxxxx
```

### Tipos

```ts
// lib/games.ts — se eliminan `best`, `plays`, `ScoreRow`, `PLAYERS`, `getGame` y `seededScores`
export type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: GameColor;
};
```

```ts
// lib/scores.ts — sin dependencias de servidor
export const PLAYER_NAME_PATTERN = /^[A-Z0-9_]{3,10}$/;
export const MAX_SCORE = 9_999_999;

export type LeaderboardRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // DD/MM/YYYY en UTC
};
export type GameStats = { best: number; plays: number };
export type RecentScoreRow = {
  id: string;
  name: string;
  gameId: string;
  score: number;
  ago: string; // "hace 2 min"
};
export type TopPlayerRow = { rank: number; name: string; score: number };

// Resultado de toda lectura de puntuaciones
export type ScoresResult<T> = { ok: true; data: T } | { ok: false };

export type SaveScoreInput = {
  runId: string;
  gameId: string;
  name: string;
  score: number;
};
export type SaveScoreResult =
  | { status: "saved" }
  | { status: "invalid"; field: "name" | "score" | "game" | "run" }
  | { status: "failed" };

export function normalizePlayerName(raw: string): string; // trim + mayúsculas
export function isValidPlayerName(name: string): boolean; // patrón y distinto de INVITADO
export function createRunId(): string; // UUID v4 con crypto.getRandomValues
```

### Funciones de lectura

```ts
// lib/data/games.ts (servidor)
export async function getGames(): Promise<Game[]>;
export async function getGame(id: string): Promise<Game | undefined>;

// lib/data/scores.ts (servidor)
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoresResult<LeaderboardRow[]>>;
export async function getGameStats(): Promise<
  ScoresResult<Record<string, GameStats>>
>;
export async function getRecentScores(): Promise<
  ScoresResult<RecentScoreRow[]>
>; // 7 filas
export async function getTopPlayersToday(): Promise<
  ScoresResult<TopPlayerRow[]>
>; // 5 filas
export async function getPlayerBest(
  gameId: string,
  name: string,
): Promise<ScoresResult<LeaderboardRow | null>>; // sin caché
```

### Convenciones de caché

| Lectura                                 | Etiqueta | `cacheLife` si funciona                       |
| --------------------------------------- | -------- | --------------------------------------------- |
| `getGames`                              | `games`  | `"hours"`                                     |
| `getLeaderboard`, `getGameStats`        | `scores` | `"hours"`                                     |
| `getRecentScores`, `getTopPlayersToday` | `scores` | `{ stale: 300, revalidate: 60, expire: 300 }` |
| Cualquiera de ellas, si Supabase falla  | la suya  | `{ stale: 300, revalidate: 60, expire: 300 }` |
| `getPlayerBest`                         | —        | Sin caché                                     |

- `expire: 300` es el mínimo que Next incluye en el prerender. Un valor menor obligaría a usar `<Suspense>`.
- `stale: 300` es el mínimo que Next incluye en el App Shell. Con un valor menor, `next dev` muestra un error de consola en `/`.
- Las funciones con `"use cache"` no lanzan errores: devuelven `{ ok: false }` o el catálogo de respaldo.
- El cliente que usan no puede leer `cookies()`. Por eso existe `lib/supabase/public.ts`.
- Cada consulta tiene un timeout de 3000 ms con `AbortSignal.timeout`.
- Un cambio hecho a mano en la tabla `games` puede tardar algo más de una hora en verse.

### Convenciones de guardado

- `saveScore` valida en este orden: `runId` es un UUID, `gameId` tiene motor (`hasEngine`), nombre válido y `score` entero entre 1 y `MAX_SCORE`.
- Un error de clave duplicada (`23505`) se trata como `saved`: es un reintento de la misma partida.
- Cualquier otro error, o la falta de configuración, devuelve `failed` y escribe un `console.error` sin claves ni nombres de jugador.
- Tras insertar, llama a `updateTag("scores")`.

### Ruta de la mejor marca

`GET /api/best?game=<id>&player=<nombre>` devuelve siempre `Cache-Control: no-store`:

```ts
type BestResponse =
  | { ok: true; best: LeaderboardRow | null } // 200
  | { ok: false; error: "INVALID_PARAMS" } // 400
  | { ok: false; error: "SCORES_UNAVAILABLE" }; // 503
```

## Estados de la interfaz

| Situación                       | Ranking (detalle y Salón)               | Cifras ("Mejor global", "Partidas", tarjeta) |
| ------------------------------- | --------------------------------------- | -------------------------------------------- |
| Hay puntuaciones                | Filas reales                            | Valor real                                   |
| Juego con motor, sin partidas   | "SÉ EL PRIMERO EN PUNTUAR"              | "—"                                          |
| Juego sin motor                 | "ESTE JUEGO AÚN NO GUARDA PUNTUACIONES" | "—"                                          |
| Supabase no configurado o caído | "SIN SEÑAL" + "RANKING NO DISPONIBLE"   | "—"                                          |

- **Límites:** 10 filas en el detalle y 12 en el Salón.
- **Podio:** se muestra con al menos una puntuación. Los huecos libres enseñan "—".
- **Salón sin `?juego=`:** abre el primer juego con motor, hoy ROCAS. Un id desconocido hace lo mismo.
- **Landing:** sin datos, cada panel muestra "SIN PARTIDAS RECIENTES". Si la lectura falla, "SIN SEÑAL".

Modal "FIN DEL JUEGO":

| Situación                       | Contenido                                                                  |
| ------------------------------- | -------------------------------------------------------------------------- |
| Juego con motor, puntuación ≥ 1 | Campo de nombre y botón GUARDAR PUNTUACIÓN                                 |
| Juego con motor, puntuación 0   | Sin formulario: "CONSIGUE AL MENOS 1 PUNTO PARA GUARDAR"                   |
| Juego sin motor                 | Sin formulario: "ESTE JUEGO AÚN NO GUARDA PUNTUACIONES"                    |
| Nombre no válido                | Error bajo el campo: "USA DE 3 A 10 CARACTERES: A-Z, 0-9 Y _"              |
| Nombre INVITADO                 | Error bajo el campo: "ELIGE UN NOMBRE PROPIO"                              |
| Guardando                       | Botón desactivado con el texto "GUARDANDO…"                                |
| Guardado                        | "▸ PUNTUACIÓN GUARDADA_"                                                   |
| Fallo                           | "NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO." El formulario conserva el nombre |

El campo empieza con el nombre de `av_user` si es válido, y vacío en otro caso. El HUD sigue mostrando INVITADO cuando no hay sesión.

## Archivos

Nuevos:

- `supabase/migrations/<versión>_create_games.sql` (tabla, permisos y semilla).
- `supabase/migrations/<versión>_create_scores.sql` (tabla, índices, vistas y permisos).
- `lib/supabase/database.types.ts` (tipos generados con el MCP).
- `lib/supabase/public.ts` (cliente de lectura sin cookies, con la publishable key).
- `lib/supabase/admin.ts` (cliente con `SUPABASE_SECRET_KEY` e `import "server-only"`).
- `lib/scores.ts` (tipos, validación y `createRunId`).
- `lib/data/games.ts` y `lib/data/scores.ts` (lecturas).
- `app/games/actions.ts` (`saveScore`).
- `app/api/best/route.ts` (`GET`).
- `components/your-best.tsx` (`"use client"`, fila "TU MEJOR MARCA").
- `components/score-status.tsx` (mensajes de estado vacío y "SIN SEÑAL").

Modificados:

- `.env.template`: `SUPABASE_SECRET_KEY`.
- `lib/games.ts`: nuevo tipo `Game`, y `GAMES` como respaldo.
- `components/game-player.tsx`: guardado real en el modal.
- `components/library.tsx` y `components/game-card.tsx`: catálogo y cifras por props.
- `components/hall-of-fame.tsx`: pasa a Server Component y recibe los datos por props.
- `app/games/page.tsx`, `app/games/[id]/page.tsx`, `app/games/[id]/play/page.tsx`, `app/salon/page.tsx` y `app/page.tsx`: lecturas desde `lib/data/`.
- `components/home/data.ts`: se eliminan `RECENT_SCORES` y `TOP_PLAYERS`, y cambia la FAQ.
- `app/globals.css`: solo si los estados nuevos no se resuelven con clases existentes (`.field-error`, `.toast-saved`) y utilidades de Tailwind.

## Plan de implementación

Los pasos con interfaz (5 a 9) usan la skill `frontend-design`, como pide `CLAUDE.md`, y respetan el estilo existente.

1. Crear y aplicar la migración de `games`:
   - Escribir el SQL con la tabla, RLS, permisos y los 8 juegos de `lib/games.ts`, con `sort_order` de 1 a 8.
   - Aplicarlo con el MCP y nombrar el archivo con la versión que devuelva la lista de migraciones.
   - Verificación: la tabla tiene 8 filas y la app no cambia.
2. Crear y aplicar la migración de `scores`:
   - Escribir el SQL con la tabla, índices, vistas, RLS y permisos.
   - Generar `lib/supabase/database.types.ts`.
   - Verificación: los avisos de seguridad de Supabase no muestran errores en las tablas ni en las vistas.
3. Crear los clientes `lib/supabase/public.ts` y `lib/supabase/admin.ts`, y añadir `SUPABASE_SECRET_KEY` a `.env.template`. Ambos devuelven `null` si falta su configuración. El usuario copia la clave secreta en `.env.local`.
4. Leer el catálogo de Supabase:
   - Leer en `node_modules/next/dist/docs/` las guías de `use cache`, `cacheLife` y `updateTag`.
   - Crear `lib/data/games.ts`. Cero filas o un error devuelven `GAMES`.
   - Cambiar las cinco páginas para que usen `getGames`/`getGame`, incluido `generateStaticParams`, y pasar los juegos por props a `Library` y `HallTabs`.
   - Los tipos `best` y `plays` se conservan en este paso, tomados de `GAMES`.
   - Verificación: todas las pantallas se ven igual que antes.
5. Guardar puntuaciones:
   - Crear `lib/scores.ts` y `app/games/actions.ts`.
   - Generar el `runId` al terminar cada partida y conservarlo entre reintentos.
   - Conectar el modal con todos sus estados.
   - Verificación: una partida de ROCAS aparece en la tabla `scores`.
6. Crear `lib/data/scores.ts` y `components/score-status.tsx`. Mostrar datos reales en el detalle y en las tarjetas. Quitar `best` y `plays` de `Game` y de `GAMES`.
7. Convertir `/salon` a datos reales: podio, tabla, estados y juego por defecto. Retirar de momento la fila "TU MEJOR MARCA".
8. Crear `app/api/best/route.ts` y `components/your-best.tsx`. Devolver la fila "TU MEJOR MARCA" al Salón. Si no hay sesión, no hay marca o la petición falla, la fila no aparece.
9. Conectar los dos paneles de la landing y cambiar la FAQ por: "No. Juega como invitado y guarda tu puntuación con el nombre que elijas."
10. Eliminar `seededScores`, `PLAYERS`, `ScoreRow`, `RECENT_SCORES`, `TOP_PLAYERS` y el `getGame` síncrono de `lib/games.ts`. Verificación: `npm run lint`, la comprobación de tipos y `npm run build` pasan.

## Criterios de aceptación

Base de datos:

- [ ] `public.games` tiene 8 filas, con los mismos textos que `GAMES`.
- [ ] Los archivos de `supabase/migrations/` coinciden en versión y nombre con las migraciones aplicadas en el proyecto remoto.
- [ ] Con la publishable key, un `select` por la API REST sobre `games`, `scores` y las tres vistas devuelve 200.
- [ ] Con la publishable key, un `insert`, `update` o `delete` por la API REST sobre `games` o `scores` es rechazado.
- [ ] La base de datos rechaza un nombre en minúsculas, el nombre INVITADO, una puntuación 0 y una puntuación de 10 000 000.

Guardado:

- [ ] Terminar una partida de ROCAS con puntos y pulsar GUARDAR PUNTUACIÓN crea una fila en `scores` con la puntuación del modal.
- [ ] Sin sesión mock, el campo de nombre empieza vacío. Con sesión `NEONFOX`, empieza con `NEONFOX`.
- [ ] Los nombres `AB`, `HOLA-1` e `INVITADO` muestran su error y no crean ninguna fila.
- [ ] Pulsar dos veces seguidas GUARDAR PUNTUACIÓN crea una sola fila.
- [ ] Llamar a `saveScore` dos veces con el mismo `runId` devuelve `saved` y deja una sola fila.
- [ ] Llamar a `saveScore` con `gameId: "caida"` devuelve `invalid` y no crea ninguna fila.
- [ ] Tras JUGAR DE NUEVO, la siguiente partida se guarda como una fila distinta.
- [ ] El modal de `/games/caida/play` no muestra el campo de nombre.
- [ ] Con puntuación 0, el modal de ROCAS no muestra el campo de nombre.
- [ ] Guardar funciona al abrir la app por HTTP desde otra máquina de la red local.

Rankings:

- [ ] Un nombre con tres partidas de ROCAS aparece una sola vez, con su mejor puntuación.
- [ ] Con dos puntuaciones iguales, la más antigua queda por delante.
- [ ] Tras guardar, la siguiente visita a `/games/rocas`, `/salon?juego=rocas`, `/games` y `/` ya incluye la puntuación.
- [ ] `/games/rocas` muestra como máximo 10 filas y `/salon?juego=rocas`, como máximo 12.
- [ ] "Partidas" de ROCAS es igual al número de filas de ROCAS en `scores`, y "Mejor global" es igual a su puntuación máxima.
- [ ] La tarjeta de ROCAS muestra la misma cifra que "Mejor global". Las otras 7 muestran "—".
- [ ] `/salon` sin parámetros abre ROCAS.
- [ ] Con una sola puntuación, el podio muestra al campeón y "—" en los otros dos puestos.
- [ ] `/salon?juego=caida` muestra "ESTE JUEGO AÚN NO GUARDA PUNTUACIONES".
- [ ] Con sesión mock y una marca guardada, "TU MEJOR MARCA" muestra el puesto real, aunque esté fuera de los 12 primeros. Sin marca, la fila no aparece.
- [ ] "TOP JUGADORES · HOY" no incluye partidas de hace más de 24 horas, una vez pasado el margen de caché de 5 minutos.

Modo degradado y calidad:

- [ ] Sin ninguna variable de Supabase, `npm run build` termina, `/games` muestra los 8 juegos y los rankings muestran "SIN SEÑAL".
- [ ] Con `NEXT_PUBLIC_SUPABASE_URL` apuntando a un host inexistente, `npm run build` termina y ROCAS se puede jugar.
- [ ] Sin `SUPABASE_SECRET_KEY`, los rankings se ven y guardar muestra el mensaje de fallo.
- [ ] `/games/no-existe` responde 404.
- [ ] El texto `sb_secret_` no aparece en ningún archivo de `.next/static`.
- [ ] `npm run lint` y `npx next typegen && npx tsc --noEmit` terminan sin errores.
- [ ] La consola no muestra errores ni avisos de hidratación en `/`, `/games`, `/games/rocas`, `/games/rocas/play` y `/salon`.
- [ ] Una búsqueda de `seededScores`, `RECENT_SCORES` y `TOP_PLAYERS` en `app/`, `components/` y `lib/` no devuelve resultados.

## Decisiones

Datos y seguridad:

- **Sí:** catálogo completo en la tabla `games`. Decisión del usuario; las puntuaciones la referencian con clave foránea.
- **No:** tabla mínima con id y título, ni tabla solo visual.
- **Sí:** conservar `GAMES` como respaldo. La app sigue compilando y funcionando sin Supabase, como desde SPEC 04.
- **Sí:** los motores siguen en `games/registry.ts`. Que un juego tenga motor depende del código desplegado, no de la base de datos.
- **Sí:** invitados con nombre libre. Permite tener un ranking real antes de Auth.
- **No:** esperar a las cuentas reales o usar sesiones anónimas de Supabase. Es trabajo del spec de Auth.
- **Sí:** Server Action con clave secreta. Nadie puede insertar directamente por la API pública.
- **No:** `insert` con la publishable key. Permitiría saltarse la validación de la app.
- **Sí:** validar en la app y también con `check` en la tabla. La base de datos protege aunque falle la app.
- **Sí:** solo validación básica. El límite por IP exige guardar datos derivados de la IP.
- **Sí:** SQL en el repo aplicado con el MCP. El esquema queda en git sin instalar la CLI ni Docker.
- **Sí:** tipos generados de la base de datos. SPEC 04 los aplazó hasta que hubiera tablas.

Ranking:

- **Sí:** guardar todas las partidas y mostrar la mejor de cada nombre. Permite calcular "Partidas" y evita que un nombre ocupe todo el top.
- **Sí:** solo puntúan los juegos con motor. Las puntuaciones simuladas no reflejan habilidad.
- **Sí:** prohibir INVITADO. Todos los invitados compartirían un único puesto.
- **Sí:** cifras calculadas desde `scores`. Las inventadas contradirían al ranking.
- **Sí:** el top de la landing usa la mejor puntuación individual de las últimas 24 horas. Decisión del usuario.
- **Sí:** el Salón abre por defecto el primer juego con motor. El primero del catálogo, BLOQUE BUSTER, estaría siempre vacío.

Arquitectura:

- **Sí:** caché con etiqueta e invalidación al guardar. Pocas consultas y el jugador ve su marca en la siguiente visita.
- **Sí:** `updateTag` en lugar de `revalidateTag`. La siguiente visita espera al dato nuevo.
- **Sí:** una sola etiqueta `scores`. Cada guardado afecta también a la biblioteca y a la landing.
- **Sí:** "TU MEJOR MARCA" con un Route Handler. El nombre vive en `localStorage` y el servidor no lo conoce al renderizar.
- **Sí:** `runId` generado en el navegador como clave primaria. Hace que reintentar sea seguro.
- **No:** `crypto.randomUUID()`. No existe en páginas HTTP que no sean `localhost`, y el proyecto se abre desde la red local.
- **Sí:** un solo spec. Se propuso dividirlo en catálogo y leaderboard, y el usuario prefirió uno.

## Riesgos

| Riesgo                                                                         | Mitigación                                                                                                    |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Alguien falsea puntuaciones llamando a la Server Action                        | Se acepta en este spec. La validación limita el rango y el juego. La verificación real va en otro spec.       |
| Alguien usa el nombre de otra persona                                          | Se acepta hasta tener Auth. "TU MEJOR MARCA" depende del nombre, no de una identidad.                         |
| Nombres ofensivos en un ranking público                                        | Se pueden borrar desde el dashboard. El cambio se ve al caducar la caché o con el siguiente guardado.         |
| La clave secreta acaba en el navegador                                         | Sin prefijo `NEXT_PUBLIC_`, `import "server-only"` y criterio de aceptación sobre `.next/static`.             |
| Un fallo puntual de Supabase queda guardado en caché                           | Los fallos usan `expire: 300` y se vuelven a consultar a partir de 60 segundos.                               |
| `updateTag` vuelve a renderizar `/games/[id]/play` y podría reiniciar el modal | El estado vive en `GamePlayer`, que no cambia de `key`. Se comprueba que el modal sigue abierto tras guardar. |
| El catálogo local y la tabla `games` se desincronizan                          | Comentario en `GAMES`: es un respaldo y hay que actualizarlo en la misma tarea que la migración.              |
| Un juego nuevo en la tabla no tiene portada en el CSS                          | Las portadas son clases de `app/globals.css`. Añadir un juego sigue exigiendo un cambio de código.            |
| El MCP asigna a la migración una versión distinta de la del archivo            | El archivo se nombra con la versión que devuelve la lista de migraciones.                                     |

## Lo que **no** está en este spec

- Auth, `profiles` y nombres verificados.
- Puntuaciones de juegos simulados.
- Límite de frecuencia, moderación y antitrampas en servidor.
- Tiempo real, paginación y filtros por fecha.
- Panel de administración del catálogo.
- CLI de Supabase y base de datos local.

Cada uno, si llega, va en su propio spec.
