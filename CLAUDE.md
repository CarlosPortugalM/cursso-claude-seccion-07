# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar online y competir por la mayor cantidad de puntos. La interfaz, los comentarios y los specs están en español.

Estado actual:

- **Juegos con motor real y leaderboard:** `rocas`, `caida`, `bloque-buster` y `serpentina` y más (revisa `references/implemented-games.md` para ver la lista completa de los juegos implementados.)
- **Catálogo y puntuaciones** en Supabase, con rankings reales en el Salón, el detalle, la biblioteca y la landing.
- **Contacto** en `/about`, con envío de correo real mediante Resend.
- **Autenticación: sigue siendo mock.** `/acceso` solo guarda un nombre en `localStorage` (`av_user`, `lib/user.ts`). Los clientes de sesión de Supabase ya existen, pero la UI no los usa. Las puntuaciones se guardan con un nombre sin verificar.

## Flujo de trabajo: Spec Driven Design

El desarrollo sigue Spec Driven Design con las skills `/spec` (redactar la especificación) y `/spec-impl` (implementarla), de https://github.com/Klerith/fernando-skills. Se instalan con:

```bash
npx skills@latest add Klerith/fernando-skills
```

Los specs están en `specs/NN-slug.md` y explican el porqué de cada decisión: consulta el correspondiente antes de cambiar una funcionalidad. `/spec-impl` solo implementa specs en estado `Aprobado`, en una rama `spec-NN-slug`. No hace commits por su cuenta (`specs/.spec-config.yml`).

Para decidir qué juego añadir se usa el agente `@game-planner` (`.claude/agents/game-planner.md`), que registra sus sugerencias y el veredicto de cada una en `references/game-suggerstions.md`.

Para explorar ideas sobre un tema se usa `@game-jam` (`.claude/agents/game-jam.md`): lanza tres `game-jam-designer` en paralelo, que dejan tres specs en `specs/game-jam/<game-id>.md`, sin número. El que elija el usuario se copia a `specs/` como `Borrador`, ya numerado.

Para añadir un juego, o dar motor a uno simulado, se usa `/spec-juego` (`.claude/skills/spec-juego/`) en lugar de `/spec`: redacta el spec del motor, el catálogo y el leaderboard. Después se implementa con `/spec-impl-game` (`.claude/skills/spec-impl-game/`): hace lo mismo que `/spec-impl` y, al terminar, lanza `@skin-designer` y luego `@mobile-porter`, uno detrás de otro.

Para configurar y validar las skins de un juego se usa `@skin-designer` (`.claude/agents/skin-designer.md`), indicándole cuál: trabaja en uno por encargo y registra el estado en `references/game-with-themes.md`. Cada juego con motor debe tener al menos `clasico` (por defecto), `neon` y `retro`, legibles en modo oscuro y claro. Edita el motor directamente, sin spec.

Para revisar y corregir la versión móvil, tanto las páginas como el Reproductor táctil, se usa `@mobile-porter` (`.claude/agents/mobile-porter.md`). Su referencia es el spec 10. Se le puede indicar una pantalla o un juego; si no, revisa toda la plataforma.

`references/` contiene las plantillas y los juegos originales que se portan. Es material de consulta: no se importa desde la app, y los `CLAUDE.md` que incluye no aplican a este proyecto.

## Comandos

```bash
npm run dev      # servidor de desarrollo (http://localhost:3000)
npm run build    # build de producción
npm run start    # sirve el build
npm run lint     # ESLint CLI (`next lint` ya no existe en Next 16)
npx next typegen && npx tsc --noEmit   # comprobación de tipos
npx prettier --write .   # formatear todo el proyecto

# probar sin Supabase: catálogo local, rankings "SIN SEÑAL" y nada se guarda
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= npm run dev
```

Un hook `PostToolUse` (`.claude/settings.json` → `.claude/hooks/format-and-lint.sh`) pasa Prettier y `eslint --fix` a cada archivo que Claude edita o crea, en silencio.

No hay framework de tests configurado.

Las variables de entorno están documentadas en `.env.template`. Sin ellas la app compila y funciona degradada: conserva ese comportamiento al añadir servicios.

## Skills

Usa siempre `/frontend-design` para diseñar la interfaz de usuario.

## Arquitectura

Next.js 16.5 (App Router, en `app/`) con React 19. El alias `@/*` apunta a la raíz del repositorio.

Configuración en `next.config.ts` que condiciona cómo se escribe el código:

- **`cacheComponents: true`**: los datos son dinámicos por defecto y la caché es explícita con `"use cache"`, `cacheLife` y `cacheTag`. El acceso a datos sin caché o a APIs de la petición debe quedar bajo `<Suspense>` para no bloquear el prerender. No se admite el export `runtime` en segmentos de ruta. Al navegar, las rutas anteriores se ocultan con `<Activity>` en lugar de desmontarse: el estado se conserva y los efectos se limpian y se vuelven a crear (relevante para bucles de juego, timers y listeners).
- **`partialPrefetching: true`**: `<Link>` precarga solo el App Shell de cada ruta; lo que depende de `params` o `searchParams` se resuelve tras navegar, salvo con `prefetch={true}`.
- **Tailwind CSS v4 mediante `@tailwindcss/turbopack`**, como loader en `turbopack.rules`. No hay configuración de PostCSS ni `tailwind.config.*`; los tokens del tema se definen con `@theme` en `app/globals.css`. El diseño usa sobre todo clases propias de ese archivo, no utilidades.

Los helpers de tipos de rutas (`LayoutProps<"/">`, `PageProps<...>`) son globales, sin import, y los genera `next dev`, `next build` o `next typegen`.

### Rutas

| Ruta               | Contenido                                                      |
| ------------------ | -------------------------------------------------------------- |
| `/`                | Landing, con las últimas puntuaciones y el top del día         |
| `/games`           | Biblioteca                                                     |
| `/games/[id]`      | Detalle y ranking del juego                                    |
| `/games/[id]/play` | Reproductor (`components/game-player.tsx`)                     |
| `/salon`           | Salón de la Fama (`?juego=<id>`)                               |
| `/acceso`          | Acceso mock (`?modo=crear` abre "Crear cuenta")                |
| `/about`           | Acerca de y formulario de contacto                             |
| `/api/best`        | Mejor marca de un nombre en un juego (`?game=<id>&player=<n>`) |
| `/api/health`      | Estado de Supabase Auth                                        |

`proxy.ts` refresca la sesión de Supabase y responde 404 a los ids de juego que no estén en `GAMES` (`lib/games.ts`). No protege rutas.

### Motores de juego (`games/`)

- Cada juego vive en `games/<id>/` e implementa el contrato `GameEngine` de `games/types.ts`. Todo su estado está dentro de `create<Nombre>Engine`, nunca a nivel de módulo, y no se importa código entre juegos.
- `games/registry.ts` los registra con `import()` dinámico. Registrar un motor activa también el guardado y los rankings, mediante `hasEngine(id)`: el Reproductor no lleva casos especiales por id.
- `games/use-game-engine.ts` conecta el motor al canvas. Con `<Activity>`, `attach()` y `detach()` se llaman varias veces sobre la misma partida y deben ser idempotentes.
- El mundo lógico es de 800×600. React pinta el HUD, la pausa y el fin de partida; el canvas, solo el juego.
- Todo juego se juega también en móvil: declara sus botones en `meta.touch` (`games/registry.ts`) y el Reproductor los pinta. El motor recibe las pulsaciones por `press()` y `release()`, igual que el teclado.
- Las imágenes y los sonidos van en `public/games/<id>/`.
- El nombre comercial del juego original no aparece en nada que vea el jugador.

Antes de tocar un motor, lee `.claude/skills/spec-juego/references/motor.md`. Para el catálogo o el leaderboard, `integracion.md`, en la misma carpeta. Si no coinciden con el código, manda el código.

### Datos (Supabase)

- **Tablas:** `games` (catálogo) y `scores` (partidas). **Vistas:** `leaderboard`, `game_stats` y `top_players_24h`. RLS permite solo lectura pública.
- **Lectura:** `lib/data/games.ts` y `lib/data/scores.ts`, casi todo con `"use cache"` y las etiquetas `games` y `scores`. Nunca lanzan: el catálogo recurre a `GAMES` y las puntuaciones devuelven `{ ok: false }`.
- **Escritura:** solo la Server Action `saveScore` (`app/games/actions.ts`), que valida, inserta con la clave secreta e invalida `scores`.
- **Clientes en `lib/supabase/`:** `public.ts` (lectura, válido dentro de `"use cache"`), `admin.ts` (clave secreta, solo servidor), `server.ts` y `client.ts` (sesión por cookies). En el servidor, la sesión se valida con `getClaims()`, nunca con `getSession()`.
- **Catálogo duplicado:** los textos de `GAMES` y de la tabla `games` deben coincidir. Si cambia un juego, se actualizan los dos en la misma tarea.
- **Migraciones:** no hay base de datos local, así que una migración cambia directamente el proyecto remoto. Enseña el SQL y espera confirmación antes de aplicarlo con el MCP de Supabase (`.mcp.json`). Guarda el mismo SQL en `supabase/migrations/` y no edites las ya aplicadas.
- Guardar una puntuación de prueba escribe en el ranking público: pide permiso antes.
