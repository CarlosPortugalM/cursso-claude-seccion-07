# SPEC 04 — Infraestructura de Supabase

> **Estado:** Implementado.
> **Depende de:** SPEC 03
> **Fecha:** 2026-12-20
> **Objetivo:** Conectar Next.js con Supabase mediante clientes `@supabase/ssr` de servidor y navegador, refresco de sesión en `proxy.ts` y una ruta `/api/health`, sin tocar todavía la UI ni crear tablas.

## Por qué existe este spec

El proyecto no tiene capa de datos. La sesión es mock (`lib/user.ts`, clave `av_user` en localStorage) y las puntuaciones salen de `seededScores`. Auth real y puntuaciones necesitan la misma base: clientes bien configurados para Server Components, Client Components y proxy, y cookies de sesión que se renueven. Este spec solo deja esa base lista y comprobable. El proyecto de Supabase conectado por MCP está vacío: no hay tablas en `public`. Depende de SPEC 03 porque amplía su `.env.template`.

## Alcance

**Dentro:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.template`.
- Helper de configuración que lee las dos variables y dice si Supabase está configurado.
- Cliente de navegador `lib/supabase/client.ts`.
- Cliente de servidor `lib/supabase/server.ts` (Server Components, Server Actions y Route Handlers) con `getCurrentUser()`.
- `lib/supabase/proxy.ts` con `updateSession()` y `proxy.ts` en la raíz que solo refresca la sesión.
- Route Handler `GET /api/health` que comprueba el servicio de Auth de Supabase.
- Comportamiento degradado sin variables: el build pasa, el proxy no hace nada y `/api/health` responde 503.

**Fuera de alcance (para specs futuros):**

- Conectar el formulario de `/acceso` a Supabase Auth (`signUp`, `signInWithPassword`, `signOut`). `lib/user.ts` y `av_user` siguen igual.
- Decisiones ya cerradas para el spec de Auth, que no se reabren:
  - INICIAR SESIÓN pide correo + contraseña. CREAR CUENTA pide usuario, correo y contraseña.
  - El nombre de jugador vive en una tabla `profiles` (no en `user_metadata`).
  - La cuenta nueva confirma el correo mediante un Route Handler `/auth/confirm` que redirige a `/games`.
- Tabla `profiles`, tabla de puntuaciones o cualquier otra tabla, política RLS o migración.
- Tipos generados de la base de datos (`types/supabase.ts`) y carpeta `supabase/` de la CLI.
- Proteger rutas o redirigir a `/acceso` desde el proxy.
- OAuth (botones GOOGLE y GITHUB).
- Mostrar el usuario de Supabase en la Nav.

## Modelo de datos

Este spec no crea tablas ni estructuras persistentes propias. Solo introduce variables de entorno, la forma de la configuración y la respuesta de la ruta de salud.

Variables de entorno (públicas por diseño; la publishable key se puede exponer al navegador):

```bash
# .env.template (se añade al final, sin tocar las variables de Resend)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

Configuración:

```ts
// lib/supabase/config.ts
export type SupabaseConfig = { url: string; publishableKey: string };

// Devuelve null si falta alguna de las dos variables o está vacía.
export function getSupabaseConfig(): SupabaseConfig | null;
```

Respuesta de `/api/health`:

```ts
type HealthResponse =
  | { ok: true; service: "supabase-auth"; latencyMs: number }
  | {
      ok: false;
      error:
        | "SUPABASE_NOT_CONFIGURED"
        | "SUPABASE_UNREACHABLE"
        | "SUPABASE_UNHEALTHY";
    };
```

Convenciones:

- Los clientes se tipan sin genérico `Database`: no hay tipos generados.
- `createClient()` del servidor es `async` porque `cookies()` es asíncrono.
- `getCurrentUser()` usa `supabase.auth.getClaims()` y devuelve `{ id: string; email: string | null } | null`. Nunca usa `getSession()` en servidor.
- El matcher de `proxy.ts` excluye `_next/static`, `_next/image`, `favicon.ico` y archivos de imagen (`svg`, `png`, `jpg`, `jpeg`, `gif`, `webp`).
- `/api/health`:
  - Llama a `${NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health` con la cabecera `apikey`.
  - Usa un timeout de 3000 ms (`AbortSignal.timeout`).
  - Devuelve siempre `Cache-Control: no-store`.
  - Códigos: `200` si Auth responde 2xx. `503` con `SUPABASE_NOT_CONFIGURED` sin variables, `SUPABASE_UNREACHABLE` si hay timeout o error de red, y `SUPABASE_UNHEALTHY` si Auth responde con otro código.
  - Ante cualquier fallo escribe un `console.error`, salvo `SUPABASE_NOT_CONFIGURED`, que usa `console.warn`.
- `PASS_DATABASE` de `.env` no se lee en ningún archivo: las conexiones pasan por la API de Supabase, no por Postgres directo.

## Archivos

Nuevos:

- `lib/supabase/config.ts` (`getSupabaseConfig`).
- `lib/supabase/client.ts` (`createClient()` con `createBrowserClient`).
- `lib/supabase/server.ts` (`createClient()` con `createServerClient` y `cookies()`, y `getCurrentUser()`).
- `lib/supabase/proxy.ts` (`updateSession(request: NextRequest): Promise<NextResponse>`).
- `proxy.ts` (raíz: exporta `proxy` y `config.matcher`).
- `app/api/health/route.ts` (`GET`).

Modificados:

- `package.json` (dependencias `@supabase/supabase-js` y `@supabase/ssr`).
- `.env.template` (bloque de Supabase).

## Plan de implementación

1. Leer en `node_modules/next/dist/docs/` la guía de `proxy.ts` y la de Route Handlers con `cacheComponents`. Instalar `@supabase/supabase-js` y `@supabase/ssr`. Verificación: `npm run build` sigue pasando.
2. Añadir el bloque de Supabase a `.env.template`, con un comentario que indique de dónde sacar URL y publishable key (Project Settings → API Keys). Crear `lib/supabase/config.ts`.
3. Crear `lib/supabase/client.ts`. Si `getSupabaseConfig()` es `null`, lanza un `Error` con mensaje claro. Hoy nadie lo importa, así que no afecta al build.
4. Crear `lib/supabase/server.ts`:
   - `createClient()` con `getAll` y `setAll` sobre `cookies()`.
   - `setAll` dentro de `try/catch`, porque falla en Server Components y el proxy ya renueva las cookies.
   - `getCurrentUser()` devuelve `null` si no hay configuración, si `getClaims()` devuelve error o si no hay claims.
5. Crear `lib/supabase/proxy.ts`:
   - Sin configuración, devuelve `NextResponse.next({ request })` sin llamar a Supabase.
   - Con configuración, crea el cliente con las cookies de la petición, llama a `getClaims()` y devuelve la respuesta con las cookies renovadas.
   - No redirige.
6. Crear `proxy.ts` en la raíz con el matcher acordado. Verificación: `/`, `/games`, `/about` y `/acceso` cargan igual que antes, con y sin variables.
7. Crear `app/api/health/route.ts` según las convenciones. Verificación con `curl -i http://localhost:3000/api/health`.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores sin ninguna variable de Supabase definida.
- [ ] `npm run lint` y `npx next typegen && npx tsc --noEmit` terminan sin errores.
- [ ] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr` en `dependencies`.
- [ ] `.env.template` contiene `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y conserva las tres variables de Resend.
- [ ] Con las variables correctas en `.env.local`, `GET /api/health` responde `200` con `{ "ok": true, "service": "supabase-auth", "latencyMs": <número> }`.
- [ ] Sin variables, `GET /api/health` responde `503` con `{ "ok": false, "error": "SUPABASE_NOT_CONFIGURED" }`.
- [ ] Con `NEXT_PUBLIC_SUPABASE_URL` apuntando a un host inexistente, `GET /api/health` responde `503` con `SUPABASE_UNREACHABLE` en menos de 4 segundos.
- [ ] Con una publishable key inválida, `GET /api/health` responde `503` con `SUPABASE_UNHEALTHY`.
- [ ] Todas las respuestas de `/api/health` llevan `Cache-Control: no-store`.
- [ ] Con y sin variables, `/`, `/games`, `/juegos/<id>`, `/salon`, `/about` y `/acceso` cargan sin errores en consola ni avisos de hidratación.
- [ ] El proxy no redirige ninguna ruta: jugar en `/juegos/<id>/jugar` sigue funcionando sin sesión.
- [ ] Iniciar sesión en `/acceso` sigue usando el mock `av_user`: el nombre aparece en la Nav como antes.
- [ ] Ningún archivo bajo `app/`, `components/` o `lib/` lee `PASS_DATABASE`, y ninguno usa `getSession()` en servidor.
- [ ] `git status` no muestra `.env` ni `.env.local` como archivos por versionar.

## Decisiones

- **Sí:** `@supabase/ssr` + `@supabase/supabase-js`. Es la integración oficial con cookies para App Router.
- **No:** solo `supabase-js` con sesión en localStorage. Los Server Components no verían la sesión.
- **Sí:** publishable key (`sb_publishable_…`). Formato actual recomendado por Supabase.
- **No:** anon key JWT. Formato legacy.
- **Sí:** clientes en `lib/supabase/`. El proyecto ya usa `lib/` para lógica compartida.
- **No:** `utils/supabase/`. Rompería la convención del repo.
- **Sí:** `proxy.ts` que solo refresca la sesión con `getClaims()`. Deja la base lista para Auth sin cambiar el comportamiento actual.
- **No:** proteger rutas en el proxy. Con el login todavía en mock bloquearía el juego.
- **Sí:** `getClaims()` en servidor. Valida el JWT; `getSession()` no es fiable en servidor.
- **Sí:** solo cableado de servidor en este spec. Decisión del usuario: conectar `/acceso` va en el spec de Auth.
- **Sí:** login con correo, tabla `profiles` y `/auth/confirm`, decididos ya para el spec de Auth.
- **No:** `user_metadata` para el nombre de jugador. El usuario prefiere una tabla `profiles`.
- **Sí:** sin tipos generados ni migraciones en este spec. Decisión del usuario: no hay tablas todavía.
- **No:** carpeta `supabase/` de la CLI. Se reconsidera cuando exista la primera tabla.
- **Sí:** `/api/health` contra `/auth/v1/health`. Prueba que URL y clave funcionan sin necesitar tablas.
- **No:** usar `getClaims()` como prueba de salud. No garantiza que Supabase responda.
- **No:** indicador de estado en la UI. Sería código temporal.
- **Sí:** sin variables, todo se degrada sin romper el build. Igual que Resend en SPEC 03: local y CI funcionan sin claves.
- **No:** usar `PASS_DATABASE` ni conexión directa a Postgres. Toda la comunicación pasa por la API de Supabase con RLS.

## Riesgos

| Riesgo                                                                                                               | Mitigación                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `cookies()` en `lib/supabase/server.ts` bloquea el prerender con `cacheComponents` si se llama fuera de `<Suspense>` | En este spec nadie lo llama desde una página. El spec de Auth debe usarlo bajo `<Suspense>`; queda documentado en un comentario del archivo. |
| El proxy añade latencia a cada navegación                                                                            | `getClaims()` valida en local con claves asimétricas y el matcher excluye estáticos. Sin configuración no se llama a Supabase.               |
| La API de `proxy.ts` en Next 16.5 difiere de los ejemplos de Supabase (escritos para `middleware.ts`)                | El paso 1 lee la guía local de Next antes de escribir el proxy.                                                                              |
| `.env` contiene `PASS_DATABASE` y podría acabar en un commit                                                         | `.gitignore` ya ignora `.env*` salvo `.env.template`; criterio de aceptación sobre `git status`.                                             |
| Las variables `NEXT_PUBLIC_*` se incrustan en el bundle al compilar                                                  | Es esperado con la publishable key. Cambiarlas exige volver a hacer build.                                                                   |
| `/api/health` es público y puede usarse para generar tráfico hacia Supabase                                          | El endpoint de salud de Auth no expone datos. Rate limiting queda fuera de alcance.                                                          |

## Lo que **no** está en este spec

- Formulario de `/acceso` conectado a Supabase Auth.
- Tabla `profiles`, puntuaciones, RLS o migraciones.
- Tipos generados y CLI de Supabase.
- `/auth/confirm` y la confirmación de correo.
- Protección de rutas.
- OAuth.
- Usuario de Supabase en la Nav.

Cada uno, si llega, va en su propio spec.
