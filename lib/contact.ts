// Tipos, límites y validación del formulario de contacto de /about.
// Se usa en el cliente (contact-form.tsx) y en el servidor (app/about/actions.ts).

export const CONTACT_LIMITS = { name: 80, email: 254, msgMin: 10, msgMax: 2000 } as const;

export type ContactField = "name" | "email" | "msg";

export type ContactValues = { name: string; email: string; msg: string };

export type ContactState =
  | { status: "idle" }
  | { status: "invalid"; errors: Partial<Record<ContactField, string>>; values: ContactValues }
  | { status: "sent"; name: string }
  | { status: "failed"; values: ContactValues };

// Formato mínimo algo@algo.algo, sin espacios.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Devuelve un error por campo (vacío si todo es válido). Recorta los valores antes de validar.
export function validateContact(values: ContactValues): Partial<Record<ContactField, string>> {
  const name = values.name.trim();
  const email = values.email.trim();
  const msg = values.msg.trim();
  const errors: Partial<Record<ContactField, string>> = {};

  if (!name) errors.name = "ESCRIBE TU NOMBRE";
  else if (name.length > CONTACT_LIMITS.name)
    errors.name = `EL NOMBRE NO PUEDE PASAR DE ${CONTACT_LIMITS.name} CARACTERES`;

  if (!email) errors.email = "ESCRIBE TU CORREO ELECTRÓNICO";
  else if (email.length > CONTACT_LIMITS.email)
    errors.email = `EL CORREO NO PUEDE PASAR DE ${CONTACT_LIMITS.email} CARACTERES`;
  else if (!EMAIL_RE.test(email)) errors.email = "EL CORREO NO TIENE UN FORMATO VÁLIDO";

  if (!msg) errors.msg = "ESCRIBE TU MENSAJE";
  else if (msg.length < CONTACT_LIMITS.msgMin)
    errors.msg = `EL MENSAJE NECESITA AL MENOS ${CONTACT_LIMITS.msgMin} CARACTERES`;
  else if (msg.length > CONTACT_LIMITS.msgMax)
    errors.msg = `EL MENSAJE NO PUEDE PASAR DE ${CONTACT_LIMITS.msgMax} CARACTERES`;

  return errors;
}
