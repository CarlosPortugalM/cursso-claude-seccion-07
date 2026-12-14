"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { signIn, signOut } from "@/lib/user";

type Tab = "in" | "up";

export function AuthForm() {
  const router = useRouter();
  const ids = useId();
  // /acceso?modo=crear abre directamente la pestaña CREAR CUENTA.
  const modo = useSearchParams().get("modo");
  const [tab, setTab] = useState<Tab>(modo === "crear" ? "up" : "in");
  // La ruta se conserva con <Activity> al navegar, así que el estado sobrevive:
  // si cambia ?modo, se vuelve a elegir la pestaña durante el render.
  const [prevModo, setPrevModo] = useState(modo);
  if (modo !== prevModo) {
    setPrevModo(modo);
    setTab(modo === "crear" ? "up" : "in");
  }
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [email, setEmail] = useState("");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Mock: sin validación ni backend. signIn pasa el nombre a mayúsculas y lo corta a 10.
    signIn({ name: user.trim() || "PLAYER1" });
    router.push("/games");
  };

  const playAsGuest = () => {
    signOut();
    router.push("/games");
  };

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark" />
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div className="mono mt-1.5 text-[11px] tracking-[0.16em] text-ink-faint">
            ACCESO AL SISTEMA · v2.6
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={tab === "in" ? "on" : undefined}
            aria-pressed={tab === "in"}
            onClick={() => setTab("in")}
          >
            INICIAR SESIÓN
          </button>
          <button
            type="button"
            className={tab === "up" ? "on" : undefined}
            aria-pressed={tab === "up"}
            onClick={() => setTab("up")}
          >
            CREAR CUENTA
          </button>
        </div>

        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor={`${ids}-user`}>Usuario</label>
            <input
              id={`${ids}-user`}
              value={user}
              onChange={(e) => setUser(e.target.value)}
              placeholder="px_kai"
              autoComplete="username"
            />
          </div>
          {tab === "up" && (
            <div className="field slide-in">
              <label htmlFor={`${ids}-email`}>Correo electrónico</label>
              <input
                id={`${ids}-email`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jugador@vault.gg"
                autoComplete="email"
              />
            </div>
          )}
          <div className="field">
            <label htmlFor={`${ids}-pass`}>Contraseña</label>
            <input
              id={`${ids}-pass`}
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
              autoComplete={tab === "in" ? "current-password" : "new-password"}
            />
          </div>

          <button className="btn lg mt-2 w-full" type="submit">
            {tab === "in" ? "ENTRAR AL VAULT" : "CREAR Y JUGAR"}
          </button>
        </form>

        <button type="button" className="btn ghost mt-2.5 w-full" onClick={playAsGuest}>
          JUGAR COMO INVITADO
        </button>

        <div className="auth-divider">O CONTINÚA CON</div>
        {/* Sin acción en el MVP: OAuth real queda fuera de alcance. */}
        <div className="social">
          <button className="btn ghost" type="button">
            ◆ GOOGLE
          </button>
          <button className="btn ghost" type="button">
            ▣ GITHUB
          </button>
        </div>

        <div className="mt-[18px] text-center text-[11px] tracking-widest text-ink-faint">
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}
