# SPEC 02 — Landing de Inicio

> **Estado:** Aprobado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-13
> **Objetivo:** Implementar en `/` la vista de Inicio de `references/home-about/` y mover la Biblioteca a `/biblioteca`, solo con datos mock y sin lógica nueva.

## Por qué existe este spec

La referencia `references/home-about/arcade-vault-standalone.html` es un bundle generado. Sus fuentes legibles son `home.jsx`, `nav.jsx` y `styles.css` de la misma carpeta, y son las que se portan. En la referencia, Inicio es una landing independiente de la Biblioteca. Hoy `/` es la Biblioteca, así que este spec reorganiza rutas además de añadir la vista.

## Alcance

**Dentro:**

- Nueva landing en `/` con las secciones de `home.jsx`, en este orden:
  - Hero: siluetas pixel flotantes (8 SVG), eyebrow "▸ INSERTA UNA MONEDA_", título en tres líneas, subtítulo, CTAs "▶ EXPLORAR JUEGOS" y "✦ CREAR CUENTA", indicador "DESLIZA ▼".
  - `// 01 ¿POR QUÉ ARCADE VAULT?`: cuatro `feature-card` con iconos pixel (GAMEPAD, FREE, TROPHY, ROCKET).
  - `// 02 JUEGOS DISPONIBLES AHORA`: rail con las 6 primeras entradas de `GAMES` como `mini-card` + botón "VER TODOS LOS JUEGOS →".
  - Stats: tres bloques ("8+ JUEGOS", "MILES DE PARTIDAS", "GLOBAL RANKING").
  - `// 03 ACTIVIDAD EN VIVO`: "ÚLTIMAS PUNTUACIONES" (7 filas) y "TOP JUGADORES · HOY" (5 filas con barra) + enlace "VER SALÓN →".
  - `// 04 PRECIOS`: tarjeta "JUGADOR VAULT $0 / SIEMPRE" con sello "FREE PLAY" y tres preguntas de FAQ.
  - CTA final "¿LISTO PARA JUGAR?" + "INSERTAR MONEDA →".
- Animaciones: aparición `.reveal` con `IntersectionObserver`, siluetas flotantes, `pulse`, `blink` y las demás animaciones CSS de la referencia.
- Biblioteca movida de `/` a `/biblioteca` (mismo contenido que en SPEC 01).
- Nav: nuevo enlace "Inicio" en escritorio y panel móvil, antes de "Biblioteca".
- `AuthForm` abre la pestaña "Crear cuenta" cuando la URL es `/acceso?modo=crear`.
- Destinos de navegación actualizados (ver tabla de enlaces).
- Portar a `app/globals.css` las clases de la landing que faltan en `references/home-about/styles.css`.
- Textos ajustados al catálogo propio (ver Convenciones).

**Fuera de alcance (para specs futuros):**

- Pantalla "Acerca de" y formulario de contacto (`about.jsx`), y su enlace en la Nav: van en su propio spec.
- Datos reales en "Actividad en vivo": las listas son constantes.
- Contadores animados o estadísticas reales.
- Cualquier lógica de juego, puntuación o autenticación nueva.
- Clases de `styles.css` ajenas a Inicio (`dp-*`, `ab-*`, `gp-*`, `about-*`, `contact-*`, `div-*`, `terminal-*`).
- Reescritura de estilos a utilidades Tailwind.

## Modelo de datos

Este spec no introduce estructuras de datos persistentes ni cambia `lib/games.ts` ni `lib/user.ts`. Solo añade constantes locales tipadas en `components/home/`:

```ts
// components/home/data.ts
type NeonColor = "cyan" | "magenta" | "yellow" | "green";

export type Feature = { icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET"; title: string; desc: string; color: NeonColor };
export type HomeStat = { n: string; u: string; s: string };
export type RecentScore = { player: string; game: string; score: number; ago: string; color: NeonColor };
export type TopPlayer = { rank: number; player: string; score: number };
export type FaqItem = { q: string; a: string };

export const FEATURES: Feature[];       // 4 elementos
export const HOME_STATS: HomeStat[];    // 3 elementos
export const RECENT_SCORES: RecentScore[]; // 7 filas, idénticas a home.jsx
export const TOP_PLAYERS: TopPlayer[];  // 5 filas, idénticas a home.jsx
export const FAQ: FaqItem[];            // 3 preguntas, idénticas a home.jsx
```

Convenciones:

- Números con `toLocaleString("es-ES")`, como en SPEC 01.
- Ancho de barra del top: `100 - i * 16` %. Clases `top1`, `top2`, `top3` para las tres primeras filas.
- Retrasos escalonados: features `i * 80` ms, stats `i * 90` ms, filas del ticker `i * 60` ms.
- Texto de la feature "JUEGOS CLÁSICOS": "Bloque Buster, Caída, Serpentina y muchos más. Los mejores arcades de todos los tiempos en un solo lugar." (sin marcas comerciales).
- Primera stat: `{ n: "8+", u: "JUEGOS", s: "Y CONTANDO" }`.
- El resto de textos se copia literal de `home.jsx`.

## Tabla de enlaces

| Origen | Destino |
| --- | --- |
| Logo de la Nav | `/` |
| Nav "Inicio" | `/` |
| Nav "Biblioteca" | `/biblioteca` |
| Hero "▶ EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS →", "INSERTAR MONEDA →" | `/biblioteca` |
| Hero "✦ CREAR CUENTA", Precios "EMPEZAR GRATIS →" | `/acceso?modo=crear` |
| `mini-card` | `/juegos/[id]` |
| "VER SALÓN →" | `/salon` |
| Botones "volver" de Detalle, Reproductor y Salón | `/biblioteca` |
| `router.push` tras enviar `AuthForm` o entrar como INVITADO | `/biblioteca` |

Estado activo de la Nav:

- "Inicio" solo en `/`.
- "Biblioteca" en `/biblioteca`, `/juegos/*` y `/juegos/*/jugar`.
- "Salón de la Fama" en `/salon`, sin cambios.

## Archivos

Nuevos:

- `app/biblioteca/page.tsx` (contenido actual de `app/page.tsx`).
- `components/home/data.ts`
- `components/home/silhouettes.tsx` (8 SVG decorativos, Server Component).
- `components/home/icons.tsx` (`FeatureIcon`, Server Component).
- `components/home/reveal.tsx` (client: `IntersectionObserver` que añade `in` a `.reveal`).

Modificados:

- `app/page.tsx` (landing).
- `app/globals.css` (clases de la landing).
- `components/nav.tsx` (enlace Inicio, nuevas rutas y estado activo).
- `components/auth-form.tsx` (pestaña inicial desde `?modo=crear`, destino `/biblioteca`).
- `app/acceso/page.tsx` (`<Suspense>` alrededor de `AuthForm`).
- `app/juegos/[id]/page.tsx`, `components/game-player.tsx`, `app/salon/page.tsx` (botones volver).

## Plan de implementación

1. Mover la Biblioteca: crear `app/biblioteca/page.tsx` con el contenido actual de `app/page.tsx`. Dejar en `app/page.tsx` un placeholder mínimo. Verificación: `/biblioteca` se ve igual que el antiguo `/`.
2. Actualizar destinos: Nav ("Biblioteca" → `/biblioteca`, `sectionOf` con la nueva regla), botones volver de Detalle, Reproductor y Salón, y `router.push` de `AuthForm` a `/biblioteca`. Verificación: `grep` no encuentra `href="/"` fuera del logo y del enlace Inicio.
3. Añadir el enlace "Inicio" a la Nav de escritorio y al panel móvil, con estado activo solo en `/`.
4. Portar a `app/globals.css` las clases de la landing desde `references/home-about/styles.css`: `home*`, `hero-eyebrow`, `hero-scroll`, `silo`, `section-head`, `kicker`, `section-title`, `section-rule`, `feature-*`, `ft-*`, `mini-*`, `stat-*`, `stats-inner`, `activity-*`, `ac-*`, `ticker`, `tick-row`, `tk-*`, `top-*`, `tp-*`, `lb-link`, `pricing-*`, `price-card`, `pc-*`, `faq-*`, `final-*`, `reveal`, `btn.xl`, `pulse` y sus `@keyframes` y media queries. Omitir las que ya existan.
5. Crear `components/home/data.ts` con las constantes, `silhouettes.tsx` e `icons.tsx`.
6. Escribir `app/page.tsx`: hero, `// 01` y `// 02` (mini-cards con `<Link>` a `/juegos/[id]`).
7. Completar `app/page.tsx`: stats, `// 03`, `// 04` y CTA final.
8. Crear `components/home/reveal.tsx` y montarlo en la landing. El efecto observa `.reveal`, añade `in` al intersectar (umbral 0.12) y hace `disconnect()` en el cleanup.
9. `AuthForm`: leer `useSearchParams().get("modo")`; si vale `"crear"`, la pestaña inicial es `"up"`. Envolver `<AuthForm />` en `<Suspense>` en `app/acceso/page.tsx`. Los CTAs de la landing apuntan a `/acceso?modo=crear`.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` y `npx next typegen && npx tsc --noEmit` terminan sin errores.
- [ ] La consola no muestra errores ni avisos de hidratación en `/`, `/biblioteca` y `/acceso?modo=crear`.
- [ ] `/` muestra el hero con el título "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA" y las 8 siluetas.
- [ ] `/` muestra 4 feature-cards, 6 mini-cards, 3 stats, 7 filas de últimas puntuaciones, 5 filas de top jugadores, la tarjeta de precio y 3 preguntas de FAQ.
- [ ] El texto de la landing no contiene "Arkanoid", "Tetris" ni "Snake", y la primera stat dice "8+".
- [ ] Las secciones con `.reveal` empiezan invisibles y aparecen al hacer scroll hasta ellas.
- [ ] Clic en una mini-card lleva a `/juegos/<id>` de ese juego.
- [ ] "▶ EXPLORAR JUEGOS", "VER TODOS LOS JUEGOS →" e "INSERTAR MONEDA →" llevan a `/biblioteca`.
- [ ] "✦ CREAR CUENTA" y "EMPEZAR GRATIS →" llevan a `/acceso?modo=crear` con la pestaña CREAR CUENTA activa y el campo de correo visible.
- [ ] `/acceso` sin parámetro sigue abriendo la pestaña INICIAR SESIÓN.
- [ ] "VER SALÓN →" lleva a `/salon`.
- [ ] `/biblioteca` muestra las 8 tarjetas con buscador y chips, igual que el antiguo `/`.
- [ ] El enlace activo de la Nav es "Inicio" en `/`, "Biblioteca" en `/biblioteca`, `/juegos/*` y `/juegos/*/jugar`, y "Salón de la Fama" en `/salon`.
- [ ] El panel móvil (< 900 px) muestra Inicio, Biblioteca y Salón de la Fama; elegir uno cierra el panel.
- [ ] Los botones volver de Detalle, Reproductor (FIN → VOLVER AL VAULT) y Salón llevan a `/biblioteca`.
- [ ] Iniciar sesión o entrar como INVITADO redirige a `/biblioteca`.
- [ ] Navegar de `/` a otra ruta y volver no deja secciones `.reveal` invisibles.

## Decisiones

- **Sí:** landing en `/` y Biblioteca en `/biblioteca`. Coincide con la referencia, donde el logo lleva a Inicio.
- **No:** landing en `/inicio`. El logo no llevaría a la landing y la referencia quedaría desalineada.
- **Sí:** portar desde `home.jsx`, `nav.jsx` y `styles.css`. El HTML standalone es un bundle ilegible con el mismo contenido.
- **No:** incluir "Acerca de" y contacto. Es otra pantalla con formulario y estados propios; merece su spec.
- **Sí:** añadir solo "Inicio" a la Nav. "Acerca de" se añade cuando exista su pantalla.
- **Sí:** constantes fijas en `components/home/data.ts` para actividad, top, stats y FAQ. Es una vista; no hay backend que las alimente.
- **No:** derivar actividad y top de `seededScores`. Se aleja de los textos de la referencia sin aportar realismo.
- **Sí:** `.reveal` con `IntersectionObserver` en un componente cliente pequeño. La página sigue siendo Server Component.
- **No:** convertir toda la landing en Client Component. Solo `reveal.tsx` necesita el navegador.
- **Sí:** `/acceso?modo=crear` abre la pestaña Crear cuenta. URL compartible y coherente con `?juego=` del Salón.
- **Sí:** botones volver y redirección tras login a `/biblioteca`. Conserva el comportamiento actual del flujo de juego.
- **Sí:** textos ajustados al catálogo propio (títulos propios y "8+ JUEGOS"). Evita marcas ajenas y cifras falsas.
- **No:** copiar literal "Arkanoid, Tetris, Snake" y "12+".
- **Sí:** reutilizar las clases CSS de la referencia en `app/globals.css`, igual que SPEC 01.
- **No:** reescribir a utilidades Tailwind. Riesgo de diferencias visuales sin beneficio.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Con `<Activity>`, al volver a `/` el efecto se recrea y las secciones `.reveal` sin `in` quedan ocultas si ya están en pantalla | El observer se recrea en cada montaje del efecto y las secciones visibles reciben `in` al instante; las que ya tienen `in` no se tocan. |
| `useSearchParams` en `AuthForm` bloquea el prerender de `/acceso` con `cacheComponents` | Envolver `<AuthForm />` en `<Suspense>` en `app/acceso/page.tsx`. |
| Colisión de clases al portar CSS (`.kicker`, `.btn.xl`, `.fade-in` ya existentes) | Comparar con `app/globals.css` antes de pegar; no duplicar selectores existentes. |
| Enlaces antiguos a `/` que esperaban la Biblioteca | El paso 2 revisa todos los `href="/"` y `router.push("/")` con `grep`. |
| Siluetas animadas que provocan scroll horizontal en móvil | Mantener `overflow: hidden` del contenedor `.home-hero` de la referencia y comprobar a < 900 px. |

## Lo que **no** está en este spec

- Pantalla "Acerca de" y formulario de contacto.
- Enlace "Acerca de" en la Nav.
- Actividad, rankings y estadísticas reales.
- Lógica nueva de juego, puntuación o autenticación.
- Reescritura de estilos a Tailwind.

Cada uno, si llega, va en su propio spec.
