# SPEC 10 — Plataforma usable en móvil con controles táctiles

> **Estado:** Implementado.
> **Depende de:** SPEC 05, SPEC 07, SPEC 08, SPEC 09
> **Fecha:** 2026-12-30
> **Objetivo:** Hacer que toda la plataforma se pueda usar en móviles y tablets sin teclado ni ratón, con botones táctiles en los 4 juegos con motor.

## Por qué existe este spec

En un móvil no se puede jugar: empezar una partida exige `Espacio`. Los specs 05, 07, 08 y 09 dejaron fuera los controles táctiles. El resto de pantallas casi funciona, con algunos fallos.

Mediciones del 2026-12-30, con ventanas de 360×740 y 844×390:

| Problema                                 | Medida                                                                            |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| Pantalla de juego pequeña en vertical    | 296×222 px. En ROCAS empieza a 399 px del borde superior.                         |
| Pantalla de juego cortada en horizontal  | En CAÍDA va de Y = 181 a Y = 397, con 390 px de alto.                             |
| Tablero de CAÍDA en un móvil de 360 px   | 126 px de ancho como máximo, con celdas de unos 13 px.                            |
| Desborde horizontal con 360 px de ancho  | La landing mide 371 px y el Salón, 386 px.                                        |
| Botones de menos de 44 px de alto        | Nav, filtros, pestañas del Salón, acceso, HUD y selector de aspecto (de 28 a 41). |
| Funciones que solo existen en el teclado | Sonido (`M`) en CAÍDA y BLOQUE BUSTER, y elección de fruta en SERPENTINA.         |

## Requisito previo

Las skins de CAÍDA deben estar completas antes de implementar este spec. El encargo es de `@skin-designer`, que edita el motor sin spec. Está hecho cuando se cumplen las dos condiciones:

- La fila `caida` de `references/game-with-themes.md` tiene el estado `Completo`.
- El motor expone `appearance` y su entrada en `games/registry.ts` tiene `skins: true`.

Si no se cumplen, la implementación se detiene en el paso 1.

## Alcance

**Dentro:**

- Botones táctiles en ROCAS, CAÍDA, BLOQUE BUSTER y SERPENTINA.
- Métodos `press` y `release` en `GameEngine`.
- Modo inmersivo del Reproductor en pantallas táctiles, en vertical y en horizontal, con aspecto de consola portátil clásica.
- Panel de inicio y de pausa con aspecto, sonido, FIN y SALIR.
- Vista estrecha en vertical para CAÍDA y BLOQUE BUSTER, recortada a su campo de juego.
- Vibración corta al pulsar, donde el navegador la ofrezca.
- Pausa automática al girar el dispositivo.
- Modal de fin de partida usable con el teclado del móvil abierto.
- Modo inmersivo también en los juegos simulados, sin botones de juego.
- Corrección de los desbordes, los botones pequeños y los estados `hover` en el resto de pantallas.
- Actualización de las guías de `spec-juego`, para que los juegos futuros incluyan controles táctiles.

**Fuera de alcance (para specs futuros):**

- Control por gestos o arrastre sobre el canvas, también en BLOQUE BUSTER.
- Deslizar el dedo de un botón a otro sin levantarlo.
- Botón de pantalla completa, bloqueo de orientación e instalación como PWA.
- Mostrar u ocultar los controles a mano, moverlos o cambiarles el tamaño.
- Disparo automático en ROCAS.
- Rankings separados para táctil y teclado.
- Botón de sonido en escritorio.
- Mandos de juego (Gamepad API).
- Cambios en reglas, velocidades, puntuación, catálogo o tablas de Supabase.

## Comportamiento

### Cuándo se activa

- **Modo táctil:** `(pointer: coarse)`. Incluye móviles y tablets. Un portátil con pantalla táctil y ratón sigue como hoy.
- **Vertical y horizontal:** `(orientation: portrait)` y `(orientation: landscape)`.
- Los cambios se detectan en caliente. No se guarda ninguna preferencia.
- El teclado sigue funcionando en modo táctil, por ejemplo en una tablet con teclado externo.
- Fuera del modo táctil, el Reproductor no cambia.

### Modo inmersivo

El Reproductor cubre toda la ventana con `position: fixed`, por encima de la Nav y del pie.

- Mide `100dvh` de alto y respeta las zonas seguras (`env(safe-area-inset-*)`).
- Tiene el aspecto de una consola portátil clásica: carcasa beige, marco gris con la esquina inferior derecha muy redondeada, cruceta negra, botones redondos magenta en diagonal, PAUSA en forma de píldora y ranuras de altavoz. La marca es "ARCADE VAULT": no aparecen nombres ni logotipos de la consola original.
- El marco gris sustituye al marco CRT y a su pie ("SEÑAL OK"). Arriba lleva el nombre del juego y un piloto, encendido durante la partida y apagado en el resto de fases.
- El aspecto es el mismo en modo oscuro y claro. Las skins solo cambian el canvas.
- Los datos de la partida son puntuación, vidas (si el juego las tiene) y nivel. El nombre del jugador no aparece.
- La página no se desplaza ni hace zoom al tocar el canvas o los botones. Mantener pulsado no selecciona texto ni abre menús.
- El zoom con dos dedos sigue disponible en las demás pantallas.

**Vertical**, de arriba abajo:

1. Datos de la partida en una línea, de 52 px.
2. Pantalla de juego dentro del marco gris, con 8 px a cada lado entre margen y marco. Si no cabe en alto, se reduce sin deformarse.
3. Marca "ARCADE VAULT".
4. Zona de controles, con la cruceta a la izquierda y los botones redondos a la derecha.
5. PAUSA, centrada, y las ranuras de altavoz en la esquina.

**Horizontal**, en tres columnas:

1. Columna izquierda de 136 px: puntuación, vidas y nivel arriba, y la cruceta abajo.
2. Pantalla de juego centrada dentro del marco gris, con el mayor tamaño 4:3 que quepa.
3. Columna derecha de 136 px: PAUSA arriba y botones redondos abajo.

### Panel de inicio y de pausa

En `ready` y en `paused`, el panel sustituye a los botones de juego. En vertical ocupa la zona de controles. En horizontal ocupa el lado derecho, con 220 px como mínimo, y la pantalla de juego se desplaza a la izquierda. Si no cabe en alto, el panel tiene desplazamiento propio.

| Elemento                        | `ready`         | `paused` |
| ------------------------------- | --------------- | -------- |
| EMPEZAR                         | Sí              | —        |
| REANUDAR                        | —               | Sí       |
| Skin y modo de color            | Sí              | Sí       |
| SONIDO: SÍ / SONIDO: NO         | Si tiene sonido | Igual    |
| `◀ FRUTA ▶`, solo en SERPENTINA | Sí              | —        |
| FIN                             | —               | Sí       |
| SALIR                           | Sí              | Sí       |

- Los velos sobre el canvas siguen mostrando el título y "EN PAUSA". En modo táctil no muestran la línea de teclas, "PULSA ESPACIO PARA EMPEZAR" ni "PULSA REANUDAR O P PARA CONTINUAR".
- EMPEZAR no ejecuta además la acción del juego, igual que `Espacio` hoy.
- EMPEZAR y REANUDAR actúan con `click`, no con `pointerdown`: así el navegador permite iniciar el audio.
- Mientras el motor carga, EMPEZAR está deshabilitado.
- En los juegos simulados no hay fase `ready`. El panel solo aparece en pausa, con REANUDAR, FIN y SALIR.

### Botones de cada juego

| Juego         | Cruceta (izquierda)        | Botón inferior (derecha) | Botón superior (derecha)                       |
| ------------- | -------------------------- | ------------------------ | ---------------------------------------------- |
| ROCAS         | `◀` y `▶` giran            | PROPULSAR                | DISPARAR                                       |
| CAÍDA         | `◀` y `▶` mueven, `▼` baja | GIRAR, a la derecha      | SOLTAR                                         |
| BLOQUE BUSTER | `◀` y `▶` mueven la paleta | —                        | SACAR saca la pelota o pasa al nivel siguiente |
| SERPENTINA    | `▲` `◀` `▶` `▼` giran      | —                        | —                                              |

- La cruceta es siempre una cruz completa, con los brazos unidos. Los brazos sin uso son decorativos: no tienen flecha ni responden.
- Cada botón redondo lleva su acción escrita debajo.
- Los botones y los brazos miden 64 px de lado como máximo y 44 px como mínimo. Los botones redondos se separan 8 px como mínimo.
- Mantener un botón equivale a mantener su tecla: CAÍDA repite el movimiento con sus tiempos actuales, y DISPARAR, GIRAR y SOLTAR no se repiten.
- Se pueden pulsar varios a la vez, por ejemplo girar, propulsar y disparar en ROCAS.
- Cada botón captura el dedo que lo pulsa. Se suelta con `pointerup`, `pointercancel` o `lostpointercapture`, y también cuando el botón desaparece.
- Al pulsarlo se ilumina y vibra 10 ms con `navigator.vibrate`. Si la API no existe, no pasa nada.
- Los botones llevan `aria-label` con su acción.

### Girar el dispositivo

- Si la partida está en `playing`, pasa a `paused`.
- La partida se conserva: puntuación, vidas, nivel y posiciones.

### Vista estrecha

En modo táctil y vertical, CAÍDA y BLOQUE BUSTER muestran solo una parte del mundo de 800×600, para que el juego llene la pantalla. La pantalla de juego toma la proporción de esa zona:

| Juego         | Zona visible                  | Tamaño  |
| ------------- | ----------------------------- | ------- |
| BLOQUE BUSTER | X de 160 a 640, Y de 0 a 600  | 480×600 |
| CAÍDA         | X de 252 a 716, Y de 16 a 584 | 464×568 |

- El mundo lógico sigue siendo de 800×600. No cambian posiciones, colisiones, velocidades ni puntos.
- El buffer mide lo que la zona visible por la densidad, y el dibujo se traslada a su esquina.
- ROCAS y SERPENTINA usan todo el mundo y se quedan en 4:3.

**BLOQUE BUSTER.** La zona visible coincide con su campo. Los laterales, con los bloques restantes y los créditos, no se ven.

- El crédito "SPRITES: PETRAHEIM" pasa al panel de inicio y de pausa mientras la vista estrecha esté activa y la skin use los sprites.

**CAÍDA.** El tablero ocupa todo el alto, pegado a la izquierda. Toda la información va a su derecha, desde X = 558, en este orden:

| Elemento       | Posición                          | Texto                                                                                |
| -------------- | --------------------------------- | ------------------------------------------------------------------------------------ |
| SIGUIENTE      | Arriba                            | Tamaño actual                                                                        |
| CARGA          | Debajo de SIGUIENTE               | Tamaño actual, y un renglón por palabra o grupo: `HABILIDAD` / `CONGELAR` / `ACTIVA` |
| LÍNEAS y COMBO | Debajo de CARGA, en un sitio fijo | Tamaños actuales                                                                     |
| ENCADENADO     | Debajo de COMBO                   | Tamaño actual                                                                        |

Ningún texto pisa el tablero ni sale de la zona visible.

### Textos del canvas en modo táctil

- No se dibujan los rótulos `SKIN … · K` ni `SONIDO … · M`: esas funciones están en el panel.
- El aviso de nivel completado de BLOQUE BUSTER dice "PULSA SACAR PARA CONTINUAR".

### Toques sobre el canvas

Tocar el canvas no hace nada. BLOQUE BUSTER escucha hoy `mousemove` y `mousedown`, que el navegador también genera al tocar. Pasa a usar `pointermove` y `pointerdown`, e ignora los eventos con `pointerType` igual a `touch`. El ratón funciona como antes. En la vista estrecha, la X del puntero se convierte con el ancho y el desplazamiento de la zona visible.

### Modal de fin de partida

- Cabe a 360 px de ancho. Con menos de 480 px, el campo del nombre y GUARDAR PUNTUACIÓN van uno debajo del otro.
- Si no cabe en alto, se desplaza por dentro. El campo sigue visible con el teclado abierto.
- Tocar el campo no hace zoom en iOS: su texto mide 16 px en modo táctil.

### Resto de pantallas

- Ninguna ruta tiene desplazamiento horizontal entre 320 y 900 px de ancho.
- En modo táctil, los botones, pestañas, filtros, campos y enlaces de navegación miden 44 px de alto como mínimo.
- En modo táctil, los campos de texto usan 16 px, para evitar el zoom de iOS.
- Los estilos `:hover` de `app/globals.css` solo se aplican con `(hover: hover)`, para que no se queden activos tras tocar.
- La Nav, el panel móvil y el contenido respetan las zonas seguras en horizontal.

## Modelo de datos

No hay tablas, migraciones ni claves nuevas de `localStorage`.

```ts
// games/types.ts
export type TouchButton = {
  /** Código de tecla equivalente: "ArrowLeft", "Space"… */
  code: string;
  /** Lo que se ve en el botón. */
  text: string;
  /** Acción, para `aria-label`. */
  label: string;
  zone: "left" | "right";
  /** Celda dentro de la rejilla de su zona, desde 1. */
  col: number;
  row: number;
};

export type TouchMeta = {
  buttons: readonly TouchButton[];
  /** Fila `◀ texto ▶` del panel de inicio. Envía ArrowLeft y ArrowRight. */
  readyOption?: string;
  /** Tamaño de la zona visible en vertical, si el motor sabe recortarla. */
  narrow?: { w: number; h: number };
};

export type SoundControl = {
  isMuted(): boolean;
  /** Avisa también de los cambios hechos con el teclado. */
  subscribe(listener: () => void): () => void;
  toggle(): void;
};

export type Display = { touch: boolean; narrow: boolean };

export interface GameEngine {
  // …lo actual, más:
  /** Solo en los juegos con sonido. */
  sound?: SoundControl;
  /** Equivale a pulsar la tecla `code`. No hace nada en "over". */
  press(code: string): void;
  /** Equivale a soltarla. Sin pulsación previa no hace nada. */
  release(code: string): void;
  /** Cambia textos y vista, y fuerza un dibujo. Se puede llamar antes de `attach`. */
  setDisplay(display: Display): void;
}

export type EngineMeta = {
  // …lo actual, más:
  touch: TouchMeta;
};
```

- `onKeydown` conserva los filtros del DOM (foco en campos, `ctrl`, `repeat`, `preventDefault`) y después llama a `press`. `onKeyup` llama a `release`. Las reglas no se duplican.
- `touch` es obligatorio: un juego nuevo sin controles táctiles no compila.
- El crédito de BLOQUE BUSTER se lee del nuevo campo opcional `credit?: string` de cada elemento de `AppearanceControl.skins`. Solo lo tiene la skin que usa los sprites.

## Archivos

Nuevos:

- `components/touch-controls.tsx`: botones táctiles, con captura del puntero y vibración.
- `components/touch-panel.tsx`: panel de inicio y de pausa.
- `lib/use-media-query.ts`: `useMediaQuery(query)` con `useSyncExternalStore`. En el servidor devuelve `false`.

Modificados:

- `games/types.ts` y `games/registry.ts`: contrato y botones de cada juego.
- `games/rocas/engine.ts`, `games/caida/engine.ts`, `games/bloque-buster/engine.ts` y `games/serpentina/engine.ts`: `press`, `release` y `setDisplay`. En CAÍDA y BLOQUE BUSTER, también `sound` y la vista estrecha.
- `games/caida/constants.ts` y `games/bloque-buster/constants.ts`: medidas de la vista estrecha.
- `games/caida/sound.ts` y `games/bloque-buster/sound.ts`: aviso de los cambios de silencio.
- `games/bloque-buster/skins.ts`: campo `credit`.
- `components/game-player.tsx`: modo inmersivo, sin casos especiales por id.
- `app/layout.tsx`: export `viewport` con `viewportFit: "cover"`.
- `app/globals.css`: modo inmersivo, controles, modal y ajustes del resto de pantallas.
- `.claude/skills/spec-juego/references/motor.md` y `.claude/skills/spec-juego/plantilla-spec.md`: controles táctiles como parte de todo juego nuevo.
- `CLAUDE.md`: una línea sobre los controles táctiles en "Motores de juego".

## Plan de implementación

Las pruebas se hacen con las variables públicas de Supabase vacías, para que ninguna partida llegue al ranking público. La interfaz se diseña con `/frontend-design`.

1. Comprobar el requisito previo. Si CAÍDA no está completa, detenerse y pedir al usuario que ejecute `@skin-designer`. Leer `motor.md` y, en `node_modules/next/dist/docs/`, la guía de `generateViewport`. Verificación: se cumplen las dos condiciones.
2. Añadir `press` y `release` al contrato y a los 4 motores, moviendo ahí la lógica de `onKeydown` y `onKeyup`. Verificación: los 4 juegos funcionan igual con teclado.
3. Añadir los tipos `TouchButton` y `TouchMeta`, y los botones de los 4 juegos en el registro. Verificación: lint y tipos pasan, y la aplicación no cambia.
4. Crear `useMediaQuery` y el modo inmersivo en `game-player.tsx`, `layout.tsx` y `globals.css`, en vertical y en horizontal. Verificación: en modo táctil el Reproductor llena la ventana, y en escritorio no cambia nada.
5. Crear `touch-controls.tsx` y conectarlo a `press` y `release`. Verificación: en ROCAS se puede girar, propulsar y disparar a la vez.
6. Añadir `SoundControl` a CAÍDA y BLOQUE BUSTER, y crear `touch-panel.tsx`. Verificación: los 4 juegos se empiezan, pausan, reanudan y terminan solo con toques.
7. Añadir `setDisplay` a los 4 motores, con los textos del modo táctil, y pasar BLOQUE BUSTER a eventos de puntero. Verificación: ningún texto del canvas menciona teclas en modo táctil, y el ratón funciona en escritorio.
8. Añadir la vista estrecha a BLOQUE BUSTER, con su crédito en el panel, y después a CAÍDA. Verificación: en vertical, los dos llenan la pantalla de juego sin textos cortados.
9. Pausar al girar el dispositivo. Verificación: la partida sigue en el mismo punto tras girar y reanudar.
10. Ajustar el modal de fin de partida. Verificación: se puede escribir y guardar a 360×740 y a 844×390.
11. Corregir el resto de pantallas: desbordes, alturas, campos, `hover` y zonas seguras. Verificación: los criterios de "Resto de pantallas" se cumplen.
12. Actualizar `motor.md`, `plantilla-spec.md` y `CLAUDE.md`. Verificación: la plantilla ya no deja los controles táctiles fuera de alcance.
13. Probar en un móvil real con ayuda del usuario, si lo tiene a mano. Verificación: los criterios de "Dispositivo real" quedan marcados, o anotados como no verificados.

## Criterios de aceptación

Salvo que se indique otra cosa, se comprueban con emulación táctil a 360×740 y a 844×390.

Controles:

- [ ] En los 4 juegos con motor se completa una partida entera solo con toques: empezar, jugar, pausar, reanudar, terminar y jugar de nuevo.
- [ ] ROCAS gira, propulsa y dispara con tres dedos a la vez.
- [ ] En CAÍDA, mantener `◀` repite el movimiento con el mismo ritmo que la tecla, y mantener SOLTAR suelta una sola pieza.
- [ ] En BLOQUE BUSTER, la paleta se mueve mientras se mantiene el botón y se para al soltarlo.
- [ ] En SERPENTINA, la cruceta gira en las 4 direcciones y `◀ FRUTA ▶` recorre los 3 estilos antes de empezar.
- [ ] Sacar el dedo del botón y levantarlo fuera lo suelta: nada se queda pulsado.
- [ ] Pausar con un botón mantenido no lo deja pulsado al reanudar.
- [ ] EMPEZAR no dispara, no suelta la pieza ni saca la pelota.
- [ ] Tocar el canvas de BLOQUE BUSTER no mueve la paleta ni saca la pelota.
- [ ] Con `navigator.vibrate` disponible se llama con 10 en cada pulsación. Sin la API no hay errores en consola.

Reproductor:

- [ ] La Nav y el pie no se ven, la página no se desplaza y ningún elemento queda cortado, tampoco a 320×568 ni a 667×375.
- [ ] Los botones de juego miden al menos 44×44 px y no tapan el canvas.
- [ ] Durante la partida no se ven FIN, SALIR ni el selector de aspecto. En pausa se ven los tres.
- [ ] Skin, modo de color y sonido se cambian desde el panel, y el canvas en pausa muestra la skin nueva sin reanudar.
- [ ] Ningún texto visible menciona teclas, ratón ni clic en modo táctil.
- [ ] En vertical, a 360×740, el campo de BLOQUE BUSTER mide al menos 320 px de ancho y el tablero de CAÍDA, al menos 200 px.
- [ ] En vertical, CAÍDA muestra líneas, combo, pieza siguiente y carga, sin textos cortados ni encima del tablero, también con `HABILIDAD CONGELAR ACTIVA`.
- [ ] Con la skin de sprites, el crédito de BLOQUE BUSTER se lee en el panel en vertical.
- [ ] Girar el dispositivo durante la partida la deja en "EN PAUSA", con la misma puntuación, vidas y nivel.
- [ ] Ir a `/games` con SALIR y la navegación, y volver con "atrás", conserva la partida en pausa. La Nav vuelve a verse fuera del Reproductor.
- [ ] Un juego simulado, como `/games/gloton/play`, se pausa, se termina y se abandona con toques.
- [ ] El modal se ve entero o se desplaza por dentro, y su campo de nombre mide 16 px de letra.

Resto de pantallas:

- [ ] En `/`, `/games`, `/games/rocas`, `/salon`, `/acceso` y `/about`, `scrollWidth` no supera el ancho de la ventana a 320, 360, 414, 768 y 844 px.
- [ ] En esas rutas, los botones, pestañas, filtros, campos y enlaces de navegación miden al menos 44 px de alto.
- [ ] Tras tocar una tarjeta o un botón, no se queda con el estilo `hover`.
- [ ] El panel móvil abre, navega y cierra en las dos orientaciones, y se desplaza si no cabe.
- [ ] El formulario de contacto y el de acceso se rellenan sin que la página haga zoom.

Escritorio:

- [ ] A 1440×900 con ratón, el Reproductor y las demás pantallas se ven igual que antes.
- [ ] Teclado y ratón funcionan igual en los 4 juegos, incluidas `P`, `Escape`, `K` y `M`.

Dispositivo real:

- [ ] En un iPhone con Safari o un Android con Chrome, los 4 juegos se juegan en las dos orientaciones, con sonido en CAÍDA y BLOQUE BUSTER.
- [ ] Mantener los botones no abre menús, no selecciona texto y no hace zoom.

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores ni avisos de hidratación en el Reproductor.
- [ ] `components/game-player.tsx` y los componentes táctiles no comparan ids de juego.

## Decisiones

Elegidas por el usuario:

- **Sí:** un solo spec para juegos y pantallas. Los ajustes de las pantallas son pocos y casi todos de CSS.
- **Sí:** solo botones, también para la paleta. Es un único sistema para todos los juegos.
- **No:** arrastre en BLOQUE BUSTER, aunque se propuso por su precisión.
- **No:** gestos. No se descubren solos, y ROCAS necesita tres acciones a la vez.
- **Sí:** las dos orientaciones.
- **Sí:** modo inmersivo con CSS. No depende de la API de pantalla completa, que puede faltar en iPhone.
- **Sí:** `(pointer: coarse)`. Un portátil táctil conserva la interfaz de teclado.
- **Sí:** un solo giro en CAÍDA. Deja 5 botones grandes en 360 px.
- **Sí:** ajustes, FIN y SALIR en el panel de inicio y de pausa. Dejan más espacio al juego y evitan toques por error.
- **Sí:** vibración donde se pueda, aunque la experiencia cambie según el móvil.
- **Sí:** vista estrecha en CAÍDA y BLOQUE BUSTER.
- **Sí:** completar antes las skins de CAÍDA. Así usa el selector común, a cambio de bloquear la implementación hasta entonces.
- **Sí:** `press` y `release` en el contrato. **No:** simular eventos de teclado, que dependen de listeners globales y del foco.

Añadidas durante la implementación, el 2026-12-30:

- **Sí:** aspecto de consola portátil clásica en modo táctil. Es una referencia que el jugador reconoce y coloca los controles donde los espera.
- **Sí:** cruceta de brazos unidos. Con 8 px de separación medía 148 px y no cabía en la columna de 136 px en horizontal.
- **Sí:** PROPULSAR en un botón redondo. En la cruceta no se podría girar y propulsar a la vez con dedos distintos.
- **No:** nombres ni logotipos de la consola original.
- **Sí:** marco de 8 px por lado en vertical, y CAÍDA sin los márgenes de arriba y abajo. El usuario pidió aprovechar más la pantalla.
- **Sí:** en CAÍDA, líneas y combo debajo de la carga en la vista estrecha. Lo pidió el usuario. Un solo panel cabe con sus tamaños actuales, sin reducir la letra.
- **No:** ROCAS y SERPENTINA más altas en vertical. Cambiaría el campo de juego y el ranking no sería comparable.
- **Sí:** adelantar al paso 4 la vista estrecha de BLOQUE BUSTER, con su `setDisplay` y sus eventos de puntero. La de CAÍDA espera a sus skins.

Propuestas al redactar, para confirmar en la revisión:

- **Sí:** pausar al girar. Los botones cambian de sitio y el jugador necesita recolocar los dedos.
- **Sí:** `touch` obligatorio en `EngineMeta`. Evita juegos futuros que no se puedan jugar en móvil.
- **Sí:** el Reproductor cubre la Nav con `position: fixed`. **No:** ocultarla con `body:has(.av-player)`: `<Activity>` deja en el DOM la ruta oculta, y la Nav seguiría desaparecida en otras páginas.
- **Sí:** el mismo ranking para táctil y teclado. Las reglas son idénticas.
- **Sí:** el crédito de los sprites pasa al panel. La vista estrecha oculta el lateral donde se dibuja.

## Riesgos

| Riesgo                                                                             | Mitigación                                                                                                     |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Mover la lógica del teclado a `press` cambia algún juego en escritorio             | Se hace en un paso propio, antes de tocar la interfaz, y se prueban los 4 juegos con teclado.                  |
| La emulación no reproduce el audio, la vibración ni las barras del navegador       | Hay criterios de dispositivo real. Si no se pueden probar, se anotan como no verificados.                      |
| La barra del navegador cambia el alto de la ventana durante la partida             | Se usa `100dvh`. El canvas solo cambia de tamaño en CSS y la partida no se ve afectada.                        |
| El modo táctil se conoce tras hidratar, y los botones pueden aparecer con un salto | La distribución depende de media queries de CSS y reserva la zona de controles antes de que cargue JavaScript. |
| La Nav tapada sigue en el orden de foco con teclado externo o lector de pantalla   | Se acepta en este spec: los elementos funcionan y la página no se rompe.                                       |
| `@skin-designer` cambia los paneles de CAÍDA antes de este spec                    | Las medidas de la vista estrecha son del panel actual. Si cambian, se conservan sus límites y se reajustan.    |
| Con botones, la paleta es menos precisa que con ratón y el ranking es común        | Se acepta: ya ocurre entre teclado y ratón.                                                                    |

## Lo que **no** está en este spec

- Gestos, arrastre y deslizamiento entre botones.
- Pantalla completa, bloqueo de orientación y PWA.
- Controles configurables y mandos de juego.
- Rankings separados por tipo de control.
- Las skins de CAÍDA, que son un encargo previo de `@skin-designer`.

Cada uno, si llega, va en su propio spec.
