# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar online y competir por la mayor cantidad de puntos. Por ahora el código es la plantilla inicial de Create Next App; todavía no hay juegos, puntuaciones ni capa de datos.

## Flujo de trabajo: Spec Driven Design

El desarrollo sigue Spec Driven Design con las skills `/spec` (redactar la especificación) y `/spec-impl` (implementarla), de https://github.com/Klerith/fernando-skills. Se instalan con:

```bash
npx skills@latest add Klerith/fernando-skills
```

Para añadir un juego se usa `/spec-juego` (`.claude/skills/spec-juego/`) en lugar de `/spec`: redacta el spec del motor, el catálogo y el leaderboard. Después se implementa con `/spec-impl`.

## Comandos

```bash
npm run dev      # servidor de desarrollo (http://localhost:3000)
npm run build    # build de producción
npm run start    # sirve el build
npm run lint     # ESLint CLI (`next lint` ya no existe en Next 16)
npx next typegen && npx tsc --noEmit   # comprobación de tipos
npx prettier --write .   # formatear todo el proyecto
```

Un hook `PostToolUse` (`.claude/settings.json` → `.claude/hooks/format-and-lint.sh`) pasa Prettier y `eslint --fix` a cada archivo que Claude edita o crea, en silencio.

No hay framework de tests configurado.

## Skills

Usa siempre /fronted-design para diseñar la interfaz de usuario.

## Arquitectura

Next.js 16.5 (App Router, en `app/`) con React 19. El alias `@/*` apunta a la raíz del repositorio.

Configuración en `next.config.ts` que condiciona cómo se escribe el código:

- **`cacheComponents: true`**: los datos son dinámicos por defecto y la caché es explícita con `"use cache"`, `cacheLife` y `cacheTag`. El acceso a datos sin caché o a APIs de la petición debe quedar bajo `<Suspense>` para no bloquear el prerender. No se admite el export `runtime` en segmentos de ruta. Al navegar, las rutas anteriores se ocultan con `<Activity>` en lugar de desmontarse: el estado se conserva y los efectos se limpian y se vuelven a crear (relevante para bucles de juego, timers y listeners).
- **`partialPrefetching: true`**: `<Link>` precarga solo el App Shell de cada ruta; lo que depende de `params` o `searchParams` se resuelve tras navegar, salvo con `prefetch={true}`.
- **Tailwind CSS v4 mediante `@tailwindcss/turbopack`**, como loader en `turbopack.rules`. No hay configuración de PostCSS ni `tailwind.config.*`; los tokens del tema se definen con `@theme` en `app/globals.css`.

Los helpers de tipos de rutas (`LayoutProps<"/">`, `PageProps<...>`) son globales, sin import, y los genera `next dev`, `next build` o `next typegen`.
