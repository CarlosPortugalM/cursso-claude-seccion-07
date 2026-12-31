---
name: spec-impl-game
description: Implementa el spec aprobado de un juego igual que /spec-impl y, al terminar, lanza de forma secuencial los agentes skin-designer (skins) y mobile-porter (versión móvil). Solo para specs de juegos con motor; para el resto, /spec-impl.
disable-model-invocation: true
argument-hint: <NN-slug>
allowed-tools: Read, Glob, Grep, Edit, Write, Agent, AskUserQuestion, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*), Bash(npm run lint:*), Bash(npx next typegen:*), Bash(npx tsc:*)
---

# /spec-impl-game — Implementar un juego, sus skins y su versión móvil

Argumento recibido: `$ARGUMENTS`

## Contexto de la sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin archivo: AutoCreateBranch: true, AutoCommitSteps: false"`

---

## Fases 1 a 4 — Implementar el spec

Sigue al pie de la letra las cuatro fases de `/spec-impl`, insertadas a continuación. Donde pidan el argumento o el contexto de la sesión, usa los de arriba: en el texto insertado aparecen sin sustituir. Donde nombren `/spec-impl` como comando a repetir, es `/spec-impl-game`. Habla al usuario en español, también en los mensajes fijos.

<spec-impl>
!`cat ~/.claude/skills/spec-impl/SKILL.md 2>/dev/null || echo "SPEC-IMPL NO INSTALADA"`
</spec-impl>

Si el bloque anterior solo dice `SPEC-IMPL NO INSTALADA`, detente: pide instalarla con `npx skills@latest add Klerith/fernando-skills` y no improvises las fases.

### Diferencias con `/spec-impl`

1. **Identifica el juego entre la fase 2 y la 3**, antes de crear la rama. Saca su `<id>` del spec.
   - Si el spec no crea ni modifica un juego con motor, detente y remite a `/spec-impl`.
   - Si afecta a varios juegos, pregunta cuál llevará las fases 5 y 6: `skin-designer` trabaja en uno por encargo.
2. **Al mostrar el resumen de la fase 3**, avisa de que tras el último paso se lanzarán `skin-designer` y `mobile-porter`.
3. **En la pausa del último paso**, pregunta si puedes pasar a las skins y recuerda que es el momento de hacer commit, si quiere separar su trabajo del de los agentes. Espera la respuesta.
4. **No muestres todavía el mensaje final** de `/spec-impl`: va en la fase 7.
5. **Al reanudar una rama** con todos los pasos hechos, propón empezar en la fase 5, o en la 6 si las skins ya están completas.

---

## Fase 5 — Skins

Comprueba que el juego está en `games/registry.ts` y que pasan `npm run lint` y `npx next typegen && npx tsc --noEmit`. Si algo falla, corrígelo antes de seguir.

Lanza con la herramienta Agent **solo** `skin-designer`. No ve esta conversación, así que indícale:

- El `<id>` y el nombre del juego, la ruta del spec y la rama.
- Que cree o complete las tres skins obligatorias, las valide en los dos modos y actualice su registro.
- Qué archivos tienen cambios sin commit de esta implementación, para que no los tome por ajenos ni los revierta.
- Si el spec deja las skins fuera de alcance, que este encargo es posterior y prevalece en eso.

**Espera su informe final.** Si se ejecuta en segundo plano, termina tu turno y continúa cuando llegue el aviso de que ha acabado. No adelantes ni supongas su resultado.

Con el informe, repite lint y tipos:

- **Pasan y el juego queda `Completo`:** resume el resultado en dos o tres líneas y sigue con la fase 6, sin pedir confirmación.
- **Pasan, pero queda `Incompleto`:** di qué falta y sigue con la fase 6.
- **El agente falló o dejó el código roto:** detente, explica el problema y pregunta cómo seguir.

## Fase 6 — Versión móvil

Empieza solo cuando `skin-designer` haya terminado. Lanza `mobile-porter` e indícale:

- El `<id>` y el nombre del juego, la ruta del spec y la rama.
- El alcance: el Reproductor (`/games/<id>/play`) y la ficha (`/games/<id>`) de ese juego.
- Que corrija lo que falle, no solo que audite.
- Qué archivos cambió `skin-designer`, que las skins ya están decididas y qué otros cambios siguen sin commit.

Espera su informe final igual que en la fase 5.

## Fase 7 — Cierre

1. Repite lint y tipos.
2. Resume los dos informes: qué cambió cada agente, qué queda pendiente y qué no se pudo verificar. No des por comprobado nada que ellos no comprobaran.
3. Termina con:

```
✅ Juego implementado, con las skins y la versión móvil revisadas.

Siguiente paso: verificar uno a uno los criterios de aceptación del spec.
Si se cumplen todos, cambia su estado a "Implementado" y haz el commit final
antes de fusionar la rama.
```

Si un agente no terminó o dejó algo pendiente, dilo en la primera línea en lugar de usar el ✅.

## Reglas de los agentes

- **Nunca a la vez.** Editan los mismos archivos y comparten el navegador, y el móvil se revisa con las skins definitivas. No los lances en la misma respuesta.
- Mientras trabaja un agente, no edites archivos del proyecto.
- No confirmes sus cambios, tampoco con `AutoCommitSteps: true`: no son pasos del plan. Haz commit solo si el usuario lo pide.
