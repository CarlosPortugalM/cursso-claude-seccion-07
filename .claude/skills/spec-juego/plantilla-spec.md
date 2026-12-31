<!--
Plantilla del spec de un juego. Los textos entre <ángulos> son huecos y los comentarios son
instrucciones: en el spec final no queda ninguno. Lo que no lleva hueco se conserva tal cual,
salvo que no aplique al juego.
-->

# SPEC <NN> — <TÍTULO>: <qué se hace, en pocas palabras>

> **Estado:** Borrador.
> **Depende de:** SPEC 05, SPEC 06, SPEC 10
> **Fecha:** <AAAA-MM-DD>
> **Objetivo:** <Una sola frase: qué juego, de dónde sale y dónde se podrá jugar y competir.>

## Por qué existe este spec

<De dónde parte el juego (carpeta o idea), en qué estado está hoy su entrada del catálogo y qué obliga a adaptarlo.>

El motor sigue el contrato de SPEC 05, el ranking reutiliza el de SPEC 06 y los controles táctiles, los de SPEC 10. Las normas comunes están en dos guías que forman parte de este spec:

- `.claude/skills/spec-juego/references/motor.md`
- `.claude/skills/spec-juego/references/integracion.md`

## Alcance

**Dentro:**

- Motor `<id>` en `games/<id>/`, registrado en `games/registry.ts`.
- <Una línea por mecánica, con sus valores.>
- Paleta neón de la plataforma.
- Controles táctiles en `meta.touch`, con las piezas de SPEC 10.
- Guardado de puntuaciones y rankings reales, con las piezas de SPEC 06.
- <Entrada nueva del catálogo con su portada, o corrección de textos.>

**Fuera de alcance (para specs futuros):**

- <Extras del original que no entran.>
- <Sonido, si el juego no lo lleva.>
- Cambios en `GameEngine`, en `components/game-player.tsx` o en las tablas de Supabase.

## Reglas del juego

<!-- El corazón del spec. Reglas y números, no código. Ajusta los apartados al juego. -->

### Controles

| Tecla          | Acción                                          |
| -------------- | ----------------------------------------------- |
| `Espacio`      | Empieza la partida. Durante el juego, <acción>. |
| <tecla>        | <acción, y si se repite al mantenerla>          |
| `P` / `Escape` | Pausa y reanuda.                                |

En móvil:

| Botón                     | Tecla   | Texto    |
| ------------------------- | ------- | -------- |
| Cruceta, <dirección>      | <tecla> | <flecha> |
| Redondo, <arriba o abajo> | <tecla> | <ACCIÓN> |

- **Opción previa:** <texto de `readyOption` y qué elige, o "no hay">.
- **Vista en vertical:** <zona visible (X, Y y tamaño) y qué información se recoloca, o "el mundo entero, sin vista estrecha">.

### Puntuación, vidas y nivel

| Acción   | Puntos |
| -------- | ------ |
| <acción> | <n>    |

- **Vidas:** <n y cómo se pierden, o "sin vidas: el HUD no las muestra">.
- **Nivel:** <qué lo sube y qué cambia, con la fórmula>.
- **Fin de la partida:** <condición>.

### Constantes

<Dimensiones, velocidades y tiempos con sus valores. Si el tablero se escaló a 800×600, los valores ya convertidos y el factor usado.>

### Aspecto

| Elemento   | Color          |
| ---------- | -------------- |
| <elemento> | <nombre y hex> |

<Qué ocupa cada zona del canvas de 800×600 y qué indicadores propios se dibujan.>

## Modelo de datos

No hay tablas, vistas ni tipos compartidos nuevos.

```ts
// games/registry.ts
<id>: {
  load: () => import("./<id>/engine").then((m) => m.create<Nombre>Engine),
  meta: {
    controls: "<CONTROLES>",
    lives: <n o null>,
    touch: {
      buttons: [<un TouchButton por fila de la tabla de móvil>],
      <readyOption y narrow, si se usan>
    },
  },
},
```

<Si cambia el catálogo: la entrada completa de GAMES, con su sort_order. Si no: "La entrada `<id>` del catálogo no cambia.">

<Estados internos del motor que no son una EnginePhase, y qué cuenta el tiempo en cada uno.>

## Archivos

Nuevos:

- `games/<id>/constants.ts`, `games/<id>/entities.ts` y `games/<id>/engine.ts`.
- <`supabase/migrations/<versión>_<nombre>.sql`, si cambia el catálogo.>

Modificados:

- `games/registry.ts`.
- <`lib/games.ts` y `app/globals.css`, si cambia el catálogo.>

## Plan de implementación

<!-- Cada paso deja la aplicación funcionando, se puede confirmar por separado en git y lleva su
verificación. Divide el motor en los pasos que el juego necesite: si uno pasa de unas 50 líneas y
tiene un corte natural, pártelo. El último paso no es "probar todo": eso son los criterios. -->

1. Leer las dos guías citadas arriba y `games/rocas/engine.ts`. Crear `constants.ts` y `entities.ts`. Verificación: lint y tipos pasan, y la aplicación no cambia.
2. <Solo si la entrada es nueva: añadirla a `GAMES` y crear la portada con la skill `frontend-design`. Verificación: con las variables públicas de Supabase vacías, el juego aparece en `/games` con su portada y sigue simulado.>
3. Crear `engine.ts` con el ciclo de vida, las fases y <la mecánica básica>, y registrarlo con sus botones táctiles. Verificación: el juego se puede empezar, pausar y terminar en `/games/<id>/play`.
4. <Resto de mecánicas, en uno o varios pasos, cada uno con su verificación.>
5. <Solo si cambia el catálogo: escribir la migración, enseñar el SQL al usuario y esperar su confirmación antes de aplicarla. Guardar el archivo con la versión que asigne Supabase. Verificación: la fila coincide con `GAMES`.>

## Criterios de aceptación

Juego:

- [ ] <Un criterio por mecánica, con números: "Limpiar 4 líneas en el nivel 1 suma 800 puntos".>
- [ ] <Subida de nivel: qué cambia en el HUD y en el juego.>
- [ ] <Fin de la partida: el modal muestra la misma puntuación que el HUD.>

Plataforma:

- [ ] Al entrar en `/games/<id>/play` se ve <TÍTULO>, sus controles y "PULSA ESPACIO PARA EMPEZAR", y nada se mueve.
- [ ] El HUD empieza con puntuación 0, nivel 01 y <n vidas | sin el apartado "Vidas">.
- [ ] El botón PAUSA, `P` y `Escape` congelan el juego. Al reanudar, nada salta de posición y los contadores siguen donde estaban.
- [ ] Cambiar de pestaña, o ir a `/games` y volver con "atrás", deja la misma partida en "EN PAUSA".
- [ ] FIN abre el modal con la puntuación actual. JUGAR DE NUEVO vuelve a la pantalla de inicio con todo a cero.
- [ ] Las flechas y el espacio no mueven la página. Escribir en el modal no afecta al juego.
- [ ] La imagen ocupa toda la CRT sin deformarse y se ve nítida con `devicePixelRatio` 2.
- [ ] Ningún texto visible usa el nombre comercial del juego original.

Móvil (ventana de 360×740 y de 844×390, con pantalla táctil):

- [ ] Una partida entera se juega solo con los botones: empezar, <acciones>, pausar, reanudar y terminar.
- [ ] Mantener <botón> repite o mantiene la acción, y funciona a la vez que <otro botón>.
- [ ] Ningún texto del canvas nombra teclas.
- [ ] <Con vista estrecha: en vertical se ve <zona> sin deformarse ni cortar información.>
- [ ] Girar el dispositivo pausa la partida y conserva su estado.

Leaderboard y catálogo:

- [ ] Guardar una partida real, con permiso del usuario porque escribe en el ranking público, crea una fila en `scores` con `game_id = '<id>'` y la puntuación del modal.
- [ ] La siguiente visita a `/games/<id>`, `/salon?juego=<id>` y `/games` ya incluye esa marca.
- [ ] Tras JUGAR DE NUEVO, la siguiente partida se guarda como otra fila.
- [ ] <Si cambia el catálogo: la fila de `games` coincide con `GAMES`, y el archivo de migración tiene la versión aplicada.>
- [ ] <Si la entrada es nueva: `/games/<id>` responde 200 y la portada se ve en la tarjeta y en el detalle.>

Calidad:

- [ ] `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run build` terminan sin errores.
- [ ] La consola no muestra errores en `/games/<id>/play`.
- [ ] `/games/rocas/play` funciona igual que antes y no descarga el chunk de este motor.
- [ ] Ningún archivo de `games/<id>/` declara `let` a nivel de módulo.

## Decisiones

<!-- Todas las respuestas del usuario y las alternativas descartadas, siempre con su motivo. -->

- **Sí:** <decisión>. <Motivo.>
- **No:** <alternativa descartada>. <Motivo.>

## Riesgos

<!-- Solo los propios de este juego. Los comunes ya están resueltos en las guías. Si no hay, quita la sección. -->

| Riesgo   | Mitigación   |
| -------- | ------------ |
| <riesgo> | <mitigación> |

## Lo que **no** está en este spec

- <Repaso breve de lo que queda fuera.>

Cada uno, si llega, va en su propio spec.
