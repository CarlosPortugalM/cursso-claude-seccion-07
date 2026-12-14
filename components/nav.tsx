"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut, useUser } from "@/lib/user";

type Section = "inicio" | "biblioteca" | "salon" | "about" | "acceso";

function sectionOf(pathname: string): Section | null {
  if (pathname === "/") return "inicio";
  if (pathname === "/games" || pathname.startsWith("/juegos/")) return "biblioteca";
  if (pathname.startsWith("/salon")) return "salon";
  if (pathname.startsWith("/about")) return "about";
  if (pathname.startsWith("/acceso")) return "acceso";
  return null;
}

export function Nav() {
  const pathname = usePathname();
  const user = useUser();
  const [open, setOpen] = useState(false);

  const section = sectionOf(pathname);
  const activeClass = (name: Section) => (section === name ? "active" : undefined);
  const close = () => setOpen(false);

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo" onClick={close}>
          <div className="logo-mark" />
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          <Link href="/" className={activeClass("inicio")}>
            Inicio
          </Link>
          <Link href="/games" className={activeClass("biblioteca")}>
            Biblioteca
          </Link>
          <Link href="/salon" className={activeClass("salon")}>
            Salón de la Fama
          </Link>
          <Link href="/about" className={activeClass("about")}>
            Acerca de
          </Link>
        </div>
        <div className="spacer" />
        <div className="coin-counter">
          <span className="coin" />
          <span>CRÉDITOS · 03</span>
        </div>
        {user ? (
          <button type="button" className="btn ghost auth-btn" onClick={signOut}>
            {user.name} ▾
          </button>
        ) : (
          <Link href="/acceso" className="btn auth-btn">
            Iniciar Sesión
          </Link>
        )}
        <button
          type="button"
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
          aria-expanded={open}
          aria-controls="av-mobile-panel"
        >
          ≡
        </button>
      </nav>

      <div
        className={"av-mobile-backdrop" + (open ? " open" : "")}
        onClick={close}
        aria-hidden="true"
      />
      <aside
        id="av-mobile-panel"
        className={"av-mobile-panel" + (open ? " open" : "")}
        inert={!open}
      >
        <div className="pixel neon-cyan mb-4 text-[11px]">MENÚ</div>
        <Link href="/" className={activeClass("inicio")} onClick={close}>
          Inicio
        </Link>
        <Link href="/games" className={activeClass("biblioteca")} onClick={close}>
          Biblioteca
        </Link>
        <Link href="/salon" className={activeClass("salon")} onClick={close}>
          Salón de la Fama
        </Link>
        <Link href="/about" className={activeClass("about")} onClick={close}>
          Acerca de
        </Link>
        <Link href="/acceso" className={activeClass("acceso")} onClick={close}>
          {user ? "Cuenta" : "Iniciar Sesión"}
        </Link>
        <div className="flex-1" />
        <div className="pixel text-[9px] tracking-[0.16em]! text-ink-faint">CRÉDITOS · 03</div>
      </aside>
    </>
  );
}
