"use client";

import { useActionState, useEffect, useRef } from "react";
import { validateContact, type ContactState, type ContactValues } from "@/lib/contact";

const EMPTY: ContactValues = { name: "", email: "", msg: "" };
const INITIAL: ContactState = { status: "idle" };

// Acción provisional (Paso 7): solo valida. En el Paso 9 se sustituye por `sendContact`.
async function validateOnly(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values: ContactValues = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    msg: String(formData.get("msg") ?? "").trim(),
  };
  const errors = validateContact(values);
  if (Object.keys(errors).length > 0) return { status: "invalid", errors, values };
  return { status: "sent", name: values.name };
}

export function ContactForm() {
  const [state, formAction, isPending] = useActionState(validateOnly, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);

  // Shake de 400 ms cada vez que llega un estado `invalid`. Cada envío produce un objeto
  // nuevo, así que el efecto se repite aunque los errores sean los mismos. Se manipula la
  // clase directamente (sin estado) para poder reiniciar la animación en envíos seguidos.
  useEffect(() => {
    const form = formRef.current;
    if (state.status !== "invalid" || !form) return;
    form.classList.remove("shake");
    void form.offsetWidth; // fuerza reflow para que la animación vuelva a empezar
    form.classList.add("shake");
    const t = setTimeout(() => form.classList.remove("shake"), 400);
    return () => {
      clearTimeout(t);
      form.classList.remove("shake");
    };
  }, [state]);

  const values = state.status === "invalid" || state.status === "failed" ? state.values : EMPTY;
  const errors = state.status === "invalid" ? state.errors : {};

  return (
    <form ref={formRef} className="contact-form" action={formAction} noValidate>
      <div className="field">
        <label htmlFor="contact-name">NOMBRE</label>
        <input
          id="contact-name"
          name="name"
          defaultValue={values.name}
          placeholder="px_kai"
          autoComplete="name"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "contact-name-error" : undefined}
        />
        {errors.name && <p id="contact-name-error" className="field-error">{errors.name}</p>}
      </div>

      <div className="field">
        <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          defaultValue={values.email}
          placeholder="jugador@vault.gg"
          autoComplete="email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "contact-email-error" : undefined}
        />
        {errors.email && <p id="contact-email-error" className="field-error">{errors.email}</p>}
      </div>

      <div className="field">
        <label htmlFor="contact-msg">MENSAJE</label>
        <textarea
          id="contact-msg"
          name="msg"
          rows={5}
          defaultValue={values.msg}
          placeholder="Cuéntanos qué tienes en mente…"
          aria-invalid={errors.msg ? true : undefined}
          aria-describedby={errors.msg ? "contact-msg-error" : undefined}
        />
        {errors.msg && <p id="contact-msg-error" className="field-error">{errors.msg}</p>}
      </div>

      {/* Honeypot: invisible y fuera del orden de tabulación. Solo un bot lo rellena. */}
      <input
        type="text"
        name="website"
        defaultValue=""
        aria-hidden="true"
        tabIndex={-1}
        autoComplete="off"
        style={{ position: "absolute", left: "-10000px", width: 1, height: 1, opacity: 0 }}
      />

      <button className="btn xl press" type="submit" disabled={isPending} style={{ width: "100%" }}>
        {isPending ? "TRANSMITIENDO…" : "▶  ENVIAR MENSAJE"}
      </button>
    </form>
  );
}
