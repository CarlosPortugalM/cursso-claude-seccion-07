"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { sendContact } from "@/app/about/actions";
import type { ContactState, ContactValues } from "@/lib/contact";

const EMPTY: ContactValues = { name: "", email: "", msg: "" };
const INITIAL: ContactState = { status: "idle" };

export function ContactForm() {
  const [state, formAction, isPending] = useActionState(sendContact, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  // Resultado (`sent`/`failed`) que el usuario ya cerró con "ENVIAR OTRO MENSAJE" o
  // "REINTENTAR". `useActionState` no permite reiniciar su estado, así que se recuerda
  // qué objeto se cerró: el siguiente envío produce otro objeto y vuelve a mostrarse.
  const [dismissed, setDismissed] = useState<ContactState | null>(null);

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
  const result = (state.status === "sent" || state.status === "failed") && state !== dismissed ? state : null;

  return (
    <form ref={formRef} className="contact-form" action={formAction} noValidate>
      {result ? (
        <ResultTerminal state={result} onClose={() => setDismissed(result)} />
      ) : (
        <>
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
        </>
      )}
    </form>
  );
}

// Terminal de resultado: verde si se envió, rojo si falló. Mismas líneas [OK] salvo la última.
function ResultTerminal({
  state,
  onClose,
}: {
  state: Extract<ContactState, { status: "sent" | "failed" }>;
  onClose: () => void;
}) {
  const ok = state.status === "sent";
  return (
    <div className={ok ? "terminal-success" : "terminal-error"} role="status">
      <div className="term-bar">
        <span className="dot r"></span>
        <span className="dot y"></span>
        <span className="dot g"></span>
        <span className="term-title">VAULT-OS // TERMINAL</span>
      </div>
      <div className="term-body">
        <div className="line">
          <span className="prompt">vault@arcade:~$</span> ./send_message --to=team
        </div>
        <div className="line dim">[OK] Conectando con servidor…</div>
        <div className="line dim">[OK] Validando contenido…</div>
        <div className="line dim">[OK] Transmitiendo paquete…</div>
        {ok ? (
          <div className="line success">
            &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS, {state.name.toUpperCase()}.
            <span className="caret">_</span>
          </div>
        ) : (
          <div className="line error">
            [ERR] Transmisión fallida. Inténtalo de nuevo.<span className="caret">_</span>
          </div>
        )}
        <div style={{ marginTop: 18 }}>
          <button className="btn ghost" type="button" onClick={onClose}>
            {ok ? "ENVIAR OTRO MENSAJE" : "REINTENTAR"}
          </button>
        </div>
      </div>
    </div>
  );
}
