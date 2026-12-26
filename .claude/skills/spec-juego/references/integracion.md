# Guía de integración y leaderboard

Cómo se conecta un juego con el catálogo y los rankings. La usan `/spec-juego`, al redactar el spec, y quien lo implementa. Si esta guía y el código no coinciden, manda el código.

## Leaderboard

No hacen falta tablas, vistas ni consultas nuevas. Registrar el motor en `games/registry.ts` lo activa todo, porque estas piezas consultan `hasEngine(id)` o leen de `scores`:

| Pieza                                         | Qué hace                                              |
| --------------------------------------------- | ----------------------------------------------------- |
| `components/game-player.tsx`                  | Muestra el formulario de guardado al terminar.        |
| `app/games/actions.ts` (`saveScore`)          | Valida e inserta la partida. Rechaza juegos sin motor. |
| `app/games/[id]/page.tsx`                     | Ranking, "Partidas" y "Mejor global".                 |
| `app/salon/page.tsx`                          | Podio y tabla del juego.                              |
| `components/your-best.tsx`, `/api/best`       | "TU MEJOR MARCA".                                     |
| `app/games/page.tsx`                          | "MEJOR PUNTUACIÓN" de la tarjeta.                     |
| `app/page.tsx`                                | Últimas puntuaciones y top del día.                   |

Tres consecuencias que conviene tener en cuenta:

- `scores.game_id` es clave foránea de `games`. Sin la fila del juego en Supabase, guardar falla.
- `/salon` sin parámetros abre el primer juego del catálogo que tenga motor. Un juego con `sort_order` menor que el actual cambia ese valor por defecto.
- "TOP JUGADORES · HOY" compara puntuaciones de juegos distintos. Una escala mucho mayor que la de los demás acapara el panel. Es un límite conocido de SPEC 06: se anota en los riesgos del spec, no se corrige aquí.

## Catálogo: entrada existente

Lo normal es que solo cambie el registro. Si `short` o `long` prometen algo que el juego no hace, se corrigen en dos sitios dentro de la misma tarea:

1. `GAMES` en `lib/games.ts`.
2. Una migración con `update public.games set … where id = '<id>';`.

No se editan las migraciones ya aplicadas.

## Catálogo: entrada nueva

1. **`GAMES` en `lib/games.ts`.** Es obligatorio: `proxy.ts` responde 404 a los ids que no estén ahí.
2. **Portada.** Una clase `.cover-<nombre>` en `app/globals.css`, junto a las demás. Se dibuja solo con CSS y usando la skill `frontend-design`, como pide `CLAUDE.md`. Se comprueba en la tarjeta, en el detalle y, si entra en las 6 primeras, en la landing.
3. **Migración** con `insert into public.games (id, title, short, long, cat, cover, color, sort_order)`. Los textos son idénticos a los de `GAMES`.

Restricciones de la tabla:

- `cat`: `ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`.
- `color`: `cyan`, `magenta`, `yellow` o `green`.
- `sort_order`: entero único. Por defecto, el siguiente al máximo.

El juego va en la misma posición de `GAMES` que indique su `sort_order`.

## Migraciones

No hay base de datos local: una migración cambia directamente el proyecto remoto que usa la aplicación desplegada. Por eso va **después** de tener el motor funcionando y siempre con permiso:

1. Consultar el estado actual con `list_migrations` y un `select` de `games`.
2. Escribir el SQL y enseñárselo entero al usuario.
3. **Esperar su confirmación.** Que el spec esté aprobado no la sustituye.
4. Aplicarlo con `apply_migration`, con un nombre en `snake_case`: `add_<id>_game` o `update_<id>_texts`.
5. Leer la versión asignada con `list_migrations` y guardar el mismo SQL en `supabase/migrations/<versión>_<nombre>.sql`.
6. Comprobar con un `select` que la fila coincide con `GAMES`.

`lib/supabase/database.types.ts` no cambia: se añaden filas, no columnas.

Entre la migración y el despliegue, la web publicada puede mostrar un juego nuevo sin portada y con enlace a un 404. Conviene desplegar poco después.

## Probar sin tocar Supabase

Con las variables públicas vacías, la aplicación usa `GAMES`, y guardar falla sin escribir nada:

```bash
NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY= npm run dev
```

Así se puede jugar a un juego nuevo antes de aplicar su migración. Los rankings muestran "SIN SEÑAL", que es lo esperado.

Las pruebas de guardado sí escriben en el ranking público. Se piden al usuario o se hacen con su permiso, y nunca se borran filas sin que lo pida.

## Caché

El catálogo se cachea con la etiqueta `games` y `cacheLife("hours")`. Tras una migración, el cambio puede tardar algo más de una hora en verse. No es un error de la migración.

Las puntuaciones no tienen ese problema: `saveScore` invalida la etiqueta `scores`.
