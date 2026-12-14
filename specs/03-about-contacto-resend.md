# SPEC 03 — Acerca de y contacto con Resend

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-13
> **Objetivo:** Implementar en `/about` la vista Acerca de de `references/home-about/about.jsx`, con un formulario de contacto que envía un correo real al equipo mediante Resend.

## Por qué existe este spec

SPEC 02 dejó fuera la pantalla "Acerca de" porque tiene formulario y estados propios. En la referencia el envío es simulado (`setSent`). Aquí el envío es real: es la primera lógica de servidor del proyecto y la primera dependencia externa (Resend). Las fuentes legibles son `about.jsx`, `nav.jsx` y `styles.css` de `references/home-about/`.

## Alcance

**Dentro:**

- Nueva ruta `/about` con las secciones de `about.jsx`, en este orden:
  - Hero: kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", texto de misión y tres `highlight` con iconos pixel (HEART, BROWSER, PLANT).
  - Divisor `about-divider` con 24 píxeles parpadeantes.
  - Contacto: intro ("▸ CONTACTO", "CONTÁCTANOS", subtítulo, tres `tip`) y formulario (NOMBRE, CORREO ELECTRÓNICO, MENSAJE, "▶ ENVIAR MENSAJE").
- Aparición `.reveal` reutilizando `components/home/reveal.tsx`.
- Server Action que valida el formulario y envía un correo al equipo con el SDK `resend`.
- Plantilla del correo con React Email (`@react-email/components`).
- Honeypot anti-spam.
- Estados del formulario: edición, enviando, error de validación, éxito (terminal verde) y fallo de envío (terminal rojo).
- Enlace "Acerca de" en la Nav de escritorio y en el panel móvil, después de "Salón de la Fama".
- Portar a `app/globals.css` las clases de About que faltan.
- `.env.template` con las tres variables de entorno.

**Fuera de alcance (para specs futuros):**

- Correo de acuse al usuario que escribe.
- Rate limiting por IP o cualquier almacenamiento de mensajes.
- CAPTCHA (Turnstile, reCAPTCHA).
- Prellenar el formulario con la sesión mock `av_user`.
- Verificación de dominio en Resend (es configuración de la cuenta, no código).
- Enlace a `/about` desde el footer o desde la landing.
- Reescritura de estilos a utilidades Tailwind.

## Modelo de datos

No hay persistencia. Se introducen los tipos del formulario y del resultado de la acción:

```ts
// lib/contact.ts
export const CONTACT_LIMITS = { name: 80, email: 254, msgMin: 10, msgMax: 2000 } as const;

export type ContactField = "name" | "email" | "msg";

export type ContactValues = { name: string; email: string; msg: string };

export type ContactState =
  | { status: "idle" }
  | { status: "invalid"; errors: Partial<Record<ContactField, string>>; values: ContactValues }
  | { status: "sent"; name: string }
  | { status: "failed"; values: ContactValues };

export function validateContact(values: ContactValues): Partial<Record<ContactField, string>>;
```

Variables de entorno (solo servidor, nunca `NEXT_PUBLIC_`):

```bash
# .env.template
RESEND_API_KEY=re_xxxxxxxx
RESEND_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>"
CONTACT_TO_EMAIL=equipo@example.com
```

Convenciones:

- Nombres de campo del `FormData`: `name`, `email`, `msg` y el honeypot `website`.
- Todos los valores se recortan con `trim()` antes de validar.
- Reglas de validación:
  - `name`: obligatorio, máximo 80 caracteres.
  - `email`: obligatorio, máximo 254 caracteres, formato `algo@algo.algo`.
  - `msg`: obligatorio, entre 10 y 2000 caracteres.
- Mensajes de error en español y en mayúsculas, p. ej. "EL MENSAJE NECESITA AL MENOS 10 CARACTERES".
- Correo enviado:
  - `from`: `RESEND_FROM_EMAIL`.
  - `to`: `CONTACT_TO_EMAIL`.
  - `replyTo`: el correo del usuario.
  - `subject`: `[Arcade Vault] Mensaje de <nombre>`.
  - `react`: `<ContactMessageEmail name email msg />`.
- Honeypot `website` con contenido: la acción devuelve `{ status: "sent" }` sin llamar a Resend.
- Textos de la vista: literales de `about.jsx`.
- Terminal de error: mismas líneas `[OK]` que el de éxito salvo la última. La última es `[ERR] Transmisión fallida. Inténtalo de nuevo.` y lleva el botón "REINTENTAR".

## Archivos

Nuevos:

- `app/about/page.tsx` (Server Component: hero, divisor, intro de contacto, `<ContactForm />`, `<Reveal />`).
- `app/about/actions.ts` (`"use server"`: `sendContact(prev: ContactState, formData: FormData): Promise<ContactState>`).
- `lib/contact.ts` (tipos, límites y `validateContact`).
- `components/about/highlight-icons.tsx` (`HighlightIcon`, Server Component).
- `components/about/contact-form.tsx` (`"use client"`, `useActionState`).
- `emails/contact-message.tsx` (plantilla React Email).
- `.env.template`.

Modificados:

- `package.json` (dependencias `resend` y `@react-email/components`).
- `components/nav.tsx` (enlace "Acerca de" y sección `about` en `sectionOf`).
- `app/globals.css` (clases de About).
- `.gitignore` (añadir `!.env.template` para que se versione).

## Plan de implementación

1. Instalar `resend` y `@react-email/components`. Crear `.env.template` y añadir `!.env.template` a `.gitignore`. Verificación: `npm run build` sigue pasando.
2. Portar a `app/globals.css` desde `references/home-about/styles.css` las clases y animaciones de About. Incluye `about*`, `highlight*`, `hl-*`, `div-bar`, `div-pixels`, `contact-*`, `tip*`, `terminal-success`, `term-*`, `.btn.press`, `@keyframes pxblink` y `@keyframes shake`, y sus media queries. Omitir lo que ya exista (`.field`, `.btn.xl`, `.fade-in`).
3. Añadir estilos nuevos que no están en la referencia: `.field-error` (texto rojo bajo el campo) y `.terminal-error` (variante de `terminal-success` con borde y línea final en rojo).
4. Crear `components/about/highlight-icons.tsx` y `app/about/page.tsx` con hero, divisor e intro de contacto. Montar `<Reveal />`. El formulario es todavía un placeholder. Verificación: `/about` se ve como la referencia salvo el formulario.
5. Añadir "Acerca de" a la Nav de escritorio y al panel móvil. `sectionOf` devuelve `"about"` para `/about`.
6. Crear `lib/contact.ts` con tipos, `CONTACT_LIMITS` y `validateContact`.
7. Crear `components/about/contact-form.tsx` con `useActionState` y una acción provisional que solo valida:
   - Campos con `defaultValue` desde `state.values`.
   - Honeypot `website` oculto: `aria-hidden`, `tabIndex={-1}`, `autoComplete="off"`.
   - Errores por campo con `.field-error`.
   - Clase `shake` 400 ms cada vez que llega `invalid`.
   - Botón "TRANSMITIENDO…" deshabilitado mientras `isPending`.
8. Crear `emails/contact-message.tsx` con la plantilla del correo: nombre, correo y mensaje, con colores del tema.
9. Crear `app/about/actions.ts`:
   - Leer el `FormData` y aplicar el honeypot.
   - Validar con `validateContact`.
   - Comprobar las tres variables de entorno. Si falta alguna, `console.error` y devolver `failed`.
   - Llamar a `resend.emails.send` con la plantilla.
   - Si Resend devuelve `error` o lanza, `console.error` y devolver `failed`. Si no, devolver `sent`.
   - Conectar la acción al formulario.
10. Vistas de resultado:
    - `sent`: terminal verde de la referencia con el nombre en mayúsculas. "ENVIAR OTRO MENSAJE" vuelve al formulario vacío.
    - `failed`: terminal rojo. "REINTENTAR" vuelve al formulario con los valores conservados.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores sin ninguna variable de Resend definida.
- [ ] `npm run lint` y `npx next typegen && npx tsc --noEmit` terminan sin errores.
- [ ] La consola no muestra errores ni avisos de hidratación en `/about`.
- [ ] `/about` muestra el título "ACERCA DE ARCADE VAULT", 3 highlights, el divisor con 24 píxeles y el formulario con 3 campos visibles.
- [ ] El divisor y la sección de contacto empiezan invisibles y aparecen al hacer scroll.
- [ ] La Nav muestra "Acerca de" tras "Salón de la Fama" en escritorio y en el panel móvil, activo solo en `/about`.
- [ ] En el panel móvil (< 900 px), elegir "Acerca de" navega a `/about` y cierra el panel.
- [ ] Enviar con el mensaje "hola" hace shake, muestra "EL MENSAJE NECESITA AL MENOS 10 CARACTERES" bajo MENSAJE y conserva nombre y correo.
- [ ] Enviar con correo "jugador@" muestra un error bajo CORREO ELECTRÓNICO y no llama a Resend.
- [ ] Mientras se envía, el botón dice "TRANSMITIENDO…" y está deshabilitado.
- [ ] Con las variables configuradas y datos válidos, llega un correo a `CONTACT_TO_EMAIL`.
- [ ] Ese correo tiene el asunto `[Arcade Vault] Mensaje de <nombre>`, el nombre, el correo y el mensaje en el cuerpo.
- [ ] Responder ese correo va dirigido al correo que escribió el usuario.
- [ ] Tras el envío correcto se ve el terminal verde con "GRACIAS, <NOMBRE>.". "ENVIAR OTRO MENSAJE" muestra el formulario vacío.
- [ ] Sin `RESEND_API_KEY`, enviar datos válidos muestra el terminal rojo y registra un error en la consola del servidor.
- [ ] "REINTENTAR" vuelve al formulario con los valores escritos.
- [ ] Rellenar el honeypot `website` (desde DevTools) muestra el terminal verde y no envía ningún correo.
- [ ] El campo honeypot no es visible ni alcanzable con Tab.
- [ ] `RESEND_API_KEY` no aparece en ningún archivo de `.next/static/`.
- [ ] `.env.template` está versionado y `.env.local` sigue ignorado por git.

## Decisiones

- **Sí:** ruta `/about`. Decisión del usuario.
- **No:** `/acerca`. Habría sido coherente con `/acceso` y `/salon`, pero se prefirió `/about`.
- **Sí:** Server Action con `useActionState`. No expone un endpoint público adicional y da `isPending` gratis.
- **No:** Route Handler en `app/api/`. Solo tendría sentido si otros clientes llamaran al envío.
- **Sí:** un único correo al equipo con `replyTo` del usuario. Mínimo y no permite usar el formulario para enviar correos a terceros.
- **No:** acuse al usuario. Requiere dominio verificado y abre la puerta al abuso.
- **Sí:** remitente en `RESEND_FROM_EMAIL`. Permite usar `onboarding@resend.dev` ahora y un dominio propio después sin tocar código.
- **Sí:** validación en servidor + honeypot. Sin dependencias ni almacenamiento.
- **No:** rate limiting ni CAPTCHA. Necesitan almacenamiento o servicios externos; otro spec si hay abuso real.
- **Sí:** honeypot devuelve éxito falso. El bot no recibe señal para adaptarse.
- **Sí:** shake + error por campo. Mantiene el feedback de la referencia y dice qué arreglar.
- **Sí:** terminal rojo para fallos de envío, con valores conservados. Coherente con la estética del terminal de éxito.
- **Sí:** variables ausentes → `failed` + `console.error`, sin romper el build. Local y CI funcionan sin claves.
- **Sí:** plantilla con React Email. Elección del usuario; Resend la acepta directamente en `react`.
- **No:** HTML a mano en un string.
- **Sí:** reutilizar `components/home/reveal.tsx`. Ya resuelve el caso de `<Activity>`.
- **No:** prellenar con `av_user`. Descartado por el usuario.
- **Sí:** portar las clases CSS de la referencia a `app/globals.css`, igual que SPEC 01 y 02.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Con `onboarding@resend.dev`, Resend solo entrega a la dirección dueña de la cuenta | `CONTACT_TO_EMAIL` debe ser esa dirección hasta verificar un dominio; documentado en `.env.template`. |
| La clave de API se filtra al cliente | Solo se lee en `app/about/actions.ts` (`"use server"`), sin prefijo `NEXT_PUBLIC_`; criterio de aceptación sobre `.next/static/`. |
| `.gitignore` ignora `.env*` y por tanto `.env.template` | Excepción `!.env.template` en el paso 1. |
| Con `<Activity>`, al volver a `/about` el formulario conserva el estado (p. ej. terminal de éxito) | Comportamiento aceptado: "ENVIAR OTRO MENSAJE" lo reinicia. |
| `@react-email/components` incompatible con React 19.3 o Turbopack | Comprobar en el paso 1 con `npm run build`; si falla, se para y se decide. |
| Colisión de clases al portar CSS (`.field`, `.btn.xl`, `.fade-in`, `.kicker`) | Comparar con `app/globals.css` antes de pegar; no duplicar selectores. |
| Bots que ignoran el honeypot | Aceptado en este alcance; rate limit o CAPTCHA en otro spec. |

## Lo que **no** está en este spec

- Correo de acuse al usuario.
- Rate limiting, CAPTCHA o almacenamiento de mensajes.
- Prellenar el formulario con la sesión.
- Verificación de dominio en Resend.
- Enlaces a `/about` fuera de la Nav.
- Reescritura de estilos a Tailwind.

Cada uno, si llega, va en su propio spec.
