"use server";

import { createElement } from "react";
import { Resend } from "resend";
import { ContactMessageEmail } from "@/emails/contact-message";
import { validateContact, type ContactState, type ContactValues } from "@/lib/contact";

// Server Action del formulario de contacto de /about.
// Las variables de entorno solo se leen aquí (servidor) y nunca llevan prefijo NEXT_PUBLIC_.
export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values: ContactValues = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    msg: String(formData.get("msg") ?? "").trim(),
  };

  // Honeypot: un humano nunca ve este campo. Éxito falso para no dar pistas al bot.
  if (String(formData.get("website") ?? "").trim() !== "") {
    return { status: "sent", name: values.name };
  }

  const errors = validateContact(values);
  if (Object.keys(errors).length > 0) return { status: "invalid", errors, values };

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !from || !to) {
    const missing = [
      !apiKey && "RESEND_API_KEY",
      !from && "RESEND_FROM_EMAIL",
      !to && "CONTACT_TO_EMAIL",
    ].filter(Boolean);
    console.error(`[contacto] Faltan variables de entorno: ${missing.join(", ")}`);
    return { status: "failed", values };
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: values.email,
      subject: `[Arcade Vault] Mensaje de ${values.name}`,
      react: createElement(ContactMessageEmail, values),
    });
    if (error) {
      // Se registran los campos uno a uno: el objeto completo puede serializarse como `{}`.
      console.error(
        `[contacto] Resend devolvió un error: ${error.name} (${error.statusCode ?? "sin código"}): ${error.message}`,
      );
      return { status: "failed", values };
    }
  } catch (err) {
    console.error("[contacto] Fallo al llamar a Resend:", err);
    return { status: "failed", values };
  }

  return { status: "sent", name: values.name };
}
