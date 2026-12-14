"use client";

import { useEffect } from "react";

// Añade la clase `in` a cada `.reveal` de la página cuando entra en pantalla.
// No pinta nada. Con cacheComponents la ruta se oculta con <Activity> al navegar:
// el cleanup desconecta el observer y el efecto se vuelve a crear al volver.
export function Reveal() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12 },
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return null;
}
